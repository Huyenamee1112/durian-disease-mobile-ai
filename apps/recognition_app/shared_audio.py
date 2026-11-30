"""Optional private GCS MP3 cache for requests served by different Cloud Run instances."""
import os
import re
import tempfile
from datetime import datetime, timezone
from pathlib import Path
from tts_service import audio_path, CACHE_TTL, TTSUnavailable


def _bucket():
    from google.cloud import storage
    return storage.Client().bucket(os.environ['TTS_GCS_BUCKET'])


def publish_audio(token, cache_dir):
    if not os.getenv('TTS_GCS_BUCKET'):
        return
    path=audio_path(token, cache_dir)
    if path is None:
        raise TTSUnavailable('Âm thanh chưa sẵn sàng. Hãy nhấn Nghe để thử lại.')
    try:
        blob=_bucket().blob(f'tts/{token}.mp3')
        blob.cache_control='private, max-age=86400'
        blob.upload_from_filename(str(path),content_type='audio/mpeg',timeout=15)
    except Exception as error:
        raise TTSUnavailable('Chưa lưu được âm thanh. Hãy thử lại sau.') from error


def retrieve_audio(token, cache_dir):
    if not os.getenv('TTS_GCS_BUCKET') or not re.fullmatch('[a-f0-9]{64}', token):
        return None
    temp=None
    try:
        blob=_bucket().blob(f'tts/{token}.mp3')
        try:
            blob.reload(timeout=10)
        except Exception as error:
            if getattr(error, "code", None) == 404:
                return None
            raise
        if (not blob.updated or (datetime.now(timezone.utc)-blob.updated).total_seconds()>CACHE_TTL
                or not blob.size or blob.size>8*1024*1024):
            return None
        cache_dir=Path(cache_dir);cache_dir.mkdir(parents=True,exist_ok=True)
        with tempfile.NamedTemporaryFile(dir=cache_dir,suffix='.tmp',delete=False) as output:
            temp=Path(output.name)
        blob.download_to_filename(str(temp),timeout=15)
        if not temp.stat().st_size or temp.stat().st_size>8*1024*1024:
            raise ValueError('Invalid audio size')
        # Match original object time; downloading must not extend its lifetime.
        stamp=blob.updated.timestamp();os.utime(temp,(stamp,stamp))
        dest=cache_dir/f'{token}.mp3';os.replace(temp,dest)
        return dest
    except Exception as error:
        raise TTSUnavailable('Chưa tải được âm thanh. Hãy nhấn Nghe để thử lại.') from error
    finally:
        if temp is not None:temp.unlink(missing_ok=True)
