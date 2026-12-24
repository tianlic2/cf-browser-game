// Render the production SFX graph into a stereo buffer. No speakers, mic or live profile.
import assert from 'node:assert/strict';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
const {chromium}=await import(process.env.PLAYWRIGHT_CORE ? pathToFileURL(resolve(process.env.PLAYWRIGHT_CORE)) : 'playwright-core');

const root=fileURLToPath(new URL('../',import.meta.url));
const out=resolve(process.argv[2]||'artifacts/sound-mix');
const sampleRate=48000,source={};
await mkdir(out,{recursive:true});
function wav(pcm){
  const b=Buffer.alloc(44);
  b.write('RIFF');b.writeUInt32LE(pcm.length+36,4);b.write('WAVEfmt ',8);
  b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(2,22);
  b.writeUInt32LE(sampleRate,24);b.writeUInt32LE(4*sampleRate,28);
  b.writeUInt16LE(4,32);b.writeUInt16LE(16,34);b.write('data',36);
  b.writeUInt32LE(pcm.length,40);return Buffer.concat([b,pcm]);
}
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
try{
  const page=await browser.newPage();
  await page.route('**/*',async route=>{
    const url=new URL(route.request().url()),key=url.pathname.slice(1);
    if(url.origin!=='http://127.0.0.1:8050')return route.abort();
    if(!key)return route.fulfill({contentType:'text/html',body:'<!doctype html><title>Audio test</title>'});
    const dir=resolve(root),path=resolve(dir,key);
    if(!path.startsWith(dir+sep))return route.abort();
    const body=await readFile(path);source[key]=createHash('sha256').update(body).digest('hex');
    await route.fulfill({contentType:key.endsWith('.js')?'application/javascript':key.endsWith('.mp3')?'audio/mpeg':'audio/wav',body});
  });
  await page.goto('http://127.0.0.1:8050/');
  const result=await page.evaluate(async rate=>{
    const {SFX}=await import('./scripts/audio.js');
    const {closestBulletPass}=await import('./scripts/enemy_ballistics.js');
    const {awardSignature,clearSignatures,signature}=await import('./scripts/ultimate.js');
    const assert=(pass,msg)=>{if(!pass)throw Error(msg)};
    const live=new SFX();
    await live.preload();
    assert(live._failed.length===0,'decode failed');
    live.ensure();
    await live.ctx.resume();
    const bank=key=>live._buffers.get(key)[0],ctx=live.ctx;
    // Inspect actual source starts, not just the IDs requested by the caller.
    live.setField({source:'quarter'},[]);
    live.updateListener({x:0,y:1.62,z:0},0);
    const cues=[],accents=[];
    const orig=ctx.createBufferSource.bind(ctx);
    ctx.createBufferSource=()=>{
      const node=orig(),start=node.start.bind(node);
      node.start=(time,offset,duration)=>{
        if(node.buffer===bank('signatures'))cues.push({offset,duration});
        if(node.buffer===bank('details'))accents.push({offset,duration});
        start(time,offset,duration);
      };
      return node;
    };
    const forms=[['ak','eclipse'],['cfv_m4a1','imperial'],['cfv_m4a1','aurora'],['cfv_m4a1','thunder'],
      ['barrett','imperial'],['cfv_deagle','imperial'],['cfv_deagle','eclipse'],
      ['cfv_deagle','aurora'],['cfv_deagle','thunder']];
    for(const [weapon,skin] of forms){
      const form=signature(weapon,skin,7);
      while(cues.length&&ctx.currentTime-live.last<.082)await new Promise(r=>setTimeout(r,10));
      live.last=ctx.currentTime;
      awardSignature(live,form,false,false);
      awardSignature(live,form,false,true);
      assert(cues.length===form.id,'award '+form.id);
    }
    clearSignatures(live);
    const point={x:3,y:.54,z:-2};
    for(const kind of ['dash','coverDeploy','coverHit','coverRepair','coverBreak','cageDrop','cageImpact','cageHit','cageBreak'])
      assert(live.skill(kind,kind==='dash'?null:point),'skill '+kind);
    for(const event of ['shot','wake'])for(const name of ['eclipse','imperial','aurora','thunder','solar'])
      assert(live.skinCue(name,event),name+' '+event);
    live.skinCue('imperial','upgrade');
    function checkBank(starts,key,n,width,channels){
      const buf=bank(key);
      assert(buf.numberOfChannels===channels&&starts.length===n&&buf.duration>=n*width-.015,key+' layout');
      const data=buf.getChannelData(0),rate=buf.sampleRate;
      const peaks=starts.map(({offset,duration},i)=>{
        assert(Math.abs(offset-(i*width+.072))<.001&&offset+duration<(i+1)*width,key+' cut '+i);
        let peak=0;
        for(let j=Math.ceil(offset*rate);j<(offset+duration)*rate;j++)peak=Math.max(peak,Math.abs(data[j]));
        assert(peak>.015&&peak<1,key+' peak '+i);
        return +peak.toFixed(3);
      });
      return peaks;
    }
    const signatures=checkBank(cues,'signatures',9,1.2,2);
    const details=checkBank(accents,'details',20,.8,1);
    live.deploy('rifle',{weaponId:'cfv_m4a1',selectDur:1.3,drawTheme:'aurora'});
    const pending=[...live._scheduled].filter(h=>h.method==='deploy');
    assert(pending.length===2&&pending.some(h=>h.src.buffer===bank('details')),'draw layer');
    live.cancelPendingDeploy();
    assert(pending.every(h=>h.stopped),'stale deploy');
    live.setMuted(true);
    assert(!live.skill('cageDrop')&&!live.skinCue('solar','shot')&&!live.propContact('pottery',3,1,-1,1),'muted');
    live.cancelScheduled();
    await ctx.close();

    // Audition fixture. Positions, obstructions and inputs are scripted, the
    // listener, room returns, sample offsets, levels and limiter are the game's.
    const seconds=27,c=new OfflineAudioContext(2,rate*seconds,rate),resume=c.resume.bind(c);
    const s=new SFX();
    s._preloadPromise=Promise.resolve();
    s._buffers=live._buffers;
    s._incomingTakes=live._incomingTakes;
    window.AudioContext=function(){return c};
    c.resume=async()=>{};
    let seed=67091;
    Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
    // Keep variant selection independent of network completion order.
    for(const list of s._buffers.values())list.sort((a,b)=>a.length-b.length||a.getChannelData(0)[132]-b.getChannelData(0)[132]);
    s.ensure();
    const events=[],log=[],beds=new Set();
    const at=(time,name,play)=>events.push({time,name,play});
    let ear;
    function position(x,y,z,yaw=0){
      ear={x,y,z};
      s.updateListener(ear,yaw);
      s.setAmbience(true);
    }
    const step=(time,surface)=>at(time,surface,()=>s.footstep(undefined,undefined,undefined,surface));
    function burst(t,id,n,dt){
      for(let i=0;i<n;i++)at(t+i*dt,id,()=>{
        const type=id==='barrett'?'sniper':id==='cfv_deagle'?'pistol':'rifle';
        s.shoot(type,id,null,1,'stone',{...ear,y:ear.y-1.62});
        if(id==='barrett')s.bolt(id);
      });
    }
    const pass=x=>{
      const from={...ear,x:ear.x+x,z:ear.z-33},to={...from,z:ear.z+18};
      s.enemyShoot(from.x,from.y,from.z,'ak');
      assert(s.bulletFlyby(closestBulletPass(from,to,ear,715)),'pass');
    };
    s.setField({source:'ruins'},[]);
    position(-16,1.62,5);
    step(.45,'stone');step(.87,'stone');step(1.28,'wood');step(1.69,'wood');
    at(1.91,'draw',()=>s.deploy('rifle',{weaponId:'cfv_m4a1'}));
    burst(2.93,'cfv_m4a1',3,.09);
    at(3.126,'bell',()=>s.propContact('bell',-18,1.94,1,.55));
    at(4.10,'M4 reload',()=>s.reload({id:'cfv_m4a1'}));
    at(7.13,'left',()=>pass(-.41));
    at(7.88,'right',()=>pass(.45));
    at(8.61,'wood hit',()=>s.impact({x:ear.x-1.3,y:1.3,z:4.5},'wood',null,true));
    at(9.05,'metal hit',()=>s.impact({x:ear.x+1.7,y:1.8,z:5.6},'metal',null,true));
    at(9.59,'grotto',()=>position(-15,-1.62,-13));
    step(10.07,'water');step(10.54,'water');step(11.12,'water');
    at(12.06,'vault',()=>position(0,-14.58,-18));
    step(12.53,'stone');
    at(13.04,'cabinet',()=>s.propContact('cabinet',1.85,-14.7,-19,.39));
    burst(14.60,'cfv_m4a1',3,.09);
    at(15.82,'heavy draw',()=>s.deploy('sniper',{weaponId:'barrett',drawTheme:'solar'}));
    at(16.91,'scope',()=>s.scopeIn('barrett'));
    burst(17.55,'barrett',1,0);
    at(19.85,'quarter',()=>{
      s.setField({source:'quarter'},[{x:-3,z:0,hx:.49,hz:2,y0:0,h:4}]);
      position(0,1.62,0);
    });
    at(20.36,'AK behind pier',()=>s.enemyShoot(-7,1.5,-2,'ak'));
    at(21.42,'AK clear',()=>s.enemyShoot(7,1.5,-2,'ak'));
    at(22.48,'canal',()=>{s.setField({source:'canal'},[]);position(6.1,1.62,2)});
    step(23.15,'grit');step(23.55,'grit');
    burst(24.17,'cfv_deagle',1,0);
    at(24.21,'jar',()=>s.propContact('pottery',4.65,1.18,.45,.76));
    at(26.55,'end',()=>s.setAmbience(false));
    const settle=async()=>{
      const field=s._ambience;
      await Promise.all(field.buffers.values());
      // Let the async loop starter attach its source to the now decoded buffer.
      await new Promise(r=>setTimeout(r,0));
      assert(!field.failed.length,'ambience missing');
      for(const [key,item] of field.live){
        assert(item.src,key+' failed to start');
        beds.add(key);
      }
    };
    await settle();
    const stops=events.map(e=>c.suspend(e.time)),render=c.startRendering();
    for(let i=0;i<events.length;i++){
      await stops[i];
      events[i].play();
      await settle();
      log.push({t:+c.currentTime.toFixed(3),event:events[i].name,room:s._room,voices:s._voices});
      await resume();
    }
    const b=await render,pcm=new Int16Array(2*b.length);
    let peak=0,energy=0;
    for(let ch=0;ch<2;ch++){
      const data=b.getChannelData(ch);
      for(let j=0;j<b.length;j++){
        const sample=data[j];
        energy+=sample*sample;
        peak=Math.max(peak,Math.abs(sample));
        pcm[2*j+ch]=Math.round(sample*32767);
      }
    }
    assert(beds.size===6&&peak>.15&&peak<1&&Number.isFinite(energy),'mix levels '+peak);
    const bytes=new Uint8Array(pcm.buffer);
    let data='';
    for(let j=0;j<bytes.length;j+=8192)data+=String.fromCharCode(...bytes.subarray(j,j+8192));
    return {signatures,details,beds:[...beds],log,peak,rms:Math.sqrt(energy/pcm.length),pcm:btoa(data)};
  },sampleRate);
  const {pcm,...stats}=result;
  await writeFile(resolve(out,'field.wav'),wav(Buffer.from(pcm,'base64')));
  await writeFile(resolve(out,'field.json'),JSON.stringify({...stats,source},null,2)+'\n');
  console.log('PASS',JSON.stringify({awards:stats.signatures.length,contacts:stats.details.length,
    layers:stats.beds,peak:stats.peak,rms:stats.rms}));
}finally{await browser.close()}
