/** Deterministic 2D gameplay for the 2.5D renderer. Distances are pixels, time is seconds. */
import {LEVELS} from './levels.mjs';
import {createLayout} from './layouts.mjs';
import {NPCS} from './npc-dialogue.mjs';
export const FIXED_DT = 1 / 120;
export const REQUIRED_STARS = 9;
export const TOTAL_STARS = 12;
export const TUNING = Object.freeze({ speed: 360, groundAcceleration: 2500, airAcceleration: 1900,
  groundBrake: 3100, airBrake: 600, gravity: 1700, jump: 660, doubleJump: 620,
  coyote: 0.13, buffer: 0.14, dashSpeed: 820, dashDuration: 0.16, dashCooldown: 0.66 });

const approach = (value, target, amount) => value < target ? Math.min(value + amount,target) : Math.max(value - amount,target);
const overlaps = (a,b) => a.x < b.x+b.w && a.x+a.w > b.x && a.y < b.y+b.h && a.y+a.h > b.y;
const emit = (g,type,x,y,extra={}) => g.events.push({type,x,y,...extra});

function makePlayer() {
  return {x:160,y:508,w:38,h:72,vx:0,vy:0,face:1,on:true,hp:3,stars:0,
    dashTime:0,dashCooldown:0,slash:0,attackCooldown:0,attackId:0,attackHits:new Set(),
    inv:0,landSquash:0,coyote:TUNING.coyote,jumpBuffer:0,jumpsUsed:0,platformId:0,
    distance:0,state:'idle'};
}

export function createGame(levelIndex=0) {
  if(!Number.isInteger(levelIndex)||levelIndex<0||levelIndex>=8) levelIndex=0;
  const config=LEVELS[levelIndex];
  const routeConfig=createLayout(levelIndex),{platforms,gate,width,route}=routeConfig;
  const stars=[];
  for(const q of platforms) {
    for(let n=0;n<routeConfig.starCounts[q.id];n++){
      const fraction=q.kind==='moving'?(n===0?.34:.66):q.id===platforms.length-1&&routeConfig.starCounts[q.id]>1?(n===0?.45:.62):(n===0?.58:.78),offsetX=q.w*fraction,offsetY=n===0?-48:-52;
      stars.push({id:stars.length,x:q.x+offsetX,y:q.y+offsetY,offsetX,offsetY,got:false,platformId:q.id});
    }
  }
  const enemies=routeConfig.enemyPlatforms.map((platformId,id)=>{
    const q=platforms[platformId];
    return {id,platformId,x:q.x+q.w*.68,y:q.y-46,w:50,h:46,hp:2,dead:false,face:-1,
      speed:routeConfig.enemySpeed||26,min:q.x+q.w*.52,max:q.x+q.w*.80,hurt:0};
  });
  const player=makePlayer();player.y=platforms[0].y-player.h;
  const cluePlatformId=routeConfig.cluePlatformId??config.clue?.platformId,q=config.clue?platforms[cluePlatformId]:null;
  const clue=q?{...config.clue,platformId:cluePlatformId,x:q.x+(config.clue.offset??100),y:q.y+(config.clue.yOffset??-72),got:false}:null;
  const hazards=(routeConfig.rainColumns||[]).map(([platformId,offsetX],id)=>({id,platformId,x:platforms[platformId].x+offsetX,y:-90,r:17,targetY:platforms[platformId].y,phase:'warning',active:true,progress:0,period:3.5,offset:id*.57,warningDuration:.9,fallDuration:.72,splashDuration:.32}));
  const npc={x:gate.x-120,y:gate.y,name:NPCS[levelIndex].name,starName:NPCS[levelIndex].star,talked:false};
  return {levelIndex,player,platforms,stars,enemies,clue,hazards,npc,route,alternateRoute:routeConfig.alternateRoute,checkpoint:{x:160,y:player.y,index:0},
    gate,width,time:0,won:false,deaths:0,events:[],demo:{target:0},rideDistance:0};
}

