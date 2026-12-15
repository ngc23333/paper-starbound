import assert from 'node:assert/strict';
import {createGame,resetGame,stepGame,demoInput,FIXED_DT,TUNING,REQUIRED_STARS} from './physics.mjs';

const passed=[];
function test(name,fn){fn();passed.push(name);console.log('PASS',name);}
const step=(g,i={})=>stepGame(g,{jumpHeld:true,...i},FIXED_DT);
const empty=g=>{g.enemies=[];g.stars=[];return g;};

test('Nine platforms; all gaps/rises are inside the tuned traversal envelope',()=>{
  const g=createGame();assert.equal(g.platforms.length,9);assert.equal(g.stars.length,12);
  for(let k=0;k<g.platforms.length-1;k++){
    const a=g.platforms[k],b=g.platforms[k+1],gap=b.x-(a.x+a.w);
    assert.ok(gap>=90&&gap<=150);assert.ok(a.y-b.y<=85);
    const sim=empty(createGame()),p=sim.player;
    Object.assign(p,{x:a.x+a.w-65,y:a.y-p.h,vx:TUNING.speed,vy:0,on:true,platformId:k});
    let jumpCount=0;
    for(let j=0;j<180;j++){
      step(sim,{right:true,jumpPressed:j===0});
      jumpCount+=sim.events.filter(e=>e.type==='jump').length;
      if(p.on){assert.equal(p.platformId,k+1,`gap ${k} landing`);break;}
    }
    assert.equal(jumpCount,1);assert.equal(p.platformId,k+1,`gap ${k} reachable with one jump`);
  }
});

test('Normal running has at least a 135px takeoff window at every gap, not pixel-perfect jumps',()=>{
  const windows=[];
  for(let k=0;k<8;k++){
    const q=createGame().platforms[k],successful=[];
    for(let x=q.x+q.w-300;x<q.x+q.w;x++){
      const g=empty(createGame()),p=g.player;
      Object.assign(p,{x,y:q.y-p.h,vx:360,on:true,platformId:k});
      for(let n=0;n<180;n++){
        step(g,{right:true,jumpPressed:n===0});
        if(p.on||g.deaths){if(p.platformId===k+1)successful.push(x);break;}
      }
    }
    assert.ok(successful.length>=135,`gap ${k} needs a generous takeoff interval`);
    windows.push({from:k,to:k+1,minX:successful[0],maxX:successful.at(-1),width:successful.length});
  }
  assert.equal(windows[0].width,148);
  console.log('  Grounded single-jump windows',windows);
});

function playAtRenderFPS(fps){
  const g=createGame();let accumulator=0,frames=0;
  while(!g.won&&frames++<fps*60){
    accumulator+=1/fps;
    while(accumulator+1e-12>=FIXED_DT&&!g.won){const input=demoInput(g);if(input.interactPressed)g.npc.talked=true;stepGame(g,input,FIXED_DT);accumulator-=FIXED_DT;}
  }
  assert.equal(g.won,true,`${fps}fps demo must finish`);assert.equal(g.deaths,0);
  assert.equal(g.player.stars,12);assert.ok(g.player.stars>=REQUIRED_STARS);
  assert.ok(g.enemies.every(e=>e.dead));
  return {x:g.player.x,y:g.player.y,time:g.time,stars:g.player.stars,hp:g.player.hp,deaths:g.deaths};
}
test('30 / 60 / 144 Hz rendering yields identical complete, deathless gameplay',()=>{
  const a=playAtRenderFPS(30),b=playAtRenderFPS(60),c=playAtRenderFPS(144);
  assert.deepEqual(a,b);assert.deepEqual(b,c);console.log('  Demo result',a);
});

test('Coyote jump, double jump, and third-jump rejection',()=>{
  const g=empty(createGame()),p=g.player,q=g.platforms[0];
  p.x=q.x+q.w-1;p.vx=360;
  step(g,{right:true});assert.equal(p.on,false);
  for(let i=0;i<5;i++)step(g,{right:true});
  step(g,{right:true,jumpPressed:true});assert.ok(p.vy<-600);assert.equal(p.jumpsUsed,1);
  for(let i=0;i<12;i++)step(g,{right:true});
  step(g,{right:true,jumpPressed:true});assert.equal(p.jumpsUsed,2);assert.ok(p.vy<-590);
  const before=p.vy;step(g,{right:true,jumpPressed:true});assert.ok(p.vy>before,'third jump cannot reset upward speed');
});

