// Emit the same architectural trim used at runtime for the indirect light bake.
import {registerHooks} from 'node:module';
import {readFileSync,writeFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
registerHooks({resolve(s,c,next){
  if(s==='three'||s.startsWith('three/addons/')){
    const f=s==='three'?'build/three.module.js':s.replace('three/addons/','examples/jsm/');
    return {url:new URL('../vendor/three/'+f,import.meta.url).href,shortCircuit:true};
  }
  return next(s,c);
}});
const T=await import('three');
const {buildDetails}=await import('../scripts/old_quarter.js');
const {makeKit}=await import('../scripts/foundry_kit.js');
const data=JSON.parse(gunzipSync(readFileSync(new URL('../assets/ui/field/quarter-survey.u8',import.meta.url))));
const kit=makeKit(new T.Group(),new Proxy({},{get:()=>new T.MeshBasicMaterial()}),[],[],[]);
buildDetails(data,kit);
const parts=kit.flush('trim',false).children.filter(m=>!['trim-water','trim-grate','trim-lamp'].includes(m.name));
const dataOut=Buffer.concat(parts.map(m=>Buffer.from(m.geometry.attributes.position.array.buffer)));
writeFileSync(process.argv[2],dataOut);
console.log(dataOut.length/36,'trim triangles');