/** A full retry resets enemies, collectibles, life, and checkpoint together. */
export function resetGame(g) {
  const clueId=g.clue?.got?g.clue.id:null;
  const talked=g.npc?.talked===true;
  const fresh=createGame(g.levelIndex);
  if(fresh.clue?.id===clueId) fresh.clue.got=true;
  fresh.npc.talked=talked;
  for(const key of Object.keys(g)) delete g[key];
  Object.assign(g,fresh);
  return g;
}

function updateWorld(g){
  for(const q of g.platforms){
    const oldX=q.x,oldY=q.y;
    if(q.motion){const m=q.motion,offset=Math.sin(g.time*m.speed+m.phase)*m.amplitude;
      q.x=q.baseX+(m.axis==='x'?offset:0);q.y=q.baseY+(m.axis==='y'?offset:0);}
    q.dx=q.x-oldX;q.dy=q.y-oldY;
  }
  const support=g.platforms[g.player.platformId];
  if(g.player.on && support?.kind==='moving'){
    g.player.x+=support.dx;g.player.y+=support.dy;g.rideDistance+=Math.abs(support.dx);
  }
  for(const s of g.stars){const q=g.platforms[s.platformId];s.x=q.x+s.offsetX;s.y=q.y+s.offsetY;}
  for(const h of g.hazards){
    const t=(g.time+h.offset)%h.period;
    h.active=t<h.warningDuration+h.fallDuration+h.splashDuration;
    if(t<h.warningDuration){h.phase='warning';h.progress=t/h.warningDuration;h.y=-90;}
    else if(t<h.warningDuration+h.fallDuration){h.phase='fall';h.progress=(t-h.warningDuration)/h.fallDuration;h.y=-90+(h.targetY+90)*h.progress;}
    else{h.phase='splash';h.progress=Math.min(1,(t-h.warningDuration-h.fallDuration)/h.splashDuration);h.y=h.targetY;}
  }
}

function respawn(g, reason) {
  const p=g.player;
  // Falling always respawns, even inside hurt invulnerability, so there is no off-screen softlock.
  if(reason!=='fall' && (p.inv>0 || p.dashTime>0)) return;
  const hitAt={x:p.x+p.w/2,y:p.y+p.h/2};
  p.hp--;g.deaths++;
  if(p.hp<=0){
    const deaths=g.deaths,clueEvents=g.events.filter(event=>event.type==='clue');
    resetGame(g);g.deaths=deaths;
    g.events.push(...clueEvents);
    g.player.inv=1.5;
    emit(g,'hit',hitAt.x,hitAt.y,{reason,reset:true});
    return;
  }
  p.x=g.checkpoint.x;p.y=g.checkpoint.y;p.vx=0;p.vy=0;p.on=true;
  p.platformId=g.checkpoint.index;p.inv=1.4;p.dashTime=0;p.slash=0;
  p.jumpsUsed=0;p.jumpBuffer=0;p.coyote=TUNING.coyote;p.state='idle';
  emit(g,'hit',hitAt.x,hitAt.y,{reason,reset:false});
}

