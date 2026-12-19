import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {renderCard} from './render_public_edition_cards.mjs';
import {editionPacks} from '../scripts/editions/catalog.js';
const {chromium}=await import(process.env.CF_PLAYWRIGHT||'../lingyin-map/node_modules/playwright-core/index.mjs');
const root=fileURLToPath(new URL('../',import.meta.url)),out=resolve(process.argv[2]||'artifacts/studio');
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const p=await browser.newPage({viewport:{width:1280,height:680}});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 // White-list code only. No inherited game assets are available to this renderer.
 await p.route('**/*',async route=>{
   const u=new URL(route.request().url());const file=resolve(root,'.'+u.pathname);
   if(u.hostname!=='127.0.0.1'||!(file+'/').startsWith(root))return route.abort();
   if(u.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><script type="importmap">{"imports":{"three":"./vendor/three/build/three.module.js","three/addons/":"./vendor/three/examples/jsm/"}}</script>'});
   if(!['.mjs','.js'].includes(extname(file)))return route.abort();
   return route.fulfill({path:file,contentType:'text/javascript'});
 });
 await p.goto('http://127.0.0.1/');
 const cover=await p.evaluate(async()=>{
   const t=await import('three'),studio=await import('./tools/field_studio.js');
   const data=studio.cover();
   window.__tactical={THREE:t,renderer:new t.WebGLRenderer({antialias:true})};return data;
 });
 await writeFile(resolve(out,'field-studio.webp'),Buffer.from(cover,'base64'));
 const done=new Set();
 for(const {primary,secondary,skin} of editionPacks){
   for(const id of [primary,secondary,'knife']){
     const key=id+'-'+skin;
     if(done.has(key))continue;
     const image=await p.evaluate(renderCard,{id,skin});
     await writeFile(resolve(out,key+'.webp'),Buffer.from(image,'base64'));done.add(key);
   }
 }
 if(done.size!==13||errors.length)throw Error(errors.join('\n')||'Incomplete card set');
 console.log('PASS cover and '+done.size+' cards, script-only allowlist');
}finally{await browser.close()}

