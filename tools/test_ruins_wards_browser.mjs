// Local, independent Chrome. No server, shared profile, modified source or live match.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {dirname,extname,resolve,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from '../lingyin-map/node_modules/playwright-core/index.mjs';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const out=resolve(process.env.RUINS_OUT||'artifacts/ruins-wards');
const origin='http://127.0.0.1:8050';
const mime={'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json',
  '.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml',
  '.glb':'model/gltf-binary','.gltf':'model/gltf+json','.bin':'application/octet-stream',
  '.wav':'audio/wav','.mp3':'audio/mpeg','.ogg':'audio/ogg','.m4a':'audio/mp4','.wasm':'application/wasm','.woff2':'font/woff2'};
// Feet and aim in world metres, independent of the shield transforms. Use
// real walkable floors, including the upper gallery and the lower chapel.
const shots=[
  ['sanctum',[0,1.28,-9.82],[0,4.32,-16.49],55,'ruins-clay-scan'],
  ['grotto',[-15.67,-3.24,-11.5],[-20.4,-1.94,-12.08],77,'ruins-nirvana'],
  ['palace',[2,-16.2,10],[2,-9.45,23.12],55,'ruins-palace-gilt-image'],
  ['wall-1-2-1-0',[15.15,-11.52,6.11],[19.85,-8.24,6.11],71],
  ['wall-1-5',[15.23,-11.52,23.77],[19.85,-8.56,23.77],69],
  ['relic-1',[-18.405,-16.2,7.72],[-18.405,-13.59,4.13],60],
];
const report={started:new Date().toISOString(),shots:[],errors:[]};
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
  const page=await browser.newPage({viewport:{width:1600,height:900},deviceScaleFactor:1,serviceWorkers:'block'});
  page.setDefaultTimeout(90000);
  page.on('pageerror',e=>report.errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('404'))report.errors.push(m.text().slice(0,600));});
  await page.route('**/*',async route=>{
    const u=new URL(route.request().url());
    const path=resolve(root,decodeURIComponent(u.pathname.slice(1))||'index.html');
    if(u.origin!==origin||!path.startsWith(root+sep))return route.abort();
    try{await route.fulfill({path,contentType:mime[extname(path)]||'application/octet-stream'});}
    catch{
      if(u.pathname.includes('ruins'))report.errors.push('Missing '+u.pathname);
      await route.fulfill({status:404,body:'missing'}).catch(()=>{});
    }
  });
  await page.addInitScript(()=>{
    localStorage.setItem('tactical.nickname','Ward QA');
    // Match the game's mouse capture contract in a headless page.
    let owner=null;
    const lock=el=>{owner=el;document.dispatchEvent(new Event('pointerlockchange'));};
    Object.defineProperty(document,'pointerLockElement',{get:()=>owner});
    HTMLElement.prototype.requestPointerLock=async function(){lock(this);};
    document.exitPointerLock=()=>lock(null);
  });
  await page.goto(origin+'/?publicDeploy&debug&debugMap=ruins&debugMode=tdm&debugAutoStart=1&debugNoEnemies=1',
    {waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__tactical?.mapState().colliders>0&&__tactical.gameMenuState().state==='playing');
  await page.locator('#bootScreen').waitFor({state:'detached'});
  report.start=await page.evaluate(async()=>{
    const t=__tactical,p=t.player,c=t.camera,T=t.THREE;
    await document.getElementById('viewport').requestPointerLock();
    t.pause();
    window.tick=n=>{
      for(let i=0;i<n;i++){
        c.position.set(p.pos.x,p.pos.y+p.eyeH+p.landingView+p.stepLift,p.pos.z);
        c.updateMatrixWorld(true);
        t.simulationStep(1/60);
      }
      c.updateMatrixWorld(true);
    };
    window.place=async ([feet,aim,fov])=>{
      p.pos.set(...feet);p.vel.set(0,0,0);p.onGround=true;p.groundY=feet[1];p.jumpBuf=0;
      p.yaw=Math.atan2(feet[0]-aim[0],feet[2]-aim[2]);
      p.pitch=Math.atan2(aim[1]-feet[1]-p.eyeH,Math.hypot(aim[0]-feet[0],aim[2]-feet[2]));
      tick(96);
      // Warm the production world pass, including palace reflection and visibility.
      t.resume();
      for(let n=0;n<5;n++)await new Promise(requestAnimationFrame);
      t.pause();
      if(t.mapState().id!=='ruins'||!t.scene.getObjectByName('ruins-temple')?.visible||
        !t.gameMenuState().locked)throw Error('wrong map or inactive match');
      const r=new T.Raycaster();
      r.setFromCamera(new T.Vector2(),c);
      const hits=r.intersectObjects(t.obstacles(),false);
      const hit=hits[0],surface=hits.find(h=>h.object.name!=='ruins-ward-barrier');
      // The clean pair uses the same eye point and fixed lens. Do not include
      // gun recoil or HUD in the before/after pixel comparison.
      window.lens=c.clone();
      lens.fov=fov;lens.updateProjectionMatrix();
      return {map:t.mapState().id,feet:p.pos.toArray(),origin:c.position.toArray(),fov,
        first:hit?.object.name,point:hit?.point.toArray(),ward:hit?.wardId,
        surface:surface?.object.name,behind:surface?.distance-hit?.distance,
        ammo:t.getAmmo().mag,fx:t.impactFx(),state:t.wardState()};
    };
    const layout=await import('/scripts/ruins_ward_layout.js');
    window.capture=age=>{
      // Advance simulation time from the actual impact, independent of the
      // elapsed time spent on the FPS screenshot and the one live frame.
      const last=t.wardState().last;
      if(age!=null)tick(Math.ceil((last.time+age-t.time())*60));
      const {renderer,scene}=t;
      const canvas=document.createElement('canvas');
      canvas.width=480;canvas.height=270;
      const ctx=canvas.getContext('2d',{willReadFrequently:true});
      function draw(){
        renderer.clear(true,true,true);
        renderer.render(scene,lens);
        ctx.drawImage(renderer.domElement,0,0,480,270);
        return ctx.getImageData(0,0,480,270).data;
      }
      const nodes=[];
      scene.traverseVisible(o=>{
        if(o.name.startsWith('ruins-ward-')&&o.name!=='ruins-ward-barrier')nodes.push(o);
      });
      // Toggle just the visual layer for one readback, restoring even on error.
      let baseline;
      try{for(const o of nodes)o.visible=false;baseline=draw();}
      finally{for(const o of nodes)o.visible=true;}
      const rgba=draw();
      let pixels=0,energy=0;
      for(let i=0;i<rgba.length;i+=4){
        const delta=Math.max(...[0,1,2].map(k=>Math.abs(rgba[i+k]-baseline[i+k])));
        if(delta>4)pixels++;
        energy+=delta;
      }
      const ids=nodes.flatMap(o=>{
        const tags=o.geometry.getAttribute('wardNumber');
        return Array.from({length:o.count},(_,i)=>layout.RUINS_WARDS[tags.getX(i)].id);
      });
      return {nodes:nodes.map(o=>o.name),ids,age:last?t.time()-last.time:null,
        pixels,energy,gl:renderer.getContext().getError(),
        image:renderer.domElement.toDataURL('image/png').split(',')[1]};
    };
    // Use the public M4A1 and axe. The local bayonet is not in this release.
    const pack=t.BACKPACKS.findIndex(b=>b.primary==='cfv_m4a1');
    if(pack<0||!t.switchBackpack(pack))throw Error('public M4A1 unavailable');
    t.clearSwitch();tick(100);
    const map=t.mapState();
    return {id:map.id,colliders:map.colliders,obstacles:map.obstacles,nav:map.navNodes,
      wards:layout.RUINS_WARDS.length,state:t.wardState(),game:t.gameMenuState(),
      barriers:t.obstacles().filter(m=>m.name==='ruins-ward-barrier').length};
  });
  console.log('start',report.start);
  assert.equal(report.start.id,'ruins');
  assert.equal(report.start.wards,report.start.state.count);
  assert(report.start.barriers>0&&report.start.game.locked&&!report.start.game.paused);
  async function capture(name,expected,age){
    const {image,...stats}=await page.evaluate(a=>capture(a),age);
    await writeFile(resolve(out,name+'.png'),Buffer.from(image,'base64'));
    assert.equal(stats.gl,0);
    if(age!=null)assert(stats.age>=age-1e-5&&stats.age<age+.018,name+' mistimed capture');
    if(expected){
      assert.deepEqual(stats.ids,[expected],name+' drew an unrelated ward');
      assert(stats.pixels>50,name+' did not draw visible ward pixels');
    }else{
      assert.deepEqual(stats.nodes,[],name+' has an idle ward mesh');
      assert.equal(stats.energy,0,name+' still drew ward light');
    }
    return stats;
  }
  async function shoot(){
    await page.waitForFunction(()=>performance.now()>=__tactical.WEAPON_STATE.nextFireAt);
    await page.mouse.down();
    await page.evaluate(()=>tick(1));
    await page.mouse.up();
    return page.evaluate(()=>{
      tick(9);
      const t=__tactical;
      return {ammo:t.getAmmo().mag,state:t.wardState(),fx:t.impactFx(),loopErrors:t.loopErrors()};
    });
  }
  // Positive control: unprotected paving still takes a bullet mark.
  const control=report.control={};
  control.before=await page.evaluate(()=>place([[0,0,15],[0,0,11.5],65]));
  control.after=await shoot();
  assert.equal(control.after.ammo,control.before.ammo-1);
  assert.equal(control.after.state.hits,control.before.state.hits);
  assert.equal(control.after.fx.marks,control.before.fx.marks+1);
  await page.evaluate(()=>__tactical.clearImpactFx());
  for(const [id,feet,aim,fov,surface] of shots){
    const test={id,aim};
    report.shots.push(test);
    const b=test.before=await page.evaluate(args=>place(args),[feet,aim,fov]);
    console.log('aim',id,b.first,b.ward,b.surface,b.behind);
    assert.equal(b.first,'ruins-ward-barrier',JSON.stringify(b));
    assert.equal(b.ward,id);
    assert(b.behind>0&&b.feet.every((n,i)=>Math.abs(n-feet[i])<.1));
    if(surface)assert.equal(b.surface,surface);
    assert.equal(b.state.active,0);
    assert.equal(b.fx.marks,0);
    test.rest=await capture(id);
    const a=test.after=await shoot();
    assert.equal(a.ammo,b.ammo-1);
    assert.equal(a.state.hits,b.state.hits+1);
    assert.equal(a.state.last.id,id);
    assert(a.state.active>0&&a.state.active<=4);
    assert.equal(a.fx.marks,0);
    assert.equal(a.loopErrors,0);
    test.impact=await capture(id+'-hit',id);
    // Record a separate unmodified gameplay frame, gun and HUD included.
    await page.evaluate(async()=>{
      __tactical.resume();await new Promise(requestAnimationFrame);__tactical.pause();
    });
    await page.screenshot({path:resolve(out,id+'-fps.png')});
    if(id==='palace'){
      // After the 0.9s lotus expires the full shell should still be lit.
      test.hold=await capture(id+'-hold',id,1.05);
      test.fade=await capture(id+'-fade',id,1.6);
      assert(test.fade.energy>test.hold.energy*.20&&test.fade.energy<test.hold.energy*.80,
        'expected a partial fade between the held shell and complete disappearance');
    }
    test.gone=await capture(id+'-gone',null,2.02);
    console.log('shot',id,a.state.last.kind,test.rest.pixels,test.impact.pixels,test.gone.pixels);
  }
  // Strike the lower niche from the upper gallery with the public axe.
  report.melee=await page.evaluate(async()=>{
    const t=__tactical;
    const aim=await place([[18.57,-11.52,6.11],[19.85,-10.1,6.11],72]);
    t.switchWeapon('knife',true);t.clearSwitch();tick(65);
    const before=t.wardState().hits;
    t.melee(true);
    if(!t.meleeState())throw Error('heavy swing not started');
    tick(90);
    const blade=t.wardState();
    return {aim:aim.ward,origin:aim.origin,point:aim.point,before,blade,marks:t.impactFx().marks};
  });
  const melee=report.melee;
  console.log('melee',JSON.stringify(melee));
  assert.equal(melee.aim,'wall-1-2-0-0');
  assert.equal(melee.blade.hits,melee.before+1);
  assert.equal(melee.blade.last.kind,'melee');
  assert.equal(melee.blade.last.id,melee.aim);
  assert.equal(melee.marks,0);

  // Prime and release the actual equipped frag. Only reposition that flying
  // projectile to isolate the bounce and detonation from random flight drift.
  report.frag=await page.evaluate(async()=>{
    const t=__tactical,p=t.player,T=t.THREE;
    await place([[-.8,1.28,-14.61],[0,4.3,-16.3],62]);
    t.switchWeapon('frag',true);tick(90);
    t.primeGrenade();t.releaseGrenade();
    for(let i=0;i<90&&!t.grenadePool.length;i++)tick(1);
    const g=t.grenadePool[0];
    if(!g||g.kind!=='frag')throw Error('frag failed to launch');
    g.mesh.position.set(0,4.30,-14.8);
    g.vel.set(0,0,-12);
    const before=t.wardState();
    tick(4);
    const bounce={state:t.wardState(),velocity:g.vel.toArray(),position:g.mesh.position.toArray()};
    // A grazing path to the torso that crosses the gilded shell but misses
    // the actual seated figure, mural and dais. Check a clear side as well.
    const target=p.pos.clone().add(new T.Vector3(0,.9,0));
    const from=new T.Vector3(2.8,4.55,-16.31);
    const clear=target.clone().add(new T.Vector3(0,0,from.distanceTo(target)));
    const ray=new T.Raycaster(from,target.clone().sub(from).normalize(),0,from.distanceTo(target));
    const hits=ray.intersectObjects(t.obstacles(),false).map(h=>h.object.name);
    const blocked=!t.grenadeExposure(from,target),open=t.grenadeExposure(clear,target);
    // Feed the live firing loop a controlled shooter. Stop at the trigger
    // so the ensuing damage roll cannot affect the separate grenade test.
    const saved=t.enemyManager.enemies, eye=t.camera.position.clone();
    function canFire(eyeline){
      let triggered=false;
      t.enemyManager.enemies=[{wantShoot:true,dead:false,blindT:0,eyeline,
        onShot(){triggered=true;return false;}}];
      t.enemiesShoot();
      return triggered;
    }
    let npc;
    try{
      const tangent=from.clone();
      // Find a grazing line that touches the ward alone, avoiding the statue.
      for(;tangent.z< -15.3;tangent.z+=.02){
        ray.set(tangent,eye.clone().sub(tangent).normalize());
        ray.far=tangent.distanceTo(eye);
        const line=ray.intersectObjects(t.obstacles(),false);
        if(line.length===1&&line[0].wardId==='sanctum')break;
      }
      if(tangent.z>=-15.3)throw Error('no shield-only sightline');
      npc={blocked:!canFire(tangent),open:canFire(clear)};
    }finally{t.enemyManager.enemies=saved;}
    const hp=p.hp,invuln=p.invuln;
    g.mesh.position.copy(from);g.vel.set(0,0,0);g.t=g.fuse-.002;tick(3);
    return {before,bounce,hp,invuln,hits,blocked,open,npc,after:p.hp,remaining:t.grenadePool.length,
      state:t.wardState(),distance:from.distanceTo(target),range:t.WEAPON_DEFS.frag.stats.radius*.75};
  });
  const g=report.frag;
  console.log('grenade',JSON.stringify(g));
  assert(g.bounce.velocity[2]>0&&g.bounce.state.hits>g.before.hits);
  assert.equal(g.bounce.state.last.kind,'grenade');
  assert.equal(g.bounce.state.last.id,'sanctum');
  assert.equal(g.state.last.kind,'blast');
  assert.equal(g.state.last.id,'sanctum');
  assert(g.npc.blocked&&g.npc.open);
  assert.deepEqual(g.hits,['ruins-ward-barrier']);
  assert(g.distance<g.range&&g.invuln<=0&&g.blocked&&g.open);
  assert.equal(g.after,g.hp);
  assert.equal(g.remaining,0);

  report.after=await page.evaluate(()=>{
    tick(130);
    const t=__tactical;
    const result={state:t.wardState(),errors:t.loopErrors(),gl:t.renderer.getContext().getError()};
    t.resume();t.quitMatchToLobby();
    return result;
  });
  assert.equal(report.after.state.active,0);
  assert.equal(report.after.errors,0);
  assert.equal(report.after.gl,0);
  await page.locator('#mapSelect [data-map="blacktown"]').click();
  await page.locator('#startBtn').click();
  await page.waitForFunction(()=>__tactical.mapState().id==='blacktown'&&
    __tactical.gameMenuState().state==='playing'&&!__tactical.lobbyState().visible);
  report.switched=await page.evaluate(()=>{
    const t=__tactical,nodes=[];
    t.scene.traverseVisible(o=>{if(o.name.startsWith('ruins-ward-'))nodes.push(o.name);});
    return {map:t.mapState().id,state:t.wardState(),visible:nodes,
      barrier:t.obstacles().some(m=>m.name==='ruins-ward-barrier'),errors:t.loopErrors()};
  });
  assert.deepEqual(report.switched,{map:'blacktown',state:null,visible:[],barrier:false,errors:0});
  assert.deepEqual(report.errors,[]);
  console.log('PASS ruins ward shots, marks, frag and map change:',out);
}catch(error){
  report.failure=error.message;
  throw error;
}finally{
  await browser.close();
  await writeFile(resolve(out,'report.json'),JSON.stringify(report,null,2));
}
