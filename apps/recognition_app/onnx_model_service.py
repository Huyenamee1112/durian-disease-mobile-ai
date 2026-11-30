"""Torch-free MobileNetV2 inference for serverless hosts such as Vercel.

The ONNX file is exported from the same MobileNetV2 checkpoint used by
model_service.py (see tools/deployment/export_mobilenet_onnx.py) and the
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
ONNX_MODEL = MODEL_DIR / "mobilenetv2_4class.onnx"
ONNX_META = MODEL_DIR / "mobilenetv2_4class.json"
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
    """Drop-in replacement for model_service.ModelRegistry (MobileNetV2 only)."""

    device = "cpu"

    def __init__(self) -> None:
        self._session = None
        self._meta: dict | None = None
        self._lock = threading.Lock()

    def available_backends(self) -> list[str]:
        return ["mobilenetv2"] if ONNX_MODEL.exists() and ONNX_META.exists() else []

    def _load(self):
        if self._session is None:
            with self._lock:
                if self._session is None:
                    import onnxruntime as ort

                    options = ort.SessionOptions()
                    options.intra_op_num_threads = int(os.environ.get("ONNX_NUM_THREADS", "2"))
                    self._meta = json.loads(ONNX_META.read_text(encoding="utf-8"))
                    self._session = ort.InferenceSession(
                        str(ONNX_MODEL), options, providers=["CPUExecutionProvider"]
                    )
        return self._session, self._meta

    def predict(self, image: Image.Image, backend: str = "mobilenetv2") -> dict[str, object]:
        if backend not in {"mobilenetv2", "dinov2"}:
            raise ValueError("Mô hình không được hỗ trợ")
        # DINOv2 cần PyTorch nên không chạy trên Vercel; luôn dùng MobileNetV2.
        session, meta = self._load()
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
            "model": "MobileNetV2",
            "backend": "mobilenetv2",
            "device": "cpu (onnxruntime)",
        }


registry = OnnxModelRegistry()