/** Call only with fixed simulation steps; rendering rate is intentionally irrelevant. */
export function stepGame(g, input={}, dt=FIXED_DT) {
  if(!Number.isFinite(dt)||dt<=0||dt>1/30+1e-8) throw new RangeError('Use fixed physics steps <= 1/30 second.');
  g.events=[];
  if(g.won) return g;
  g.time+=dt;
  updateWorld(g);
  const p=g.player;
  const direction=Number(!!input.right)-Number(!!input.left);
  p.inv=Math.max(0,p.inv-dt);p.slash=Math.max(0,p.slash-dt);
  p.attackCooldown=Math.max(0,p.attackCooldown-dt);p.dashCooldown=Math.max(0,p.dashCooldown-dt);
  p.landSquash=Math.max(0,p.landSquash-dt*5);
  p.coyote=p.on?TUNING.coyote:Math.max(0,p.coyote-dt);
  p.jumpBuffer=input.jumpPressed?TUNING.buffer:Math.max(0,p.jumpBuffer-dt);
  if(direction) p.face=direction;
  if(!p.on && p.coyote===0 && p.jumpsUsed===0) p.jumpsUsed=1;

  if(p.jumpBuffer>0 && p.dashTime<=0 && (p.on || p.coyote>0 || p.jumpsUsed<2)){
    const fromGround=p.on||p.coyote>0;
    p.vy=-(fromGround?TUNING.jump:TUNING.doubleJump);
    p.jumpsUsed=fromGround?1:2;p.on=false;p.coyote=0;p.jumpBuffer=0;
    emit(g,'jump',p.x+p.w/2,p.y+p.h,{double:!fromGround});
  }
  if(input.dashPressed && p.dashCooldown<=0){
    p.dashTime=TUNING.dashDuration;p.dashCooldown=TUNING.dashCooldown;
    p.vx=p.face*TUNING.dashSpeed;p.vy=0;
    emit(g,'dash',p.x+p.w/2,p.y+p.h*.55);
  }
  if(input.attackPressed && p.attackCooldown<=0){
    p.slash=.20;p.attackCooldown=.30;p.attackId++;p.attackHits.clear();
    emit(g,'attack',p.x+p.w/2+p.face*45,p.y+p.h*.5);
  }

  const prevX=p.x,prevBottom=p.y+p.h,wasOn=p.on;
  if(p.dashTime>0){
    p.vx=p.face*TUNING.dashSpeed;p.vy=0;
    p.dashTime=Math.max(0,p.dashTime-dt);
  }else{
    const icy=p.on&&g.platforms[p.platformId]?.kind==='ice';
    const accel=p.on?(icy?1100:TUNING.groundAcceleration):TUNING.airAcceleration;
    const brake=p.on?(icy?170:TUNING.groundBrake):TUNING.airBrake;
    p.vx=approach(p.vx,direction*TUNING.speed,(direction?accel:brake)*dt);
    if(!input.jumpHeld && p.vy < -260) p.vy=-260;
    p.vy=Math.min(1000,p.vy+TUNING.gravity*dt);
  }
  p.x=Math.max(0,Math.min(g.width-p.w,p.x+p.vx*dt));
  p.y+=p.vy*dt;p.on=false;p.platformId=-1;
  for(const q of g.platforms){
    if(p.vy>=0 && p.x+p.w>q.x && p.x<q.x+q.w && prevBottom<=q.y+.6 && p.y+p.h>=q.y){
      const fallSpeed=p.vy;
      p.y=q.y-p.h;p.vy=0;p.on=true;p.jumpsUsed=0;p.platformId=q.id;
      if(!wasOn && fallSpeed>160){p.landSquash=Math.min(1,fallSpeed/900);emit(g,'land',p.x+p.w/2,q.y,{force:fallSpeed});}
      if(q.checkpoint && q.kind!=='moving' && q.id>g.checkpoint.index){
        g.checkpoint={x:q.x+45,y:q.y-p.h,index:q.id};emit(g,'checkpoint',q.x+45,q.y);
      }
      break;
    }
  }
  p.distance+=Math.abs(p.x-prevX);
  if(p.y>900){respawn(g,'fall');return g;}
  for(const h of g.hazards){
    if(h.active && h.phase==='fall' && p.inv<=0 && Math.hypot(h.x-Math.max(p.x,Math.min(p.x+p.w,h.x)),h.y-Math.max(p.y,Math.min(p.y+p.h,h.y)))<h.r){respawn(g,'rain');return g;}
  }

  for(const s of g.stars){
    if(!s.got && Math.hypot(p.x+p.w/2-s.x,p.y+p.h*.5-s.y)<53){
      s.got=true;p.stars++;emit(g,'collect',s.x,s.y,{id:s.id});
    }
  }
  // Hidden story objects require deliberate E interaction, never passive touch/demo movement.
  if(input.interactPressed && g.clue && !g.clue.got && Math.hypot(p.x+p.w/2-g.clue.x,p.y+p.h*.5-g.clue.y)<=100){
    g.clue.got=true;emit(g,'clue',g.clue.x,g.clue.y,{id:g.clue.id,name:g.clue.name});
  }
  for(const e of g.enemies){
    if(e.dead) continue;
    e.hurt=Math.max(0,e.hurt-dt);
    e.x+=e.face*e.speed*dt;
    if(e.x<e.min){e.x=e.min;e.face=1;}
    if(e.x>e.max){e.x=e.max;e.face=-1;}
    e.y=g.platforms[e.platformId].y-e.h;
    const attackBox={x:p.face>0?p.x+p.w*.5:p.x+p.w*.5-112,y:p.y+7,w:112,h:74};
    if(p.slash>0&&!p.attackHits.has(e.id)&&overlaps(attackBox,e)){
      p.attackHits.add(e.id);e.hp--;e.hurt=.18;e.dead=e.hp<=0;
      emit(g,'hit',e.x+e.w/2,e.y+e.h/2,{target:'enemy',dead:e.dead});
    }
    if(!e.dead && overlaps(p,e) && p.inv<=0 && p.dashTime<=0){respawn(g,'enemy');return g;}
  }
  if(p.x+p.w/2>g.gate.x-42 && p.on && p.stars>=REQUIRED_STARS && g.npc.talked){
    g.won=true;emit(g,'win',g.gate.x,g.gate.y-80);
  }
  p.state=p.dashTime>0?'dash':p.slash>0?'attack':!p.on?(p.vy<0?'jump':'fall'):Math.abs(p.vx)>25?'run':'idle';
  return g;
}

