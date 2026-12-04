"""Torch-free MobileNetV2 / DINOv2 inference for serverless hosts such as Vercel.

The ONNX files are exported from the same checkpoints used by model_service.py
(see ai/scripts/export_*_onnx.py) and the
preprocessing below reproduces model_service.prepare_image exactly:
EXIF transpose -> pad to square -> LANCZOS 512 -> bilinear resize -> ImageNet normalise.
"""
from __future__ import annotations

import json
import os
import threading
from pathlib import Path

import numpy as np
from PIL import Image, ImageOps

from labels import LABELS

MODEL_DIR = Path(__file__).resolve().parent / "models"
# backend -> (onnx file, metadata json, display name). Files are exported by
# ai/scripts/export_mobilenet_onnx.py and ai/scripts/export_dinov2_onnx.py.
MODELS = {
    "mobilenetv2": ("mobilenetv2_4class.onnx", "mobilenetv2_4class.json", "MobileNetV2"),
    "dinov2": ("dinov2_vits14_4class.onnx", "dinov2_vits14_4class.json", "DINOv2 ViT-S/14"),
}
PAD_COLOR = (188, 205, 184)
MEAN = np.array([0.485, 0.456, 0.406], dtype=np.float32).reshape(3, 1, 1)
STD = np.array([0.229, 0.224, 0.225], dtype=np.float32).reshape(3, 1, 1)


def prepare_array(image: Image.Image, image_size: int) -> np.ndarray:
    normalized = ImageOps.exif_transpose(image).convert("RGB")
    width, height = normalized.size
    side = max(width, height)
    canvas = Image.new("RGB", (side, side), PAD_COLOR)
    canvas.paste(normalized, ((side - width) // 2, (side - height) // 2))
    canvas = canvas.resize((512, 512), Image.Resampling.LANCZOS)
    # torchvision.transforms.Resize on a PIL image == PIL bilinear resize.
    canvas = canvas.resize((image_size, image_size), Image.Resampling.BILINEAR)
    array = np.asarray(canvas, dtype=np.float32).transpose(2, 0, 1) / 255.0
    return ((array - MEAN) / STD)[None, ...].astype(np.float32)


class OnnxModelRegistry:
    """Drop-in replacement for model_service.ModelRegistry (MobileNetV2 and DINOv2)."""

    device = "cpu"

    def __init__(self) -> None:
        self._sessions: dict[str, tuple[object, dict]] = {}
        self._lock = threading.Lock()

    def available_backends(self) -> list[str]:
        return [name for name, (model, meta, _) in MODELS.items()
                if (MODEL_DIR / model).exists() and (MODEL_DIR / meta).exists()]

    def _load(self, backend: str):
        if backend not in self._sessions:
            with self._lock:
                if backend not in self._sessions:
                    import onnxruntime as ort

                    model_file, meta_file, _ = MODELS[backend]
                    options = ort.SessionOptions()
                    options.intra_op_num_threads = int(os.environ.get("ONNX_NUM_THREADS", "2"))
                    meta = json.loads((MODEL_DIR / meta_file).read_text(encoding="utf-8"))
                    session = ort.InferenceSession(str(MODEL_DIR / model_file), options, providers=["CPUExecutionProvider"])
                    self._sessions[backend] = (session, meta)
        return self._sessions[backend]

    def predict(self, image: Image.Image, backend: str = "mobilenetv2") -> dict[str, object]:
        if backend not in MODELS:
            raise ValueError("Mô hình không được hỗ trợ")
        if backend not in self.available_backends():
            raise ValueError("Mô hình này chưa được cài trên máy chủ.")
        session, meta = self._load(backend)
        logits = session.run(None, {"input": prepare_array(image, int(meta["image_size"]))})[0][0]
        exp = np.exp(logits - logits.max())
        probabilities = exp / exp.sum()
        scores = [
            {"label": label, "name": LABELS[label]["name"], "probability": round(float(probabilities[i]), 6)}
            for i, label in enumerate(meta["class_names"])
        ]
        scores.sort(key=lambda item: item["probability"], reverse=True)
        winner = scores[0]
        details = LABELS[str(winner["label"])]
        threshold = float(os.environ.get("PREDICTION_CONFIDENCE_THRESHOLD", "0.55"))
        return {
            "label": winner["label"],
            "disease_name": winner["name"],
            "confidence": winner["probability"],
            "uncertain": float(winner["probability"]) < threshold,
            "summary": details["summary"],
            "guidance": details["guidance"],
            "probabilities": scores,
            "model": MODELS[backend][2],
            "backend": backend,
            "device": "cpu (onnxruntime)",
        }


registry = OnnxModelRegistry()
