import assert from 'node:assert/strict';
import {createGame,stepGame,demoInput,resetGame,FIXED_DT} from './physics.mjs';
const passed=[];
function test(name,fn){fn();passed.push(name);console.log('PASS',name);}
const step=(g,input={})=>stepGame(g,{jumpHeld:true,...input},FIXED_DT);
// Controller-level NPC acknowledgement: no movement/collection/health is fabricated.
function tickDemo(g){const input=demoInput(g);if(input.interactPressed&&Math.abs(g.player.x+19-g.npc.x)<100)g.npc.talked=true;stepGame(g,input,FIXED_DT);}
function play(level,route){const g=createGame(level);if(route)g.route=[...route];const visited=new Set();let waits=0;
 for(let n=0;n<120*180&&!g.won;n++){tickDemo(g);if(g.player.on)visited.add(g.player.platformId);if(g.player.on&&Math.abs(g.player.vx)<10)waits++;}
 assert.ok(g.won,`stage ${level} must complete with normal controls`);assert.ok(g.player.stars>=9);assert.ok(g.deaths<=1);return {g,visited,waits};}

test('Eight chapters have genuinely different routes, lengths and mechanics',()=>{
 const games=Array.from({length:8},(_,i)=>createGame(i));
 const fingerprints=games.map(g=>JSON.stringify(g.platforms.map(p=>[p.x,p.y,p.w,p.kind])));
 assert.equal(new Set(fingerprints).size,8);assert.ok(new Set(games.map(g=>g.width)).size>=7);
 assert.equal(games[3].enemies.length,0);assert.ok(games[3].hazards.length>=4);
 assert.equal(games[4].platforms.filter(p=>p.kind==='moving').length,3);
 assert.ok(games[6].platforms.filter(p=>p.kind==='ice').length>=4);
 assert.ok(games[5].enemies.every(e=>e.speed>50));assert.ok(games[7].enemies.length<=2);
 for(const g of games){assert.equal(g.stars.length,12);if(g.clue)assert.notEqual(g.platforms[g.clue.platformId].kind,'moving');for(const q of g.platforms)if(q.checkpoint)assert.notEqual(q.kind,'moving');}
});

test('Every chapter completes through real movement, combat, mechanics and NPC interaction',()=>{
 const results=[];for(let level=0;level<8;level++){const{g}=play(level);results.push({level,time:+g.time.toFixed(2),stars:g.player.stars,damage:g.deaths,rideDistance:Math.round(g.rideDistance)});}
 console.log('  Route results',results);
});

test('Clear-sky upper and lower routes both collect enough, without requiring every branch',()=>{
 const upper=play(2),lower=play(2,createGame(2).alternateRoute);
 assert.ok(upper.visited.has(1)&&upper.visited.has(3));assert.ok(!upper.visited.has(2));
 assert.ok(lower.visited.has(2)&&lower.visited.has(4));
 assert.ok(upper.g.player.stars>=9&&lower.g.player.stars>=9);assert.ok(upper.g.player.stars<12&&lower.g.player.stars<12);
});

test('Rain warns for 0.9s before falling, damages under the drop, and is dodgeable',()=>{
 function setup(){const g=createGame(3),h=g.hazards[0],q=g.platforms[h.platformId];Object.assign(g.player,{x:h.x-19,y:q.y-72,vx:0,vy:0,on:true,platformId:q.id});return g;}
 const hit=setup();for(let i=0;i<96;i++)step(hit);assert.equal(hit.hazards[0].phase,'warning');assert.equal(hit.player.hp,3);
 let rainHit=false;for(let i=0;i<140;i++){step(hit);rainHit ||= hit.events.some(e=>e.type==='hit'&&e.reason==='rain');}
 assert.equal(rainHit,true);assert.equal(hit.player.hp,2);
 const dodge=setup();for(let i=0;i<240;i++)step(dodge,{left:i<45});assert.equal(dodge.player.hp,3);assert.equal(dodge.deaths,0);
 const demo=play(3).g;assert.equal(demo.deaths,0,'demo brakes before warned columns instead of tanking the rain');
});

