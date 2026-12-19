// out, seat, rack and select are normalized animation phases. The remaining
// values are elapsed seconds within unpitched mechanical audio, so they must
// never be multiplied by the clip's duration or its playback speed.
export const FIELD_TIMING = Object.freeze({
  ak: Object.freeze({out:.152, seat:.514, rack:.701, select:.385, back:.089, close:.181, impact:.082}),
  cfv_m4a1: Object.freeze({out:.148, seat:.525, rack:.722, select:.405, back:.074, close:.151, impact:.068}),
  cfv_deagle: Object.freeze({out:.18, seat:.516, rack:.725, select:.353, back:.057, close:.102, impact:.060}),
  barrett: Object.freeze({out:.158, seat:.538, rack:.761, select:.535, back:.125, close:.243, impact:.110}),
});

export function reloadCueTimes(id, duration) {
  const cue = FIELD_TIMING[id];
  const rack = duration*cue.rack;
  const times = [duration*cue.out, Math.max(0,duration*cue.seat-cue.impact), rack];
  // Only this slide has two separate clips. The close clip's main contact
  // falls 2 ms after its onset. The other three clips contain both stops.
  if (id==='cfv_deagle') times.push(rack + cue.close - .002);
  return times;
}
