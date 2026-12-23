const book=window.library
function get(k){try{return localStorage.getItem(k)}catch{}}
function save(k,v){try{localStorage.setItem(k,v)}catch{}}
const last=book.find(e=>e.audio===get('last'))
const themes={indigo:'午夜靛藍',graphite:'石墨黑',cocoa:'暖調可可',lavender:'霧夜薰衣草'}
const initial=document.documentElement.dataset.theme
Vue.createApp({
 watch:{
   theme:{immediate:true,handler(value){
     const root=document.documentElement
     root.dataset.theme=value
     document.querySelector('meta[name="theme-color"]').content=getComputedStyle(root).getPropertyValue('--bg').trim()
     save('mis-theme',value)
   }}
 },
 data:()=>({themes,theme:Object.hasOwn(themes,initial)?initial:'indigo',book,last,home:true,current:last||book[0],chapter:(last||book[0]).chapter,
   repeatOne:false,speed:1,line:0,follow:true,error:'',pending:null}),
 computed:{
   position(){return book.findIndex(e=>e.audio===this.current.audio)},
   previous(){return book[this.position-1]},
   following(){return book[this.position+1]},
   chapters(){return [...new Set(book.map(e=>e.chapter))]},
   list(){return book.filter(e=>e.chapter===this.chapter)}
 },
 methods:{
   pad(n){return String(n).padStart(2,'0')},
   clock(t){return Math.floor(t/60)+':'+this.pad(Math.floor(t%60))},
   open(e){
     if(this.home)history.pushState({player:true},'','#play')
     this.home=false;this.chapter=e.chapter;this.last=this.current=e
     this.line=0;this.follow=true;this.error='';this.pending=null
     save('last',e.audio)
     const a=this.$refs.audio
     a.src=e.audio;a.defaultPlaybackRate=a.playbackRate=this.speed
     this.center();this.play()
   },
   play(){this.$refs.audio.play().catch(err=>{if(err.name==='NotAllowedError')this.error='請按下播放鍵'})},
   back(){if(history.state?.player)history.back();else this.leave()},
   leave(){this.$refs.audio.pause();this.home=true},
   resume(){
     const a=this.$refs.audio,t=this.pending??Number(get(this.current.audio))
     if(t>=0&&t<a.duration-1)a.currentTime=t
     this.pending=null
   },
   tick(){
     const a=this.$refs.audio
     if(!a.paused&&a.currentTime>0)save(this.current.audio,a.currentTime)
     const j=Math.max(0,this.current.lines.filter(l=>l[3]<=a.currentTime+.04).length-1)
     if(j!==this.line){this.line=j;this.center()}
   },
   ended(){
     save(this.current.audio,0)
     if(this.repeatOne){this.jump(0);return}
     if(this.following?.chapter===this.chapter)this.open(this.following)
   },
   part(p){this.jump(this.current.lines.findIndex(l=>l[0]===p))},
   jump(j){
     if(j<0)return
     const a=this.$refs.audio,t=this.current.lines[j][3]
     if(a.readyState)a.currentTime=t;else this.pending=t
     this.follow=true;this.line=j;this.center();this.play()
   },
   center(){this.$nextTick(()=>{
     const box=this.$refs.box,el=box.children[this.line]
     if(this.follow&&el)box.scrollTop+=el.getBoundingClientRect().top-box.getBoundingClientRect().top-Math.max(0,(box.clientHeight-el.offsetHeight)*.38)
   })}
 },
 mounted(){window.onpopstate=()=>this.leave()}
}).mount('#app')
