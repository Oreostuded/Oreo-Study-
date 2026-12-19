/* Oreo Study — service worker (v100)
   الهدف: يخلي التطبيق قابل للتثبيت في Chrome، ويفتح من غير نت.
   كل حاجة هنا best-effort: أي فشل بيتجاهل والتطبيق بيكمل عادي. */
var CACHE = 'oreo-study-shell-v100';

self.addEventListener('install', function(e){
  try{ self.skipWaiting(); }catch(err){}
});

self.addEventListener('activate', function(e){
  e.waitUntil((async function(){
    try{
      var keys = await caches.keys();
      for(var i = 0; i < keys.length; i++){
        if(keys[i] !== CACHE){ try{ await caches.delete(keys[i]); }catch(err){} }
      }
    }catch(err){}
    try{ await self.clients.claim(); }catch(err){}
  })());
});

/* الصفحة بتبعت مسارها بعد التحميل عشان يتحفظ كـ offline shell */
self.addEventListener('message', function(e){
  var d = e.data || {};
  if(!d || d.type !== 'cache-page' || !d.url) return;
  e.waitUntil((async function(){
    try{
      var c = await caches.open(CACHE);
      await c.add(new Request(d.url, { cache: 'reload' }));
    }catch(err){}
  })());
});

self.addEventListener('fetch', function(e){
  var req = e.request;
  if(!req || req.method !== 'GET') return;
  var url;
  try{ url = new URL(req.url); }catch(err){ return; }
  if(url.origin !== self.location.origin) return;   /* Firebase والخطوط بره التطبيق */

  /* فتح الصفحة: الشبكة الأول، والكاش لو مفيش نت */
  if(req.mode === 'navigate'){
    e.respondWith((async function(){
      try{
        var fresh = await fetch(req);
        try{ var c = await caches.open(CACHE); c.put(req, fresh.clone()); }catch(err){}
        return fresh;
      }catch(err){
        try{
          var hit = await caches.match(req, { ignoreSearch: true });
          if(hit) return hit;
        }catch(e2){}
        try{
          var all = await caches.open(CACHE);
          var keys = await all.keys();
          for(var i = 0; i < keys.length; i++){
            var r = await all.match(keys[i]);
            if(r) return r;
          }
        }catch(e3){}
        return new Response('<!doctype html><meta charset="utf-8"><title>Oreo Study</title><body style="background:#140a26;color:#f3eeff;font-family:sans-serif;text-align:center;padding:40px 18px;direction:rtl"><h2>مفيش نت دلوقتي</h2><p>افتح التطبيق تاني لما الشبكة ترجع.</p></body>',
          { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
      }
    })());
    return;
  }

  /* باقي الملفات: الكاش الأول */
  e.respondWith((async function(){
    try{
      var hit = await caches.match(req);
      if(hit) return hit;
    }catch(err){}
    try{
      var res = await fetch(req);
      try{
        if(res && res.ok && (res.type === 'basic' || res.type === 'default')){
          var c = await caches.open(CACHE);
          c.put(req, res.clone()).catch(function(){});
        }
      }catch(err){}
      return res;
    }catch(err){
      return new Response('', { status: 504, statusText: 'offline' });
    }
  })());
});
