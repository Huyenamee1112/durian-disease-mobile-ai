import os
import tempfile
import unittest
from datetime import datetime, timezone, timedelta
from pathlib import Path
from unittest.mock import MagicMock, patch
from tts_service import TTSUnavailable
import shared_audio

class SharedAudioTest(unittest.TestCase):
    def test_no_bucket_has_no_cloud_dependency(self):
        with patch.dict(os.environ, {'TTS_GCS_BUCKET':''}), patch.object(shared_audio,'_bucket') as bucket:
            self.assertIsNone(shared_audio.retrieve_audio('a'*64,Path('/unused')))
            shared_audio.publish_audio('a'*64,Path('/unused'))
            bucket.assert_not_called()

    def test_publish_failure_is_sanitized(self):
        with tempfile.TemporaryDirectory() as directory, patch.dict(os.environ,{'TTS_GCS_BUCKET':'private-bucket'}):
            p=Path(directory)/('a'*64+'.mp3');p.write_bytes(b'ID3-test')
            with patch.object(shared_audio,'_bucket',side_effect=RuntimeError('secret private details')):
                with self.assertRaises(TTSUnavailable) as error:shared_audio.publish_audio('a'*64,Path(directory))
            self.assertNotIn('private details',str(error.exception))

    def test_other_instance_restores_original_ttl_and_rejects_expired(self):
        with tempfile.TemporaryDirectory() as directory, patch.dict(os.environ,{'TTS_GCS_BUCKET':'private-bucket'}):
            blob=MagicMock();blob.size=8;blob.updated=datetime.now(timezone.utc)-timedelta(days=1)
            blob.download_to_filename.side_effect=lambda path,**kw:Path(path).write_bytes(b'ID3-test')
            bucket=MagicMock();bucket.blob.return_value=blob
            with patch.object(shared_audio,'_bucket',return_value=bucket):
                path=shared_audio.retrieve_audio('a'*64,Path(directory))
                self.assertEqual(path.read_bytes(),b'ID3-test')
                self.assertAlmostEqual(path.stat().st_mtime,blob.updated.timestamp(),places=1)
                blob.updated=datetime.now(timezone.utc)-timedelta(days=8)
                self.assertIsNone(shared_audio.retrieve_audio('b'*64,Path(directory)))
                self.assertIsNone(shared_audio.retrieve_audio('../invalid',Path(directory)))

if __name__=='__main__':unittest.main()
