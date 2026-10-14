import {orbyPose} from './orby-character.mjs';
// A continuous, time-based rig: the website and extension use exactly these cues.
export function orbyMotion(state, time, {reduced=false, x=0, y=0, level=0}={}) {
  const p=orbyPose(state);level=Number.isFinite(level)?Math.max(0,Math.min(1,level)):0;
  if(reduced)return {...p,turn:0,lift:0,eyeX:0,eyeY:0,left:-p.arm,right:p.arm,feet:0};
  const rest=state==='resting', think=state==='thinking', listen=state==='listening', wave=state==='greeting', happy=state==='celebrating';
  const blink=time%5.8>5.62?Math.max(.08,Math.abs((time%5.8-5.71)/.09)):1;
  return {...p,
    tilt:p.tilt+(think?Math.sin(time*3.6)*.13:listen?Math.sin(time*2.2)*.045:rest?Math.sin(time*.8)*.025:Math.sin(time*1.5)*.012),
    turn:x*.22+(think?Math.sin(time*2.5)*.23:0),
    lift:happy?Math.max(0,Math.sin(time*6))*.15:Math.sin(time*(rest?.9:1.6))*.035,
    eye:p.eye*(rest?1:blink),eyeX:x*.05+(think?Math.sin(time*2.5)*.10:0),eyeY:y*.025+(think?.025:0),
    left:listen?-.8+Math.sin(time*2)*.10:-p.arm,
    right:wave?1.4+Math.sin(time*8)*.3:p.arm+(happy?Math.sin(time*6)*.2:think?Math.sin(time*3.6)*.18:state==='speaking'?level*.16:0),
    mouth:state==='speaking'?.018+level*.18:listen?.025:p.mouth,
    antenna:p.antenna+(listen?Math.sin(time*4)*.20:think?Math.sin(time*4.8)*.18:Math.sin(time*1.6)*.035),
    feet:rest?0:Math.sin(time*(happy?6:1.6))*.045,
  };
}
