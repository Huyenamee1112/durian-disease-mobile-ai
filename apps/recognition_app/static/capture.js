/* Camera overlay is visual only; original pixels are captured without the guide. */
(() => {
  const get = id => document.getElementById(id);
  let stream = null, generation = 0;
  function close() {
    generation++;
    stream?.getTracks().forEach(track => track.stop()); stream = null;
    get('capture-video').srcObject = null;
    get('capture-panel').classList.add('hidden');
  }
  async function open(fallback) {
    close();
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      fallback(); return;
    }
    const token = generation;
    get('capture-panel').classList.remove('hidden');
    get('capture-shutter').disabled = true;
    get('capture-status').textContent = 'Đang mở camera…';
    try {
      const incoming = await navigator.mediaDevices.getUserMedia({video: {facingMode: {ideal: 'environment'}, width: {ideal: 1920}, height: {ideal: 1080}}, audio: false});
      if (token !== generation) { incoming.getTracks().forEach(track => track.stop()); return; }
      stream = incoming;
      const video = get('capture-video'); video.srcObject = stream;
      await video.play();
      if (token !== generation) return;
      get('capture-shutter').disabled = false;
      get('capture-status').textContent = 'Đặt trọn một lá trong khung, chụp thẳng mặt lá và giữ máy ổn định.';
    } catch (_) {
      if (token !== generation) return;
      close(); fallback();
    }
  }
  get('capture-close').onclick = close;
  get('capture-shutter').onclick = () => {
    const video = get('capture-video');
    if (!video.videoWidth || !video.videoHeight) return;
    const token = generation;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth; canvas.height = video.videoHeight;
    canvas.getContext('2d').drawImage(video, 0, 0);
    get('capture-shutter').disabled = true;
    canvas.toBlob(blob => {
      if (token !== generation) return;
      if (!blob) { get('capture-status').textContent = 'Chưa chụp được ảnh. Hãy thử lại.'; get('capture-shutter').disabled = false; return; }
      close(); window.selectImage(new File([blob], 'la-sau-rieng.jpg', {type: 'image/jpeg'}));
    }, 'image/jpeg', 0.95);
  };
  get('capture-direction').onclick = () => get('capture-frame').classList.toggle('landscape');
  document.addEventListener('visibilitychange', () => { if (document.hidden) close(); });
  window.addEventListener('pagehide', close);
  window.CaptureGuide = {open, close};
})();
