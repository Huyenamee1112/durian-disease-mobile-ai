import os
import unittest
from unittest.mock import patch

import app as appmod
import rate_limit


class RateLimitTest(unittest.TestCase):
    def setUp(self):
        rate_limit.reset()

    def tearDown(self):
        rate_limit.reset()

    @patch.dict(os.environ, {"RATE_LIMIT_AGENT": "2/600"})
    def test_agent_is_limited_per_client(self):
        client = appmod.create_app().test_client()
        body = {"question": "Lá bị gì?", "diagnosis": {}, "history": []}
        with patch.object(appmod, "ask_agent", return_value={"answer": "ok"}):
            codes = [client.post("/api/agent", json=body).status_code for _ in range(3)]
        self.assertEqual(codes, [200, 200, 429])
        blocked = client.post("/api/agent", json=body)
        self.assertEqual(blocked.json["code"], "rate_limited")
        self.assertIn("Retry-After", blocked.headers)

    @patch.dict(os.environ, {"RATE_LIMIT_AGENT": "1/600"})
    def test_get_and_health_are_not_limited(self):
        client = appmod.create_app().test_client()
        for _ in range(5):
            self.assertEqual(client.get("/api/health").status_code, 200)


if __name__ == "__main__":
    unittest.main()
