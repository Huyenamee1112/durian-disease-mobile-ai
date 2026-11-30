"""Export the MobileNetV2 .pth checkpoint to ONNX for the Vercel backend. Run from repo root with the torch venv:
    .venv/bin/pip install onnx && .venv/bin/python tools/deployment/export_mobilenet_onnx.py
"""
import json, sys, torch
from torch import nn
from torchvision import models
sys.path.insert(0, "apps/recognition_app")
from model_service import MOBILENET_CHECKPOINT
ck = torch.load(MOBILENET_CHECKPOINT, map_location="cpu", weights_only=False)
names = ck["class_names"]; size = int(ck["image_size"])
m = models.mobilenet_v2(weights=None); m.classifier[1] = nn.Linear(m.last_channel, len(names))
m.load_state_dict(ck["model_state_dict"]); m.eval()
out = "apps/recognition_app/models/mobilenetv2_4class.onnx"
torch.onnx.export(m, torch.zeros(1, 3, size, size), out, input_names=["input"], output_names=["logits"],
                  dynamic_axes={"input": {0: "batch"}, "logits": {0: "batch"}}, opset_version=17, dynamo=False)
json.dump({"class_names": names, "image_size": size, "source_checkpoint": str(MOBILENET_CHECKPOINT.name)},
          open("apps/recognition_app/models/mobilenetv2_4class.json", "w"), ensure_ascii=False, indent=2)
print(names, size)
