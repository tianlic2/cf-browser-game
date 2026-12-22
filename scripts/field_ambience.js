import {FIELD_LOOPS} from './original_audio_bank.js';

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
    src.loop=true;src.loopStart=.25;src.loopEnd=.25+FIELD_LOOPS[name].seconds;
    filter.type='lowpass';filter.Q.value=.4;filter.frequency.value=item.cut;
    gain.gain.value=0;
    gain.gain.setTargetAtTime(item.level,c.currentTime,.34);
    src.connect(filter).connect(gain).connect(this.out);
    src.onended=()=>{src.disconnect();filter.disconnect();gain.disconnect()};
    Object.assign(item,{src,filter,gain});
    src.start(0,src.loopStart+c.currentTime%FIELD_LOOPS[name].seconds);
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
    if(this.source==='quarter'){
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
