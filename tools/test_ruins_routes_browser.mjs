import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {dirname,extname,resolve,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
const {chromium}=await import(process.env.CF_PLAYWRIGHT||'playwright-core');

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const out=resolve(process.env.RUINS_OUT||'artifacts/ruins-routes');
const origin='http://127.0.0.1:8000';
const mime={'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json',
  '.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml',
  '.glb':'model/gltf-binary','.gltf':'model/gltf+json','.bin':'application/octet-stream',
  '.wav':'audio/wav','.mp3':'audio/mpeg','.ogg':'audio/ogg','.m4a':'audio/mp4','.wasm':'application/wasm'};
const paths={
  entry:[[0,0,35],[0,.48,24],[0,0,17]],
  gateSide:[[-4.35,0,32],[-4.35,.48,23],[-4.35,0,16],[-12,0,16],[-12,0,31]],
  gateTurn:[[4.4,0,32],[4.4,.48,24],[0,.48,24],[0,0,16]],
  axisWest:[[-3,0,13],[-3,1.28,-10],[-3,1.28,-18],[-3,0,-26]],
  axisEast:[[3,0,13],[3,1.28,-10],[3,1.28,-18],[3,0,-26]],
  mainHall:[[0,0,16],[0,1.28,-11]],
  screenCircuit:[[-2.94,1.28,-14.4],[2.94,1.28,-14.4],[2.94,1.28,-18.1],
    [-2.94,1.28,-18.1],[-2.94,1.28,-14.4]],
  crossing:[[17.5,0,-14],[8,1.28,-14],[-10.95,1.28,-14]],
  bellWest:[[-20.2,0,9],[-20.2,0,-8]],
  bellEast:[[-15.8,0,9],[-15.8,0,-8]],
  westLane:[[-13,0,17],[-13,0,-18]],
  outerWest:[[-24,0,18],[-24,0,-19]],
  bellApproach:[[-18,0,16],[-18,0,5.6]],
  cloister:[[19.5,0,17],[19.5,.136,8],[19.5,.136,-8],[19.5,0,-16]],
  outerEast:[[25,0,19],[25,0,-23]],
  moon:[[0,0,-35],[0,0,-25]],
  rear:[[-16,0,-32],[17,0,-32]],
  front:[[-12,0,18],[20,0,18]],
  // Keep passages under the broken lintel and beside the fallen roof
  // usable. The low shoulder of the tile heap is a separate foot support.
  gateRuin:[[-5.04,0,30],[-5.04,.48,25],[-5.04,0,19]],
  brokenEaves:[[-12.61,0,1],[-12.61,0,-17]],
  truss:[[19.04,0,16.5],[19.04,.136,9],[19.04,.136,1]],
  library:[[19.5,0,-14],[22.4,0,-14],[22.4,3.6,-23.55],[19.78,3.6,-23.55],
    [19.78,3.6,-14],[9.55,3.6,-14],[3.35,4.08,-14],[9.55,3.6,-14],
    [9.55,2.44,-19],[6.15,2.44,-19],[6.15,1.28,-14],[3,1.28,-14]],
  grotto:[[-18,.12,-2.64],[-18,-3.24,-11.5],[-15.67,-3.24,-11.5],[-15.67,0,-20.16]],
  terrace:[[-19.38,-2.98,-16.9],[-19.38,-2.98,-12.3],[-19.93,-2.98,-10.6],[-19.93,-2.98,-8.2]],
  westDoor:[[-12.95,0,-20.16],[-12.95,1.28*3/7,-14],[-8,1.28,-14]],
  westTerrace:[[-21.18,-2.98,-16.8],[-21.18,-2.98,-7.55]],
  forecourt:[[5.56,0,9.4],[5.56,0,2.5]],
  bellCrossing:[[-20.71,0,14.19],[-19.342,0,13.543],[-15.66,0,11.806],[-14.2,0,11.12]],
  formerTowers:[[-17.5,0,-22.92],[-13.97,0,-24.16],[-13.3,0,-29.74],[-17.42,0,-29.6],
    [-21.23,0,-29.23],[-24.87,0,-29.24],[-25.56,0,-22.16],[-22.14,0,-23.5]],
  grove:[[-15.67,0,-20.16],[-15.67,0,-26.8],[-15.67,0,-32]],
  pineCourt:[[-24,0,-19],[-24,0,-26.8],[-11,0,-26.8]],
  cliff:[[25,0,13.765],[30,0,13.765],[30,0,-13.765],[25,0,-13.765]],
  lookout:[[30,0,0],[32.4,0,0]],
  tileFoot:[[15.3,0,15.9],[15.3,.252,13.48]],
  descent:[[-17.75,-3.24,-11.7],[-11.4,-3.06,-11.7],[-11.4,-6.3,-21.3],[2,-11.52,-21.3],
    [2,-11.52,-5.8],[2,-16.2,10],[2,-15.12,18.86]],
  treasury:[[-11.4,-6.3,-21.3],[-25.4,-6.3,-21.3],[-25.4,-16.2,10],[2,-16.2,10]],
  aisle:[[2,-11.52,-5.8],[-14.53,-11.52,-5.8],[-14.53,-11.52,31],
    [18.53,-11.52,31],[18.53,-11.52,-5.8],[2,-11.52,-5.8]],
  westFlight:[[-11.55,-11.52,31],[-11.55,-16.2,10],[-25.4,-16.2,10]],
  eastFlight:[[15.55,-11.52,3],[15.55,-16.2,19],[12,-16.2,19],[12,-16.2,31]],
  lamps:[[-8,-16.2,10],[-8,-16.2,31],[2,-16.2,31],[2,-16.2,36],[8.8,-16.2,36]],
  throneCircuit:[[2,-15.12,18.87],[-4.1,-15.12,18.87],[-4.1,-15.12,27.7],[8.1,-15.12,27.7],
    [8.1,-15.12,18.87],[2,-15.12,18.87]],
};

const report={started:new Date().toISOString(),step:1/60,walks:[],errors:[]};
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
try {
  const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1,serviceWorkers:'block'});
  page.setDefaultTimeout(90000);
  page.on('pageerror',e=>report.errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('404'))report.errors.push(m.text().slice(0,600));});
  // Every request stays inside this browser's local-file fixture.
  await page.route('**/*',async r=>{
    const u=new URL(r.request().url());
    const file=resolve(root,decodeURIComponent(u.pathname.slice(1))||'index.html');
    if(u.origin!==origin||!file.startsWith(root+sep))return r.abort();
    try{await r.fulfill({path:file,contentType:mime[extname(file)]||'application/octet-stream'});}
    catch{
      if(/ruins/.test(u.pathname))report.errors.push('Missing '+u.pathname);
      await r.fulfill({status:404,body:'missing'}).catch(()=>{});
    }
  });
  await page.addInitScript(()=>{
    localStorage.setItem('tactical.nickname','Ruins QA');
    let owner=null;
    const lock=el=>{owner=el;document.dispatchEvent(new Event('pointerlockchange'));};
    Object.defineProperty(document,'pointerLockElement',{get:()=>owner});
    HTMLElement.prototype.requestPointerLock=async function(){lock(this);};
    document.exitPointerLock=()=>lock(null);
  });
  await page.goto(origin+'/?publicDeploy&debug&debugMap=ruins&debugMode=tdm&debugAutoStart=1&debugNoEnemies=1',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__tactical?.mapState().colliders>0&&__tactical.gameMenuState().state==='playing');
  await page.locator('#bootScreen').waitFor({state:'detached'});
  await page.evaluate(()=>document.getElementById('viewport').requestPointerLock());
  await page.evaluate(()=>{const t=__tactical;t.pause();for(let i=0;i<55;i++)t.simulationStep(.025);});
  const status=()=>page.evaluate(()=>{
    const t=__tactical,{id,colliders,navNodes,obstacles}=t.mapState();
    const active=['ruins-estate','ruins-court','ruins-gate','ruins-sanctum','ruins-cloister','ruins-belfry','ruins-forest','ruins-memorial',
      'ruins-library','ruins-bell-casting','ruins-landscape','ruins-grotto','ruins-heights'].every(name=>{
      let node=t.scene.getObjectByName(name);
      if(!node)return false;
      for(;node;node=node.parent)if(!node.visible)return false;
      return true;
    });
    const groups=['ruins-throne','ruins-treasury','ruins-campaign-walls','ruins-archive-drum'];
    const props=groups.every(name=>t.scene.getObjectByName(name)?.children.length);
    const retired=['ruins-clay-scan','ruins-palace-gilt-image','ruins-reclining','ruins-reliquary','ruins-pagodas','ruins-ramparts'];
    const clean=retired.every(name=>!t.scene.getObjectByName(name))&&!t.wardState;
    return {id,active,props,clean,colliders,navNodes,obstacles,game:t.gameMenuState(),loopErrors:t.loopErrors()};
  });
  report.start=await status();
  const valid=s=>s.id==='ruins'&&s.props&&s.clean&&s.active&&s.colliders>0&&s.navNodes>0&&s.obstacles>0&&
    s.game.state==='playing'&&!s.game.paused&&s.game.locked&&s.loopErrors===0;
  assert(valid(report.start),JSON.stringify(report.start));
  // Downward foot probes cannot see a missing vertical face at a landing.
  // Shoot across each top step, both straight on and from inside the flight.
  report.landings=await page.evaluate(async()=>{
    const T=await import('/vendor/three/build/three.module.js');
    const stone=__tactical.obstacles().filter(m=>m.isMesh&&m.parent?.name==='ruins-grotto');
    const ray=new T.Raycaster(),bad=[];
    let count=0;
    for(const [cx,end,dir] of [[-18,-3.5,-1],[-15.67,-19.5,1]]){
      for(const dx of [-1.07,-.8,-.4,0,.4,.8,1.07])for(const offset of [0,dx?dx*.25:.25]){
        for(const y of [-.178,-.09,-.04,-.001,.02,.5,1.62]){
          ray.ray.origin.set(cx+dx-offset,y,end+dir*.25);
          ray.ray.direction.set(offset,0,-dir*.25).normalize();
          ray.far=Math.hypot(.25,offset)+.015;
          const hit=ray.intersectObjects(stone,false)[0];
          count++;
          if(y<0 ? !hit||Math.abs(hit.point.z-end)>.001||hit.object.userData.impactSurface!=='stone' : hit)
            bad.push({cx,end,dx,offset,y,hit:hit?.point.toArray()});
        }
      }
    }
    return {count,bad};
  });
  assert.deepEqual(report.landings.bad,[],'broken or obstructed grotto landing');
  // Check the full map: relief panels were separate bullet obstacles.
  report.cleared=await page.evaluate(async positions=>{
    const {THREE:T,colliders,obstacles}=__tactical;
    const {sweepGrenade}=await import('/scripts/grenades.js');
    const solids=colliders(),meshes=obstacles();
    const blocked=[];
    for(const [x,y,z] of positions)for(const h of [.18,1.25]){
      const a=new T.Vector3(x,y+h,z+1.19),b=new T.Vector3(x,y+h,z-1.19);
      const ray=new T.Raycaster(a,new T.Vector3(0,0,-1),0,2.38);
      const hit=ray.intersectObjects(meshes,false)[0],grenade=sweepGrenade(a,b,solids,.085,-21);
      if(hit||grenade)blocked.push({x,y,z,h,mesh:hit?.object.name,brush:grenade?.t});
    }
    return blocked;
  },[...paths.formerTowers,...paths.bellCrossing.slice(1,3),[5.56,0,5.87],[-20.7,-2.98,-13.5]]);
  assert.deepEqual(report.cleared,[]);
  report.court=await page.evaluate(()=>{
    const {scene}=__tactical;
    const ground=scene.getObjectByName('ruins-grounds'),eaves=scene.getObjectByName('ruins-joinery');
    const court=scene.getObjectByName('ruins-court').children[0];
    const shader={uniforms:{},vertexShader:'',fragmentShader:'#include <aomap_fragment>'};
    court.material.onBeforeCompile(shader);
    const mirror=!!ground.userData.polish||'floorMap' in shader.uniforms||shader.fragmentShader.includes('floorProjection');
    const fixedRays=!!scene.getObjectByName('ruins-eave-rays');
    const hallProgram={uniforms:{},vertexShader:'',fragmentShader:'#include <opaque_fragment>'};
    const paint=eaves.getObjectByName('ruins-painted-ties');
    paint.material.onBeforeCompile(hallProgram);
    const field=hallProgram.uniforms.hallVolume.value;
    const occupied=field.image.data.reduce((n,b)=>n+Number(b!==0),0);
    const triangles=eaves.children.reduce((sum,m)=>sum+(m.geometry.index||m.geometry.attributes.position).count/3,0);
    const relief=[];
    scene.traverse(m=>{
      if(!m.isMesh||!['intaglio','casting','dragon','polychrome'].includes(m.material.name))return;
      const {position,normal,uv}=m.geometry.attributes;
      if(![position,normal,uv].every(a=>a.array.every(Number.isFinite)))throw Error(m.name+' invalid relief');
      relief.push(m.name);
    });
    return {mirror,fixedRays,occupied,triangles,relief,paint:paint.material.map.image.width,
      batches:eaves.children.length,volume:field.isData3DTexture,daylight:!!scene.getObjectByName('ruins-lit-air')};
  });
  const court=report.court;
  assert(!court.mirror&&!court.fixedRays&&court.daylight&&court.volume&&court.occupied>1000);
  assert(court.paint>=1024&&court.triangles>0&&court.triangles<80000&&court.batches<=8);
  for(const part of ['casting','intaglio','dragon','painted-ties'])assert(court.relief.includes('ruins-'+part));
  report.nav=await page.evaluate(()=>{
    const t=__tactical,g=t.enemyManager.navigation,spawns=t.mapState().spawns;
    const all=[...spawns.player,...spawns.enemy];
    const ids=all.map(([x,y,z])=>g.nearest(x,z,y));
    const seen=new Set([ids[0]]);
    for(const index of seen)g.neighbors(index,j=>seen.add(j));
    const unreachable=g.points.filter((_,i)=>!seen.has(i));
    const upper=g.points.filter(p=>Math.abs(p.y-1.28)<.01);
    const blocked=all.filter(([x,y,z],i)=>!seen.has(ids[i])||!g.clear({x,y,z},g.point(ids[i])));
    return {total:g.points.length,reachable:seen.size,upper:upper.length,spawnCount:all.length,
      blocked,unreachable:unreachable.slice(0,10).map(p=>[p.x,p.y,p.z])};
  });
  console.log('navigation',JSON.stringify(report.nav));

  // Reset only at a route's origin. Every segment after that uses real W input
  // and the production controller. Stop at waypoints to remove sideways drift.
  for(const [name,path] of Object.entries(paths))for(const reverse of [false,true]){
    const stations=reverse?[...path].reverse():path;
    const start=await page.evaluate(pt=>{
      const t=__tactical,p=t.player;
      p.pos.set(...pt);p.vel.set(0,0,0);p.groundY=pt[1];p.onGround=true;p.jumpBuf=0;
      for(let i=0;i<5;i++)t.simulationStep(1/60);
      return p.pos.toArray();
    },stations[0]);
    await page.keyboard.down('w');
    const walk=await page.evaluate(stations=>{
      const t=__tactical,p=t.player,steps=[];
      for(const [x,y,z] of stations.slice(1)){
        const remaining=()=>Math.hypot(x-p.pos.x,z-p.pos.z);
        const limit=Math.ceil(120+remaining()*30);
        p.yaw=Math.atan2(p.pos.x-x,p.pos.z-z);
        const samples=[];
        let frames=0,airborne=0,low=p.pos.y,high=p.pos.y;
        while(remaining()>.13&&frames<limit){
          t.simulationStep(1/60);frames++;
          if(frames%3===1)samples.push(p.pos.toArray());
          if(!p.onGround)airborne++;
          low=Math.min(low,p.pos.y);high=Math.max(high,p.pos.y);
        }
        const ok=remaining()<=.13&&Math.abs(p.pos.y-y)<.09&&!airborne;
        steps.push({target:[x,y,z],at:p.pos.toArray(),frames,low,high,airborne,ok,samples});
        if(!ok)break;
        p.vel.set(0,0,0);
      }
      return steps;
    },stations);
    await page.keyboard.up('w');
    const ok=start.every((v,i)=>Math.abs(v-stations[0][i])<.09)&&walk.length===stations.length-1&&walk.every(s=>s.ok);
    report.walks.push({name,reverse,requestedStart:stations[0],start,walk,ok});
    console.log(name,reverse?'reverse':'forward',ok?'ok':JSON.stringify({start,last:walk.at(-1)}));
  }
  // Read back visible support over the same toe area as the controller.
  // These vertical rays hit the rendered stone and timber, not brush boxes.
  report.probe=await page.evaluate(async paths=>{
    const T=await import('/vendor/three/build/three.module.js');
    const t=__tactical;
    const meshes=t.obstacles().filter(m=>m.isMesh&&m.parent?.name?.startsWith('ruins-'));
    const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0),.001,1.87);
    const samples={};
    for(const [key,path] of Object.entries(paths)){
      const bad=[],narrow=[];let count=0;
      for(const [x,y,z] of path){
          let gap=100,hit,roof;
          // Include the diagonals inside radius .1 m: the flagstone joints
          // cross at the exact centre of the stair behind the belfry.
          for(const [u,v] of [[0,0],[.099,0],[-.099,0],[0,.099],[0,-.099],
              [.07,.07],[-.07,.07],[.07,-.07],[-.07,-.07]]){
            ray.ray.origin.set(x+u,y+1.78,z+v);
            for(const obj of ray.intersectObjects(meshes,false)){
              if(!u&&!v&&obj.point.y-y>.48)roof=[obj.object.name,obj.point.y];
              if(Math.abs(obj.point.y-y)<gap){gap=Math.abs(obj.point.y-y);hit=obj.object.name;}
            }
          }
          count++;
          if(gap>.06)bad.push({x,y,z,gap,hit});
          if(roof)narrow.push({x,y,z,roof});
      }
      samples[key]={count,bad,narrow};
    }
    return samples;
  },Object.fromEntries(['library','cliff','lookout','grotto','terrace','westDoor','grove','pineCourt','westTerrace','forecourt','bellCrossing','formerTowers','descent','treasury',
    'aisle','westFlight','eastFlight','lamps','throneCircuit'].map(key=>[key,report.walks.filter(w=>w.name===key).flatMap(w=>w.walk.flatMap(l=>l.samples))])));
  console.log('probe',JSON.stringify(Object.fromEntries(Object.entries(report.probe).map(([k,x])=>[k,[x.count,x.bad.length,x.narrow.length]]))));
  await page.evaluate(()=>{
    const t=__tactical,p=t.player,a=t.sfx;
    a.ensure();window.wavs=[];window.steps=[];
    const fn=a.ctx.createBufferSource.bind(a.ctx);
    a.ctx.createBufferSource=()=>{const s=fn(),play=s.start.bind(s);s.start=(...args)=>{
      for(const id of ['bell','cabinet']){
        if(a._buffers.get(id)?.includes(s.buffer))window.wavs.push({id,seconds:s.buffer.duration});
      }
      // Footsteps now have multiple 48 kHz takes. Identify what actually
      // starts playing, irrespective of clip length and context resampling.
      for(const id of ['step_wood','step_water']){
        if(a._buffers.get(id)?.includes(s.buffer))window.steps.push(id);
      }
      return play(...args);
    };return s;};
    // simulationStep advances the fixed-step logic with the RAF stopped.
    // Match the camera sync from loop() before casting gameplay rays.
    window.tick=n=>{
      for(let i=0;i<n;i++){
        t.camera.position.set(p.pos.x,p.pos.y+p.eyeH+p.landingView+p.stepLift,p.pos.z);
        t.camera.updateMatrixWorld(true);t.simulationStep(1/60);
      }
    };
    window.place=(x,y,z,yaw=0,pitch=0)=>{
      p.pos.set(x,y,z);p.vel.set(0,0,0);p.groundY=y;p.onGround=true;p.jumpBuf=0;p.yaw=yaw;p.pitch=pitch;
      window.tick(90);
    };
    window.eventState=()=>({
      angle:t.scene.getObjectByName('ruins-bell-casting').rotation.x,
      birds:t.scene.getObjectByName('ruins-jackdaws').visible,
      chips:t.scene.getObjectByName('ruins-eave-chips').visible,
      ammo:t.WEAPON_STATE.mag,wavs:window.wavs.slice(),ctx:a.ctx.state,errors:t.loopErrors()
    });
    window.place(-18,0,8,Math.PI/2);
  });
  const shoot=async()=>{
    // Automatic weapon rate limiting uses wall time even in fixed-step tests.
    await page.waitForFunction(()=>performance.now()>=__tactical.WEAPON_STATE.nextFireAt);
    await page.mouse.down();
    await page.evaluate(()=>window.tick(2));
    await page.mouse.up();
    return page.evaluate(()=>{window.tick(18);return window.eventState();});
  };
  // A skill flight can end outside the boardwalk. There must be no
  // invisible floor at water level in the ravine.
  report.ravine=await page.evaluate(()=>{
    const t=__tactical,p=t.player;
    window.place(30,0,7);
    p.pos.set(34,1.4,7);p.onGround=false;
    window.tick(90);
    const result={pos:p.pos.toArray(),grounded:p.onGround};
    window.place(-18,0,8,Math.PI/2);
    return result;
  });
  console.log('ravine',report.ravine);
  const ev=report.events={};
  ev.miss=await shoot();
  await page.evaluate(()=>window.place(-18,0,8,0,.056));
  ev.hit=await shoot();
  ev.settled=await page.evaluate(()=>{window.tick(392);return window.eventState();});
  for(const [name,point] of [['wood',[30,0,9]],['water',[-17.72,-3.24,-10.63]]]){
    await page.evaluate(p=>{window.place(...p);window.wavs.length=0;window.steps.length=0;},point);
    await page.keyboard.down('w');
    ev[name]=await page.evaluate(()=>{
      window.tick(39);const t=__tactical;
      return {...window.eventState(),p:t.player.pos.toArray(),steps:window.steps.slice(),
        waves:t.scene.getObjectByName('ruins-grotto-water').material.uniforms.wakes.value.map(v=>v.toArray())};
    });
    await page.keyboard.up('w');
  }
  await page.evaluate(()=>{window.place(1.79,-16.2,34.95,Math.PI,.095);window.wavs.length=0;});
  await shoot();
  ev.wheel=await page.evaluate(()=>{
    const node=__tactical.scene.getObjectByName('ruins-archive-drum');
    window.tick(32);const turning=node.rotation.y;
    window.tick(180);
    return {turning,stop:node.rotation.y,wavs:window.wavs.slice()};
  });
  ev.blast=await page.evaluate(()=>{
    const t=__tactical;
    window.place(-7.69,0,2,0,-.68);t.switchWeapon('frag');window.tick(90);t.primeGrenade();t.releaseGrenade();
    for(let i=0;i<90&&!t.grenadePool.length;i++)window.tick(1);
    const g=t.grenadePool[0];if(!g)return {failed:'no grenade'};
    // Isolate the proximity test, removing variable scatter/bounces.
    g.mesh.position.set(-7.6,1.4,-7.62);g.vel.set(0,0,0);g.t=g.fuse-.003;
    window.tick(4);return window.eventState();
  });
  console.log('events',JSON.stringify(ev));
  report.end=await status();
  assert(valid(report.end),JSON.stringify(report.end));
  ev.reset=await page.evaluate(()=>{
    __tactical.quitMatchToLobby();return window.eventState();
  });
  assert(report.ravine.grounded&&Math.abs(report.ravine.pos[0]-30)<.01);
  assert(!ev.reset.birds&&!ev.reset.chips&&!ev.reset.angle);
  assert(ev.miss.birds&&!ev.miss.angle&&!ev.miss.wavs.some(e=>e.id==='bell'));
  assert(ev.hit.ammo===ev.miss.ammo-1);
  assert(Math.abs(ev.hit.angle)>.001&&ev.hit.wavs.some(e=>e.id==='bell'&&Math.abs(e.seconds-5.24)<.025));
  assert(!ev.settled.angle&&!ev.settled.birds&&ev.blast.chips);
  for(const material of ['wood','water']){
    assert(ev[material].steps.length>0,'missing footsteps on '+material);
    assert(ev[material].steps.every(id=>id==='step_'+material),'incorrect footsteps on '+material);
  }
  assert(ev.water.waves.filter(v=>v[2]>0).length>=2);
  assert(Math.abs(ev.wheel.turning)>.01&&Math.abs(ev.wheel.stop)>Math.abs(ev.wheel.turning));
  assert(ev.wheel.wavs.some(e=>e.id==='cabinet'&&Math.abs(e.seconds-3.22)<.025));
  for(const sample of Object.values(report.probe)){
    assert(sample.count>0);
    assert.deepEqual(sample.bad,[]);
    assert.deepEqual(sample.narrow,[]);
  }
  assert.deepEqual(report.errors,[]);
  assert.deepEqual(report.nav.blocked,[]);
  assert(report.nav.upper>0&&report.nav.reachable===report.nav.total,'disconnected navigation');
  assert(report.walks.every(w=>w.ok),'route failure, see walks.json');
  console.log('PASS ruins',report.walks.length,'walks',report.walks.flatMap(w=>w.walk).length,'segments');
} catch(error) {
  report.failure=error.message;
  throw error;
} finally {
  await browser.close();
  await writeFile(resolve(out,'walks.json'),JSON.stringify(report,null,2));
}
