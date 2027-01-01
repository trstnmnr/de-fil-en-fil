const dedicated='https://trstnmnr.github.io/de-fil-en-fil/';
if(!['localhost','127.0.0.1','[::1]'].includes(self.location.hostname)&&self.registration.scope!==dedicated)throw Error('Adresse inattendue');
const scope=self.registration.scope,prefix='dff-offline-'+scope+'#',version=prefix+'d044a42b9ced';
const assets=['./index.html','./icon-180.png','./icon-192.png','./icon-512.png','./app.webmanifest'];
const integrity={"./icon-180.png": "c9fc245b56e317bb218cf9e4bf357e38e5fa3c37ed7427f08690ff81de7d2d42", "./app.webmanifest": "6ea484b1f708c9c93bdefd3a33eea72c73914a99ee7670ce0de9ebb8f7063e40", "./icon-192.png": "017fd41aace740bed10f6a0494add4860cc3d6da68d2120b0fde4a251852f6ea", "./index.html": "14c820b839490e23eb9d84c0dfdfc0445a887b52ec5a8801cb616df4b57cb0d3", "./icon-512.png": "ef3eb00a1f92b7d2d60fe098cbec92e0060fe34519f47e147cd0692695f9ae74"};
const url=path=>new URL(path,scope).href;
// Le document hors ligne doit reproduire exactement la livraison vérifiée par son empreinte.
// Certains serveurs ajoutent des éléments autour du document. Ne mettre en cache
// que les trois fragments du lecteur si la reconstitution redonne les octets attendus.
const empreinte=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),n=>n.toString(16).padStart(2,'0')).join('');
function documentLocal(html){
 function part(a,b){
  const first=html.indexOf(a),last=html.indexOf(b,first);
  if(first<0||last<first||html.lastIndexOf(a)!==first||html.lastIndexOf(b)!==last)throw Error('Document inattendu');
  return html.substring(first,last+b.length)
 }
 return '<!doctype html>\n<html lang="fr"><head>'+part('<!--fil-entete-->','<!--fil-fin-entete-->')+'</head>\n<body>'+part('<!--fil-lecteur-->','<!--fil-fin-lecteur-->')+'</body>'+part('<!--\nDM Sans','<!--fil-licence-->')+'</html>\n'
}
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const entries=await Promise.all(assets.map(async path=>{
  const r=await fetch(path==='./index.html'?scope:url(path),{cache:'reload',credentials:'same-origin',redirect:'error'});
  const type=(r.headers.get('Content-Type')||'').split(';')[0].trim();
  if(!r.ok||!(path.endsWith('.html')?type==='text/html':path.endsWith('.png')?type==='image/png':['application/manifest+json','application/json','application/octet-stream','text/plain'].includes(type)))throw Error('Ressource invalide');
  if(await empreinte(await r.clone().arrayBuffer())!==integrity[path]){
   if(path!=='./index.html')throw Error('Ressource différente');
   const bytes=new TextEncoder().encode(documentLocal(await r.text()));
   if(await empreinte(bytes)!==integrity[path])throw Error('Version incomplète');
   return [url(path),new Response(bytes,{headers:{'Content-Type':'text/html; charset=utf-8','Referrer-Policy':'no-referrer'}})]
  }
  return [url(path),r]
 }));
 const c=await caches.open(version);
 for(const [path,r] of entries)await c.put(path,r);
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==version)await caches.delete(key);
 await self.clients.claim()
})()));
self.addEventListener('fetch',event=>{
 const req=event.request,u=new URL(req.url);
 if(req.method!=='GET'||u.origin!==location.origin||!req.url.startsWith(scope))return;
 const match=assets.find(a=>new URL(a,scope).pathname===u.pathname);
 if(!match&&u.pathname!==new URL(scope).pathname)return;
 event.respondWith(caches.open(version).then(c=>c.match(url(match||'./index.html'))).then(r=>r||fetch(req)))
});

// Seule la fenêtre Fil qui demande la bascule sera rechargée, par le lecteur.
self.addEventListener('message',event=>{
 const source=event.source,port=event.ports[0];
 if(!port||!source||source.type!=='window'||!['top-level','none'].includes(source.frameType)||
    ![scope,url('./index.html')].includes(source.url.split(/[?#]/)[0])||event.origin!==self.location.origin)return;
 if(event.data==='fil-version'){
  port.postMessage({rev:version.slice(prefix.length),release:'V3.4.1'});return
 }
 if(event.data?.apply!==version.slice(prefix.length))return;
 event.waitUntil((async()=>{
  try{
   const clients=await self.clients.matchAll({type:'window',includeUncontrolled:true});
   if(clients.some(c=>c.id!==source.id&&c.url.startsWith(scope))){port.postMessage('windows');return}
   if(!await caches.has(version))throw Error();
   const c=await caches.open(version);
   await Promise.all(assets.map(async path=>{
    const r=await c.match(url(path));
    if(!r?.ok||await empreinte(await r.arrayBuffer())!==integrity[path])throw Error()
   }));
   port.postMessage('ready');if(self.registration.waiting)await self.skipWaiting()
  }catch{port.postMessage('incomplete')}
 })())
});