test('Moving platforms physically carry grounded players and their collectibles',()=>{
 const g=createGame(4),q=g.platforms[1],p=g.player;Object.assign(p,{x:q.x+90,y:q.y-72,on:true,platformId:q.id,vx:0,vy:0});
 const offset=p.x-q.x,start=q.x;
 for(let i=0;i<240;i++){step(g);assert.ok(p.on);assert.ok(Math.abs(p.x-q.x-offset)<1e-7);}
 assert.ok(q.x-start>100);assert.ok(g.rideDistance>100);assert.equal(g.checkpoint.index,0);
 for(const s of g.stars.filter(s=>s.platformId===1))assert.ok(Math.abs(s.x-q.x-s.offsetX)<1e-8);
 const run=play(4);for(const id of[1,3,5])assert.ok(run.visited.has(id));
 assert.ok(run.g.rideDistance>3000);assert.ok(run.waits>120,'ferry route includes real waiting/riding, not teleportation');assert.equal(run.g.deaths,0);
});

test('The first ferry crossing cannot be skipped by sampled double-jump + repeated dash timing',()=>{
 let furthest=0,furthestAboveDock=0,attempts=0;
 for(let second=.15;second<=1.10;second+=.05)for(let phase=0;phase<.66;phase+=.06){
  const g=createGame(4),p=g.player,start=g.platforms[0],end=g.platforms[2];g.stars=[];
  for(const q of g.platforms)if(q.kind==='moving'){q.kind='solid';q.motion=undefined;q.x=q.baseX=-10000;}
  Object.assign(p,{x:start.x+start.w-p.w-1,y:start.y-p.h,on:true,platformId:0,vx:360});let used=false;
  for(let n=0;n<120*6&&!g.deaths;n++){
   const t=n*FIXED_DT,jump=n===0||(!used&&t>=second);if(t>=second)used=true;
   step(g,{right:true,jumpPressed:jump,dashPressed:t>=phase&&p.dashCooldown<=0});
   furthest=Math.max(furthest,p.x);if(p.y+p.h<=end.y)furthestAboveDock=Math.max(furthestAboveDock,p.x);
   assert.ok(!(p.on&&p.platformId===2),'static-to-static bypass detected');
  }
  assert.ok(start.x+start.w+1500<=end.x);attempts++;
 }
 console.log('  Air-skip attempts',attempts,'furthest x before falling',Math.round(furthest),'furthest while above dock',Math.round(furthestAboveDock),'far dock x',2180);
 assert.ok(furthestAboveDock<2180-100);
});

test('Ice preserves release momentum but still responds to counter-steering',()=>{
 function surface(level){const g=createGame(level),q=g.platforms[1];Object.assign(g.player,{x:q.x+100,y:q.y-72,vx:360,vy:0,on:true,platformId:1});return g;}
 const normal=surface(0),icy=surface(6);const initial=icy.player.x;
 for(let i=0;i<30;i++){step(normal);step(icy);}
 assert.equal(normal.player.vx,0);assert.ok(icy.player.vx>300);assert.ok(icy.player.x-initial>80);
 for(let i=0;i<60;i++)step(icy,{left:true});assert.ok(icy.player.vx<0);
});

test('Gate waits for NPC acknowledgement; physics never auto-starts conversation, retries retain it',()=>{
 const g=createGame(5),p=g.player,q=g.platforms.at(-1);Object.assign(p,{x:g.gate.x-40,y:q.y-72,on:true,platformId:q.id,stars:9});
 step(g);assert.equal(g.won,false);step(g,{interactPressed:true});assert.equal(g.npc.talked,false);assert.equal(g.won,false);assert.ok(!g.events.some(e=>e.type==='npc'));
 g.npc.talked=true;step(g);assert.equal(g.won,true);resetGame(g);assert.equal(g.levelIndex,5);assert.equal(g.npc.talked,true);
});

test('Moving platforms and rain phases remain deterministic across 30/144Hz render schedules',()=>{
 function sample(level,fps){const g=createGame(level);let accumulator=0,ticks=0;while(ticks<600){accumulator+=1/fps;while(accumulator+1e-12>=FIXED_DT&&ticks<600){tickDemo(g);accumulator-=FIXED_DT;ticks++;}}return {p:{x:g.player.x,y:g.player.y,hp:g.player.hp},plats:g.platforms.map(q=>[q.x,q.y,q.dx,q.dy]),rain:g.hazards.map(h=>[h.x,h.y,h.phase,h.active])};}
 for(const level of[3,4])assert.deepEqual(sample(level,30),sample(level,144));
});

console.log(JSON.stringify({passed:true,tests:passed.length,names:passed},null,2));
