// Build the HUD's alpha masks from this release's own weapon previews.
// Run from the project root with CF_PLAYWRIGHT pointing to playwright-core.
import {readFile,writeFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {createServer} from 'node:http';
import {once} from 'node:events';
const {chromium}=await import(process.env.CF_PLAYWRIGHT||'playwright-core');
const root=process.cwd();
const types={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.png':'image/png','.woff':'font/woff','.mp3':'audio/mpeg'};
const server=createServer(async(req,res)=>{
  try{
    const path=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    const file=resolve(root,'.'+(path==='/'?'/index.html':path));
    if(!file.startsWith(root+'/'))throw Error('invalid path');
    const data=await readFile(file);
    res.writeHead(200,{'content-type':types[extname(file)]||'application/octet-stream'}).end(data);
  }catch{res.writeHead(404).end()}
});
server.listen(0,'127.0.0.1');await once(server,'listening');
let browser;
try{
  browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
  const page=await browser.newPage();
  page.on('pageerror',e=>console.error(e.message));
  page.on('console',m=>{if(m.text().startsWith('Baked '))console.log(m.text())});
  await page.goto('http://127.0.0.1:'+server.address().port+'/?debug=1');
  await page.waitForFunction(()=>window.__tactical?.ready(),null,{timeout:90000});
  const images=await page.evaluate(async()=>{
    const t=window.__tactical;
    t.pause();
    const {cards,axeCards}=await import('./scripts/progression.js');
    const {worldModel}=await import('./scripts/guncatalog.js?v=approach-1');
    const {displayModel}=await import('./scripts/workshop.js');
    const {weaponPreview}=await import('./scripts/weapon_preview.js?v=atelier-1');
    const list=[...cards,...cards.filter(c=>c.tier===6).map(c=>({...c,tier:7})),
      ...axeCards,{id:'ak',skin:'eclipse',tier:8},{id:'knife',skin:'stock',tier:1},
      ...['frag','smoke','flash'].map(id=>({id,skin:'default',tier:1}))];
    const output={};
    for(const {id,skin,tier} of list){
      const compact=id==='knife'||!!t.classicNades[id];
      const stockModel=compact||id==='ak'&&(tier===1||tier===5);
      const model=stockModel?(worldModel(id,skin)||t.classicNades[id]?.projectile()||t.owned[id]?.gun):displayModel(id,skin,tier);
      const key=[id,skin,tier].join('.');
      const url=weaponPreview(t.renderer,model,'combat-icon:'+id+':'+skin,t.scene.environment,compact);
      if(!url)throw Error('Missing source '+key);
      const img=new Image();img.src=url;await img.decode();
      const canvas=document.createElement('canvas');canvas.width=compact?128:288;canvas.height=128;
      const ctx=canvas.getContext('2d'),scale=Math.min(canvas.width/img.width,canvas.height/img.height);
      const w=scale*img.width,h=scale*img.height;
      ctx.imageSmoothingQuality='high';
      ctx.drawImage(img,(canvas.width-w)/2,(canvas.height-h)/2,w,h);
      ctx.globalCompositeOperation='source-in';
      ctx.fillStyle='black';ctx.fillRect(0,0,canvas.width,canvas.height);
      const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;
      let covered=0;
      for(let i=3;i<pixels.length;i+=4)if(pixels[i]>64)covered++;
      if(!covered||covered>canvas.width*canvas.height*.86)throw Error('Invalid mask '+key);
      output[key]=canvas.toDataURL('image/webp',.8);
      console.log('Baked '+key+' '+covered);
    }
    return output;
  });
  const urls=[...new Set(Object.values(images))];
  const code='// Generated from the game models by tools/bake_combat_silhouettes.mjs.\nconst masks=[\n'+
    urls.map(url=>'  '+JSON.stringify(url)).join(',\n')+'\n];\nexport const silhouettes={\n'+
    Object.entries(images).map(([key,url])=>'  '+JSON.stringify(key)+':masks['+urls.indexOf(url)+']').join(',\n')+'\n};\n';
  await writeFile('scripts/combat_silhouettes.js',code);
  console.log(Object.keys(images).length,'variants,',urls.length,'unique masks,',code.length,'bytes');
} finally {await browser?.close();server.close()}
