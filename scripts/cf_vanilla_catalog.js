// Network and saved-loadout IDs remain stable. The catalogue exposes the
// nominal event times. The active sound engine uses the actual action duration.
import { FIELD_TIMING, reloadCueTimes } from './field_timing.js';

function createSpec(id,sourceId,name,type,magSize,selectDuration,reloadDuration) {
  const sidearm = id==='cfv_deagle';
  const actions = sidearm ? ['release','seat','open','close'] : ['release','seat','rack'];
  const offsets = reloadCueTimes(id,reloadDuration);
  return {id,sourceId,name,type,magSize,selectDuration,reloadDuration,
    fireClips:['fire'],fireSound:'shot',fireEvents:[],
    selectEvents:[{audio:sidearm?'draw':'rack', time:selectDuration*FIELD_TIMING[id].select}],
    reloadEvents:actions.map((audio,i)=>({audio,time:offsets[i]}))};
}
export const CF_VANILLA=[
  createSpec('cfv_m4a1','m4a1','M4A1（普通）','rifle',30,.96666667,3.18518519),
  createSpec('cfv_deagle','deagle','沙漠之鹰（普通）','pistol',7,1.08571429,2)
];
