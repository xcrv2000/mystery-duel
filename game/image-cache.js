// Cache Storage survives page reloads and browser restarts. Unsupported or
// restricted browsers keep using the server's normal HTTP image cache.
(() => {
  try {
    if (!window.isSecureContext || !('serviceWorker' in navigator)) return;
    const worker = new URL('../image-cache-worker.js', document.currentScript.src);
    navigator.serviceWorker.register(worker, {updateViaCache: 'none'}).catch(() => {});
  } catch {}
})();
