import assert from 'node:assert/strict';
import {GameMusic} from '../game/music.mjs';
let now=0,nextFrame=1;
const scheduled=new Map();
Object.defineProperty(globalThis,'performance',{value:{now:()=>now},configurable:true});
globalThis.requestAnimationFrame=fn=>{const id=nextFrame++;scheduled.set(id,fn);return id;};
globalThis.cancelAnimationFrame=id=>scheduled.delete(id);
function advance(ms){now+=ms;const callbacks=[...scheduled.values()];scheduled.clear();callbacks.forEach(fn=>fn(now));}
class FakeAudio extends EventTarget{
 constructor(){super();this.paused=true;this.currentTime=0;this.duration=180;this.error=null;this.readyState=4;this.src='';this.volume=0;this.calls=0;this.loads=0;this.defer=false;this.reject=null;this.waiting=[];}
 emit(name){this.dispatchEvent(new Event(name));}
 load(){this.loads++;this.currentTime=0;this.error=null;this.emit('loadedmetadata');}
 play(){this.calls++;if(this.reject)return Promise.reject(this.reject);this.paused=false;
  if(this.defer)return new Promise(resolve=>this.waiting.push(()=>{this.paused=false;this.emit('playing');resolve();}));
  this.emit('playing');return Promise.resolve();}
 pause(){if(!this.paused){this.paused=true;this.emit('pause');}}
 removeAttribute(name){if(name==='src')this.src='';}
}
const tracks=Array.from({length:8},(_,id)=>({id,title:'Track '+id,file:'track-'+id+'.mp3'}));
const flush=async()=>{await Promise.resolve();await Promise.resolve();};
function create(){const audios=[],states=[];const music=new GameMusic({tracks,onState:s=>states.push(s),audioFactory:()=>{const a=new FakeAudio();audios.push(a);return a;}});return {music,audios,states};}
const passed=[];
async function test(name,fn){await fn();passed.push(name);console.log('PASS',name);}
await test('Selected music waits for an explicit user-gesture unlock',async()=>{
 const {music,audios}=create();await music.setTrack(0);assert.equal(audios.reduce((n,a)=>n+a.calls,0),0);assert.equal(music.getState().status,'idle');
 await music.unlock();advance(1201);assert.equal(music.getState().status,'playing');assert.equal(music.getState().activeCount,1);assert.equal(audios[0].loop,true);assert.equal(audios[0].volume,.3);music.dispose();
});
await test('Same chapter does not reload or reset its position; new chapter crossfades',async()=>{
 const {music,audios}=create();await music.setTrack(0);await music.unlock();advance(1201);audios[0].currentTime=31;
 await music.setTrack(0);assert.equal(audios[0].currentTime,31);assert.equal(audios[0].loads,1);
 await music.setTrack(1);await flush();assert.equal(music.getState().activeCount,2);advance(600);assert.ok(audios[0].volume>0&&audios[1].volume>0);advance(601);
 assert.equal(audios[0].paused,true);assert.equal(music.getState().activeCount,1);assert.equal(audios[1].volume,.3);music.dispose();
});
await test('Pause and mute stop every deck; resuming preserves time',async()=>{
 const {music,audios}=create();await music.setTrack(0);await music.unlock();advance(1201);audios[0].currentTime=17;
 music.setPaused(true);assert.equal(music.getState().status,'paused');assert.equal(music.getState().activeCount,0);
 music.setPaused(false);await flush();advance(1201);assert.equal(audios[0].currentTime,17);assert.equal(music.getState().status,'playing');
 music.setEnabled(false);assert.equal(music.getState().status,'muted');assert.equal(music.getState().activeCount,0);
 music.setEnabled(true);await flush();advance(1201);assert.equal(audios[0].currentTime,17);assert.equal(music.getState().status,'playing');music.dispose();
});
await test('A track reused after its deck is recycled resumes its remembered position',async()=>{
 const {music,audios}=create();await music.setTrack(0);await music.unlock();advance(1201);audios[0].currentTime=39;
 await music.setTrack(1);await flush();advance(1201);await music.setTrack(2);await flush();advance(1201);
 await music.setTrack(0);await flush();advance(1201);const selected=audios.find(a=>a.src==='track-0.mp3');assert.equal(selected.currentTime,39);music.dispose();
});
await test('Late play promises cannot resurrect music after rapid switches, pause or mute',async()=>{
 const {music,audios}=create();audios.forEach(a=>a.defer=true);await music.setTrack(0);const unlock=music.unlock();
 await music.setTrack(1);await music.setTrack(2);music.setPaused(true);
 audios.forEach(a=>a.waiting.splice(0).forEach(resolve=>resolve()));await unlock;await flush();
 assert.equal(music.getState().activeCount,0);assert.equal(music.getState().index,2);
 music.setPaused(false);music.setEnabled(false);audios.forEach(a=>a.waiting.splice(0).forEach(resolve=>resolve()));await flush();assert.equal(music.getState().activeCount,0);music.dispose();
});
await test('Autoplay rejection reports blocked and can be unlocked again',async()=>{
 const {music,audios}=create();await music.setTrack(0);audios[0].reject=Object.assign(new Error('gesture required'),{name:'NotAllowedError'});
 assert.equal(await music.unlock(),false);assert.equal(music.getState().status,'blocked');audios[0].reject=null;
 assert.equal(await music.unlock(),true);advance(1201);assert.equal(music.getState().status,'playing');music.dispose();
});
await test('Media errors stop old music, report failure, and retry the same source',async()=>{
 const {music,audios}=create();await music.setTrack(0);await music.unlock();advance(1201);await music.setTrack(1);await flush();
 audios[1].error={code:4};audios[1].emit('error');assert.equal(music.getState().status,'error');assert.equal(music.getState().activeCount,0);
 await music.setTrack(1);await flush();advance(1201);assert.equal(audios[1].loads,2);assert.equal(music.getState().status,'playing');music.dispose();
});
await test('Volume and NPC ducking do not reload or restart playback',async()=>{
 const {music,audios}=create();await music.setTrack(0);await music.unlock();advance(1201);const calls=audios[0].calls;
 music.setVolume(.6);music.setDucked(true);assert.ok(Math.abs(audios[0].volume-.21)<1e-8);music.setSceneGain(.5);assert.ok(Math.abs(audios[0].volume-.105)<1e-8);
 music.setVolume(0);assert.equal(music.getState().status,'muted');assert.equal(audios[0].calls,calls);music.dispose();assert.equal(scheduled.size,0);assert.equal(audios[0].src,'');
});
console.log(JSON.stringify({passed:true,tests:passed.length,names:passed},null,2));
