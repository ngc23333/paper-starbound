import {createGame,stepGame,demoInput,FIXED_DT,REQUIRED_STARS,TUNING} from './physics.mjs';
import {createCampaign,completeLevel,collectClue,serializeCampaign,canEnter} from './campaign.mjs';
import {LEVELS,DIPPER,DIPPER_EDGES} from './levels.mjs';
import {SpaceScene} from './scene.mjs';
import {scheduleOriginalSound} from './sound.mjs';
import {NPCS,LEVEL_HINTS} from './npc-dialogue.mjs';
import {GameMusic} from './music.mjs';
import {MUSIC_TRACKS} from './music-tracks.mjs';
const $=id=>document.getElementById(id),SAVE_KEY='paper-starbound-journey-v1';
const captureMode=new URLSearchParams(location.search).get('record')==='1';
let captureTime=0,captureInput=null,enterSerial=0;
const capturedSoundEvents=[];
let storageAvailable=true;
function readSave(){try{return localStorage.getItem(SAVE_KEY);}catch{storageAvailable=false;return null;}}
let campaign=createCampaign(readSave()),g=createGame(campaign.currentLevel),suspendedGame=null;
if(g.clue)g.clue.got=campaign.clues.includes(g.clue.id);
const scene=new SpaceScene($('stage'),g);
let mode='menu',paused=false,accumulator=0,last=0,visualTime=0,toastTime=0,footTime=0,chapterTime=0,dialogKind='',resultDialogKind='win',riftElapsed=0,riftOrigin=0;
let npcAsked=new Set(),npcAutoTime=0,npcAuto=false;
const held=new Set(),pressed=new Set(),actions={jump:['KeyW','Space','ArrowUp'],dash:['KeyS','ShiftLeft','ShiftRight'],attack:['KeyJ','KeyK']};
const gameKeys=new Set(['KeyA','KeyD','KeyW','KeyS','KeyJ','KeyK','KeyE','Space','ArrowLeft','ArrowRight','ArrowUp','ShiftLeft','ShiftRight']);
const any=(set,list)=>list.some(k=>set.has(k));
const current=()=>LEVELS[g.levelIndex];
function clearInput(){held.clear();pressed.clear();}
function readInput(){if(captureMode&&captureInput){const input={...captureInput};captureInput={...captureInput,jumpPressed:false,dashPressed:false,attackPressed:false,interactPressed:false};return input;}const input={left:held.has('KeyA')||held.has('ArrowLeft'),right:held.has('KeyD')||held.has('ArrowRight'),jumpHeld:any(held,actions.jump),jumpPressed:any(pressed,actions.jump),dashPressed:any(pressed,actions.dash),attackPressed:any(pressed,actions.attack),interactPressed:pressed.has('KeyE')};pressed.clear();return input;}
function save(){if(mode==='demo')return;try{localStorage.setItem(SAVE_KEY,serializeCampaign(campaign));}catch{storageAvailable=false;}}
const AUDIO_KEY='paper-starbound-audio-v1';
function loadAudioPrefs(){try{const p=JSON.parse(localStorage.getItem(AUDIO_KEY)||'null')||{};return {master:p.master!==false,music:p.music!==false,musicVolume:Number.isFinite(p.musicVolume)?Math.max(0,Math.min(1,p.musicVolume)):.30,sfxVolume:Number.isFinite(p.sfxVolume)?Math.max(0,Math.min(1,p.sfxVolume)):1};}catch{return {master:true,music:true,musicVolume:.30,sfxVolume:1};}}
const audioPrefs=loadAudioPrefs();
let audioContext=null,sfxBus=null,soundOn=audioPrefs.master,audioBeforePaused=false,lastMusicState=null;
function saveAudioPrefs(){try{localStorage.setItem(AUDIO_KEY,JSON.stringify(audioPrefs));}catch{}}
function paintAudio(state){
 lastMusicState=state;const track=MUSIC_TRACKS[state.index]||MUSIC_TRACKS[g.levelIndex];
 $('audio-chapter').textContent=track.chapter;$('audio-track').textContent=track.title;
 const status={idle:'点击开始冒险后播放',loading:'正在载入本关音乐…',playing:'正在播放',paused:'已暂停，将从当前位置继续',blocked:'浏览器暂未允许播放，请点击“重试播放”',error:'音乐载入失败，请检查本地文件后重试',muted:audioPrefs.master?'背景音乐已关闭':'全部声音已关闭'};
 $('audio-status').textContent=(status[state.status]||'等待播放')+(state.error?' · '+state.error:'');
 $('audio-retry').hidden=!['blocked','error'].includes(state.status);
 $('music-track-label').textContent=state.status==='idle'?'点击开始，聆听本关音乐':(state.status==='playing'?'♫ ':state.status==='paused'?'已暂停 · ':state.status==='loading'?'载入中 · ':state.status==='muted'?'已静音 · ':'点击重试 · ')+track.title;
 $('sound').textContent=soundOn?'声音：开':'声音：关';$('sound').setAttribute('aria-label',soundOn?'关闭全部声音':'开启音乐和音效');$('sound').setAttribute('aria-pressed',String(soundOn));
 $('music-enabled').checked=audioPrefs.music;
 $('music-volume').value=Math.round(audioPrefs.musicVolume*100);$('music-volume-value').textContent=Math.round(audioPrefs.musicVolume*100)+'%';
 $('sfx-volume').value=Math.round(audioPrefs.sfxVolume*100);$('sfx-volume-value').textContent=Math.round(audioPrefs.sfxVolume*100)+'%';
}
const music=new GameMusic({tracks:MUSIC_TRACKS,onState:paintAudio});
music.setEnabled(!captureMode&&audioPrefs.master&&audioPrefs.music);music.setVolume(audioPrefs.musicVolume);music.setTrack(g.levelIndex);
function unlockGameAudio(){
 if(captureMode)return;
 if(soundOn){audioContext??=new(window.AudioContext||window.webkitAudioContext)();if(!sfxBus){sfxBus=audioContext.createGain();sfxBus.connect(audioContext.destination);}sfxBus.gain.value=audioPrefs.sfxVolume;audioContext.resume().catch(()=>{});}
 music.unlock().catch(()=>{});
}
function syncMusic(){
 if(captureMode)return;
 const conversation=!$('npc-dialogue').hidden,settings=!$('audio-panel').hidden;
 music.setPaused(document.hidden||(paused&&!conversation&&!settings&&mode!=='won'));
 music.setDucked(conversation||mode==='won');music.setSceneGain(mode==='rift'?.18:1);
}
function openAudio(){
 if(mode==='rift')return;
 audioBeforePaused=paused;paused=true;clearInput();accumulator=0;$('audio-panel').hidden=false;syncMusic();unlockGameAudio();$('close-audio').focus();
}
function closeAudio(){$('audio-panel').hidden=true;paused=audioBeforePaused;accumulator=0;clearInput();syncMusic();document.activeElement?.blur();}
$('music-settings').onclick=openAudio;$('now-playing').onclick=openAudio;$('close-audio').onclick=closeAudio;
$('music-enabled').onchange=()=>{audioPrefs.music=$('music-enabled').checked;music.setEnabled(audioPrefs.master&&audioPrefs.music);saveAudioPrefs();unlockGameAudio();};
$('music-volume').oninput=()=>{audioPrefs.musicVolume=Number($('music-volume').value)/100;music.setVolume(audioPrefs.musicVolume);saveAudioPrefs();};
$('sfx-volume').oninput=()=>{audioPrefs.sfxVolume=Number($('sfx-volume').value)/100;if(sfxBus)sfxBus.gain.value=audioPrefs.sfxVolume;paintAudio(music.getState());saveAudioPrefs();};
$('audio-retry').onclick=()=>{music.setTrack(g.levelIndex);unlockGameAudio();};
MUSIC_TRACKS.forEach(track=>{const item=document.createElement('li'),link=document.createElement('a'),label=document.createElement('span');link.href=track.source;link.target='_blank';link.rel='noopener';link.textContent=track.chapter+' · '+track.title;label.textContent='Scott Buckley — CC BY 4.0';item.append(link,label);$('music-credit-list').append(item);});
function sound(type){
 if(captureMode)capturedSoundEvents.push({time:captureTime,type});
 if(!soundOn||!audioContext||audioContext.state!=='running')return;
 scheduleOriginalSound(audioContext,type,audioContext.currentTime,sfxBus||audioContext.destination);
}
function toast(text){$('toast').textContent=text;$('toast').classList.add('show');toastTime=3.2;}
function constellation(mini=false){
 const won=campaign.completed;
 let svg='<svg class="constellation" viewBox="0 0 500 185" role="img" aria-label="北斗七星，已点亮'+won.length+'颗">';
 for(const [a,b]of DIPPER_EDGES){const p=DIPPER[a],q=DIPPER[b];svg+='<line class="'+(won.includes(a)&&won.includes(b)?'lit':'')+'" x1="'+p.x+'" y1="'+p.y+'" x2="'+q.x+'" y2="'+q.y+'"/>';}
 DIPPER.forEach((p,i)=>{const lit=won.includes(i);svg+='<circle class="point '+(lit?'lit':'')+'" cx="'+p.x+'" cy="'+p.y+'" r="'+(mini?7:5)+'"/>';if(!mini)svg+='<text class="'+(lit?'lit':'')+'" x="'+p.x+'" y="'+(p.y+25)+'" text-anchor="middle">'+p.name+'</text>';});
 return svg+'</svg>';
}
let journeySignature='';
function updateJourney(){
 const signature=campaign.completed.join(',')+'|'+campaign.clues.join(',')+'|'+campaign.dreamCompleted;
 if(signature===journeySignature)return;journeySignature=signature;
 $('mini-dipper').innerHTML=constellation(true).replace(/^<svg[^>]*>/,'').replace(/<\/svg>$/,'');
 $('dipper-count').textContent=campaign.completed.length===7?'北斗 · 已连成星图':'北斗 · '+campaign.completed.length+' / 7';
 $('clue-status').innerHTML=[['rain-flower','✿','听雨花'],['mist-chest','▣','无名匣'],['snow-crystal','❖','眠霜晶']].map(([id,icon,name])=>'<span class="'+(campaign.clues.includes(id)?'found':'')+'" title="'+(campaign.clues.includes(id)?name:'未发现的线索')+'">'+icon+'</span>').join('');
 $('clue-status').setAttribute('aria-label','独特线索 '+campaign.clues.length+' / 3');
}
function announceChapter(){
 chapterTime=2.5;$('chapter-number').textContent=g.levelIndex===7?'HIDDEN CHAPTER':'CHAPTER '+String(g.levelIndex+1).padStart(2,'0');
 $('chapter-name').textContent=current().name;$('chapter-description').textContent=current().description;$('chapter-intro').classList.add('show');
}
function replaceState(fresh){for(const k of Object.keys(g))delete g[k];Object.assign(g,fresh);}
function enterLevel(id,{nextMode='play',restore=null}={}){
 if(!canEnter(campaign,id))return false;
 enterSerial++;
 replaceState(restore||createGame(id));g.events=[];g.won=false;
 if(g.clue)g.clue.got=campaign.clues.includes(g.clue.id);
 scene.setLevel(g);mode=nextMode;paused=false;accumulator=0;clearInput();
 $('audio-panel').hidden=true;music.setTrack(id);syncMusic();unlockGameAudio();
 $('npc-dialogue').hidden=true;npcAutoTime=0;npcAuto=false;
 $('overlay').hidden=true;$('dialog').hidden=true;$('atlas-panel').hidden=true;$('demo-label').hidden=nextMode!=='demo';$('game').className='playing';
 $('dream-transition').hidden=true;$('dream-transition').style.opacity=0;
 campaign.currentLevel=id;if(nextMode!=='demo')save();announceChapter();document.activeElement?.blur();updateHUD();return true;
}
function begin(next='play'){return enterLevel(g.levelIndex,{nextMode:next});}
const helpCopy='<dl><dt>A / D · ← / →</dt><dd>向左 / 向右移动</dd><dt>W / 空格 / ↑</dt><dd>长按高跳，松开短跳，再按二段跳</dd><dt>S / Shift</dt><dd>沿面向方向冲刺</dd><dt>J / K</dt><dd>纸刃攻击</dd><dt>E / 触屏查看</dt><dd>查看线索，或与终点旅人交谈</dd><dt>Esc / P</dt><dd>暂停与继续</dd></dl><p>收集至少9枚光点，在终点与NPC交谈后通过星门。雨夜躲避橙白大雨滴，蓝色小雨滴是收集物；雾天需要搭乘移动渡台。每关路线和障碍不同，NPC也会讲解本关诀窍。线索、成就和存档继续保留。</p>';
function nearNPC(){const n=g.npc,p=g.player;return !!n&&Math.hypot(p.x+p.w/2-n.x,p.y+p.h-n.y)<=125;}
function askNPC(index){
 const n=NPCS[g.levelIndex],q=n.questions[index];if(!q)return;
 npcAsked.add(index);g.npc.talked=true;
 $('conversation-log').replaceChildren();
 const player=document.createElement('div');player.className='player-question';player.textContent='旅人：'+q.q;
 const answer=document.createElement('div');answer.className='npc-answer';answer.textContent=n.name+'：'+q.a;
 $('conversation-log').append(player,answer);$('npc-star').textContent=n.star+' · 已认识';
 $('npc-source').replaceChildren();const tag=document.createElement('span');tag.textContent=q.tag;$('npc-source').append(tag);
 if(q.source){const link=document.createElement('a');link.href=q.source;link.target='_blank';link.rel='noopener';link.textContent='资料来源';$('npc-source').append(link);}
 $('npc-questions').querySelectorAll('button').forEach((b,i)=>b.classList.toggle('asked',npcAsked.has(i)));
 sound('collect');
}
function talkNPC(auto=false){
 if(!g.npc||!nearNPC())return false;
 paused=true;clearInput();accumulator=0;npcAsked=new Set();npcAuto=auto;npcAutoTime=auto?3.4:0;
 const n=NPCS[g.levelIndex];$('npc-name').textContent=n.name;$('npc-title').textContent=n.title;$('npc-star').textContent=n.star;
 $('npc-portrait').src='assets/npc/npc-'+g.levelIndex+'.png';$('npc-portrait').alt=n.name+'，撕纸拼贴角色';
 $('conversation-log').textContent=n.name+'：'+n.opening;$('npc-source').textContent='选择一个问题，听听这一关的北斗故事。';
 $('npc-questions').replaceChildren();
 n.questions.forEach((q,i)=>{const b=document.createElement('button');b.textContent=(i+1)+'　'+q.q;b.onclick=()=>askNPC(i);$('npc-questions').append(b);});
 $('npc-dialogue').hidden=false;$('leave-npc').focus();if(auto)askNPC(0);return true;
}
function nextNPCQuestion(){const index=NPCS[g.levelIndex].questions.findIndex((q,i)=>!npcAsked.has(i));if(index>=0)askNPC(index);else leaveNPC();}
function leaveNPC(){$('npc-dialogue').hidden=true;paused=false;npcAuto=false;npcAutoTime=0;clearInput();accumulator=0;document.activeElement?.blur();if(!g.npc.talked)toast('听过一个问题的回答后，旅人会为你开启星门。');}
$('leave-npc').onclick=leaveNPC;
function showDialog(kind='pause'){
 if(kind==='win'||kind==='demo')resultDialogKind=kind;
 paused=true;dialogKind=kind;clearInput();accumulator=0;
 $('dialog-kicker').textContent=kind==='help'?'FIELD GUIDE':kind==='demo'?'LIVE DEMO COMPLETE':kind==='win'?'A STAR RETURNS':'PAUSED';
 $('dialog-title').textContent=kind==='help'?'旅行者手册':kind==='demo'?'这段旅途，你也可以':kind==='win'?(g.levelIndex===7?'梦醒之前':campaign.completed.length===7?'北斗已连成归途':current().name+' · 已通过'):'暂歇片刻';
 const reward=g.levelIndex<7?DIPPER[g.levelIndex].name:'';
 $('dialog-copy').innerHTML=kind==='help'?helpCopy:kind==='demo'?'<p>试玩已抵达本关星门。亲自出发，点亮属于你的北斗星。</p>':kind==='win'?(g.levelIndex===7?'<p class="dream-award">获得隐藏纪念 · 紫色回声</p><p>三件独特之物，连起了一段梦。醒来后，继续走完尚未完成的归途。</p>':'<div class="clear-reward">✦ '+reward+'</div>'+constellation()+'<p class="constellation-note">'+(campaign.completed.length===7?'七颗星已全部点亮，完整北斗星图已收藏。':'北斗七星 · 已点亮 '+campaign.completed.length+' / 7')+'</p>'):'<p>天光仍在这里，等你继续出发。</p>';
 $('resume').textContent=kind==='win'?(g.levelIndex===7?'醒来，回到旅途':g.levelIndex<6?'前往'+LEVELS[g.levelIndex+1].name:'查看完整星图'):kind==='demo'?'亲自游玩':mode==='menu'?'返回标题':'继续冒险';
 $('restart').hidden=kind==='demo';$('restart').textContent='重试本关';
 $('dialog').hidden=false;$('resume').focus();
}
function wakeUp(){
 const candidate=campaign.pendingReturn?.levelIndex??6;
 const id=canEnter(campaign,candidate)?candidate:0;
 const restore=suspendedGame; suspendedGame=null;campaign.pendingReturn=null;
 if(restore){const q=restore.platforms[restore.clue?.platformId??restore.checkpoint.index];restore.player.x=Math.max(q.x+20,Math.min(q.x+q.w-58,restore.player.x));restore.player.y=q.y-restore.player.h;restore.player.vx=0;restore.player.vy=0;restore.player.inv=2;restore.player.on=true;restore.player.state='idle';}
 enterLevel(id,{restore});save();toast('梦醒了。已带回紫色回声，继续点亮北斗。');
}
function resume(){
 if(dialogKind==='help'&&mode==='won'){showDialog(resultDialogKind);return;}
 if(dialogKind==='win'){
  if(g.levelIndex===7)wakeUp();else if(g.levelIndex<6)enterLevel(g.levelIndex+1);else{ $('dialog').hidden=true;openAtlas();}return;
 }
 if(dialogKind==='demo'){begin('play');return;}
 paused=false;accumulator=0;clearInput();$('dialog').hidden=true;document.activeElement?.blur();
}
function togglePause(){if(!$('npc-dialogue').hidden){leaveNPC();return;}if(mode==='rift'||!$('atlas-panel').hidden)return;if(mode==='won')return;if(paused)resume();else showDialog();}
function takeover(){if(mode!=='demo')return;mode='play';campaign.currentLevel=g.levelIndex;save();clearInput();$('demo-label').hidden=true;toast('已接管角色 · W 跳跃 / S 冲刺 / J 攻击');}
function startRift(){
 suspendedGame=structuredClone(g);suspendedGame.events=[];campaign.pendingReturn={levelIndex:g.levelIndex};
 mode='rift';riftElapsed=0;riftOrigin=g.player.y;clearInput();accumulator=0;save();
 $('chapter-intro').classList.remove('show');$('dream-transition').hidden=false;sound('rift');
}
function openAtlas(){
 if(mode==='rift'||!$('npc-dialogue').hidden)return;paused=true;clearInput();$('atlas-panel').hidden=false;
 $('atlas-constellation').innerHTML=constellation()+'<p class="constellation-note">'+(campaign.completed.length===7?'完整北斗七星图 · 已收藏':'通关一处天光，点亮一颗北斗星 · '+campaign.completed.length+' / 7')+'</p>';
 $('level-list').innerHTML=LEVELS.slice(0,campaign.dreamUnlocked?8:7).map(l=>{
  const unlocked=canEnter(campaign,l.id),done=l.id===7?campaign.dreamCompleted:campaign.completed.includes(l.id);
  return '<button class="level-card '+(l.id===7?'secret':'')+'" style="--level-color:'+l.palette.skyTop+'" data-level="'+l.id+'" '+(!unlocked?'disabled':'')+'><span>'+(l.id===7?'HIDDEN CHAPTER':String(l.id+1).padStart(2,'0')+' / '+l.subtitle)+'</span><strong>'+l.name+' <span style="color:'+l.palette.accent+'">'+l.symbol+'</span></strong><em class="'+(done?'won-mark':'')+'">'+(done?(l.id===7?'紫色回声已收藏':DIPPER[l.id].name+' · 已点亮'):(unlocked?'可探索':'前一关通过后开启'))+'</em></button>';
 }).join('');
 $('level-list').querySelectorAll('[data-level]').forEach(b=>b.onclick=()=>{suspendedGame=null;campaign.pendingReturn=null;enterLevel(Number(b.dataset.level));});
 $('clue-journal').innerHTML=[3,4,6].map(i=>{const c=LEVELS[i].clue,got=campaign.clues.includes(c.id);return '<div class="journal-item"><strong class="'+(got?'':'unknown')+'">'+(got?c.name:'未发现的线索')+'</strong>'+LEVELS[i].name+' · '+(got?'已收藏':'等待探寻')+'</div>';}).join('');
 $('save-note').textContent=storageAvailable?'旅程进度保存在此浏览器。试玩不计入通关成就。':'当前浏览器无法保存进度，关闭页面前请留意。';
 $('close-atlas').focus();
}
function closeAtlas(){$('atlas-panel').hidden=true;if($('dialog').hidden&&mode!=='won'){paused=false;accumulator=0;clearInput();}else if(mode==='won')showDialog(resultDialogKind);}
$('start').textContent=readSave()?'继续旅程':'开始冒险';
$('start').onclick=()=>begin();$('demo').onclick=()=>begin('demo');$('takeover').onclick=takeover;
$('pause').onclick=togglePause;$('help').onclick=()=>{if(mode!=='rift'&&$('npc-dialogue').hidden)showDialog('help');};$('resume').onclick=resume;$('restart').onclick=()=>begin('play');
$('atlas').onclick=openAtlas;$('intro-atlas').onclick=openAtlas;$('journey-map').onclick=openAtlas;$('close-atlas').onclick=closeAtlas;
$('dialog-atlas').onclick=openAtlas;$('dialog-help').onclick=()=>showDialog('help');
$('new-journey').onclick=()=>{
 if(!confirm('开启新旅程会清除本浏览器中已点亮的北斗星、线索和梦境纪念。确定重新开始吗？'))return;
 campaign=createCampaign();suspendedGame=null;mode='play';save();enterLevel(0);
};
$('sound').onclick=()=>{soundOn=!soundOn;audioPrefs.master=soundOn;music.setEnabled(soundOn&&audioPrefs.music);if(!soundOn&&audioContext)audioContext.suspend().catch(()=>{});saveAudioPrefs();unlockGameAudio();paintAudio(music.getState());if(soundOn)sound('collect');};
addEventListener('keydown',e=>{
 if(!$('audio-panel').hidden){if(e.code==='Escape'){e.preventDefault();closeAudio();}return;}
 if(!$('npc-dialogue').hidden){if(e.repeat)return;if(e.code==='Escape'){e.preventDefault();leaveNPC();}else if(e.code==='KeyE'||e.code==='Enter'){e.preventDefault();nextNPCQuestion();}else if(/^Digit[1-4]$/.test(e.code)){e.preventDefault();askNPC(Number(e.code.slice(-1))-1);}return;}
 if(e.code==='Escape'||e.code==='KeyP'){e.preventDefault();if(!e.repeat){if(!$('atlas-panel').hidden)closeAtlas();else togglePause();}return;}
 if(e.code==='Enter'&&mode==='menu'&&!paused){e.preventDefault();begin();return;}
 if(!gameKeys.has(e.code))return;e.preventDefault();if(paused||mode==='rift'||mode==='won')return;
 if(mode==='demo')takeover();if(!held.has(e.code)&&!e.repeat)pressed.add(e.code);held.add(e.code);
});
addEventListener('keyup',e=>held.delete(e.code));
addEventListener('blur',()=>{clearInput();if((mode==='play'||mode==='demo')&&!paused)showDialog();syncMusic();});
document.addEventListener('visibilitychange',()=>{if(document.hidden){clearInput();last=0;if((mode==='play'||mode==='demo')&&!paused)showDialog();}syncMusic();});
document.querySelectorAll('[data-key]').forEach(button=>{
 const release=()=>held.delete(button.dataset.key);
 button.addEventListener('pointerdown',e=>{e.preventDefault();if(paused||!['play','demo'].includes(mode))return;takeover();button.setPointerCapture(e.pointerId);const k=button.dataset.key;if(!held.has(k))pressed.add(k);held.add(k);});
 button.addEventListener('pointerup',release);button.addEventListener('pointercancel',release);button.addEventListener('lostpointercapture',release);
});
function updateHUD(){
 const p=g.player,l=current();
 $('health').textContent='♥ '.repeat(p.hp)+'♡ '.repeat(3-p.hp);$('health').setAttribute('aria-label',p.hp+' 点生命');$('stars').textContent=String(p.stars).padStart(2,'0');
 $('collectible-label').textContent=l.collectibleName;$('collectible-symbol').textContent=l.symbol;$('collectible-symbol').style.color=l.palette.accent;
 $('chapter-label').textContent=(g.levelIndex===7?'隐藏关':String(g.levelIndex+1).padStart(2,'0'))+' / '+l.name+' · '+l.subtitle;
 $('dash-fill').style.transform='scaleX('+Math.max(0,1-p.dashCooldown/TUNING.dashCooldown)+')';$('dash-label').textContent=p.dashCooldown>0?'冲刺充能':'冲刺就绪';
 $('progress').style.width=Math.min(100,p.x/g.gate.x*100)+'%';$('zone').textContent=l.subtitle;
 $('checkpoint').textContent=g.checkpoint.index?'检查点 '+(g.checkpoint.index===3?'01':'02')+' 已点亮':'初始检查点';
 $('mission-text').textContent=p.stars>=REQUIRED_STARS?(g.npc?.talked?'星门已开启 · 继续向前':('前往终点，按 E 与'+NPCS[g.levelIndex].name+'交谈')):'收集 9 枚'+l.collectibleName+' · '+LEVEL_HINTS[g.levelIndex];updateJourney();
}
function processEvents(events){
 for(const e of events){
  sound(e.type);if(e.type==='checkpoint')toast('检查点已点亮');
  if(e.type==='hit'&&e.target!=='enemy')toast(e.reset?'生命耗尽，重试本关':'回到最近检查点');
  if(e.type==='collect'&&g.player.stars===REQUIRED_STARS)toast('光点已足够，前往本关星门');
  if(e.type==='clue'&&mode!=='demo'){const third=collectClue(campaign,e.id);save();toast('发现 '+e.name+' · 独特线索 '+campaign.clues.length+' / 3');if(third){startRift();break;}}
 }
}
function frame(stamp){
 const dt=last?Math.min(.1,Math.max(0,(stamp-last)/1000)):0;last=stamp;if(!paused)visualTime+=dt;
 const events=[];
 if(!paused&&(mode==='play'||mode==='demo')){
  accumulator+=dt;
  while(accumulator>=FIXED_DT&&!g.won){
   const input=mode==='demo'?demoInput(g):readInput();
   if(input.interactPressed&&nearNPC()){talkNPC(mode==='demo');break;}
   stepGame(g,input,FIXED_DT);events.push(...g.events);accumulator-=FIXED_DT;
   if(g.events.some(e=>e.type==='clue'))break;
  }
  g.events=events;processEvents(events);
  if(g.player.on&&Math.abs(g.player.vx)>60){footTime+=dt;if(footTime>.24){sound('step');footTime=0;}}
  if(g.won&&mode!=='rift'){
   const demo=mode==='demo';if(!demo){completeLevel(campaign,g.levelIndex,g.player.stars);save();}
   mode='won';$('demo-label').hidden=true;showDialog(demo?'demo':'win');
  }
 }else g.events=[];
 if(npcAuto&&!$('npc-dialogue').hidden){npcAutoTime-=dt;if(npcAutoTime<=0)leaveNPC();}
 if(mode==='rift'&&!paused){
  riftElapsed+=dt;const fall=Math.max(0,riftElapsed-.65);g.player.y=riftOrigin+fall*fall*200;g.player.on=false;g.player.vy=fall*400;
  $('dream-transition').style.opacity=String(Math.min(1,riftElapsed/1.7));
  if(riftElapsed>=2.8){enterLevel(7);toast('隐藏关 · 梦境。完成后会回到原来的旅途。');}
 }
 if(toastTime>0&&!paused){toastTime-=dt;if(toastTime<=0)$('toast').classList.remove('show');}
 if(chapterTime>0&&!paused){chapterTime-=dt;if(chapterTime<=0)$('chapter-intro').classList.remove('show');}
 syncMusic();updateHUD();scene.render(g,{dt:paused?0:dt,time:visualTime,mode,rift:mode==='rift'?Math.min(1,riftElapsed/2.8):0});if(!captureMode)requestAnimationFrame(frame);
}
addEventListener('resize',()=>scene.resize());
$('stage').addEventListener('webglcontextlost',e=>{e.preventDefault();paused=true;$('loading').hidden=false;$('loading').innerHTML='图形设备暂时不可用<br><small>请刷新页面重新进入，或开启浏览器硬件加速。</small>';});
await scene.hero.ready;scene.resize();scene.render(g,{dt:0,time:0,mode});$('loading').hidden=true;updateHUD();
window.__GAME__={state:g,scene,begin,enterLevel,music,get campaign(){return campaign;},get mode(){return mode;},get paused(){return paused;},snapshot(){const p=g.player;return {levelIndex:g.levelIndex,x:p.x,y:p.y,vx:p.vx,vy:p.vy,on:p.on,hp:p.hp,stars:p.stars,state:p.state,won:g.won,time:g.time,checkpoint:g.checkpoint.index,mode,paused,completed:[...campaign.completed],clues:[...campaign.clues],dreamUnlocked:campaign.dreamUnlocked,dreamCompleted:campaign.dreamCompleted};}};
if(captureMode){
 $('sound').textContent='游戏原声';
 window.__CAPTURE__={step(time,input={}){captureTime=time;captureInput=input;frame(1000+time*1000);},get events(){return capturedSoundEvents;},get enterSerial(){return enterSerial;}};
}
window.GAME_READY=true;if(!captureMode)requestAnimationFrame(frame);
