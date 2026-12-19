// Quiet, asymmetric breathing. The legs and soles never inherit this motion.
export const FOX_BREATH_PERIOD = 4.2;
export function breathing(phase){
  const p=phase*2*Math.PI/FOX_BREATH_PERIOD;
  return Math.sin(p)*.84+.16*Math.sin(p*2-.37);
}
