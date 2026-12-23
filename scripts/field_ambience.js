import {FIELD_LOOPS} from './original_audio_bank.js';

// Seamless stereo rain bed with short, differently pitched drips on tiled eaves.
function canalRain(ctx){
  const rate=24000,n=rate*9,b=ctx.createBuffer(2,n,rate);
  let seed=581;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  for(let c=0;c<2;c++){
    const a=b.getChannelData(c);
    let mid=0,slow=0;
    for(let i=0;i<n;i++){
      const x=rand()-.5;
      mid+=.39*(x-mid);slow+=.028*(mid-slow);
      a[i]=(.29*x+.61*mid+.78*slow)*(.87+.11*Math.sin(i*Math.PI*4/n));
    }
    for(let j=0;j<264;j++){
      const start=Math.floor(rand()*n),k=.17+rand()*.75,amp=.07+rand()*.22;
      for(let i=0;i<910;i++)a[(start+i)%n]+=amp*Math.sin(k*i*(1+i*.00035))*Math.exp(-i*.006)*Math.min(1,i*.061);
    }
  }
  return b;
}

// Ambient sounds are local to the selected field, never part of boot.
// Stereo stays diffuse. Only nearby emitters use HRTF and the combat pool.
export class FieldAmbience {
  constructor(source,ctx,out){
    this.source=source;
    this.ctx=ctx;
    this.out=out;
    this.live=new Map();
    this.buffers=new Map();
    this.failed=[];
  }

  async load(name){
    if(name==='rain'&&!this.buffers.has(name))this.buffers.set(name,canalRain(this.ctx));
    if(!this.buffers.has(name)){
      const file=FIELD_LOOPS[name].file;
      const job=fetch('./audio/original/'+file+'?v=estate-1').then(async res=>{
        if(!res.ok)throw Error('HTTP '+res.status);
        const Decoder=globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext;
        if(!this.decoder)this.decoder=Decoder?new Decoder(2,1,24000):this.ctx;
        return this.decoder.decodeAudioData(await res.arrayBuffer());
      }).catch(err=>{
        this.failed.push(name);
        console.warn('ambient audio',file,err);
        return null;
      });
      this.buffers.set(name,job);
    }
    return this.buffers.get(name);
  }

  async start(name,item){
    const buffer=await this.load(name);
    // The player may have left the match, muted or changed floor during IO.
    if(!buffer || this.live.get(name)!==item)return;
    const c=this.ctx,src=c.createBufferSource(),gain=c.createGain(),filter=c.createBiquadFilter();
    src.buffer=buffer;
    const seconds=FIELD_LOOPS[name]?.seconds??buffer.duration;
    src.loop=true;src.loopStart=name==='rain'?0:.25;src.loopEnd=src.loopStart+seconds;
    filter.type='lowpass';filter.Q.value=.4;filter.frequency.value=item.cut;
    gain.gain.value=0;
    gain.gain.setTargetAtTime(item.level,c.currentTime,.34);
    src.connect(filter).connect(gain).connect(this.out);
    src.onended=()=>{src.disconnect();filter.disconnect();gain.disconnect()};
    Object.assign(item,{src,filter,gain});
    src.start(0,src.loopStart+c.currentTime%seconds);
  }

  layer(name,level,cut){
    const item=this.live.get(name),now=this.ctx.currentTime;
    if(!item){
      if(level<.002)return;
      const next={level,cut};
      this.live.set(name,next);
      this.start(name,next);
    }else if(level<.0003){
      this.stop(name,.33);
    }else{
      if(Math.abs(item.level-level)>.0004){
        item.level=level;
        item.gain?.gain.setTargetAtTime(level,now,.22);
      }
      if(Math.abs(item.cut-cut)>45){
        item.cut=cut;
        item.filter?.frequency.setTargetAtTime(cut,now,.16);
      }
    }
  }

  update({x,y,z},room){
    if(this.source==='canal'){
      this.layer('rain',.067*(1-.55*room),9800-7100*room);
      this.layer('grotto',.078*Math.max(0,1-Math.abs(x)/19),4700);
    }else if(this.source==='quarter'){
      this.layer('district',.067*(1-.78*room),10600-8800*room);
    }else if(this.source==='ruins'){
      const depth=Math.min(1,Math.max(0,(-y-1.85)/4.4));
      const cave=Math.max(0,1-Math.hypot((x+17)/10,(z+13)/12,(y+1.65)/3.5));
      this.layer('canopy',.086*(1-depth)*(1-.62*room)*(1-.54*cave),10700-8600*room);
      this.layer('grotto',.197*cave*cave,6800);
      this.layer('vault',.073*depth,2900+1800*depth);
    }
  }

  stop(name,fade){
    const item=this.live.get(name);
    this.live.delete(name);
    if(!item.src)return;
    const t=this.ctx.currentTime;
    item.gain.gain.setTargetAtTime(0,t,fade/5);
    item.src.stop(t+fade);
  }

  close(){
    for(const name of this.live.keys())this.stop(name,.12);
  }

  state(){
    return {map:this.source,failed:this.failed.slice(),
      layers:[...this.live].map(([name,item])=>({name,level:item.level,playing:!!item.src}))};
  }
}
