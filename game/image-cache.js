// Cache Storage survives page reloads and browser restarts. Unsupported or
// restricted browsers keep using the server's normal HTTP image cache.
(() => {
  try {
    if (!window.isSecureContext || !('serviceWorker' in navigator)) return;
    const worker = new URL('../image-cache-worker.js', document.currentScript.src);
    navigator.serviceWorker.addEventListener('controllerchange',()=>{
      const warm=async()=>{
        const sources=new Set();
        for(const node of document.querySelectorAll('img[src],svg image[href]'))sources.add(node.getAttribute('src')||node.getAttribute('href'));
        for(const node of document.querySelectorAll('.gx-avatar')){
          for(const match of getComputedStyle(node).backgroundImage.matchAll(/url\(["']?([^"')]+)["']?\)/g))sources.add(match[1]);
        }
        const urls=[...sources].map(source=>new URL(source,location.href)).filter(url=>url.origin===location.origin&&/\/visual\/assets\//.test(url.pathname));
        for(let i=0;i<urls.length;i+=2)await Promise.all(urls.slice(i,i+2).map(url=>fetch(url,{cache:'default'}).then(response=>response.body?.cancel()).catch(()=>{})));
      };
      if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',warm,{once:true});
      else warm();
    });
    navigator.serviceWorker.register(worker, {updateViaCache: 'none'}).catch(() => {});
  } catch {}
})();
