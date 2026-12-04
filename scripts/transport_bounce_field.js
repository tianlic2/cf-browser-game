// Packed sky visibility and directional first-bounce irradiance in ship space.
export const shipSkySamplingGLSL = `
uniform sampler2D uShipSkyAccess;
vec3 shipSkySample(vec2 cell,float layer){
  vec2 tile=vec2(mod(layer,8.),floor(layer/8.))*vec2(61.,161.);
  return texture2D(uShipSkyAccess,(tile+cell+.5)/vec2(488.,1387.)).rgb;
}
`;
export const shipDaylightGLSL = shipSkySamplingGLSL + `
vec2 skyLayer(vec2 cell,float layer){
  return shipSkySample(cell,layer).rg;
}
// One filtered XZ tile for each height and signed normal axis. Reading
// just the participating faces costs two samples on flat deck or walls.
vec3 cargoBounceFace(vec3 cell,float face){
  vec2 uv=(vec2(cell.x+41.*floor(cell.y),805.+97.*face+cell.z)+.5)/vec2(488.,1387.);
  vec3 lo=texture2D(uShipSkyAccess,uv).rgb;
  vec3 hi=texture2D(uShipSkyAccess,uv+vec2(41./488.,0.)).rgb;
  return 2.*mix(lo*lo,hi*hi,fract(cell.y));
}
vec3 cargoBounce(vec3 world,vec3 outward){
  float edge=1.-smoothstep(35.,38.4,abs(world.z));
  edge*=1.-smoothstep(7.2,8.14,world.y);
  edge*=smoothstep(-.30,-.02,world.y)*(1.-smoothstep(14.5,16.,abs(world.x)));
  if(edge<=.001)return vec3(0.);
  vec3 cell=clamp((world+.19*outward-vec3(-16.,.14,-38.4))/.8,vec3(0.),vec3(40.,9.999,96.));
  vec3 w=outward*outward, flux=vec3(0.);
  if(w.x>.005)flux+=w.x*cargoBounceFace(cell,outward.x>=0.?0.:1.);
  if(w.y>.005)flux+=w.y*cargoBounceFace(cell,outward.y>=0.?2.:3.);
  if(w.z>.005)flux+=w.z*cargoBounceFace(cell,outward.z>=0.?4.:5.);
  return edge*flux;
}
`;
