"""Local binary gate. Activated only when LEAF_FILTER_CHECKPOINT is configured."""
import os
import threading
from pathlib import Path

_lock = threading.Lock()
_cached = None


class LeafFilterUnavailable(Exception):
    pass


def check_leaf(image):
    global _cached
    checkpoint = os.environ.get('LEAF_FILTER_CHECKPOINT', '').strip()
    if not checkpoint:
        return None  # Not trained/configured: never pretend screening took place.
    try:
        import torch  # imported lazily: Vercel image has no PyTorch
        from torch import nn
        from torchvision import models
        from model_service import prepare_image
        with _lock:
            if _cached is None or _cached[0] != checkpoint:
                data = torch.load(Path(checkpoint), map_location='cpu', weights_only=True)
                if data['classes'] != ['not_leaf', 'leaf']:
                    raise ValueError('Invalid class order')
                threshold = float(data['threshold'])
                if not 0 < threshold < 1:
                    raise ValueError('Invalid threshold')
                model = models.mobilenet_v2(weights=None)
                model.classifier[1] = nn.Linear(model.last_channel, 2)
                model.load_state_dict(data['state_dict']); model.eval()
                _cached = (checkpoint, model, threshold)
            _, model, threshold = _cached
            with torch.inference_mode():
                probability = model(prepare_image(image, 224)).softmax(1)[0, 1].item()
        return probability >= threshold
    except (ImportError, OSError, RuntimeError, ValueError, KeyError, TypeError) as error:
        raise LeafFilterUnavailable() from error
