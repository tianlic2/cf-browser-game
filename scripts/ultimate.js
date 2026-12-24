// One immutable identity per *equipped form*. A shot keeps its identity
// through recoil, inventory changes and a switch during its flight.
// Draw keys are offsets of the two-handed grip, in cm and degrees:
// lateral, lift, forward, pitch, yaw, roll. The underlying clip still owns
// the bolt and finger contacts. The last key is the shoulder settling.
const forms={
  ak:{
    eclipse:{id:1,name:'霜牙', // hook in from the left and bite down
      draw:[[-6,1,6,8,-11,19],[-2,2,8,5,-4,13],[2,-1,3,-5,3,-8],[0,0,0,1,-1,2]],
      sound:[114,480, .66, [0,1,1.51,2.01], [.021,1920,.086,2880,.14,3820]]}
  },
  cfv_m4a1:{
    imperial:{id:2,name:'烬麟', // rising muzzle, carbine banked out and racked inward
      draw:[[4,-3,-2,12,13,-47],[4,5,2,17,5,-29],[-2,1,4,2,-5,9],[0,-1,0,-2,0,-2]],
      sound:[81,245,.82,[1,1.49,2.03,3.18],[.035,718,.11,1075,.185,1438]]},
    aurora:{id:3,name:'创世', // elliptical scoop, float, fall onto the sightline
      draw:[[-5,-1,5,-4,-10,17],[-3,4,9,6,-7,30],[3,4,4,6,7,13],[1,-1,0,-1,1,-4]],
      sound:[132,396,.9,[1,2,2.997,4.03],[.028,1175,.088,1760,.167,2349,.235,3520]]},
    thunder:{id:4,name:'宙斯', // throw forward, two sharp catches
      draw:[[2,5,6,18,-7,-32],[-1,0,8,-7,4,7],[1,2,-2,6,-3,-13],[0,-1,2,-2,0,3]],
      sound:[65,156,.69,[1,1.63,2.63,5.9],[.022,860,.059,1730,.109,415]]}
  },
  barrett:{
    imperial:{id:5,name:'星穹', // heavy swing on the sling, delayed stock plant
      draw:[[6,-5,1,-10,12,19],[3,0,1,10,8,24],[-4,3,5,8,-4,15],[-1,-2,-1,-3,-1,-3]],
      sound:[53,174,.98,[1,2.006,3.9,5.33],[.08,514,.23,771,.33,1028]]}
  },
  cfv_deagle:{
    imperial:{id:6,name:'神皇', // high presentation, thumb-side roll and lock
      draw:[[5,-2,6,10,7,-9],[3,2,8,8,1,12],[-1,1,4,-2,-4,7],[0,-1,0,-1,1,0]],
      sound:[99,330,.62,[1,2.02,3.42,4.8],[.018,988,.12,1976]]},
    eclipse:{id:7,name:'永夜君主', // close across the chest, unwind into the support palm
      draw:[[-11,1,-4,4,-21,47],[-6,4,-2,10,-13,39],[1,1,4,3,4,-8],[0,0,1,-1,-1,3]],
      sound:[72,218,.73,[1,1.054,1.51,3.04],[.02,932,.084,699,.153,466]]},
    aurora:{id:8,name:'创世', // sweep beneath the sight and roll the slide into the light
      draw:[[-6,-2,7,2,8,5],[-6,0,5,-6,3,24],[2,4,2,8,-8,24],[1,0,0,1,2,-3]],
      sound:[147,586,.72,[1,1.498,2.4,4.23],[.01,2349,.073,1568,.13,3136]]},
    thunder:{id:9,name:'宙斯', // short vertical snap followed by a heel check
      draw:[[1,-3,4,-5,-7,24],[4,2,9,7,-9,6],[0,-1,5,-6,2,4],[-1,1,-1,3,0,-5]],
      sound:[104,262,.52,[1,1.98,4.2,6.1],[.013,1320,.069,1980,.093,2640]]}
  }
};
const dragon={id:10,name:'烛龙',draw:[[7,-4,-4,-12,14,-23],[4,3,2,7,11,-37],[-2,2,5,3,-4,6],[0,-1,-1,-2,1,-2]]};
export const signature=(id,skin,lv)=>lv===8&&id==='ak'&&skin==='eclipse'?dragon:lv===7&&Object.hasOwn(forms,id)&&Object.hasOwn(forms[id],skin)?forms[id][skin]:undefined;

