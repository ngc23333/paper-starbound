/** Original synthesized action effects; background music is managed by music.mjs. */
export const ORIGINAL_TONES=Object.freeze({
 jump:Object.freeze([380,640,.12]),dash:Object.freeze([240,80,.16]),
 land:Object.freeze([100,42,.12]),collect:Object.freeze([750,1300,.19]),
 attack:Object.freeze([270,90,.10]),hit:Object.freeze([100,45,.18]),
 checkpoint:Object.freeze([440,880,.4]),win:Object.freeze([660,1320,.7]),
 clue:Object.freeze([550,1650,.8]),rift:Object.freeze([180,35,1.7]),
 step:Object.freeze([90,70,.035])
});

/** Shared by live AudioContext playback and OfflineAudioContext video export.
 * Frequency, waveform, gain envelope and node lifetime match the original sound(). */
export function scheduleOriginalSound(context,type,when=context.currentTime,destination=context.destination){
 const [a,b,dur]=ORIGINAL_TONES[type]||ORIGINAL_TONES.step;
 const osc=context.createOscillator(),gain=context.createGain();
 osc.type=['collect','win','clue'].includes(type)?'sine':'triangle';
 osc.frequency.setValueAtTime(a,when);
 osc.frequency.exponentialRampToValueAtTime(b,when+dur);
 gain.gain.setValueAtTime(.0001,when);
 gain.gain.exponentialRampToValueAtTime(type==='step'?.012:.055,when+.009);
 gain.gain.exponentialRampToValueAtTime(.0001,when+dur);
 osc.connect(gain).connect(destination);
 osc.start(when);osc.stop(when+dur+.015);
 osc.onended=()=>{osc.disconnect();gain.disconnect();};
 return {oscillator:osc,gain,duration:dur+.015};
}
