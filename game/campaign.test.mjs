import assert from 'node:assert/strict';
import {createGame,stepGame,demoInput,resetGame,FIXED_DT} from './physics.mjs';
import {LEVELS,DIPPER} from './levels.mjs';
import {createCampaign,completeLevel,collectClue,serializeCampaign,canEnter,CLUE_IDS} from './campaign.mjs';

const passed=[];
function test(name,fn){fn();passed.push(name);console.log('PASS',name);}
function runDemo(levelIndex){
  const g=createGame(levelIndex);
  for(let n=0;n<120*180&&!g.won;n++){const input=demoInput(g);if(input.interactPressed)g.npc.talked=true;stepGame(g,input,FIXED_DT);}
  assert.equal(g.won,true,`level ${levelIndex} is winnable`);
  assert.ok(g.deaths<=1,`level ${levelIndex} cannot loop on damage`);
  assert.ok(g.player.stars>=9);assert.ok(g.player.hp>=2);
  return g;
}

test('Fresh campaign unlocks only chapter 0; there are seven ordinary Dipper stars',()=>{
  const c=createCampaign();assert.deepEqual(c.completed,[]);assert.equal(c.bestStars.length,8);
  assert.equal(DIPPER.length,7);assert.equal(LEVELS.length,8);assert.equal(canEnter(c,0),true);
  for(let i=1;i<8;i++)assert.equal(canEnter(c,i),false);
  for(const i of [-1,8,99,1.5,'0',NaN])assert.equal(canEnter(c,i),false);
});

test('All seven ordinary chapters complete by real inputs; rewards are one-shot and dream stays secret',()=>{
  const c=createCampaign(),results=[];
  assert.equal(completeLevel(c,1,12),false,'locked chapter cannot be rewarded');
  assert.equal(completeLevel(c,0,8),false,'insufficient collection is not a clear');
  for(let i=0;i<7;i++){
    assert.equal(canEnter(c,i),true);
    const g=runDemo(i);results.push({level:i,time:+g.time.toFixed(3),stars:g.player.stars});
    assert.equal(g.clue?.got??false,false,'demo never presses E or collects hidden clues');
    assert.equal(completeLevel(c,i,9),true);assert.equal(completeLevel(c,i,12),false);
    assert.equal(c.bestStars[i],12);
  }
  assert.deepEqual(c.completed,[0,1,2,3,4,5,6]);assert.equal(c.dreamUnlocked,false);
  assert.equal(c.dreamCompleted,false);assert.equal(canEnter(c,7),false);
  console.log('  Chapter demos',results);
});

test('Three UNIQUE clues unlock dream exactly once, independent of normal clearing',()=>{
  const c=createCampaign();let triggers=0;
  for(const id of ['unknown',CLUE_IDS[0],CLUE_IDS[0],CLUE_IDS[1],CLUE_IDS[1],CLUE_IDS[2],CLUE_IDS[2],CLUE_IDS[0]]) triggers+=Number(collectClue(c,id));
  assert.equal(triggers,1);assert.deepEqual(c.clues,CLUE_IDS);assert.equal(c.dreamUnlocked,true);
  assert.equal(canEnter(c,7),true);assert.deepEqual(c.completed,[]);
  assert.equal(c.dreamCompleted,false);
});

test('Dream completion is separate from the seven ordinary achievements and preserves return marker',()=>{
  const c=createCampaign();for(let i=0;i<6;i++)completeLevel(c,i,12);
  CLUE_IDS.forEach(id=>collectClue(c,id));c.currentLevel=7;c.pendingReturn={levelIndex:6};
  const restored=createCampaign(serializeCampaign(c));
  assert.equal(restored.currentLevel,7);assert.deepEqual(restored.pendingReturn,{levelIndex:6});
  const dream=runDemo(7);assert.equal(completeLevel(restored,7,dream.player.stars),true);
  assert.equal(completeLevel(restored,7,12),false);assert.equal(restored.dreamCompleted,true);
  assert.deepEqual(restored.completed,[0,1,2,3,4,5]);
  assert.deepEqual(restored.pendingReturn,{levelIndex:6},'controller decides when to consume return marker');
  restored.currentLevel=restored.pendingReturn.levelIndex;restored.pendingReturn=null;
  const snow=createGame(restored.currentLevel);snow.clue.got=restored.clues.includes(snow.clue.id);
  assert.equal(snow.levelIndex,6);assert.equal(snow.clue.got,true);
  assert.equal(collectClue(restored,'snow-crystal'),false,'returning cannot retrigger dream');
});