// Piecewise cubic Hermite with zero velocity at both clip boundaries.
const zero=[0,0,0,0,0,0],knots=[0,.29,.48,.68,.84,1];
export function present(body,form,p){
  if(p<=0||p>=1)return;
  let k=0;while(p>knots[k+1])k++;
  const span=knots[k+1]-knots[k],t=(p-knots[k])/span;
  const a=form.draw[k-2]||zero,b=form.draw[k-1]||zero,c=form.draw[k]||zero,d=form.draw[k+1]||zero;
  const i=k?t*(1-t)**2*span/(knots[k+1]-knots[k-1]):0;
  const j=k<4?-t*t*(1-t)*span/(knots[k+2]-knots[k]):0;
  const blend=t*t*(3-2*t);
  const sample=n=>b[n]+(c[n]-b[n])*blend+i*(c[n]-a[n])+j*(d[n]-b[n]);
  body.position.x+=sample(0)*.01;body.position.y+=sample(1)*.01;body.position.z-=sample(2)*.01;
  const deg=Math.PI/180;
  body.rotation.x+=sample(3)*deg;body.rotation.y+=sample(4)*deg;body.rotation.z+=sample(5)*deg;
}


// Original sound design. Render a short stereo response once per form at
// equip time. The centre punch is dry, only the resonances get early echoes.
export const cueRate=24000;
export function renderSignature(form){
  const [bass,body,duration,modes,chimes]=form.sound,id=form.id;
  const n=Math.ceil(duration*cueRate),l=new Float32Array(n),r=new Float32Array(n);
  const arc=id===4||id===9,ice=id===1||id===3||id===8;
  let seed=id*733+19;
  const noise=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/2147483648-1};
  const tau=2*Math.PI;
  function resonator(at,hz,gain,fall,pan=0,sweep=0,rise=.001){
    const first=Math.round(at*cueRate),last=Math.min(n,first+Math.ceil((rise+fall*5)*cueRate));
    const start=tau*hz/cueRate;
    let phase=0,env=gain,bend=sweep;
    const drop=Math.exp(-1/(fall*cueRate)),slide=Math.exp(-1/(.023*cueRate));
    for(let i=first;i<last;i++){
      const a=env*Math.min(1,(i-first)/(rise*cueRate))*Math.sin(phase);
      l[i]+=a*(1-pan);r[i]+=a*(1+pan);
      phase+=start*(1+bend);bend*=slide;env*=drop;
    }
  }
  function strike(at,gain,fall,cut,pan=0){
    const first=Math.round(at*cueRate),last=Math.min(n,first+Math.ceil(fall*6*cueRate));
    let low=0,high=0,env=gain;
    const drop=Math.exp(-1/(fall*cueRate));
    for(let i=first;i<last;i++){
      const v=noise();low+=cut*(v-low);high+=cut*.21*(v-high);
      const s=(low-high)*env*Math.min(1,(i-first)/18);
      l[i]+=s*(1-pan);r[i]+=s*(1+pan);env*=drop;
    }
  }
  // Swept band-limited noise. Independent turbulent reflections at the
  // sides leave room for the central marker and the spoken streak call.
  function wash(at,attack,decay,start,end,gain,pan=0){
    const first=Math.round(at*cueRate),last=Math.min(n,first+Math.ceil((attack+decay*5)*cueRate));
    const peak=attack*cueRate,drop=Math.exp(-1/(decay*cueRate));
    const step=(end/start)**(1/((attack+decay)*cueRate));
    let cutoff=start,env=gain,lp=0,hp=0;
    for(let i=first;i<last;i++){
      const k=i-first;
      if(k<peak+decay*cueRate)cutoff*=step;
      const c=cutoff/(cutoff+cueRate/tau);
      lp+=c*(noise()-lp);hp+=c*.34*(lp-hp);
      const value=(lp-hp)*env*Math.min(1,k/peak)**2;
      l[i]+=value*(1-pan);r[i]+=value*(1+pan);
      if(k>=peak)env*=drop;
    }
  }
  const [punch,click,ring,sweep]=[
    [],[.36,.9,.19,1.36],[.61,.46,.14,1.1],[.38,.34,.14,.48],
    [.56,.77,.08,2.67],[.67,.4,.11,1.54],[.4,.65,.2,.84],
    [.26,.4,.13,-.46],[.32,.67,.14,1.18],[.49,.86,.095,2.22]
  ][id];
  resonator(.005,bass,punch,id===5?.158:.084,0,sweep,.004);
  resonator(.002,2.04*bass,.35*punch,.047,0,1.64);
  strike(0,click,.016,ice?.91:.58);
  modes.forEach((ratio,i)=>{if(ratio)resonator(.009+i*.002,body*ratio,ring/(1+i*.62),
    (ice?.174:.104)/(1+i*.16),(i%2?1:-1)*.12,arc?.27:.025)});

  for(let j=0;j<chimes.length;j+=2){
    const at=chimes[j],hz=chimes[j+1],pan=j%4?.28:-.28;
    resonator(at,hz,ice?.089:arc?.041:.072,ice?.15:.095,pan);
    resonator(at+.003,hz*(ice?1.009:1.51),.038,.084,-pan);
    strike(at,.165,.013,.74,-pan);
  }
  switch(id){
    case 1: // ice shearing into a shower of tiny high partials
      wash(.008,.026,.107,8500,1240,.57,-.36);
      wash(.019,.048,.14,6900,970,.44,.42);
      for(let k=0;k<8;k++)strike(.047+(noise()+1)*.112,.45,.006,.88,noise()*.67);
      for(let i=0;i<14;i++){
        const at=.03+.21*(i/14)**2;
        strike(at,.36-i*.017,.009,.82,noise()*.47);
        resonator(at,2170+noise()*1160,.057,.042,noise()*.57);
      }break;
    case 2: // ringing plate and low crackling embers
      wash(.01,.055,.171,1470,133,1.31,-.19);
      wash(.09,.041,.124,2900,580,.61,.36);
      for(let k=0;k<5;k++)resonator(.018,370*[1,1.47,2.32,3.78,5.92][k],.15,.18-k*.021,noise()*.51,.068);
      strike(.035,.72,.124,.089);resonator(.115,122,.34,.103,0,.43);
      for(let i=0;i<23;i++)strike(.047+.31*(noise()+1)*.5,.22,.004,.53,noise()*.57);
      break;
    case 3: // swelling glass chord
      wash(.012,.132,.216,840,5800,.22,.61);
      wash(.007,.066,.18,1240,6400,.24,-.53);
      for(const [j,hz] of [587,880,1175,1480].entries())
        resonator(.032+j*.022,hz,.122,.31,j%2?.32:-.32,0,.078);
      break;
    case 4: // branching discharge with a delayed thunder body
      for(let k=0;k<12;k++){
        const at=.056+(noise()+1)*.146;
        strike(at,1.42,.052,.023+.044*(noise()+1),noise()*.47);
      }
      wash(.029,.032,.112,2800,117,.92,.33);
      for(const at of [0,.018,.047,.109])strike(at,.57,.027,.91,noise()*.35);
      strike(.075,1.38,.159,.057);resonator(.092,49,.53,.135,0,1.19);break;
    case 5: // distant concussive return followed by an open fifth
      wash(.005,.031,.272,1190,127,1.09);
      wash(.068,.151,.196,310,1210,.63,-.45);
      wash(.125,.112,.19,340,970,.47,.52);
      strike(.013,1.23,.24,.048);resonator(.159,65,.63,.165,0,1.05);
      resonator(.19,261,.134,.31,.18,0,.04);resonator(.22,392,.119,.29,-.21,0,.05);break;
    case 6: // gilded latch: two asymmetrical mechanical stops
      strike(.016,1.2,.012,.44,-.32);strike(.087,1.16,.009,.63,.35);
      wash(.098,.007,.072,3200,510,.64);
      for(const partial of [1712,2376,4486])resonator(.096,partial,.109,.078,noise()*.51,.012);
      strike(.092,.64,.016,.57);resonator(.093,494,.33,.138,0,.018);
      resonator(.11,125,.45,.073,0,1.17);break;
    case 7: // air closing inward, then a damped bass impact
      wash(.001,.138,.026,470,3200,.96,-.21);
      wash(.035,.1,.022,360,2580,.68,.42);
      wash(.144,.009,.166,940,89,1.52);
      resonator(.156,116,.39,.146,.09,.62);
      for(let i=0;i<10;i++)strike(.013*i,.035*(i+1),.029,.33-i*.027,.42-i*.09);
      resonator(.145,58,.69,.108,0,.94);strike(.15,.6,.023,.36);break;
    case 8: // alternating crystal reflections
      wash(.007,.019,.13,4400,630,.45,-.41);
      wash(.091,.026,.129,3100,780,.39,.53);
      for(let j=0;j<5;j++)resonator(.028+j*.043,2600+noise()*1410,.085,.063,noise()*.62);
      for(let i=0;i<5;i++)resonator(.06+i*.056,784*(i%2?1.5:1),.165/(i*.35+1),.09,i%2?.47:-.47);break;
    case 9: // split high voltage contact
      for(let k=0;k<16;k++){
        const at=(k<7?.003:.079)+.023*(1+noise());
        strike(at,.84,.004,.85,noise()*.61);
      }
      wash(.081,.015,.086,4200,209,.78,.22);
      for(const at of [.004,.078]){
        strike(at,.94,.023,.84);resonator(at,176,.41,.045,0,2.68);
        strike(at+.017,.46,.013,.75,at<.02?.34:-.34);
      }break;
  }
  for(let i=0;i<n;i++){
    const a=l[i],b=r[i],tail=Math.min(1,(n-i-1)/1400);
    l[i]=tail*Math.tanh(a+(r[i-839]||0)*.18+(l[i-1471]||0)*.13);
    r[i]=tail*Math.tanh(b+(l[i-1019]||0)*.18+(r[i-1319]||0)*.13);
  }
  return [l,r];
}

