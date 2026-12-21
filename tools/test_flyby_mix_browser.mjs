// Render the production SFX graph into a stereo buffer. No speakers, mic or live profile.
import assert from 'node:assert/strict';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
const {chromium}=await import(process.env.PLAYWRIGHT_CORE ? pathToFileURL(resolve(process.env.PLAYWRIGHT_CORE)) : 'playwright-core');

const root=fileURLToPath(new URL('../',import.meta.url));
const out=resolve(process.env.FLYBY_OUT||'artifacts/flyby-field');
const label='after',sampleRate=48000,source={};
await mkdir(out,{recursive:true});
function wav(pcm){
  const b=Buffer.alloc(44);
  b.write('RIFF');b.writeUInt32LE(pcm.length+36,4);b.write('WAVEfmt ',8);
  b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(2,22);
  b.writeUInt32LE(sampleRate,24);b.writeUInt32LE(4*sampleRate,28);
  b.writeUInt16LE(4,32);b.writeUInt16LE(16,34);b.write('data',36);
  b.writeUInt32LE(pcm.length,40);return Buffer.concat([b,pcm]);
}
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
  const page=await browser.newPage();
  await page.route('**/*',async route=>{
    const url=new URL(route.request().url()),key=url.pathname.slice(1);
    if(url.origin!=='http://127.0.0.1:8050')return route.abort();
    if(!key)return route.fulfill({contentType:'text/html',body:'<!doctype html><title>Audio test</title>'});
    const dir=resolve(root),path=resolve(dir,key);
    if(!path.startsWith(dir+sep))return route.abort();
    const body=await readFile(path);source[key]=createHash('sha256').update(body).digest('hex');
    await route.fulfill({contentType:key.endsWith('.js')?'application/javascript':'audio/wav',body});
  });
  await page.goto('http://127.0.0.1:8050/');
  const result=await page.evaluate(async rate=>{
    const {SFX}=await import('./scripts/audio.js');
    const {closestBulletPass}=await import('./scripts/enemy_ballistics.js');
    const dec=new OfflineAudioContext(2,1,rate),bank=new SFX();
    for(const id of ['bullet_crack','whiz'])for(let i=1;i<=(id==='whiz'?7:3);i++)
      await bank._loadOne(dec,id,'impacts/'+(id==='whiz'?'wake':'snap')+'_'+i+'.wav');
    await bank._loadOne(dec,'cf_ak_fire','arms/ak_shot_1.wav');
    if(bank._failed.length)throw Error(JSON.stringify(bank._failed));
    const shots={},clips=[];
    async function render(key,x,speed=880,index=0,report=false,save=true,after=20){
      const burst=key==='burst';
      const c=new OfflineAudioContext(2,rate*(report||burst?1:.48),rate);
      const resume=c.resume.bind(c);
      const s=new SFX();s._preloadPromise=Promise.resolve();
      // Replace just the output device. Preserve the master gain, compressor and filtering.
      window.AudioContext=function(){return c;};c.resume=async()=>{};
      s.ensure();s.updateListener({x:0,y:0,z:0},0);
      const events=[];
      const fire=(side,variant)=>{
        for(const [id,list] of bank._buffers)s._buffers.set(id,[list[variant%list.length]]);
        const pass=closestBulletPass({x:side,y:0,z:-32},{x:side,y:0,z:after},{x:0,y:0,z:0},speed);
        if(report)s.enemyShoot(side,0,-32,'ak');
        const played=s.bulletFlyby(pass);
        events.push({time:c.currentTime,side,played,voices:s._flybyVoices});
        return pass;
      };
      const pass=fire(x,index);
      const scheduled=Array.from(s._scheduled,h=>({method:h.method,delay:h.delay,rate:h.src.playbackRate.value}));
      const pauses=burst?[.32,-.72,.49].map((side,i)=>({side,pause:c.suspend(.095*(i+1))})):[];
      const rendering=c.startRendering();
      for(const [i,{side,pause}] of pauses.entries()){
        await pause;
        fire(side,i+1);
        await resume();
      }
      const b=await rendering,l=b.getChannelData(0),r=b.getChannelData(1);
      const buffer=new Int16Array(l.length*2);
      let left=0,right=0,peak=0,at=0,early=0;
      for(let i=0;i<l.length;i++){
        const p=Math.max(Math.abs(l[i]),Math.abs(r[i]));
        if(p>peak){at=i/rate;peak=p;}
        left+=l[i]**2;right+=r[i]**2;
        if(i/rate<pass.delay+.022)early+=l[i]**2+r[i]**2;
        buffer[i*2]=Math.round(l[i]*32767);buffer[i*2+1]=Math.round(r[i]*32767);
      }
      // Normalized first-difference energy measures brightness without being
      // fooled by a quieter tail. Compare the same windows on both channels.
      function windowStats(start,end){
        let a=0,b=0,diff=0;
        for(let i=Math.floor((pass.delay+start)*rate);i<(pass.delay+end)*rate;i++){
          a+=l[i]**2;b+=r[i]**2;
          diff+=(l[i]-l[i-1])**2+(r[i]-r[i-1])**2;
        }
        return {fraction:(a+b)/(left+right||1),brightness:Math.sqrt(diff/(a+b||1)),
          balance:10*Math.log10((a+1e-10)/(b+1e-10))};
      }
      shots[key]={left,right,peak,at,early:early/(left+right||1),pass,scheduled,events,
        head:windowStats(.022,.055),tail:windowStats(.078,.138),
        crest:windowStats(.114,.176),recede:windowStats(.222,.285)};
      if(save){
        let data='';const bytes=new Uint8Array(buffer.buffer);
        for(let i=0;i<bytes.length;i+=8192)data+=String.fromCharCode(...bytes.subarray(i,i+8192));
        clips.push(btoa(data));
      }
    }
    await render('left',-.43);
    await render('right',.43,880,1);
    await render('near',-.8,715,2);
    for(let i=3;i<7;i++)await render('pass'+i, i%2 ? -.46 : .46,880,i,false,false);
    await render('far',2.02,880,0);
    await render('sub',.54,330,1);
    await render('mixedL',-.37,715,0,true);
    await render('mixedR',.66,715,2,true);
    await render('burst',-.43);
    await render('tight',.125,880,1,false,false);
    await render('short',.55,715,1,false,false,.18);
    await render('mid',1.59,715,1,false,false);
    await render('outside',1.61,715,1,false,false);
    return {shots,clips};
  },sampleRate);
  const {shots,clips}=result;
  await writeFile(resolve(out,label+'.json'),JSON.stringify({sampleRate,shots,source},null,2));
  const pcm=Buffer.concat([Buffer.alloc(sampleRate),...clips.map(s=>Buffer.from(s,'base64'))]);
  await writeFile(resolve(out,label+'.wav'),wav(pcm));
  for(const [key,s] of Object.entries(shots))
    console.log(key,'peak',s.peak.toFixed(3),'L/R dB',(10*Math.log10(s.left/s.right)).toFixed(1),'peak ms',Math.round(1000*s.at),'early %',Math.round(100*s.early));
  {
    const manifest=JSON.parse(await readFile(resolve(root,'audio/original/manifest.json'),'utf8'));
    const cues=Object.entries(manifest).filter(([key])=>/^impacts\/(wake|snap)_/.test(key));
    for(const [name,cue] of cues){
      assert.equal(source['audio/original/'+name],cue.sha256,'decoded file must match the generated manifest');
    }
    assert.equal(new Set(cues.map(([,cue])=>cue.sha256)).size,10);
    for(const a of Object.values(shots))assert(a.peak>0&&a.peak<.98&&a.scheduled.every(h=>h.rate===1));
    assert(shots.left.left>shots.left.right*1.5&&shots.right.right>shots.right.left*1.5);
    for(const s of [shots.left,shots.right,shots.near,shots.far,shots.sub,shots.tight,shots.pass3,shots.pass4,shots.pass5,shots.pass6]){
      const [air,pressure]=s.scheduled;
      assert(Math.abs(air.delay+.008-s.pass.delay)<1e-5,'air onset aligned with the pass');
      if(s.pass.shock)assert(Math.abs(pressure.delay+.0015-s.pass.shock.delay)<1e-5);
      assert(s.early<.25&&s.tail.fraction>.035,'sustained rush after the pressure front');
      assert(s.crest.fraction>.085&&s.crest.fraction>s.head.fraction*2,'air builds to a sustained, delayed crest');
      assert(Math.abs(s.crest.balance)>Math.abs(s.recede.balance)+1,'wake recedes from the near ear');
    }
    assert(shots.short.tail.fraction<.005,'nearby impact shortens the wake');
    assert(shots.burst.events.length===4&&shots.burst.events.every(e=>e.played&&e.voices<=6));
    assert(shots.left.peak>shots.far.peak*1.8);
    assert.equal(shots.sub.scheduled.length,1);
    assert(Math.abs(shots.mid.peak/shots.outside.peak-1)<.15);
    const muzzle=shots.mixedL.scheduled.find(h=>h.method==='enemyReport');
    assert(muzzle&&muzzle.delay>shots.mixedL.pass.delay+.04);
  }
}finally{
  try{await Promise.all(browser.contexts().map(c=>c.close()));}finally{await browser.close();}
}
