// Run from the public candidate with installed playwright-core and Google Chrome.
// All traffic is fulfilled from the supplied site. No server or player profile.
import {readFile, writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve, extname} from 'node:path';
import assert from 'node:assert/strict';

const {chromium} = await import(process.env.CF_PLAYWRIGHT || 'playwright-core');
const root = process.cwd();
const bank = JSON.parse(await readFile('audio/original/manifest.json','utf8'));
const entries = Object.entries(bank);
assert.equal(entries.length,181);
assert.deepEqual(Object.keys(bank).filter(k=>k.startsWith('steps/')).sort(),
  Object.entries({stone:6,wood:4,metal:4,water:4,grit:4,lift:3,sling:3})
    .flatMap(([key,length])=>Array.from({length},(_,i)=>'steps/'+key+'_'+(i+1)+'.wav')).sort());
for (const [file,info] of entries) {
  const bytes=await readFile('audio/original/'+file);
  assert.equal(bytes.length, info.bytes);
  assert.equal(createHash('sha256').update(bytes).digest('hex'),info.sha256);
}
assert.equal(new Set(entries.map(([k,v])=>v.sha256)).size,entries.length);
const chrome = await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
try {
  const page=await chrome.newPage();
  const base='http://127.0.0.1:8231/subdir/';
  const requests=[],errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await page.route('**/*',async route=>{
    const url=route.request().url();
    if(url===base)return route.fulfill({contentType:'text/html',body:
      '<script type="importmap">{"imports":{"three":"./vendor/three/build/three.module.js"}}</script><button>Enable</button>'});
    assert(url.startsWith(base),url);
    const relative=new URL(url).pathname.slice(new URL(base).pathname.length);
    const path=resolve(root,relative);
    assert(path.startsWith(root+'/'));
    if(/\.(wav|mp3|m4a|ogg)$/.test(relative))requests.push(relative);
    const mime={'.js':'text/javascript','.wav':'audio/wav','.mp3':'audio/mpeg'};
    try { await route.fulfill({path,contentType:mime[extname(path)]||'application/octet-stream'}); }
    catch { errors.push(path);await route.fulfill({status:404,body:'missing'}); }
  });
  await page.goto(base);
  const stats=await page.evaluate(async bank=>{
    const {SFX}=await import('./scripts/audio.js');
    const {SAMPLES,FIELD_LOOPS}=await import('./scripts/original_audio_bank.js');
    const s=new SFX();
    window.s=s;
    s.setMuted(true);
    const loaded=[];
    const dec=OfflineAudioContext.prototype.decodeAudioData;
    OfflineAudioContext.prototype.decodeAudioData=function(...args) {
      const p=dec.apply(this,args);
      p.then(b=>loaded.push(b));return p;
    };
    await Promise.all([s.preload(),s.preload()]);
    const state=s.audioState();
    if(state.failed.length)throw Error(JSON.stringify(state.failed));
    const test=(ok,what)=>{if(!ok)throw Error(what)};
    const buffers=[...s._buffers.values()].flat();
    test(loaded.length===buffers.length && buffers.length===175 && Object.keys(FIELD_LOOPS).length===6 && buffers.length+6===Object.keys(bank).length,'unexpected decodes');
    const {FieldAmbience}=await import('./scripts/field_ambience.js');
    const beds=new FieldAmbience('ruins',null,null);
    for(const [name,{file,seconds}] of Object.entries(FIELD_LOOPS)){
      const clip=await beds.load(name);
      test(clip.numberOfChannels===2 && clip.sampleRate===24000,file+' stereo');
      test(clip===await beds.load(name),'one decode per track');
      test(Math.abs(clip.duration-bank[file].duration)<.025 && clip.duration>seconds+.25,file+' bounds');
      for(let ch=0;ch<2;ch++){
        const data=clip.getChannelData(ch),last=(seconds+.25)*clip.sampleRate;
        test(data.every(x=>Number.isFinite(x)&&Math.abs(x)<1),file+' peak');
        test(Math.abs(data[last-1]-data[6000])<.085,file+' loop seam');
      }
    }
    const peaks=[];
    for(const [id,files] of Object.entries(SAMPLES)){
      const list=s._buffers.get(id);
      test(list.length===files.length,id+' variants');
      // Decodes resolve out of order. Compare the whole set, including
      // the distinct lengths of the three pain takes.
      const byLength=(a,b)=>a.duration-b.duration;
      const expected=files.map(file=>bank[file]).sort(byLength);
      for (const [i,b] of [...list].sort(byLength).entries()) {
        const info=expected[i];
        test(b.numberOfChannels===info.channels,id+' channels');
        test(Math.abs(b.duration-info.duration)<.025,id+' duration '+b.duration);
        const data=b.getChannelData(0);
        const peak=data.reduce((p,x)=>Math.max(p,Math.abs(x)),0);
        test(peak>.015&&peak<1,id+' finite peak '+peak);
        peaks.push(peak);
      }
      if(files.length>1){
        let prev;
        for(let round=0;round<8;round++){
          const seen=new Set();
          for(const file of files){
            const next=s._pick(id);
            test(prev!==next && !seen.has(next),id+' repeated');
            seen.add(next);
            prev=next;
          }
        }
      }
    }
    const stereo=[];
    for(const x of [-.65,.65]){
      // A render-only listener does not register the live gesture unlocker.
      const pass=Object.assign(Object.create(SFX.prototype),{
        enabled:true,_voices:0,maxVoices:64,_variantIdx:{},_scheduled:new Set(),
      });
      pass._buffers=s._buffers;
      pass.ctx=new OfflineAudioContext(2,16800,48000);
      pass.master=pass.ctx.createGain();
      pass.master.connect(pass.ctx.destination);
      const options={x,y:0,z:0,dx:0,dy:0,dz:1,distance:.65,delay:.035,supersonic:true,
        speed:880,after:5,before:10,shock:{x,y:0,z:-.27,delay:.033}};
      test(!pass.bulletFlyby({...options,distance:.10}),'direct hit');
      test(!pass.bulletFlyby({...options,distance:2.51}),'far miss');
      test(pass.bulletFlyby(options)&&!pass.bulletFlyby(options),'time gate');
      const pending=[...pass._scheduled];
      test(pending.length===2&&pending.every(h=>h.panner.panningModel==='HRTF'),'HRTF');
      test(Math.abs(pending[0].delay-.027)<1e-6&&Math.abs(pending[1].delay-.0315)<1e-6,'pre-roll');
      const b=await pass.ctx.startRendering();
      const energy=[0,1].map(ch=>b.getChannelData(ch).reduce((a,x)=>a+x*x,0));
      stereo.push(energy);
      test(energy[Number(x>0)]>1.15*energy[Number(x<0)],'direction '+x+' '+energy);
    }
    const contacts={};
    for(const kind of ['stone','wood','metal']){
      const id=kind==='stone'?'impact_wall':'impact_'+kind;
      const takes=s._buffers.get(id);
      for(const take of takes){
        const close=s._incomingTakes.get(take);
        test(close && close!==take && close.duration<.5,id+' close variant');
        const pcm=close.getChannelData(0);
        test(pcm.every(v=>Math.abs(v)<.95),id+' peak');
        test(pcm.slice(close.sampleRate*.12).some(v=>Math.abs(v)>.015),id+' debris or ring');
      }
      contacts[kind]=[];
      for(const x of [-2,2]){
        const ctx=new OfflineAudioContext(2,28800,48000);
        const pass=Object.assign(Object.create(SFX.prototype),{
          enabled:true,ctx,master:ctx.destination,_voices:0,maxVoices:64,_variantIdx:{},
          _scheduled:new Set(),_lpos:{x:0,y:0,z:0},_incomingTakes:s._incomingTakes,
          _buffers:new Map([[id,[takes[0]]]]),
        });
        pass.impact({x,y:0,z:0},kind,null,true);
        const [hit]=pass._scheduled;
        test(pass._voices===1 && hit.src.buffer===s._incomingTakes.get(takes[0]),'one contact');
        test(hit.panner.panningModel==='HRTF' && hit.delay===2/343,'impact position and propagation');
        const b=await ctx.startRendering();
        const energy=[0,1].map(ch=>b.getChannelData(ch).reduce((a,v)=>a+v*v,0));
        test(energy[Number(x>0)]>1.15*energy[Number(x<0)],kind+' side '+x);
        contacts[kind].push(energy);
      }
    }
    // Same recording and direct path. Vary only the listener's room.
    const AC=window.AudioContext;
    const returns=[];
    try{
      for(const y of [1.62,-14]){
        const c=new OfflineAudioContext(2,48000*2,48000);
        const pass=Object.assign(Object.create(SFX.prototype),{
          enabled:true,_voices:0,maxVoices:64,_variantIdx:{},_scheduled:new Set(),
          _preloadPromise:Promise.resolve(),_buffers:new Map([['cfv_m4a1:shot',[s._buffers.get('cfv_m4a1:shot')[0]]]])
        });
        window.AudioContext=function(){return c};
        c.resume=async()=>{};
        pass.ensure();
        pass.setField({source:'ruins'},[]);
        pass.updateListener({x:0,y,z:0},0);
        pass._sample('cfv_m4a1:shot',{report:true,vol:.73,rateJitter:0,volJitter:0,delay:.23});
        const b=await c.startRendering();
        const v=b.getChannelData(0);
        const energy=(from,to)=>v.subarray(Math.round(from*48000),Math.round(to*48000)).reduce((a,x)=>a+x*x,0);
        returns.push({y,direct:energy(.23,.246),tail:energy(1.02,1.83),peak:v.reduce((p,x)=>Math.max(p,Math.abs(x)),0)});
      }
    }finally{window.AudioContext=AC}
    test(returns.every(o=>o.peak<1 && o.direct>.001 && o.tail>0),'invalid room levels');
    test(Math.abs(returns[1].direct/returns[0].direct-1)<.01,'room changed muzzle onset');
    test(returns[1].tail>returns[0].tail*4,'missing room return');
    return {returns,contacts,loaded:state.loadedStems,slots:state.loaded.length,
      peakRange:[Math.min(...peaks),Math.max(...peaks)],stereo};
  },bank);
  await page.getByRole('button').click();
  await page.waitForFunction(()=>s.ctx?.state==='running');
  const test=await page.evaluate(async()=>{
    const check=(condition,what)=>{if(!condition)throw Error(what)};
    const event=(f,id)=>{
      f();const a=s.audioState().lastAttempt;
      check(a?.reason==='sample'&&(!id||id===a.sample),JSON.stringify({id,a}));
      return a;
    };
    const result={profiles:{}};
    s.setMusic(true);
    result.music={duration:s._music.src.buffer.duration,loop:s._music.src.loop};
    check(result.music.loop && Math.abs(result.music.duration-152.96)<.025 &&
      s._music.src.buffer.numberOfChannels===2,'Heist Menu stereo loop');
    s.setMusic(false);
    check(!s._music,'music stop');
    s.updateListener({x:0,y:0,z:0},0);
    for(const [id,type,n] of [['ak','rifle',3],['cfv_m4a1','rifle',3],['cfv_deagle','pistol',4],['barrett','sniper',3]]){
      const shot=event(()=>s.shoot(type,id));
      event(()=>s.enemyShoot(0,0,-28,id),shot.sample);
      const [echo,e]=[...s._scheduled].filter(h=>h.method==='enemyReport'&&!h.stopped);
      check(s._buffers.get('distant_report').includes(echo.src.buffer),'distant field recording');
      check(e.at===echo.at && Math.abs(e.delay-28/343)<1e-6,'shared arrival');
      check(echo.panner.positionZ.value===e.panner.positionZ.value,'shared direction');
      event(()=>s.deploy(type,{weaponId:id}));
      const count=[...s._scheduled].length;
      event(()=>s.reload({id,dur:2.53}));
      const events=[...s._scheduled].slice(count);
      check(events.length===n&&events.every(h=>h.delay>0&&h.delay<2.53),id+' release/seat/bolt');
      result.profiles[id]={shot:shot.sample,reload:events.map(h=>h.delay)};
      s.cancelReload();s.cancelPendingDeploy();s.cancelFlybys();
      check(events.every(h=>h.stopped),'cancel reload');
    }
    event(()=>s.enemyShoot(0,0,-8,'ak'),'cf_ak_fire');
    check([...s._scheduled].filter(h=>h.method==='enemyReport'&&!h.stopped).length===1,'dry close shot');
    s.cancelFlybys();
    event(()=>s.bolt('barrett'),'barrett_bolt');
    s.cancelBolt();
    event(()=>s.deploy('melee',{weaponId:'knife'}),'axe_festa_put_up');
    for (const kind of ['heavy','light','thrust']) event(()=>s.melee(kind));
    event(()=>s.grenadePin(),'cf_grenade_pin');
    for(const kind of ['frag','smoke','flash'])event(()=>s.throwGrenade(kind),'grenade_release');
    event(()=>s.grenadeBounce({x:3,y:0,z:-2},7),'grenade_bounce');
    event(()=>s.hit(),'hit_marker');
    event(()=>s.fireInTheHole(),'fireinthehole');
    const active=lane=>[...s._scheduled].filter(h=>h.method===lane&&!h.stopped);
    check(active('playerVoice').length===1,'frag warning');
    event(()=>s.hurt(22),'hurt');
    check(!s.hurt(22)&&active('playerVoice').length===1,'burst and speech gate');
    s.cancelCombatVoices();
    event(()=>s.hurt(22),'hurt');
    check(active('playerVoice')[0]?.src.buffer.duration<.51,'short pain reaction');
    event(()=>s.explosion(),'cf_grenade_explode');
    event(()=>s.flashbang(0),'cf_grenade_flash');
    event(()=>s.smokeHiss(),'cf_grenade_smoke');
    for(const kind of ['click','switch','open','close'])event(()=>s.ui(kind),'ui_'+kind);
    for(const f of ['headshot','headshotKill','kill','scopeIn','scopeOut','empty'])event(()=>s[f]());
    check(event(()=>s.footstep(),'step').kind==='player','local footstep');
    check(event(()=>s.footstep(2,1,-5),'step').kind==='enemy','spatial footstep');
    for(const floor of ['wood','metal','water','grit']){
      event(()=>s.footstep(undefined,undefined,undefined,floor,6),'step_'+floor);
    }
    for(const type of ['wood','metal'])event(()=>s.impact({x:0,y:1,z:-1},type),'impact_'+type);
    event(()=>s.jump(),'lift');
    event(()=>s.land(.8,'wood'),'step_wood');
    s.cancelFlybys();
    check(!active('foot').length&&!active('brass').length,'pause cancels delayed contacts');
    s.cancelCombatVoices();
    event(()=>s.fireInTheHole(),'fireinthehole');
    const warning=active('playerVoice')[0];
    for(let n=2;n<=8;n++)event(()=>s.streak(n),'cf_streak_'+n);
    check(!s.streak(9),'streak cap');
    check(active('streak').length===1 && active('streak')[0].src.buffer===s._buffers.get('cf_streak_8')[0],'rapid streak priority');
    check(warning && !warning.stopped,'a streak must not interrupt the frag warning');
    s.cancelCombatVoices();
    // The muted headless device can start several render quanta after
    // the JS task. Assert the same deadlines on the sound device's clock.
    const waitAudio=async seconds=>{
      const start=s.ctx.currentTime,timeout=performance.now()+2000;
      while(s.ctx.currentTime-start<seconds){
        check(performance.now()<timeout,'audio clock stalled at '+s.ctx.currentTime);
        await new Promise(resolve=>setTimeout(resolve,5));
      }
      return s.reports.gain.value;
    };
    await waitAudio(.22);
    event(()=>s.streak(3),'cf_streak_3');
    result.reportGain=await waitAudio(.12);
    check(result.reportGain>.98,'streak must not duck gunfire '+result.reportGain);
    check(s.fireInTheHole(),'frag warning available during streak');
    s.cancelCombatVoices();
    result.restored=await waitAudio(.22);
    check(!active('streak').length&&result.restored>.98,'pause restores the mix');
    const calls=[],sample=s._sample.bind(s);
    s._sample=(id,options)=>{const h=sample(id,options);if(h)calls.push(id);return h};
    s.shoot('rifle','cfv_m4a1','thunder',7);
    check(!calls.includes('zeus_arc'),'muted discharge');
    s.setMuted(false);
    for(const [id,type] of [['cfv_m4a1','rifle'],['cfv_deagle','pistol']]){
      for(const [skin,level] of [['thunder',6],['thunder',7],['aurora',7]]){
        calls.length=0;
        s.shoot(type,id,skin,level);
        check(calls.includes(id+':shot'),'missing base shot');
        check(calls.includes('tempest')===(id==='cfv_m4a1'&&skin==='thunder'&&level===7),'forged report on wrong form');
        check(calls.includes('zeus_arc')===(skin==='thunder'&&level===7),'discharge on wrong form');
      }
    }
    s.cancelCombatVoices();
    calls.length=0;s.shoot('rifle','ak','eclipse',7);
    check(!calls.includes('ravine'),'Frost Fang must retain its report');
    calls.length=0;s.shoot('rifle','ak','eclipse',8);
    check(calls.includes('ravine')&&!calls.includes('tempest'),'dragon shot');
    calls.length=0;s.reload({id:'ak',dur:2.1,forged:true});
    check(calls.filter(k=>k==='scales').length===2,'dragon reload');
    s.cancelScheduled('reload');
    calls.length=0;s.dragonInspection();
    check(calls.includes('dragon')&&calls.includes('scales'),'dragon survey');
    s.cancelScheduled('inspection');
    return result;
  });
  await page.waitForFunction(()=>s.audioState().voices===0,null,{timeout:6000});
  assert.deepEqual(requests.sort(),entries.map(([file])=>'audio/original/'+file).sort());
  assert.deepEqual(errors,[]);
  const report={files:entries.length,bytes:entries.reduce((n,[k,v])=>n+v.bytes,0),...stats,...test,errors};
  if(process.argv[2])await writeFile(process.argv[2],JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify(report));
} finally { await chrome.close(); }
