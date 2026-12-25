// Original punches for the ceremonial harness and panel dies for the chassis.
// Coordinates run bottom to top, just like panelGrid. Each die occupies a
// square inset in a shared linear texture. No loaded assets or extra meshes.
import * as T from '../vendor/three/build/three.module.js';
export const dies=Object.freeze({rose:1,bevor:2,tracery:3,brocade:4,standard:5,sallet:6,shell:7,jaw:8,visor:9});
let atlas;
export function armorRelief(){
  if(atlas)return atlas;
  if(typeof document==='undefined')return null;
  const tile=384,n=tile*3,canvas=document.createElement('canvas');
  canvas.width=canvas.height=n;
  const c=canvas.getContext('2d',{willReadFrequently:true});
  const gold='#ff0000',gilt='#990800',ink='#00fc00',cut='#009300',plain='#000',patina='#003a00';
  c.fillStyle=plain;c.fillRect(0,0,n,n);
  function stamp(id,draw){
    const k=id-1;
    c.save();
    c.translate(k%3*tile+8,Math.floor(k/3)*tile+8);
    c.scale((tile-16)/384,(tile-16)/384);
    c.beginPath();c.rect(-3,-3,390,390);c.clip();
    c.lineJoin=c.lineCap='round';
    draw();c.restore();
  }
  function path(d,color=gold,w=0){
    const p=new Path2D(d);
    if(w){c.strokeStyle=color;c.lineWidth=w;c.stroke(p)}
    else{c.fillStyle=color;c.fill(p)}
  }
  function place(x,y,r,s,draw){
    c.save();c.translate(x,y);c.rotate(r);c.scale(s,s);draw();c.restore();
  }
  function braid(x,y,count,span,h){
    const dx=span/count;
    for(let j=0;j<count;j++){
      const a=x+dx*j,b=a+dx;
      for(const s of [-1,1])path('M'+a+' '+y+' q'+dx/2+' '+h*s+' '+dx+' 0',gilt,1.7);
      path('M'+(a+dx*.42)+' '+y+'l'+dx*.08+' 2 2 -2 -2 -2Z',gold);
    }
  }
  function scroll(){
    path('M0 0 Q15 44 57 51 C108 58 93 6 69 16 C48 24 69 42 74 29',cut,6);
    path('M0 0 Q15 44 57 51 C108 58 93 6 69 16 C48 24 69 42 74 29',gold,3.5);
    path('M19 29 Q7 57 42 75 Q31 65 31 54 Q41 66 56 63 Q41 56 34 42ZM27 37 Q37 32 34 12 Q52 28 41 44Z M86 43 Q98 32 110 54 Q103 48 93 58 L82 61Z',gilt);
    path('M1 0 Q26 27 31 4 Q49 16 53 11 M21 37 Q23 51 32 62 M83 47 Q107 41 105 23',gold,1.5);
  }
  function sun(x,y,r){
    place(x,y,0,r/48,()=>{
      for(let j=0;j<32;j++)place(0,0,j*Math.PI/16,1,()=>{
        path('M-1 19 L0 '+(j%2?34:48)+' 1 19Z',gold);
      });
      path('M-16 0 A16 16 0 1 0 16 0 A16 16 0 1 0 -16 0',gold,2.7);
      for(let j=0;j<8;j++)place(0,0,j*Math.PI/4,1,()=>path('M0 0 Q6 6 0 13 Q-6 6 0 0',gold));
    });
  }
  stamp(dies.rose,()=>{
    for(const d of [11,18]){
      path('M'+d+' 15 V365 H'+(384-d)+' V15',d===11?cut:gilt,2);
    }
    path('M187 34 C163 106 234 132 182 217 L194 218 C250 147 170 101 187 34 M195 82 L229 95 192 93 M196 133 L168 153 204 144 M207 170 L231 184 201 179',ink);
    for(const [x,y,r,s] of [[187,84,.62,.74],[202,115,-.78,.97],[206,145,.96,.84]]){
      place(x,y,r,s,()=>{
        path('M0 0 Q-39 20 -26 66 L-17 61 L-15 79 L-8 77 L0 98 L7 75 L15 77 L16 61 L25 67 Q40 23 0 0',ink);
        path('M0 0 L0 80 M0 17 L18 42 M0 35 L-16 54',plain,2.4);
      });
    }
    place(191,253,.12,1,()=>{
      c.scale(1.13,.82);
      for(let i=0;i<6;i++)place(0,0,i*1.047,1,()=>path('M-32 59 Q-2 84 0 124 Q11 84 34 58Z',ink));
      for(let j=0;j<4;j++){
        for(let i=0;i<5;i++)place(0,0,i*1.257+j*.68,1-.235*j,()=>{
          const p='M-52 21 Q-71 68 -37 82 Q-6 79 12 93 Q48 95 54 36 Q5 58 -52 21Z';
          path(p,ink);path(p,plain,2.8+j*1.3);
          path('M-42 63 Q-23 82 20 79',plain,1.7);
        });
      }
      path('M-10 0 Q0 13 10 0 Q-2 -13 -9 1',ink,6);
    });
  });
  stamp(dies.bevor,()=>{
    for(const s of [-1,1]){
      c.save();c.translate(192,12);c.scale(s,1);
      place(4,0,.02,.91,scroll);place(95,4,.02,.73,scroll);
      path('M0 24 Q55 125 172 60 L181 60 M0 16 Q55 119 174 54',gilt,2);
      for(let j=0;j<5;j++)path('M'+(9+6*j)+' 67 L'+(18+30*j)+' 355',gilt,1.6);
      c.restore();
    }
    braid(8,354,22,368,9);sun(192,53,31);
  });
  stamp(dies.tracery,()=>{
    braid(8,24,16,368,12);
    for(let j=0;j<6;j++){
      const x=12+60*j;
      place(x,42,0,1,()=>{
        const d='M0 0 C1 119 0 151 30 200 C60 151 59 119 60 0 M6 12 Q11 113 30 145 Q49 113 54 12';
        path(d,cut,5);path(d,gold,2.9);
        path('M30 18 L26 65 30 103 34 65Z',gilt);
        path('M30 174 L22 194 30 229 38 194Z',gold);
      });
    }
  });
  stamp(dies.brocade,()=>{
    for(const y of [27,39,57])path('M0 '+y+'H384',gilt,1.5);
    for(let k=0;k<8;k++)place(k*48,14,0,.42,scroll);
    braid(0,47,32,384,13);
    for(let k=0;k<13;k++)place((k+.5)*29.5,61,0,.46,()=>path('M0 0L-12 20 0 52 12 20Z M0 11L4 20 0 31 -4 20Z',gilt));
    for(const x of [6,378])path('M'+x+' 18 V382',gilt,2.5);
  });
  stamp(dies.standard,()=>{
    path('M9 382V9H375V382 M22 382V23H362V382',gilt,3);
    for(let j=0;j<4;j++)place(22+85*j,25,0,.75,scroll);
    sun(192,112,72);
    for(let i=0;i<10;i++)for(const s of [-1,1]){
      const x=s<0?35:349;
      path('M'+x+' '+(29+35*i)+'l'+(s*7)+' 11 '+(-s*7)+' 14 '+(-s*7)+' -14Z',gold);
    }
  });
  stamp(dies.sallet,()=>{
    braid(0,27,40,384,14);
    for(let j=0;j<12;j++)place(j*32,38,0,.28,scroll);
    for(let i=1;i<14;i++){
      const x=192+i*12;
      for(const s of [-1,1])path('M'+(192+s*(x-192))+' 59 l'+(-s*i*2)+' 189',patina,1.3);
    }
  });
  // Recessed ceramic panel fasteners and gaskets.
  function lock(x,y,r){
    place(x,y,0,r/8,()=>{
      path('M-8 0 A8 8 0 1 0 8 0 A8 8 0 1 0 -8 0',ink,2);
      path('M-5 0L-2 4H2L5 0L2 -4H-2Z',ink);
      path('M-3 -1L2 2',plain,1.5);
    });
  }
  function seam(d){
    path(d,patina,5);path(d,ink,1.85);
  }
  stamp(dies.shell,()=>{
    seam('M4 61H46L60 42H105L124 17H258L279 42H324L337 61H380');
    lock(80,23,6);lock(304,23,6);
    for(const x of [39,328])for(let j=0;j<4;j++)path('M'+(x+6*j)+' 74l-3 16',cut,3);
    path('M175 28h34l-5 10h-24z',gold);
    path('M177 45h30',cut,2);
  });
  stamp(dies.jaw,()=>{
    for(const s of [-1,1]){
      c.save();c.translate(192,0);c.scale(s,1);
      seam('M179 384L174 275 155 233 146 100 108 61 95 0');
      lock(134,55,6);lock(163,285,5);
      for(let j=0;j<5;j++)path('M'+(117+j*10)+' '+(12+j*15)+' l18 -2',cut,5);
      c.restore();
    }
  });
  stamp(dies.visor,()=>{
    for(const x of [91,293]){
      seam('M'+x+' 0 v135l12 64v185');lock(x+6,14,4);
      for(let j=0;j<9;j++)path('M'+(x+7)+' '+(50+7*j)+'h9',cut,3);
    }
    seam('M0 167H84L95 201 M384 167H322L305 201');
  });
  const data=c.getImageData(0,0,n,n).data,bytes=new Uint8Array(data.length);
  function high(i){return data[i]-data[i+1]*.7}
  for(let y=1;y<n-1;y++)for(let x=1;x<n-1;x++){
    const i=(y*n+x)*4;
    bytes[i]=128+.34*(high(i-4)-high(i+4));
    bytes[i+1]=128+.34*(high(i-4*n)-high(i+4*n));
    bytes[i+2]=data[i];bytes[i+3]=data[i+1];
  }
  atlas=new T.DataTexture(bytes,n,n);
  atlas.name='relic-tooling';atlas.generateMipmaps=true;
  atlas.magFilter=T.LinearFilter;atlas.minFilter=T.LinearMipmapLinearFilter;
  atlas.anisotropy=4;atlas.needsUpdate=true;
  return atlas;
}