/** Automated attract/demo mode: same controls, collisions, damage and collectibles as real play. */
export function demoInput(g) {
  const p=g.player;
  const result={left:false,right:!g.won,jumpPressed:false,jumpHeld:true,dashPressed:false,attackPressed:false,interactPressed:false};
  if(g.won) return result;
  if(p.on){
    const q=g.platforms[p.platformId];
    const next=g.platforms[g.route[g.route.indexOf(q?.id)+1]];
    if(q?.kind==='moving'){
      const center=p.x+p.w/2,aim=q.x+q.w*.55;
      result.right=center<aim-8;result.left=center>aim+8;
      if(next && next.x-(p.x+p.w)<172 && q.dx>=-.1){result.right=true;result.left=false;result.jumpPressed=true;}
    }else if(next?.kind==='moving'){
      if(p.x+p.w>=q.x+q.w-75){
        result.right=false;
        if(next.x-(p.x+p.w)<155 && next.dx>=0){result.right=true;result.jumpPressed=true;}
      }
    }else if(q && next && p.x+p.w>=q.x+q.w-29 && !(g.levelIndex===2&&q.id===0&&next.id===2)) result.jumpPressed=true;
    if(q&&next){g.demo.target=next.id;g.demo.takeoffY=q.y;}
  }
  if(!p.on && p.jumpsUsed===1 && p.vy>-90 && (g.demo.takeoffY??0)-g.platforms[g.demo.target]?.y>120)result.jumpPressed=true;
  const nearby=g.enemies.find(e=>!e.dead && Math.abs(e.y+e.h-(p.y+p.h))<55 && e.x>=p.x-10 && e.x-(p.x+p.w)<125);
  if(nearby){
    // Brake before contact. Only strike once actually within the normal attack rectangle.
    if(nearby.x-(p.x+p.w)<80) result.right=false;
    if(nearby.x-(p.x+p.w)<85 && p.attackCooldown<=0) result.attackPressed=true;
  }
  for(const h of g.hazards){
    if(h.active && ['warning','fall'].includes(h.phase) && h.x-(p.x+p.w)<155 && h.x>p.x-25 && p.x>g.platforms[h.platformId].x+20 && p.y+p.h<=h.targetY+20){result.right=false;result.left=!p.on&&p.vx>25;result.jumpPressed=false;}
  }
  if(!g.npc.talked && p.on && Math.abs(p.x+p.w/2-g.npc.x)<96 && Math.abs(p.y+p.h-g.npc.y)<25){
    result.right=false;result.left=false;result.jumpPressed=false;result.interactPressed=true;
  }
  return result;
}
