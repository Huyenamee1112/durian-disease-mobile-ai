"""Export the DINOv2 ViT-S/14 .pth checkpoint to ONNX for the Vercel backend.

Run from repo root with the torch venv (uses the cached torch.hub DINOv2 code):
    .venv/bin/pip install onnx && .venv/bin/python ai/scripts/export_dinov2_onnx.py

The input size is fixed (image_size from the checkpoint) so the positional-embedding
interpolation inside DINOv2 is traced as a constant. Parity with PyTorch is checked
at the end on random inputs; run ai/scripts/check_onnx_parity.py for real images.
"""
import json
import sys

import numpy as np
import torch

sys.path.insert(0, "apps/recognition_app")
from model_service import DINOV2_CHECKPOINT, registry  # noqa: E402

loaded = registry._load_dinov2()
model = loaded.model.eval().to("cpu")
size = loaded.image_size
out = "apps/recognition_app/models/dinov2_vits14_4class.onnx"
dummy = torch.zeros(1, 3, size, size)
torch.onnx.export(model, dummy, out, input_names=["input"], output_names=["logits"],
                  dynamic_axes={"input": {0: "batch"}, "logits": {0: "batch"}}, opset_version=17, dynamo=False)
json.dump({"class_names": loaded.class_names, "image_size": size, "display_name": loaded.display_name,
           "source_checkpoint": DINOV2_CHECKPOINT.name},
          open("apps/recognition_app/models/dinov2_vits14_4class.json", "w"), ensure_ascii=False, indent=2)

import onnxruntime as ort  # noqa: E402

session = ort.InferenceSession(out, providers=["CPUExecutionProvider"])
x = torch.randn(4, 3, size, size)
with torch.inference_mode():
    ref = model(x).numpy()
got = session.run(None, {"input": x.numpy()})[0]
print(loaded.class_names, size, "max |diff| =", float(np.abs(ref - got).max()))
