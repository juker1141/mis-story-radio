const shell='mis-radio-ui-0904f1784e9e419b'
const audioCache='mis-radio-audio-v1'
const url=p=>new URL(p,self.registration.scope).href
const assets=['index.html','style.css','vue.js','library.js','app.js','pwa.js','manifest.webmanifest','boba-180.png','boba-192.png','boba-512.png']
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(shell).then(cache=>cache.addAll(assets.map(p=>new Request(url(p),{cache:'reload'})))))
})
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const name of await caches.keys())if(name.startsWith('mis-radio-ui-')&&name!==shell)await caches.delete(name)
  await self.clients.claim()
})()))
self.addEventListener('message',event=>{
  if(event.data==='activate')event.waitUntil(self.skipWaiting())
})
async function play(request){
  const cached=await caches.match(request.url,{cacheName:audioCache})
  if(!cached)return fetch(request)
  const range=request.headers.get('range')
  if(!range)return cached
  // Safari probes the first bytes, then requests the selected part of the file.
  const blob=await cached.blob()
  const n=blob.size
  const match=/^bytes=(\d*)-(\d*)$/i.exec(range)
  const start=match&&match[1]?Number(match[1]):Math.max(0,n-Number(match?.[2]))
  const end=match?.[1]&&match[2]?Math.min(n-1,Number(match[2])):n-1
  if(!match||start>end||start>=n)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+n}})
  return new Response(blob.slice(start,end+1),{status:206,headers:{
    'Content-Type':'audio/mpeg','Accept-Ranges':'bytes',
    'Content-Range':'bytes '+start+'-'+end+'/'+n,'Content-Length':String(end-start+1)
  }})
}
self.addEventListener('fetch',event=>{
  const r=event.request
  if(r.method!=='GET'||!r.url.startsWith(self.registration.scope))return
  const path=r.url.slice(self.registration.scope.length).split('?')[0]||'index.html'
  if(assets.includes(path))event.respondWith(caches.match(url(path),{cacheName:shell}).then(hit=>hit||fetch(r)))
  else if(path.startsWith('audio/')&&r.cache!=='reload')event.respondWith(play(r))
})
