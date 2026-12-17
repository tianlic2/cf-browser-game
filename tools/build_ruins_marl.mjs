// Periodic mineral weathering field. RGB is linear data, not an albedo.
// R: relief of a 1.22 m sample. G: exposed mineral. B: larger damp pockets.
import {writeFileSync} from 'node:fs';
import {PNG} from '../lingyin-map/node_modules/pngjs/lib/png.js';
const S=512, pixels=new PNG({width:S,height:S});
let seed=55151;
const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
const clamp=x=>Math.max(0,Math.min(1,x)),byte=x=>Math.round(255*clamp(x));
const hermite=x=>x*x*(3-2*x);
const table=Float32Array.from({length:512*512},rand);
function noise(x,y,p,q=p){
  x*=p;y*=q;
  const i=Math.floor(x),j=Math.floor(y),a=i&(p-1),b=(i+1)&(p-1),c=(j&(q-1))*512,d=((j+1)&(q-1))*512;
  const u=hermite(x-i),v=hermite(y-j);
  return ((1-u)*table[a+c]+u*table[b+c])*(1-v)+((1-u)*table[a+d]+u*table[b+d])*v;
}
for(let j=0;j<S;j++)for(let i=0;i<S;i++){
  const x=i/S,y=j/S;
  const a=x+.057*noise(x,y,4,8)+.009*noise(x,y,32);
  const b=y+.036*noise(x,y,8,4)+.008*noise(x,y,32,16);
  const grain=rand(),sand=noise(x,y,256);
  const wash=noise(a,b,8)*.49+noise(a,b,16,32)*.28+noise(a,b,64)*.16+sand*.07;
  const bed=noise(a,b,16,128)*.36+noise(a,b,64,128)*.28+noise(a,b,128)*.18+grain*.18;
  const field=.39*noise(a,b,32)+.36*noise(a,b,64)+.25*noise(x,y,128);
  const cavity=hermite(clamp((.267-field+.095*(grain-.5)+.17*(.5-wash))*10));
  const pores=clamp((.213-sand+.17*(grain-.5)+.12*(.5-bed))*7);
  const chipped=hermite(clamp((.414-wash+.18*(field-.5))*14));
  const deposit=clamp((bed-.59)*3.8)*clamp((wash-.33)*5);
  const height=.19+.38*field+.21*bed+.095*grain+.102*(wash-.5)+.06*deposit-.35*cavity-.13*pores-.195*chipped;
  const at=4*(i+j*S);
  pixels.data[at]=byte(height);
  pixels.data[at+1]=byte(.34*bed+.16*field+.24*grain+.26*sand-.24*cavity-.21*pores+.21*deposit);
  pixels.data[at+2]=byte(.53+1.28*(wash-.5)+.16*(field-.5)-.138*chipped-.09*cavity);
  pixels.data[at+3]=255;
}
writeFileSync(new URL('../assets/lingyin/hall-preview/ruins-marl.png',import.meta.url),PNG.sync.write(pixels,{colorType:2}));
