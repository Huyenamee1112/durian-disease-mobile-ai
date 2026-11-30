from __future__ import annotations

import os
from io import BytesIO
from typing import Any
from uuid import uuid4, UUID
from itsdangerous import URLSafeTimedSerializer, BadData
from werkzeug.middleware.proxy_fix import ProxyFix
from shared_audio import publish_audio, retrieve_audio

from flask import Flask, jsonify, render_template, request, send_file, url_for, redirect, session, g
from PIL import Image, UnidentifiedImageError

from agent_service import ask_agent
from care_service import CATALOG as CARE_CATALOG, care_response
from history_service import save_history
from image_quality import inspect_image
from leaf_filter import check_leaf, LeafFilterUnavailable
from model_runtime import registry
from rate_limit import retry_after
from pathlib import Path

from tts_service import TTSUnavailable, available as tts_available, audio_path, synthesize


ALLOWED_FORMATS = {"JPEG", "PNG", "WEBP", "HEIC", "HEIF"}


def create_app(*, model_registry: Any = registry) -> Flask:
    instance_path = os.environ.get("APP_INSTANCE_PATH") or ("/tmp/durian-instance" if os.environ.get("VERCEL") else None)
    if os.environ.get("VERCEL") and not os.environ.get("FLASK_SECRET_KEY"):
        raise RuntimeError("FLASK_SECRET_KEY must be set on Vercel (shared by every serverless instance)")
    app = Flask(__name__, **({"instance_path": str(Path(instance_path).resolve())} if instance_path else {}))
    if os.environ.get("TRUST_PROXY") == "1":
        app.wsgi_app = ProxyFix(app.wsgi_app, x_for=0, x_proto=1, x_host=0, x_port=0, x_prefix=0)
    app.config["SESSION_COOKIE_SECURE"] = os.environ.get("SESSION_COOKIE_SECURE") == "1"
    secret = os.environ.get("FLASK_SECRET_KEY")
    if not secret:
        secret_path = Path(app.instance_path) / "session_secret.key"
        secret_path.parent.mkdir(parents=True, exist_ok=True)
        try:
            with secret_path.open("xb") as secret_file:
                secret_path.chmod(0o600)
                secret_file.write(os.urandom(32))
        except FileExistsError:
            pass
        secret = secret_path.read_bytes()
        if len(secret) < 32:
            raise RuntimeError("Session secret file is invalid")
    app.secret_key = secret
    app.config["SESSION_COOKIE_HTTPONLY"] = True
    app.config["SESSION_COOKIE_SAMESITE"] = "Lax"
    app.config["TEMPLATES_AUTO_RELOAD"] = True
    app.config["MAX_CONTENT_LENGTH"] = 12 * 1024 * 1024
    app.config["MODEL_REGISTRY"] = model_registry
    app.config["TTS_CACHE_DIR"] = Path(app.instance_path) / "tts_audio"

    visitor_signer = URLSafeTimedSerializer(app.secret_key, salt="durian-visitor-v1")

    rate_limited_paths = {"/api/predict": "predict", "/api/agent": "agent", "/api/tts": "tts"}

    @app.before_request
    def limit_requests():
        name = rate_limited_paths.get(request.path)
        if request.method != "POST" or not name or app.config.get("TESTING"):
            return None
        wait = retry_after(name)
        if wait is None:
            return None
        minutes = max(1, round(wait / 60))
        response = jsonify(ok=False, code="rate_limited",
                           message=f"Bạn đã gửi quá nhiều yêu cầu. Vui lòng thử lại sau khoảng {minutes} phút.")
        response.status_code = 429
        response.headers["Retry-After"] = str(wait)
        return response

    @app.before_request
    def identify_visitor():
        if request.path not in {"/", "/app", "/api/predict"}:
            return
        token = request.cookies.get("durian_visitor", "")
        try:
            visitor_id = str(UUID(visitor_signer.loads(token, max_age=365 * 86400)))
            g.new_visitor = False
        except (BadData, ValueError, TypeError, AttributeError):
            visitor_id = str(uuid4())
            g.new_visitor = True
        g.visitor_id = visitor_id
        if session.get("visitor_id") != visitor_id or not session.get("usage_session_id"):
            session["visitor_id"] = visitor_id
            session["usage_session_id"] = str(uuid4())

    @app.after_request
    def remember_visitor(response):
        if getattr(g, "new_visitor", False):
            response.set_cookie("durian_visitor", visitor_signer.dumps(g.visitor_id),
                                max_age=365 * 86400, httponly=True,
                                secure=request.is_secure, samesite="Lax")
        return response

    @app.route("/", methods=["GET", "POST"])
    def welcome():
        error = None
        name = session.get("user_name", "")
        if request.method == "POST":
            name = " ".join(request.form.get("user_name", "").split())
            if not name or len(name) > 100:
                error = "Bạn nhập tên hoặc biệt danh từ 1 đến 100 ký tự nhé."
            else:
                session["user_name"] = name
                session["usage_session_id"] = str(uuid4())
                return redirect(url_for("index"))
        response = app.make_response(render_template("welcome.html", name=name, error=error))
        response.headers["Cache-Control"] = "no-store"
        return response, 400 if error else 200

    @app.get("/app")
    def index():
        if not session.get("user_name"):
            return redirect(url_for("welcome"))
        default_backend = os.environ.get("MODEL_BACKEND", "dinov2")
        response = app.make_response(render_template(
            "index.html",
            default_backend=default_backend,
            available_backends=model_registry.available_backends(),
            tts_config={"available": tts_available(), "provider": "gtts"},
            care_catalog=CARE_CATALOG,
        ))
        response.headers["Cache-Control"] = "no-cache"
        return response

    @app.get("/api/health")
    def health():
        return jsonify(
            ok=True,
            available_models=model_registry.available_backends(),
            default_model=os.environ.get("MODEL_BACKEND", "dinov2"),
        )

    @app.get("/privacy")
    def privacy():
        response = app.make_response(render_template("privacy.html"))
        response.headers["Cache-Control"] = "public, max-age=3600"
        return response

    @app.post("/api/predict")
    def predict():
        upload = request.files.get("image")
        if upload is None or not upload.filename:
            return jsonify(ok=False, message="Vui lòng chụp hoặc chọn một ảnh lá."), 400
        user_name = session.get("user_name") or " ".join(request.form.get("user_name", "").split())
        if len(user_name) > 100:
            return jsonify(ok=False, message="Tên người dùng tối đa 100 ký tự."), 400
        backend = request.form.get("model") or os.environ.get("MODEL_BACKEND", "dinov2")
        try:
            image_bytes = upload.read()
            image = Image.open(BytesIO(image_bytes))
            image.load()
            if image.format and image.format.upper() not in ALLOWED_FORMATS:
                return jsonify(ok=False, message="Định dạng ảnh chưa được hỗ trợ."), 400
            quality = inspect_image(image_bytes)
            if not quality.acceptable:
                return jsonify(ok=False, code="unsuitable_image", message=quality.message), 422
            try:
                leaf_accepted = check_leaf(image)
            except LeafFilterUnavailable:
                return jsonify(ok=False, message="Bộ lọc ảnh chưa sẵn sàng. Vui lòng thử lại sau."), 503
            if leaf_accepted is False:
                return jsonify(ok=False, message="Chưa nhận thấy ảnh lá phù hợp. Vui lòng chọn hoặc chụp lại ảnh lá sầu riêng."), 422
            result = model_registry.predict(image, backend)
        except UnidentifiedImageError:
            return jsonify(ok=False, message="Tệp đã chọn không phải ảnh hợp lệ."), 400
        except (OSError, RuntimeError, ValueError) as error:
            app.logger.exception("Prediction failed")
            return jsonify(ok=False, message=f"Không thể nhận diện ảnh: {error}"), 500
        result.update(care_response(result.get("label"), result.get("uncertain", False)))
        result["user_name"] = user_name
        result["visitor_id"] = g.visitor_id
        result["usage_session_id"] = session["usage_session_id"]
        result["history_saved"] = save_history(
            result,
            image_bytes=image_bytes,
            content_type=upload.mimetype or "image/jpeg",
        )
        return jsonify(ok=True, result=result)

    @app.post("/api/agent")
    def agent():
        payload = request.get_json(silent=True) or {}
        if not isinstance(payload, dict):
            return jsonify(ok=False, message="Yêu cầu không hợp lệ."), 400
        question = str(payload.get("question", "")).strip()
        diagnosis = payload.get("diagnosis") or {}
        if not isinstance(diagnosis, dict) or not isinstance(payload.get("history", []), list):
            return jsonify(ok=False, message="Ngữ cảnh không hợp lệ."), 400
        if len(question) > 2000 or len(payload.get("history", [])) > 20:
            return jsonify(ok=False, message="Hội thoại quá dài. Hãy tạo cuộc trò chuyện mới."), 400
        if not question:
            return jsonify(ok=False, message="Vui lòng nhập câu hỏi."), 400
        return jsonify(ok=True, **ask_agent(question, diagnosis, payload.get("history", [])))

    @app.post("/api/tts")
    def tts():
        payload = request.get_json(silent=True)
        if not isinstance(payload, dict):
            return jsonify(ok=False, message="Nội dung yêu cầu không hợp lệ."), 400
        try:
            token, cached = synthesize(payload.get("text"), app.config["TTS_CACHE_DIR"])
            publish_audio(token, app.config["TTS_CACHE_DIR"])
        except ValueError as error:
            return jsonify(ok=False, message=str(error)), 400
        except TTSUnavailable as error:
            return jsonify(ok=False, message=str(error)), 503
        response = jsonify(ok=True, audio_url=url_for("tts_audio", token=token), cached=cached, provider="gtts")
        response.headers["Cache-Control"] = "no-store"
        return response

    @app.get("/api/tts/audio/<token>.mp3")
    def tts_audio(token):
        try:
            path = audio_path(token, app.config["TTS_CACHE_DIR"])
            if path is None:
                path = retrieve_audio(token, app.config["TTS_CACHE_DIR"])
        except TTSUnavailable as error:
            return jsonify(ok=False, message=str(error)), 503
        if path is None:
            return jsonify(ok=False, message="Âm thanh không còn trong bộ nhớ đệm. Hãy nhấn Nghe để tạo lại."), 404
        response = send_file(path, mimetype="audio/mpeg", conditional=True, max_age=86400)
        response.headers["Cache-Control"] = "private, max-age=86400"
        response.headers["X-Content-Type-Options"] = "nosniff"
        return response

    @app.errorhandler(413)
    def too_large(_error):
        return jsonify(ok=False, message="Ảnh vượt quá dung lượng 12 MB."), 413

    return app


app = create_app()


if __name__ == "__main__":
    debug = os.environ.get("FLASK_DEBUG", "0") == "1"
    app.run(host="0.0.0.0", port=int(os.environ.get("PORT", "5001")), debug=debug)
