import unittest
from io import BytesIO
from pathlib import Path

from PIL import Image

from image_quality import inspect_image

SAMPLE = next(iter(sorted(Path(__file__).resolve().parents[2].glob("ai/data/supabase_4class_20261003_balanced110/test/*/*.jpg"))), None)


def jpeg(image):
    buffer = BytesIO()
    image.convert("RGB").save(buffer, "JPEG", quality=85)
    return buffer.getvalue()


class ImageQualityTest(unittest.TestCase):
    def test_rejects_images_smaller_than_model_input(self):
        result = inspect_image(jpeg(Image.new("RGB", (200, 400), (40, 140, 60))))
        self.assertFalse(result.acceptable)
        self.assertIn("224", result.message)

    @unittest.skipIf(SAMPLE is None, "local dataset not available")
    def test_accepts_downscaled_real_leaf_photo(self):
        image = Image.open(SAMPLE)
        image.thumbnail((800, 800))  # e.g. 450 × 800 photo shared via chat apps
        self.assertTrue(inspect_image(jpeg(image)).acceptable)


if __name__ == "__main__":
    unittest.main()
