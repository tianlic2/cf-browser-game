// Compare adjacent finishes on the real transparent workshop canvas with particles off.
const {chromium}=await import(process.env.CF_PLAYWRIGHT||'playwright-core');
import {fileURLToPath} from 'node:url';
import {mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
const root=resolve(process.env.CF_PUBLIC_ROOT||fileURLToPath(new URL('../',import.meta.url)));
const out=resolve(process.argv[2]||'artifacts/weapon-finishes');
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const p=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];
 p.on('pageerror',e=>{errors.push(String(e));console.error(String(e))});
 p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text().slice(-1400))}});
 p.on('response',r=>{if(r.status()>=400)errors.push(r.url())});
 await p.addInitScript(()=>{let owner=null;Object.defineProperty(document,'pointerLockElement',{get:()=>owner});
   HTMLElement.prototype.requestPointerLock=function(){owner=this;document.dispatchEvent(new Event('pointerlockchange'));return Promise.resolve()};
   document.exitPointerLock=()=>{owner=null;document.dispatchEvent(new Event('pointerlockchange'))};
 });
 await p.route('**/*',async r=>{
 const u=new URL(r.request().url()),relative=decodeURIComponent(u.pathname);const file=resolve(root,'.'+(relative==='/'?'/index.html':relative));
 if(u.hostname!=='127.0.0.1'||!file.startsWith(root+'/'))return r.abort();
 const mime={'.svg':'image/svg+xml','.woff':'font/woff','.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.glb':'model/gltf-binary','.webp':'image/webp','.wav':'audio/wav','.mp3':'audio/mpeg','.ogg':'audio/ogg','.m4a':'audio/mp4'};
 try{await r.fulfill({path:file,contentType:mime[extname(file)]||'application/octet-stream'})}catch{await r.fulfill({status:404,body:'missing'})}
 });

 await p.goto('http://127.0.0.1:8050/?debug=1&debugNoEnemies=1',{waitUntil:'domcontentloaded'});
 await p.waitForSelector('#bootScreen',{state:'detached',timeout:90000});
 await p.locator('#nicknameInput').fill('试装员');
 await p.locator('#nicknameEnter').click();
 await p.waitForSelector('#menu:not(.hidden) #startBtn');
 await p.click('#openForge');
 const paths=[['ak','eclipse'],['cfv_m4a1','imperial'],['barrett','imperial'],['cfv_deagle','imperial'],['cfv_m4a1','aurora'],['cfv_m4a1','thunder'],['cfv_deagle','aurora'],['cfv_deagle','thunder'],['cfv_deagle','eclipse']];
 await p.click('#vaSettings');await p.selectOption('#fwFX','0');
 await p.click('[data-tab-v=book]');
 const frames=await p.evaluate(async paths=>{
   const $=s=>document.querySelector(s),shots=[];
   const canvas=$('#fwCanvas');
   const delay=()=>new Promise(requestAnimationFrame);
   for(const [idx,[id,skin]] of paths.entries()){
     $('[data-gun="'+id+'"]').click();
     for(let n=idx<4?1:5;n<=7;n++){
       const code=id+'.'+(n<5?(id==='ak'?'classic':'stock'):skin)+'.'+Math.min(6,n);
       $('[data-card="'+code+'"]').click();
       if(n===7)$('#vaForm').click();
       const ctx=canvas.getContext('webgl2');
       await delay();await delay();
       if(ctx.getError())throw Error('WebGL '+id+' '+skin+' '+n);
       const copy=document.createElement('canvas');
       copy.width=canvas.width;copy.height=canvas.height;
       const cc=copy.getContext('2d');cc.drawImage(canvas,0,0);
       const pixels=cc.getImageData(0,0,copy.width,copy.height).data;
       let count=0;for(let i=3;i<pixels.length;i+=4)if(pixels[i]>150)count++;
       if(count<3000)throw Error('blank '+id+' '+skin+' '+n+' '+count);
       shots.push([idx,n,$('.va-inspect h1').textContent,copy.toDataURL()]);
       $('#vaBack').click();
     }
   }
   // Compare opaque, on-weapon pixels, excluding any interface, FX or background.
   const decode=async src=>{
     const img=new Image();img.src=src;await img.decode();
     const c=document.createElement('canvas');c.width=img.width;c.height=img.height;
     const g=c.getContext('2d');g.drawImage(img,0,0);
     return g.getImageData(0,0,c.width,c.height).data;
   };
   // Compare the three M4 finals by outline alone. Identical attachments
   // in different colours should fail even if the RGB comparisons pass.
   const finals=shots.filter(([i,n])=>paths[i][0]==='cfv_m4a1'&&n===7);
   const masks=await Promise.all(finals.map(row=>decode(row[3])));
   const outlines=[];
   for(let i=0;i<masks.length;i++)for(let j=0;j<i;j++){
     let union=0,delta=0;
     for(let k=3;k<masks[i].length;k+=4){
       const a=masks[i][k]>128,b=masks[j][k]>128;
       if(a||b)union++;
       if(a!==b)delta++;
     }
     outlines.push([finals[i][2],finals[j][2],delta/union]);
   }
   window.outlines=outlines;
   const diffs=[];
   for(let i=1;i<shots.length;i++){
     const [series,lv,name,url]=shots[i];
     if(lv===1)continue;
     const old=lv===5&&series>=4?shots.find(([row,n])=>row===(series<6?1:3)&&n===4):shots[i-1];
     const [a,b]=await Promise.all([decode(old[3]),decode(url)]);
     let total=0,changed=0;
     for(let j=0;j<a.length;j+=4){
       if(a[j+3]<180&&b[j+3]<180)continue;
       total++;
       if(Math.abs(a[j+3]-b[j+3])>110||Math.abs(a[j]-b[j])+Math.abs(a[j+1]-b[j+1])+Math.abs(a[j+2]-b[j+2])>75)changed++;
     }
     diffs.push({series,lv,name,ratio:changed/total});
   }
   window.review=diffs;
   const build=async(rows,first,last,cw,ch)=>{
     const c=document.createElement('canvas'),pad=12;
     c.width=cw*rows.length;c.height=ch*(last-first+1)+42;const g=c.getContext('2d');
     g.fillStyle='#08131e';g.fillRect(0,0,c.width,c.height);
     for(const [col,index] of rows.entries()){
       const gun={ak:'AK-47',cfv_m4a1:'M4A1',barrett:'巴雷特',cfv_deagle:'沙漠之鹰'}[paths[index][0]];
       const series=shots.find(([row,n])=>row===index&&n===5)[2];
       g.font='600 16px system-ui';g.fillStyle='#e5eef5';
       g.fillText(gun+'  /  '+series+'系',cw*col+12,27);
     }
     g.translate(0,42);
     for(const [i,lv,name,url] of shots){
       if(!rows.includes(i)||lv<first||lv>last)continue;
       const img=new Image();img.src=url;await img.decode();
       const x=cw*rows.indexOf(i),y=(lv-first)*ch,scale=Math.min((cw-8)/img.width,(ch-15)/img.height*(i===3||i>=6?1.19:2.2));
       g.fillStyle=(lv+rows.indexOf(i))%2===0?'#172333':'#111c29';g.fillRect(x,y,cw,ch);
       g.save();g.beginPath();g.rect(x,y,cw,ch);g.clip();
       g.drawImage(img,x+(cw-img.width*scale)/2,y+(ch-img.height*scale)/2+7,scale*img.width,scale*img.height);
       g.fillStyle=['#cbd6e0','#6be5b5','#75bbff','#cb94ff','#ffa96b','#ff8295','#ffe19a'][lv-1];
       g.font='600 13px system-ui';g.fillText('LV.'+lv+'   '+name,x+pad,y+21);g.restore();
     }
     return c.toDataURL('image/jpeg',.96).split(',')[1]
   }
   return [await build([0,1,2,3],1,7,335,143),await build([1,4,5],5,7,420,178),await build([3,6,7,8],5,7,300,175),await build([1,4,5],7,7,520,220)];
 },paths);
 const outlines=await p.evaluate(()=>window.outlines);
 console.log('M4 Lv.7 outlines',outlines);
 assert.equal(outlines.length,3);
 for(const [a,b,delta] of outlines)assert.ok(delta>.16,a+' / '+b+' '+delta);
 const diffs=await p.evaluate(()=>window.review);
 console.log(diffs.sort((a,b)=>a.ratio-b.ratio).slice(0,6));
 assert.equal(diffs.length,39);
 // The pixel threshold detects duplicate or near-identical finishes, not artistic quality.
 for(const entry of diffs)assert.ok(entry.ratio>.22,JSON.stringify(entry));
 const {writeFile}=await import('node:fs/promises');
 for(const [i,item] of frames.entries())await writeFile(resolve(out,'sheet'+i+'.jpg'),Buffer.from(item,'base64'));
 assert.deepEqual(errors,[]);console.log('PASS 43 live workshop previews');
}finally{await browser.close()}
