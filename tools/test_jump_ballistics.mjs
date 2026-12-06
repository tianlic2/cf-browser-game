import assert from 'node:assert/strict';
import {ballisticDisplacement,ballisticPeakRise} from '../scripts/player_jump_motion.js';
const g=21,v=Math.sqrt(2*g*1.90);
for(const fps of [30,60,120,240]){
 let y=0,vy=v,peak=0;
 for(let i=0;i<fps;i++){peak=Math.max(peak,y+ballisticPeakRise(vy,g,1/fps));y+=ballisticDisplacement(vy,g,1/fps);vy-=g/fps;}
 assert(Math.abs(peak-1.90)<1e-10);assert(Math.abs(y-(v-.5*g))<1e-10);
}
console.log('PASS: identical 1.90m ballistic apex and displacement at 30/60/120/240Hz');