test('Jump input buffered just before landing fires on the next grounded step',()=>{
  const g=empty(createGame()),p=g.player;
  Object.assign(p,{x:300,y:506,vy:400,on:false,jumpsUsed:2,coyote:0});
  step(g,{jumpPressed:true});assert.equal(p.on,true);assert.ok(p.jumpBuffer>0);
  step(g);assert.equal(p.on,false);assert.ok(p.vy<-600);assert.equal(p.jumpsUsed,1);
});

test('Holding W/Space gives a visibly higher jump than tapping',()=>{
  function height(held){const g=empty(createGame()),p=g.player,start=p.y;let high=start;
    for(let i=0;i<110;i++){step(g,{jumpPressed:i===0,jumpHeld:held||i<5});high=Math.min(high,p.y);}
    return start-high;}
  const long=height(true),short=height(false);assert.ok(long>120&&long<132);assert.ok(long-short>50);
});

test('Dash overrides walking speed cap, respects cooldown, and works in air',()=>{
  const g=empty(createGame()),p=g.player,start=p.x;
  step(g,{right:true,dashPressed:true});assert.equal(p.vx,820);assert.ok(p.dashTime>0);
  for(let i=0;i<18;i++)step(g,{right:true});
  assert.ok(p.x-start>120);const cooldown=p.dashCooldown;
  step(g,{right:true,dashPressed:true});assert.ok(p.dashCooldown<cooldown,'cooldown is not reset by rejected dash');
  for(let i=0;i<90;i++)step(g);
  step(g,{jumpPressed:true});step(g,{dashPressed:true});assert.equal(p.vy,0);assert.ok(p.dashTime>0);
});

test('Enemy feet follow platform height, and an attack hits each enemy at most once',()=>{
  const g=createGame(),p=g.player,e=g.enemies[0],q=g.platforms[e.platformId];
  e.speed=0;Object.assign(p,{x:e.x-90,y:q.y-p.h,vx:0,vy:0,on:true,platformId:q.id});
  step(g,{attackPressed:true});assert.equal(e.hp,1);assert.equal(e.y+e.h,q.y);
  for(let i=0;i<15;i++)step(g);assert.equal(e.hp,1);
  for(let i=0;i<30;i++)step(g);step(g,{attackPressed:true});assert.equal(e.dead,true);
});

test('Checkpoint respawn is grounded and falling during invulnerability cannot softlock',()=>{
  const g=empty(createGame()),p=g.player,q=g.platforms[3];
  Object.assign(p,{x:q.x+100,y:q.y-p.h-2,vy:400,on:false});step(g);
  assert.equal(g.checkpoint.index,3);
  p.y=1001;p.inv=1;step(g);assert.equal(p.hp,2);assert.equal(p.x,g.checkpoint.x);
  assert.equal(p.y+p.h,q.y);assert.equal(p.on,true);assert.equal(g.deaths,1);
});

test('Life exhaustion fully resets enemies/stars/checkpoint while retaining run death count',()=>{
  const g=createGame();g.player.hp=1;g.player.stars=1;g.stars[0].got=true;g.enemies[0].dead=true;
  g.player.y=1001;step(g);assert.equal(g.player.hp,3);assert.equal(g.player.stars,0);
  assert.ok(g.stars.every(s=>!s.got));assert.ok(g.enemies.every(e=>!e.dead));assert.equal(g.deaths,1);
  resetGame(g);assert.equal(g.deaths,0);assert.equal(g.time,0);
});

test('Leaving and returning to rest has no drift; opposite controls cancel',()=>{
  const g=empty(createGame());for(let i=0;i<45;i++)step(g,{right:true});
  for(let i=0;i<60;i++)step(g,{left:true,right:true});assert.equal(g.player.vx,0);
  const x=g.player.x;for(let i=0;i<30;i++)step(g);assert.equal(g.player.x,x);
});

console.log(JSON.stringify({passed:true,tests:passed.length,names:passed},null,2));
