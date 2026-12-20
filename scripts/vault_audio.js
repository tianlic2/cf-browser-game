// Each performance owns a short bus. Muting and spatial tails use the
// game mixer. Sequencing on the audio clock avoids jitter on slow frames.
let air;
export function score(sfx,tier,style,impact=0){
  sfx.ensure();
  const ctx=sfx.ctx;
  if(!ctx||!sfx.enabled||sfx.muted)return ()=>{};
  const bus=ctx.createGain(),base=ctx.currentTime+.015;
  bus.gain.value=.74;sfx.send(bus,.24);
  if(!air){
    air=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);
    const samples=air.getChannelData(0);
    for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
  }
  function note(t,f,end,dur,level,kind='sine',attack=.003,pan=0){
    const start=base+t,noise=kind==='air',g=ctx.createGain(),stereo=ctx.createStereoPanner();
    const node=noise?ctx.createBufferSource():ctx.createOscillator();
    let pitch=node.frequency;
    if(noise){
      node.buffer=air;
      const filter=ctx.createBiquadFilter();filter.type='bandpass';filter.Q.value=1.2;
      node.connect(filter).connect(g);pitch=filter.frequency;
    }else{node.type=kind;node.connect(g)}
    pitch.setValueAtTime(f,start);pitch.exponentialRampToValueAtTime(end,start+dur);
    g.gain.setValueAtTime(.00001,start);g.gain.linearRampToValueAtTime(level,start+attack);
    g.gain.exponentialRampToValueAtTime(.00001,start+dur);
    stereo.pan.value=pan;g.connect(stereo).connect(bus);
    node.start(start);node.stop(start+dur+.01);
  }
  if(impact){
    note(0,103,39,.84,.33);note(.04,420,1720,.85,.21,'air',.16);
    for(let i=0;i<2;i++){
      const t=.27+.305*i,p=i?.67:-.67;
      note(t,3700,900,.16,.38,'air',.002,p);
      note(t+.056,251,72,.32,.25,'triangle',.002,p);
      for(const h of [761,1211,2672])note(t+.061,h,h*.92,.36,.045,'sine',.002,p);
      note(t+.088,7700,4600,.129,.24,'air',.006,p);
    }
    note(.71,5200,440,.97,.25,'air',.05);
    note(.73,63,150,impact-.72,.17,'triangle',(impact-.75)*.75);
    note(.89,410,7800,impact-.87,.28,'air',impact-.91);
    if(tier===6){
      for(const t of [.82,1.23,1.64])note(t,317,536,.32,.075,'sawtooth',.09);
      note(.86,54,29,1.24,.31,'sine',.37);
    }
  }
  const at=impact,root=({thunder:147,imperial:164.81,eclipse:110,aurora:196,solar:130.81})[style]||146.83;
  note(at,178,33,1.34,.5);note(at,1890,87,1.02,.36,'air');
  note(at+.055,87,39,1.28,.28,'triangle');
  const chord=[1,1.5,2,2.5,3,4,5,6,8];
  for(let i=0;i<3+tier;i++){
    const f=root*chord[i],pan=i%2?.46:-.46;
    note(at+.053*i,f*.986,f,1+tier*.31,.16/(1+.24*i),'sine',.018,pan);
    if(tier>=4)note(at+.056*i,f*1.006,f*1.003,2.6,.064/(1+.22*i),'sine',.11,-pan);
  }
  if(tier===6){
    if(style==='thunder')for(let i=0;i<8;i++)note(at+.033*i,8000,171,.24,.47,'air',.003,Math.sin(i));
    else if(style==='aurora')for(let i=0;i<12;i++)note(at+.04*i,973+i*289,1850+i*162,.68,.05,'sine',.002,Math.sin(i));
    else note(at+.06,style==='eclipse'?77:222,42,2.5,.22,'triangle',.15);
    note(at+.38,1300,7010,1.56,.098,'air',.27);
  }
  return ()=>{bus.gain.setTargetAtTime(0,ctx.currentTime,.012)};
}

// Match each card landing to its column, with a distinct metallic overtone
// on higher grades. One envelope cancels the entire sequence on navigation.
export function settle(sfx,batch){
  sfx.ensure();
  const ctx=sfx.ctx;
  if(!ctx||!sfx.enabled||sfx.muted)return ()=>{};
  const out=ctx.createGain(),base=ctx.currentTime+.012;
  sfx.send(out,.16);
  batch.forEach(({c},i)=>{
    const t=base+i*.066+.12,high=c.tier>=5;
    const pan=ctx.createStereoPanner();
    pan.pan.value=batch.length>1?((i%5)-2)*.34:0;pan.connect(out);
    for(const [f,to,d,v] of [[210,55,.132,.114],[740+c.tier*131,520,.082,.045],
      ...(high?[[1568,1568,.67,.044],[2349,2349,.48,.023]]:[])]){
      const osc=ctx.createOscillator(),env=ctx.createGain();
      osc.frequency.setValueAtTime(f,t);osc.frequency.exponentialRampToValueAtTime(to,t+d);
      env.gain.setValueAtTime(0,t);env.gain.linearRampToValueAtTime(v,t+.004);
      env.gain.exponentialRampToValueAtTime(.00001,t+d);
      osc.connect(env).connect(pan);osc.start(t);osc.stop(t+d+.01);
    }
  });
  return ()=>out.gain.setTargetAtTime(0,ctx.currentTime,.012);
}
