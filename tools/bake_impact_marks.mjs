// Bake authored impact pigments and a packed slope/metalness/roughness map.
import {mkdir,writeFile} from 'node:fs/promises';
import {PNG} from '../lingyin-map/node_modules/pngjs/lib/png.js';

const CELL=128,COLUMNS=4,ROWS=8;
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
function smooth(a,b,v){const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);}

function bakeAtlases(){
  const width=COLUMNS*CELL,height=ROWS*CELL;
  const color=new Uint8Array(width*height*4),surface=new Uint8Array(color.length);
  for(let row=0;row<ROWS;row++)for(let kind=0;kind<COLUMNS;kind++){
    let seed=3929*row+751*kind+114913;
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
    const phase=rand()*6.283, a=rand()*6.283, b=rand()*6.283;
    const noise=Float32Array.from({length:32*32},rand);
    function field(x,y){
      const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j;
      const sample=(ix,iy)=>noise[((iy&31)<<5)+(ix&31)];
      return (sample(i,j)*(1-u)+sample(i+1,j)*u)*(1-v)+
        (sample(i,j+1)*(1-u)+sample(i+1,j+1)*u)*v;
    }
    const chips=Array.from({length:kind===2?19:kind===3?18:kind===1?6:12},(_,i)=>{
      const theta=kind===1?a+(i%3)*2.18+(rand()-.5)*.75:rand()*Math.PI*2;
      if(kind===2 || kind===3){
        const woven=kind===3, cross=woven && i%4===0;
        const sign=rand()<.5?-1:1, base=(rand()-.5)*(woven?.35:.39);
        const start=.045+rand()*.13, len=.08+rand()*(woven?.31:.49);
        const bend=(rand()-.5)*(woven?.20:.07);
        const x=cross?sign*start:base, y=cross?base:sign*start;
        return {x,y,dx:cross?sign*len:bend,dy:cross?bend:sign*len,r:.006+rand()*(woven?.009:.021),tone:rand()};
      }
      const radius=.23+rand()*.13, len=.025+rand()*(kind===0?.28:.12);
      return {x:Math.cos(theta)*radius,y:Math.sin(theta)*radius,dx:Math.cos(theta+.3)*len,
        dy:Math.sin(theta+.3)*len,r:.007+rand()*.03,tone:rand()};
    });
    const elevation=new Float32Array(CELL*CELL);
    for(let j=0;j<CELL;j++)for(let i=0;i<CELL;i++){
      const x=(i+.5)*2/CELL-1,y=(j+.5)*2/CELL-1;
      const k=4*((row*CELL+j)*width+kind*CELL+i);
      const speckle=rand(), macro=field(x*9.4+2,y*9.4+3);
      const grain=field(x*49+2,y*(kind===2?4.3:35)+1), noiseTone=(macro-.5)*18+(speckle-.5)*13;
      const theta=Math.atan2(y,x);
      const irregular=1+.09*Math.sin(theta*3+phase)+.08*Math.sin(theta*5+a)+.065*Math.sin(theta*9+b)+.08*(macro-.5);
      const across=kind===2?(x+(field(.4,y*5)-.5)*.10)/.65:x;
      const r=Math.hypot(across,y/(kind===3?.73:1))/irregular;
      let ink=0,rough=.85,metal=0,h=0,red=0,green=0,blue=0;
      if(r<.53){
        const painted=kind===1 && row>=4;
        if(kind===1){
          // A cupped metal lip, rolled inwards. On painted sheets the
          // broken topcoat reveals a wider, matte primer then exposed alloy.
          const rim=painted?.337:.244;
          if(r<rim){
            const d=r/rim,bevel=Math.exp(-((d-.72)**2)/.024);
            ink=clamp((rim-r)*100,0,1);
            if(painted && d>.78+.11*(macro-.5)){
              red=126+noiseTone;green=122+noiseTone;blue=108+noiseTone;rough=.80;h=.5+1.8*(macro-.5);
            }else{
              const fracture=field(x*28+2,y*23+1);
              const tone=68+84*smooth(.10,.84,d)+noiseTone+45*(fracture-.5);
              red=tone;green=tone*1.02;blue=tone*1.04;rough=.36+.27*grain;metal=.61;
              h=-4.2*(1-smooth(.22,.72,d))+1.7*bevel+1.15*(macro-.5)+1.5*(fracture-.5);
            }
            if(d<.23){red=47+noiseTone;green=49+noiseTone;blue=51+noiseTone;metal=.23;rough=.74;}
            ink*=.94;
          }
        }else if(kind===2){
          if(r<.36){
            const d=r/.36;
            ink=clamp((.36-r+(grain-.5)*.065)*57,0,1);
            const wall=smooth(.08,.82,d),fiber=grain-.5;
            red=65+132*wall+36*fiber;green=49+117*wall+32*fiber;blue=34+88*wall+25*fiber;
            rough=.94+.045*grain;ink*=.91;h=-3.8*(1-wall)+1.6*(grain-.5);
          }
        }else if(kind===3){
          if(r<.239){const d=r/.239;ink=clamp((.239-r)*86,0,1);
            red=29+72*d;green=32+72*d;blue=30+52*d;h=-4*(1-d)+.6*(speckle-.5);rough=.97;}
        }else if(r<.41){
          const d=r/.41,facet=field(x*17,y*17),tone=57+104*d+30*(facet-.5)+noiseTone;
          ink=clamp((.41-r)*55,0,1);red=tone;green=tone*.96;blue=tone*.87;
          h=-5*(1-smooth(.3,.88,d))+3*(facet-.5);rough=.96;
        }
      }
      if(Math.abs(x)<.91 && Math.abs(y)<.91)for(const chip of chips){
        const u=clamp(((x-chip.x)*chip.dx+(y-chip.y)*chip.dy)/(chip.dx*chip.dx+chip.dy*chip.dy),0,1);
        const d=Math.hypot(x-chip.x-u*chip.dx,y-chip.y-u*chip.dy);
        const radius=chip.r*(1-.67*u);
        if(d>radius+.007)continue;
        const coverage=clamp((radius+.007-d)*90,0,1);
        // Slender splinters follow the grain. Woven tears lift individual
        // strands. The steel halo has only a few interrupted scrape facets.
        const raised=chip.tone>.38, tint=kind===2?[167,139,103]:kind===3?[128,125,95]:
          kind===1?[147,151,149]:[150,145,132];
        const shade=raised?.92+.20*grain:(kind===2?.57:.36)+.17*grain;
        red=red*(1-coverage)+tint[0]*shade*coverage;
        green=green*(1-coverage)+tint[1]*shade*coverage;
        blue=blue*(1-coverage)+tint[2]*shade*coverage;
        ink=Math.max(ink,coverage);h+=coverage*(raised?1.4:-1.15);
        if(kind===1){metal=Math.max(metal,coverage*.75);rough=.42+.16*grain;}
      }
      if(kind!==1){red+=noiseTone*.54;green+=noiseTone*.50;blue+=noiseTone*.42;}
      if(ink<=0){red=green=blue=0;rough=1;metal=0;}
      color[k]=clamp(red,0,255);color[k+1]=clamp(green,0,255);color[k+2]=clamp(blue,0,255);
      color[k+3]=Math.round(ink*255);surface[k+2]=Math.round(metal*255);surface[k+3]=Math.round(rough*255);
      elevation[j*CELL+i]=h;
    }
    for(let j=0;j<CELL;j++)for(let i=0;i<CELL;i++){
      const at=(x,y)=>elevation[clamp(y,0,CELL-1)*CELL+clamp(x,0,CELL-1)];
      const relief=kind===2?.24:kind===1?.32:.42;
      const dx=(at(i-1,j)-at(i+1,j))*relief,dy=(at(i,j-1)-at(i,j+1))*relief;
      const norm=1/Math.hypot(1,dx,dy),k=4*((row*CELL+j)*width+kind*CELL+i);
      surface[k]=Math.round(127.5*(1+dx*norm));surface[k+1]=Math.round(127.5*(1+dy*norm));
    }
  }
  return {width,height,color,surface};
}

const {width,height,color,surface}=bakeAtlases();
const dir=new URL('../assets/impact-marks/',import.meta.url);
await mkdir(dir,{recursive:true});
for(const [name,data] of [['pigment',color],['surface',surface]]){
  const png=PNG.sync.write({width,height,data:Buffer.from(data)});
  await writeFile(new URL(name+'.png',dir),png);
}
