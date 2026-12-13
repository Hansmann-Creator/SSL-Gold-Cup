/* Gold Cup Matchboard service worker: network first, offline fallback */
const C="gcmb-v102",CI="gcmb-img-1";/* CI: pictures/fonts survive app updates (2.30 – before, every update threw all portraits away, so they popped in late again) */
const CORE=["./","index.html","config.js","app.css","app.js","teaminfo.json","people.json","roster.json","results.json","pf.json","sched.json","brand/lockup.webp","brand/ssl.png","fonts/GeneralSans-Regular.woff2","fonts/GeneralSans-Medium.woff2","fonts/GeneralSans-Semibold.woff2","icons/icon-192.png","icons/icon-512.png?v=3","icons/splash-320.webp"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(CORE)).catch(()=>{}));self.skipWaiting()});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C&&x!==CI).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{const u=new URL(e.request.url);if(e.request.method!=="GET"||u.origin!==location.origin)return;
  /* videos: leave to the browser (range requests, never cached here) */
  if(/\.(mp4|m4v|webm)$/.test(u.pathname))return;
  const img=/\.(webp|png|woff2)$/.test(u.pathname);
  /* images: cached copy at once, refreshed in the background (stale-while-revalidate), so a replaced portrait shows up on the next visit */
  if(img){e.respondWith(caches.open(CI).then(c=>c.match(e.request).then(r=>{const f=fetch(e.request).then(n=>{if(n.ok)c.put(e.request,n.clone());return n}).catch(()=>r);if(r){e.waitUntil(f.catch(()=>{}));return r}return f})));return}
  /* 12 Dec: app.js / app.css with a content hash (?v=…, written by deploy.yml per file) never change under that URL – served from the cache at once,
     only a new hash goes to the network. Before, every start re-checked the 2 MB app.js over the network (up to 4 s on a slow marina line). */
  if(/\.(js|css)$/.test(u.pathname)&&u.searchParams.has("v")){const bare=e.request.url.split("?")[0];e.respondWith(caches.open(C).then(c=>c.match(e.request.url).then(r=>r||fetch(e.request.url,{credentials:"same-origin"}).then(n=>{if(n.ok){c.put(e.request.url,n.clone());c.put(bare,n.clone());c.keys().then(ks=>ks.forEach(k=>{try{const ku=new URL(k.url);if(ku.pathname==u.pathname&&ku.search&&k.url!==e.request.url)c.delete(k)}catch(_){}}))}return n}).catch(()=>c.match(bare).then(o=>o||Response.error())))));return}
  const key=e.request.url.split("?")[0],net=fetch(new Request(e.request.url,{cache:"no-cache",credentials:"same-origin"})).then(n=>{if(n.ok){const cp=n.clone();caches.open(C).then(c=>c.put(key,cp))}return n});
  const off=()=>caches.match(key).then(r=>r||(e.request.mode=="navigate"?caches.match("index.html"):undefined));
  /* app shell (page, js, css): on a slow marina network fall back to the cached copy after 4 s; the network answer still refreshes the cache */
  const shell=e.request.mode=="navigate"||/\.(js|css)$/.test(u.pathname);
  if(shell){e.respondWith(new Promise(res=>{let done=false;const t=setTimeout(()=>off().then(r=>{if(r&&!done){done=true;res(r)}}),e.request.mode=="navigate"?(u.searchParams.has("v")?15000:2500):4000);/* 12 Dec: an update reload (?v=<new version>) waits up to 15 s for the new page – after 2.5 s it got the cached OLD page, saw the new version again and looped */
    net.then(n=>{if(!done){done=true;clearTimeout(t);res(n)}}).catch(()=>off().then(r=>{if(!done){done=true;clearTimeout(t);res(r||Response.error())}}))}));e.waitUntil(net.catch(()=>{}));return}
  /* reference data (squads, profiles, team sites, store …): cached copy at once, refreshed in the background (2.30) */
  const p=u.pathname.replace(/^.*\/SSL-Gold-Cup\//,"").replace(/^\//,"");
  const live=/^(results|live|timing|flags|tracking|stamp|version|reports|news|itv|sotd|sched|hl|bonus|rt|art|artsum|photos|updates|wx)\.json$/.test(p)||/^(tk|trk|crs)\//.test(p);
  if(!live&&/\.json$/.test(p)){e.respondWith(caches.match(key).then(r=>{if(r){e.waitUntil(net.catch(()=>{}));return r}return net.catch(()=>Response.error())}));return}
  /* live data: network first, but after 3 s on a slow network the last copy (the app keeps polling anyway) */
  e.respondWith(new Promise(res=>{let done=false;const t=setTimeout(()=>off().then(r=>{if(r&&!done){done=true;res(r)}}),3000);
    net.then(n=>{if(!done){done=true;clearTimeout(t);res(n)}}).catch(()=>off().then(r=>{if(!done){done=true;clearTimeout(t);res(r||Response.error())}}))}))});
