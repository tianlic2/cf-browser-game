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
      const job=fetch('./audio/original/'+file+'?v=location-2').then(async res=>{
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
    const seconds=FIELD_LOOPS[name].seconds;
    src.loop=true;src.loopStart=.25;src.loopEnd=src.loopStart+seconds;
    filter.type='lowpass';filter.Q.value=.4;filter.frequency.value=item.cut;
    gain.gain.value=0;
    gain.gain.setTargetAtTime(item.level,c.currentTime,.34);
    src.connect(filter).connect(gain);
    // Keep diffuse rain and wind stereo. The near bank and grotto should
    // move across the ears as the listener turns, without a second decoder.
    const pan=(name==='ripples'||name==='grotto') && c.createStereoPanner?.();
    if(pan){
      pan.pan.value=item.side;
      gain.connect(pan).connect(this.out);
    }else gain.connect(this.out);
    src.onended=()=>{src.disconnect();filter.disconnect();gain.disconnect();if(pan)pan.disconnect()};
    Object.assign(item,{src,filter,gain,pan});
    src.start(0,src.loopStart+c.currentTime%seconds);
  }

  layer(name,level,cut,side=0){
    const item=this.live.get(name),now=this.ctx.currentTime;
    if(!item){
      if(level<.002)return;
      const next={level,cut,side};
      this.live.set(name,next);
      this.start(name,next);
    }else if(level<.0003){
      this.stop(name,.33);
    }else{
      if(Math.abs(item.side-side)>.012){
        item.side=side;
        if(item.pan)item.pan.pan.setTargetAtTime(side,now,.065);
      }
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

  update({x,y,z},room,yaw=0){
    if(this.source==='canal'){
      const river=Math.max(0,1-Math.max(0,Math.abs(x)-4)/14);
      this.layer('rain',.077*(1-.7*room),10300-8100*room);
      this.layer('ripples',.112*river*river*(1-.52*room),6800-3600*room,
        -.53*Math.tanh(x/5)*Math.cos(yaw));
    }else if(this.source==='quarter'){
      this.layer('district',.067*(1-.78*room),10600-8800*room);
    }else if(this.source==='ruins'){
      const depth=Math.min(1,Math.max(0,(-y-1.85)/4.4));
      const cave=Math.max(0,1-Math.hypot((x+17)/10,(z+13)/12,(y+1.65)/3.5));
      this.layer('canopy',.086*(1-depth)*(1-.62*room)*(1-.54*cave),10700-8600*room);
      this.layer('grotto',.202*cave*cave,6800,
        .5*Math.tanh(((-17-x)*Math.cos(yaw)+(13+z)*Math.sin(yaw))/4));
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
      layers:[...this.live].map(([name,item])=>({name,level:item.level,playing:!!item.src,cut:item.cut,pan:item.side}))};
  }
}