test('Each story clue requires E within 100px, emits once, and survives full death/reset',()=>{
  for(const config of LEVELS.filter(level=>level.clue)){
    const g=createGame(config.id),p=g.player,q=g.platforms[g.clue.platformId];
    assert.notEqual(q.kind,'moving','clues stay on safe stationary platforms');
    assert.equal(g.clue.y,q.y+config.clue.yOffset);
    Object.assign(p,{x:g.clue.x-p.w/2,y:q.y-p.h,vx:0,vy:0,on:true,platformId:q.id});
    stepGame(g,{jumpHeld:true},FIXED_DT);assert.equal(g.clue.got,false,'standing near is not enough');
    p.x=g.clue.x-200;stepGame(g,{interactPressed:true},FIXED_DT);assert.equal(g.clue.got,false,'E at distance does not collect');
    Object.assign(p,{x:g.clue.x-p.w/2,y:q.y-p.h,vx:0,vy:0,on:true,platformId:q.id});
    stepGame(g,{interactPressed:true},FIXED_DT);assert.equal(g.clue.got,true);
    assert.equal(g.events.filter(e=>e.type==='clue').length,1);
    stepGame(g,{interactPressed:true},FIXED_DT);assert.equal(g.events.filter(e=>e.type==='clue').length,0);
    g.player.hp=1;g.player.y=1001;stepGame(g,{},FIXED_DT);
    assert.equal(g.levelIndex,config.id);assert.equal(g.clue.got,true);assert.equal(g.player.hp,3);
    assert.equal(g.player.y+g.player.h,g.platforms[0].y);
    resetGame(g);assert.equal(g.levelIndex,config.id);assert.equal(g.clue.got,true);
  }
});

test('A clue collected on the same step as a fatal collision still reaches the campaign controller',()=>{
  const g=createGame(3),p=g.player,q=g.platforms[g.clue.platformId];
  Object.assign(p,{x:g.clue.x-p.w/2,y:q.y-p.h,vx:0,vy:0,on:true,hp:1,platformId:q.id});
  g.enemies=[{id:90,platformId:q.id,x:p.x,y:q.y-46,w:50,h:46,hp:2,dead:false,face:1,speed:0,min:p.x,max:p.x,hurt:0}];
  stepGame(g,{interactPressed:true},FIXED_DT);
  assert.equal(g.player.hp,3);assert.equal(g.levelIndex,3);assert.equal(g.clue.got,true);
  assert.equal(g.events.filter(e=>e.type==='clue').length,1);
  assert.equal(g.events.some(e=>e.type==='hit'&&e.reset),true);
});

test('Distinct stage layouts keep valid routes and safe checkpoints (mechanic traversal tested separately)',()=>{
  for(let level=0;level<8;level++){
    const g=createGame(level);assert.equal(g.stars.length,12);
    for(const id of g.route)assert.equal(g.platforms[id].id,id);
    for(const q of g.platforms){assert.ok(q.w>0&&q.h>0);if(q.checkpoint)assert.notEqual(q.kind,'moving');}
    assert.equal(g.gate.y,g.platforms.at(-1).y);assert.ok(g.gate.x<g.width);
  }
});

test('Storage validation rejects malformed fields, duplicate clues and false unlock claims',()=>{
  assert.deepEqual(createCampaign('not json'),createCampaign());assert.deepEqual(createCampaign('[]'),createCampaign());
  const c=createCampaign({completed:[-1,0,0,1,7,8,'2',null],bestStars:[-4,99,'4',NaN],
    clues:['rain-flower','unknown','rain-flower'],dreamUnlocked:true,dreamCompleted:true,currentLevel:7,
    pendingReturn:{levelIndex:99},arbitrary:'discard me'});
  assert.deepEqual(c.completed,[0,1]);assert.deepEqual(c.bestStars,[0,12,0,0,0,0,0,0]);
  assert.deepEqual(c.clues,['rain-flower']);assert.equal(c.dreamUnlocked,false);assert.equal(c.dreamCompleted,false);
  assert.equal(c.currentLevel,0);assert.equal(c.pendingReturn,null);assert.equal('arbitrary'in c,false);
  assert.deepEqual(createCampaign(serializeCampaign(c)),c);
  const repaired=createCampaign({completed:[0,1,2,3,4,5],clues:CLUE_IDS,dreamUnlocked:false,currentLevel:7,
    pendingReturn:{levelIndex:6,x:Infinity,html:'not retained'}});
  assert.equal(repaired.dreamUnlocked,true);assert.equal(repaired.currentLevel,7);
  assert.deepEqual(repaired.pendingReturn,{levelIndex:6});
  const before=serializeCampaign(repaired);assert.equal(completeLevel(repaired,7,Infinity),false);
  assert.equal(completeLevel(repaired,7,NaN),false);assert.equal(completeLevel(repaired,7,'12'),false);
  assert.equal(serializeCampaign(repaired),before);
});

test('Invalid level indexes safely fall back to the original chapter',()=>{
  for(const id of [-1,8,99,NaN,1.4,'6',null])assert.equal(createGame(id).levelIndex,0);
});

console.log(JSON.stringify({passed:true,tests:passed.length,names:passed},null,2));
