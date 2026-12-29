const base = self.registration.scope;
const prefix = 'filum-shell:' + base + ':';
const version = prefix + '6.0.10-beta1';
const home = new URL('index.html', base).href;
const assets = ['manifest.webmanifest','filum-180.png','filum-192.png','filum-512.png']
  .map(file => new URL(file, base).href);

async function loadHome() {
  const response = await fetch(home, {cache:'no-store', redirect:'error', signal:AbortSignal.timeout(8000)});
  if (!response.ok || !response.headers.get('content-type')?.includes('text/html'))
    throw Error('Site unavailable');
  const html = await response.clone().text();
  if (!html.includes('<title>FILUM') || !html.trimEnd().endsWith('</html>')) throw Error('Incomplete page');
  return response;
}
self.addEventListener('install', event => event.waitUntil((async () => {
  const cache = await caches.open(version);
  await cache.addAll(assets.map(url => new Request(url,{cache:'reload'})));
  await cache.put(home,await loadHome());
})()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const key of await caches.keys())
    if (key.startsWith(prefix) && key !== version) await caches.delete(key);
  await self.clients.claim();
})()));
async function openApp() {
  const cache = await caches.open(version);
  try {
    const response = await loadHome();
    try { await cache.put(home,response.clone()); } catch {}
    return response;
  } catch {
    return (await cache.match(home)) || Response.error();
  }
}
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  url.search = url.hash = '';
  if (request.mode === 'navigate' && (url.href === base || url.href === home))
    event.respondWith(openApp());
  else if (assets.includes(request.url))
    event.respondWith(caches.open(version).then(async cache => (await cache.match(request)) || fetch(request)));
});
