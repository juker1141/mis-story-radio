const radioCache='mis-radio-audio-v1'
let registration
const radioFeatures={
 data:()=>({available:false,offline:!navigator.onLine,saved:[],busy:0,notice:'',updateReady:false,updating:false}),
 computed:{
   countSaved(){return this.list.filter(e=>this.saved.includes(e.audio)).length},
   complete(){return this.countSaved===this.list.length},
   mb(){return Math.ceil(this.list.reduce((s,e)=>s+e.dur*16000,0)/1048576)}
 },
 methods:{
   async refreshFiles(){
     const keys=await (await caches.open(radioCache)).keys()
     const urls=new Set(keys.map(r=>r.url))
     this.saved=book.filter(e=>urls.has(new URL(e.audio,location.href).href)).map(e=>e.audio)
   },
   async download(){
     if(this.busy)return
     const group=this.list,chapter=this.chapter
     this.busy=chapter;this.notice=''
     try{
       const cache=await caches.open(radioCache)
       await this.refreshFiles()
       for(const e of group){
         if(this.saved.includes(e.audio))continue
         const response=await fetch(e.audio,{cache:'reload'})
         if(response.status!==200)throw Error()
         const bytes=await response.arrayBuffer()
         const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('')
         if(!hash.startsWith(new URL(e.audio,location.href).searchParams.get('v')))throw Error()
         await cache.put(e.audio,new Response(bytes,{headers:{'Content-Type':'audio/mpeg','Content-Length':String(bytes.byteLength),'Accept-Ranges':'bytes'}}))
         this.saved.push(e.audio)
       }
     }catch(err){
       this.notice=err.name==='QuotaExceededError'?'儲存空間不足，請先移除部分下載。':'第 '+chapter+' 章下載中斷，已保留完成的集數。連線後可繼續下載。'
     }finally{this.busy=0}
   },
   async removeChapter(){
     if(this.busy||!confirm('移除此裝置第 '+this.chapter+' 章的離線音檔？播放進度會保留。'))return
     const group=this.list
     this.busy=-1;this.notice=''
     try{
       const cache=await caches.open(radioCache)
       await Promise.all(group.map(e=>cache.delete(e.audio)))
       await this.refreshFiles()
     }catch{this.notice='移除失敗，請再試一次。'}finally{this.busy=0}
   },
   applyUpdate(){
     if(this.busy)return
     this.updating=true
     if(registration?.waiting)registration.waiting.postMessage('activate')
     else location.reload()
   },
   media(e){
     if(!('mediaSession' in navigator))return
     const session=navigator.mediaSession
     try{session.metadata=new MediaMetadata({title:e.title,artist:'MIS 故事電台',album:'第 '+e.chapter+' 章 · EP'+e.ep,artwork:[{src:new URL('boba-512.png',location.href).href,sizes:'512x512',type:'image/png'}]})}catch{}
     const handlers={play:()=>this.play(),pause:()=>this.$refs.audio.pause(),
       previoustrack:this.previous?()=>this.loadEpisode(this.previous):null,
       nexttrack:this.following?()=>this.loadEpisode(this.following):null}
     for(const [action,handler] of Object.entries(handlers))try{session.setActionHandler(action,handler)}catch{}
   }
 },
 async mounted(){
   if(!('serviceWorker' in navigator)||!('caches' in window)||!location.protocol.startsWith('http')){
     this.notice='目前瀏覽器僅支援線上播放。';return
   }
   try{
     let attached=!!navigator.serviceWorker.controller
     navigator.serviceWorker.addEventListener('controllerchange',()=>{
       if(this.updating)location.reload()
       else if(attached)this.updateReady=true
       attached=true
     })
     registration=await navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'})
     const watch=worker=>{
       if(!worker)return
       worker.addEventListener('statechange',()=>{
         if(worker.state==='installed'&&navigator.serviceWorker.controller)this.updateReady=true
         if(worker.state==='redundant'&&!registration.active)this.notice='離線功能尚未就緒，請連線後重新整理。'
       })
     }
     watch(registration.installing)
     registration.addEventListener('updatefound',()=>watch(registration.installing))
     if(registration.waiting&&navigator.serviceWorker.controller)this.updateReady=true
     const check=()=>{
       this.offline=!navigator.onLine
       if(!this.offline&&document.visibilityState==='visible')registration.update().catch(()=>{})
     }
     window.addEventListener('online',check)
     window.addEventListener('offline',check)
     document.addEventListener('visibilitychange',check)
     await navigator.serviceWorker.ready
     if(!navigator.serviceWorker.controller){
       await new Promise(resolve=>navigator.serviceWorker.addEventListener('controllerchange',resolve,{once:true}))
     }
     await this.refreshFiles()
     this.available=true
   }catch{this.notice='離線儲存無法使用，仍可線上播放。'}
 }
}