const samples=new WeakMap();
function bufferFor(ctx,form){
  let cache=samples.get(ctx);
  if(!cache){cache=new Map();samples.set(ctx,cache)}
  if(!cache.has(form)){
    const [l,r]=renderSignature(form),clip=ctx.createBuffer(2,l.length,cueRate);
    clip.copyToChannel(l,0);clip.copyToChannel(r,1);cache.set(form,clip);
  }
  return cache.get(form);
}
export function prepareSignature(sfx,form){
  if(!form||form===dragon||!sfx.ctx||!sfx.enabled||sfx.muted)return;
  const ctx=sfx.ctx;
  if(sfx._buffers?.get('signatures')?.length||samples.get(ctx)?.has(form))return;
  const bake=()=>{if(ctx.state!=='closed')bufferFor(ctx,form)};
  if(globalThis.requestIdleCallback)requestIdleCallback(bake,{timeout:250});
  else setTimeout(bake,0);
}

const voices=new WeakMap();
export function awardSignature(sfx,form,head,streak){
  const ctx=sfx.ctx;
  if(!form||!sfx.enabled||sfx.muted||!sfx.master||ctx?.state!=='running')return;
  let active=voices.get(ctx);
  if(!active){active=[];voices.set(ctx,active)}
  const now=ctx.currentTime;
  // Collapse simultaneous multi-kills. Keep the standard per-victim
  // confirmation and the normal speech channel independent.
  if(active.length&&now-active[active.length-1].at<.072)return;
  if(active.length>=3){
    const old=active.shift();old.gain.gain.setTargetAtTime(0,now,.009);old.node.stop(now+.045);
  }
  const node=ctx.createBufferSource(),gain=ctx.createGain();
  // One reserved voice per award. Silence on both sides of each slice also
  // covers MP3 encoder padding on browsers without gapless decoding.
  const roar=form===dragon;
  const bank=sfx._buffers?.get(roar?'dragon':'signatures')?.[0];
  if(roar&&!bank)return;
  node.buffer=bank||bufferFor(ctx,form);
  if(roar)node.playbackRate.value=head?1.085:1;
  gain.gain.value=roar?(streak?.47:.59):(streak?.53:.69)*(head?.89:1);
  node.connect(gain);sfx.send(gain,0);
  const voice={node,gain,at:now};active.push(voice);
  node.onended=()=>{const k=active.indexOf(voice);if(k>=0)active.splice(k,1);node.disconnect();gain.disconnect()};
  if(bank&&!roar)node.start(now,(form.id-1)*1.2+.072,1.088);
  else node.start(now);
}

export function clearSignatures(sfx){
  const ctx=sfx.ctx,active=voices.get(ctx);
  if(!active)return;
  for(const voice of active){
    voice.gain.gain.setTargetAtTime(0,ctx.currentTime,.005);
    voice.node.stop(ctx.currentTime+.03);
  }
  active.length=0;
}
