/** Two-deck local music playback. No AudioContext is shared with action effects. */
const clamp=v=>Math.max(0,Math.min(1,Number.isFinite(Number(v))?Number(v):0));
const clock=()=>globalThis.performance?.now()??Date.now();
const raf=fn=>globalThis.requestAnimationFrame?requestAnimationFrame(fn):setTimeout(()=>fn(clock()),16);
const cancel=id=>globalThis.cancelAnimationFrame?cancelAnimationFrame(id):clearTimeout(id);

export class GameMusic {
 constructor({tracks=[],onState=()=>{},audioFactory=()=>new Audio()}={}){
  this.tracks=tracks;this.onState=onState;this.enabled=true;this.volume=.30;
  this.index=-1;this.unlocked=false;this.paused=false;this.ducked=false;this.sceneGain=1;
  this.error=null;this.blocked=false;this.disposed=false;this._seq=0;this._frame=null;
  this._fade=null;this._fadeSeq=-1;this._current=null;this._positions=new Map();this._decks=[];
  for(let i=0;i<2;i++){
   const audio=audioFactory(),d={audio,index:-1,gain:0,token:0,pending:false,buffering:false,handlers:{}};
   audio.preload='metadata';audio.loop=true;audio.volume=0;
   d.handlers.playing=()=>{if(!this._allowed(d)){audio.pause();return;}d.pending=false;d.buffering=false;if(d===this._current){this.error=null;this.blocked=false;this._beginFade(d);}this._notify();};
   d.handlers.waiting=()=>{d.buffering=true;this._notify();};
   d.handlers.loadedmetadata=()=>{const t=this._positions.get(d.index);if(t>0){try{audio.currentTime=Number.isFinite(audio.duration)?Math.min(t,Math.max(0,audio.duration-.05)):t;}catch{}}this._notify();};
   d.handlers.error=()=>{if(audio.error)this._failure(d,'音乐文件无法播放（错误 '+audio.error.code+'）');};
   d.handlers.pause=()=>this._notify();
   for(const [name,handler]of Object.entries(d.handlers))audio.addEventListener(name,handler);
   this._decks.push(d);
  }
 }
 get decks(){return this._decks.map(d=>d.audio);}
 _allowed(d){return !this.disposed&&this.enabled&&this.unlocked&&!this.paused&&(d===this._current||d.gain>0);}
 _remember(d){if(d.index>=0&&Number.isFinite(d.audio.currentTime))this._positions.set(d.index,d.audio.currentTime);}
 _stop(d){d.token++;d.pending=false;d.buffering=false;this._remember(d);d.audio.pause();d.gain=0;d.audio.volume=0;}
 _cancelFade(){if(this._frame!==null)cancel(this._frame);this._frame=null;this._fade=null;this._fadeSeq=-1;}
 _apply(){const gain=this.enabled?this.volume*(this.ducked?.35:1)*this.sceneGain:0;for(const d of this._decks)d.audio.volume=clamp(d.gain*gain);}
 _notify(){if(!this.disposed){try{this.onState(this.getState());}catch(e){console.warn('Music status callback failed',e);}}}
 _failure(d,message,blocked=false){
  if(d!==this._current)return;
  this._cancelFade();this.error=String(message);this.blocked=blocked;
  for(const deck of this._decks)this._stop(deck);this._notify();
 }
 _beginFade(d){
  if(d!==this._current||!this._allowed(d)||this._fadeSeq===this._seq)return;
  this._cancelFade();this._fadeSeq=this._seq;
  const from=this._decks.map(deck=>deck.gain),start=clock();
  this._fade={from,start};
  const advance=now=>{
   if(!this._fade||this.disposed)return;
   const amount=Math.min(1,Math.max(0,(now-start)/1200));
   this._decks.forEach((deck,i)=>{deck.gain=from[i]+((deck===d?1:0)-from[i])*amount;});this._apply();
   if(amount<1)this._frame=raf(advance);
   else{this._frame=null;this._fade=null;for(const deck of this._decks)if(deck!==d)this._stop(deck);this._apply();this._notify();}
  };
  this._frame=raf(advance);
 }
 _play(d){
  if(!d||!this._allowed(d))return Promise.resolve(false);
  if(!d.audio.paused&&!d.pending){this._beginFade(d);this._notify();return Promise.resolve(true);}
  if(d.pending)return d.promise??Promise.resolve(true);
  const token=++d.token;d.pending=true;d.buffering=false;this.error=null;this.blocked=false;this._apply();
  let result;
  try{result=d.audio.play();}catch(e){result=Promise.reject(e);}
  d.promise=Promise.resolve(result).then(()=>{
   if(this.disposed||d.token!==token)return false;
   d.pending=false;
   if(!this._allowed(d)){this._stop(d);return false;}
   if(d===this._current){this.blocked=false;this.error=null;this._beginFade(d);}this._notify();return true;
  },e=>{
   if(this.disposed||d.token!==token)return false;d.pending=false;
   if(!this._allowed(d)||e?.name==='AbortError'){this._notify();return false;}
   this._failure(d,e?.message||'音乐暂时无法播放',e?.name==='NotAllowedError');return false;
  });
  this._notify();return d.promise;
 }
 unlock(){
  if(this.disposed)return Promise.resolve(false);
  if(this._current?.audio.error){this._current.token++;this._current.pending=false;this._current.audio.load();}
  this.unlocked=true;this.blocked=false;this.error=null;
  return this._play(this._current);
 }
 setTrack(index){
  if(this.disposed)return Promise.resolve(false);
  if(!Number.isInteger(index)||!this.tracks[index])return Promise.resolve(false);
  if(index===this.index&&this._current){if(this._current.audio.error){this._current.token++;this._current.pending=false;this._current.audio.load();}this._play(this._current);this._notify();return Promise.resolve(true);}
  this.index=index;this._seq++;this.error=null;this.blocked=false;this._cancelFade();
  let d=this._decks.find(deck=>deck.index===index);
  if(!d){
   d=this._decks.find(deck=>deck!==this._current)||this._decks[0];this._stop(d);
   d.index=index;d.audio.src=this.tracks[index].file;d.audio.load();
  }
  this._current=d;d.pending=false;d.buffering=false;
  if(!this.enabled||this.paused||!this.unlocked){for(const other of this._decks)if(other!==d)this._stop(other);d.gain=0;this._apply();}
  else this._play(d);
  this._notify();return Promise.resolve(true);
 }
 setEnabled(enabled){
  if(this.disposed)return;enabled=!!enabled;if(enabled===this.enabled)return;
  this.enabled=enabled;this._seq++;this._cancelFade();
  if(!enabled){for(const d of this._decks)this._stop(d);}
  else this._play(this._current);
  this._apply();this._notify();
 }
 setVolume(volume){if(this.disposed)return;this.volume=clamp(volume);this._apply();this._notify();}
 setPaused(paused){
  if(this.disposed)return;paused=!!paused;if(paused===this.paused)return;
  this.paused=paused;this._seq++;this._cancelFade();
  if(paused){for(const d of this._decks)this._stop(d);}
  else this._play(this._current);
  this._apply();this._notify();
 }
 setDucked(ducked){if(this.disposed)return;ducked=!!ducked;if(ducked===this.ducked)return;this.ducked=ducked;this._apply();this._notify();}
 setSceneGain(gain){if(this.disposed)return;this.sceneGain=clamp(gain);this._apply();}
 getState(){
  const d=this._current;
  let status='idle';
  if(!this.enabled||this.volume===0)status='muted';
  else if(this.error)status=this.blocked?'blocked':'error';
  else if(this.paused)status='paused';
  else if(d&&this.unlocked)status=d.pending||d.buffering?'loading':!d.audio.paused?'playing':'idle';
  return {enabled:this.enabled,volume:this.volume,index:this.index,title:this.tracks[this.index]?.title||'',status,error:this.error,activeCount:this._decks.filter(deck=>!deck.audio.paused).length};
 }
 dispose(){
  if(this.disposed)return;this.disposed=true;this._cancelFade();
  for(const d of this._decks){this._stop(d);for(const [name,handler]of Object.entries(d.handlers))d.audio.removeEventListener(name,handler);d.audio.removeAttribute('src');d.audio.load();}
  this._positions.clear();this._current=null;
 }
}
