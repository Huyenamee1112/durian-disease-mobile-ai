from __future__ import annotations

import unittest
from unittest.mock import patch
from io import BytesIO

from PIL import Image

from app import create_app


class FakeRegistry:
    def available_backends(self):
        return ["mobilenetv2"]

    def predict(self, _image, backend):
        return {
            "label": "Leaf_Healthy",
            "disease_name": "Lá khỏe",
            "confidence": 0.91,
            "uncertain": False,
            "summary": "Lá khỏe",
            "guidance": "Tiếp tục theo dõi.",
            "probabilities": [],
            "model": "MobileNetV2",
            "backend": backend,
            "device": "cpu",
        }


def image_bytes():
    buffer = BytesIO()
    Image.new("RGB", (32, 24), "green").save(buffer, "JPEG")
    buffer.seek(0)
    return buffer


class RecognitionAppTest(unittest.TestCase):
    def setUp(self):
        from image_quality import ImageQualityResult
        quality = patch("app.inspect_image", return_value=ImageQualityResult(True, "OK"))
        quality.start(); self.addCleanup(quality.stop)
        history = patch("app.save_history", return_value=False)
        history.start(); self.addCleanup(history.stop)
        self.client = create_app(model_registry=FakeRegistry()).test_client()

    def test_home_and_health(self):
        self.assertEqual(self.client.get("/").status_code, 200)
        self.assertEqual(
            self.client.get("/api/health").get_json()["available_models"],
            ["mobilenetv2"],
        )

    def test_predict_requires_image(self):
        self.assertEqual(self.client.post("/api/predict").status_code, 400)

    def test_local_filter_rejects_before_classification(self):
        with patch("app.check_leaf", return_value=False), patch.object(FakeRegistry, "predict") as predict, patch("app.save_history") as save:
            response = self.client.post("/api/predict", data={"image": (image_bytes(), "object.jpg")}, content_type="multipart/form-data")
            self.assertEqual(response.status_code, 422)
            predict.assert_not_called(); save.assert_not_called()

    def test_configured_filter_failure_does_not_bypass(self):
        from leaf_filter import LeafFilterUnavailable
        with patch("app.check_leaf", side_effect=LeafFilterUnavailable), patch.object(FakeRegistry, "predict") as predict:
            response = self.client.post("/api/predict", data={"image": (image_bytes(), "leaf.jpg")}, content_type="multipart/form-data")
            self.assertEqual(response.status_code, 503)
            predict.assert_not_called()

    def test_collection_rules_reject_before_model_history_or_agent(self):
        from image_quality import ImageQualityResult, inspect_image
        with patch("app.inspect_image", wraps=inspect_image), patch.object(FakeRegistry, "predict") as predict, patch("app.save_history") as save, patch("app.ask_agent") as agent:
            response = self.client.post("/api/predict", data={"image": (image_bytes(), "small.jpg")}, content_type="multipart/form-data")
            self.assertEqual(response.status_code, 422)
            self.assertEqual(response.get_json()["code"], "unsuitable_image")
            predict.assert_not_called(); save.assert_not_called(); agent.assert_not_called()

    def test_names_do_not_identify_visitors_and_each_entry_starts_session(self):
        app = create_app(model_registry=FakeRegistry())
        first, other = app.test_client(), app.test_client()
        first.post("/", data={"user_name": "Huyền"})
        def predict(client):
            return client.post("/api/predict", data={"image": (image_bytes(), "leaf.jpg")}, content_type="multipart/form-data").get_json()["result"]
        a, b = predict(first), predict(first)
        self.assertEqual(a["visitor_id"], b["visitor_id"])
        self.assertEqual(a["usage_session_id"], b["usage_session_id"])
        first.post("/", data={"user_name": "Vương"})
        c = predict(first)
        self.assertEqual(a["visitor_id"], c["visitor_id"])
        self.assertNotEqual(a["usage_session_id"], c["usage_session_id"])
        other.post("/", data={"user_name": "Huyền"})
        d = predict(other)
        self.assertNotEqual(a["visitor_id"], d["visitor_id"])
        self.assertNotEqual(a["usage_session_id"], d["usage_session_id"])
        with first.session_transaction() as sess:
            sess.clear()
        e = predict(first)
        self.assertEqual(a["visitor_id"], e["visitor_id"])
        self.assertNotEqual(c["usage_session_id"], e["usage_session_id"])

    def test_predict_image(self):
        response = self.client.post(
            "/api/predict",
            data={"image": (image_bytes(), "leaf.jpg"), "model": "mobilenetv2"},
            content_type="multipart/form-data",
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.get_json()["result"]["label"], "Leaf_Healthy")


if __name__ == "__main__":
    unittest.main()
