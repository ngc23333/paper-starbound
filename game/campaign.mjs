/** Campaign state contains progress only; the caller owns scenes, dialogs and dream transitions. */
import {CLUE_IDS as LEVEL_CLUE_IDS} from './levels.mjs';
export const REGULAR_LEVEL_COUNT = 7;
export const DREAM_LEVEL = 7;
export const CLUE_IDS = Object.freeze([...LEVEL_CLUE_IDS]);
const SCORE_TO_CLEAR = 9, MAX_SCORE = 12;
const validLevel = id => Number.isInteger(id) && id >= 0 && id <= DREAM_LEVEL;
const score = value => typeof value === 'number' && Number.isFinite(value) ? Math.min(MAX_SCORE,Math.max(0,Math.floor(value))) : 0;
const unique = values => [...new Set(values)];

/** Invalid/old storage is repaired without trusting keys, indexes or boolean unlock claims. */
export function createCampaign(saved) {
  if(typeof saved==='string') {try {saved=JSON.parse(saved);} catch {saved=null;}}
  if(!saved || typeof saved!=='object' || Array.isArray(saved)) saved={};
  const completed=unique((Array.isArray(saved.completed)?saved.completed:[]).filter(id=>Number.isInteger(id)&&id>=0&&id<REGULAR_LEVEL_COUNT)).sort((a,b)=>a-b);
  const clues=CLUE_IDS.filter(id=>Array.isArray(saved.clues)&&saved.clues.includes(id));
  const bestStars=Array.from({length:8},(_,i)=>score(Array.isArray(saved.bestStars)?saved.bestStars[i]:0));
  const dreamUnlocked=clues.length===CLUE_IDS.length;
  const c={completed,bestStars,clues,dreamUnlocked,dreamCompleted:dreamUnlocked&&saved.dreamCompleted===true,currentLevel:0,pendingReturn:null};
  if(validLevel(saved.currentLevel)&&canEnter(c,saved.currentLevel)) c.currentLevel=saved.currentLevel;
  // This marker can survive reload. An exact mid-level game snapshot stays in the controller.
  const back=saved.pendingReturn;
  if(dreamUnlocked && back && typeof back==='object' && !Array.isArray(back) && Number.isInteger(back.levelIndex) && back.levelIndex>=0 && back.levelIndex<REGULAR_LEVEL_COUNT && canEnter(c,back.levelIndex)) {
    c.pendingReturn={levelIndex:back.levelIndex};
  }
  return c;
}

export function canEnter(c,id) {
  if(!validLevel(id)) return false;
  if(id===DREAM_LEVEL) return c?.dreamUnlocked===true;
  const completed=Array.isArray(c?.completed)?c.completed:[];
  return id===0 || completed.includes(id) || completed.includes(id-1);
}

/** Returns true only for the first achievement. Replays can improve the best score. */
export function completeLevel(c,levelIndex,stars) {
  if(!canEnter(c,levelIndex) || typeof stars!=='number' || !Number.isFinite(stars) || stars<SCORE_TO_CLEAR) return false;
  c.bestStars[levelIndex]=Math.max(c.bestStars[levelIndex]||0,score(stars));
  if(levelIndex===DREAM_LEVEL){
    if(c.dreamCompleted) return false;
    c.dreamCompleted=true;return true;
  }
  if(c.completed.includes(levelIndex)) return false;
  c.completed.push(levelIndex);c.completed.sort((a,b)=>a-b);
  return true;
}

/** Returns true ONLY on the third unique clue: use this one-shot signal to enter the dream. */
export function collectClue(c,id) {
  if(!CLUE_IDS.includes(id)||c.clues.includes(id)) return false;
  c.clues.push(id);
  if(c.clues.length===CLUE_IDS.length&&!c.dreamUnlocked){c.dreamUnlocked=true;return true;}
  return false;
}

export function serializeCampaign(c) {
  return JSON.stringify(createCampaign(c));
}
