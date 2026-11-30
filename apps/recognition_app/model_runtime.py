"""Pick the inference runtime: PyTorch locally/Docker, ONNX on Vercel or when torch is absent."""
import os

if os.environ.get("MODEL_RUNTIME", "").lower() == "onnx" or os.environ.get("VERCEL"):
    from onnx_model_service import registry
else:
    try:
        from model_service import registry
    except ImportError:  # no PyTorch installed
        from onnx_model_service import registry

__all__ = ["registry"]
