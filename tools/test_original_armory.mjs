// Run with node tools/test_original_armory.mjs. Use the shipped Three build
// and no asset server. Neither a browser session nor downloaded data is needed.
import assert from 'node:assert/strict';
import {register} from 'node:module';
import {readFile} from 'node:fs/promises';

const three=new URL('../vendor/three/',import.meta.url);
const hook='const base='+JSON.stringify(three.href)+';'+`
export async function resolve(id,ctx,next){
  const src=id==='three'?'build/three.module.js':id.startsWith('three/addons/')?'examples/jsm/'+id.slice(13):null;
  return src?{url:base+src,shortCircuit:true}:next(id,ctx);
}`;
register('data:text/javascript,'+encodeURIComponent(hook));
const T=await import('three');
const {createOriginalWorld,createOriginalView,weaponAnchors,originalWeaponIds}=await import('../scripts/original_armory.js');
const {editionSkins}=await import('../scripts/editions/catalog.js');
const {axeSweep}=await import('../scripts/editions/sweep.js');
const {KNIFE}=await import('../scripts/melee.js');
assert.deepEqual([...originalWeaponIds].sort(),['ak','barrett','cfv_deagle','cfv_m4a1','flash','frag','knife','smoke']);
const report={sources:[],weapons:{},samples:0,finishes:0};
for(const file of ['original_armory','original_grain','original_forging','editions/public','editions/world']){
  const contents=await readFile(new URL('../scripts/'+file+'.js',import.meta.url),'utf8');
  assert(!/\b(?:fetch|XMLHttpRequest|GLTFLoader|ImageLoader|TextureLoader|FileLoader)\b|\b(?:assets|models)\/|\.bin\b|\.glb\b/.test(contents),file);
  report.sources.push(file);
}
function near(a,b,tag,eps=1e-5){
  assert(a.distanceTo(b)<eps,tag+' separation '+a.distanceTo(b));
}
const {FIELD_TIMING:times}=await import('../scripts/field_timing.js');
const seenTextures=new Set(),angles=[];
const zero=new T.Vector3();
for(const id of originalWeaponIds){
  const view=createOriginalView(id),world=createOriginalWorld(id),anchors=weaponAnchors(id);
  assert.equal(world.children.length,1);
  assert.deepEqual(world.userData.originalAnchors,anchors);
  const full=view.parts.reduce((n,m)=>n+m.geometry.attributes.position.count/3,0);
  const low=world.children[0].geometry.attributes.position.count/3;
  assert(full>low&&full<34000&&low<4000,id+' triangle budget');
  for(const mesh of [...view.parts,...world.children]){
    const attrs=mesh.geometry.attributes;
    for(const name of ['position','normal','color','uv','atelierPos']){
      assert(attrs[name].array.every(Number.isFinite),id+' '+name);
      assert.equal(attrs[name].count,attrs.position.count);
    }
    const mat=mesh.material;
    assert(mat.map?.isDataTexture&&mat.roughnessMap?.isDataTexture&&mat.metalnessMap===mat.roughnessMap);
    assert(mat.normalMap?.isDataTexture&&mat.normalMap!==mat.roughnessMap&&!mat.bumpMap);
    assert.equal(mat.normalMap.image.width,1024);
    assert.equal(mat.normalMap.colorSpace,T.NoColorSpace);
    assert.equal(mat.normalMapType,T.TangentSpaceNormalMap);
    seenTextures.add(mat.map);seenTextures.add(mat.roughnessMap);
  }
  for(const finish of editionSkins(id)){
    assert(view.parts.every(m=>m.geometry.attributes.atelierPos));
    report.finishes++;
  }
  const tight=new T.Box3().setFromObject(world);
  const muzzle=anchors.muzzle;
  if(times[id]){
    assert(muzzle[2]<0);
    assert(Math.abs(muzzle[2]-tight.min.z)<.004,id+' muzzle alignment');
  }
  // Inspect actual triangles in the two LODs, independent of the finish.
  // A dark decal on a solid side wall must not pass as a vent.
  if(id==='cfv_m4a1'||id==='barrett'||id==='cfv_deagle'){
    for(const mesh of [view.body.getObjectByName('receiver'),world.children[0]]){
      const part=new T.Mesh(mesh.geometry,new T.MeshBasicMaterial({side:T.DoubleSide}));
      const profile=(a,h)=>new T.Raycaster(new T.Vector3(.15,h*.001,-a*.001),
        new T.Vector3(-1,0,0),0,.30).intersectObject(part,false).length>0;
      if(id==='cfv_m4a1'){
        assert.ok(profile(286,-31)&&!profile(245,-31),'vertical foregrip');
        assert.ok(!profile(79,125)&&profile(79,144),'carry handle aperture');
        assert.ok(!profile(229,97)&&profile(239,97),'ventilated rail');
        assert.ok(!profile(571,85)&&profile(571,93),'open muzzle slot');
      }else if(id==='barrett'){
        assert.ok(!profile(-226,48)&&profile(-225,19),'open stock and heel');
        assert.ok(!profile(1014,92)&&profile(1031,92)&&!profile(1049,92),'two brake openings');
        assert.ok(!profile(403,98)&&profile(422,98),'shroud openings');
        const p=part.geometry.attributes.position;
        for(const side of [-1,1]){
          let foot=false;
          for(let j=0;j<p.count;j++)if(p.getX(j)*side>.045&&p.getY(j)<-.19)foot=true;
          assert.ok(foot,'separate bipod feet');
        }
      }else{
        assert.ok(!profile(61,23)&&profile(61,7),'open trigger guard');
        const bore=new T.Raycaster(new T.Vector3(0,.072,-.25),new T.Vector3(0,0,1));
        assert.ok(bore.intersectObject(part,false)[0].distance>.043,'recessed bore');
      }
      part.material.dispose();
    }
  }
  const rest=view.muzzle(new T.Vector3()).clone();
  assert(rest.z<-.2);
  const blade=id==='knife',firearm=!!times[id];
  const clips=blade?['select','combo_1','combo_2','bigshot']:firearm?['select','fire','reload']:['select','prefire','fire'];
  for(const clip of clips){
    const positions=[];
    for(let i=0;i<=128;i++){
      const p=i/128;
      view.sample(clip,p*view.duration(clip));
      report.samples++;
      positions.push(view.muzzle(new T.Vector3()));
      view.root.traverse(o=>assert(o.matrixWorld.elements.every(Number.isFinite),id+' '+clip));
      for(const v of Object.values(view.pose))assert(v>=0&&v<=1,id+' '+clip+' pose '+v);
    }
    if(clip!=='prefire')near(positions.at(-1),rest,id+' '+clip+' return');
    if(clip!=='prefire')assert(positions.some(v=>v.distanceTo(rest)>.012),id+' '+clip+' travel');
  }
  if(firearm){
    const separate=createOriginalWorld(id,'',true);
    assert.deepEqual(separate.children.map(mesh=>mesh.name),['receiver','magazine']);
    const segments=separate.children.map(m=>m.geometry.attributes.position.count/3);
    assert(segments[0]+segments[1]===low&&segments[1]>0);
    const match=createOriginalWorld(id,'',true);
    assert.equal(separate.children[1].geometry,match.children[1].geometry);
    assert.notEqual(separate.children[1],match.children[1]);
    separate.children[1].position.y=-.2;
    assert.equal(match.children[1].position.y,0);
    const {out,seat,rack,back,close}=times[id],span=view.duration("reload");
    const mag=view.body.getObjectByName('magazine'),bolt=view.body.getObjectByName('action');
    const reload=t=>view.sample('reload',t*view.duration('reload'));
    reload((out+seat)*.5);
    assert(mag.position.y<-.212,id+' magazine removal');
    near(view.anchors.left.position,view.anchors.mag.position,id+' magazine grip');
    near(view.anchors.mag.position,new T.Vector3(...anchors.mag).applyMatrix4(mag.matrix),id+' pivot');
    reload(seat);
    near(mag.position,zero,id+' magazine seating');
    reload(rack+back/span);
    assert(bolt.position.z>.045,id+' slide travel');
    reload(rack+close/span);
    near(bolt.position,zero,id+' battery');
    for(const point of [out,seat]){
      reload(point);
      near(mag.position,zero,id+' magazine in position at contact');
      near(view.anchors.left.position,view.anchors.mag.position,id+' support hand on magazine');
    }
    for(const clip of ['reload','select']){
      const seconds=view.duration(clip),event=seconds*(clip==='reload'?rack:times[id].select);
      const hand=['barrett','ak'].includes(id)?'right':'left';
      const slide=id==='cfv_deagle'&&clip==='select';
      for(const offset of [0,slide?.066:back]){
        view.sample(clip,event+offset);
        near(view.anchors[hand].position,view.anchors.bolt.position,id+' '+clip+' handle');
        assert.equal(view.pose[hand+'Rack'],1);
      }
      view.sample(clip,event+(slide?.131:close));
      near(bolt.position,zero,id+' '+clip+' in battery');
    }
    if(id==='cfv_m4a1'){
      view.sample('fire',.03);near(bolt.position,zero,id+' handle remains latched');
    }
    // The moment the magazine returns with fresh rounds must be out of
    // sight. Test both sides of the hand-off and all vertices of the lips.
    const eye=new T.PerspectiveCamera(75,1.6,.01,5),tip=new T.Vector3();
    const attr=mag.geometry.attributes.position;
    let highest=-Infinity;
    for(const offset of [-.001,0,.001]){
      reload(out+(seat-out)*(.46+offset));
      for(let j=0;j<attr.count;j++){
        tip.fromBufferAttribute(attr,j).applyMatrix4(mag.matrixWorld).project(eye);
        highest=Math.max(highest,tip.y);
      }
    }
    report.weapons[id]??={};
    report.handoff??={};report.handoff[id]=highest;
    assert(highest < -1,id+' mag hand-off in frame '+highest);
    const other=createOriginalView(id);
    assert(mag.userData.emptyCount<mag.geometry.attributes.position.count);
    view.sample('reload',(out+.05)*span,{empty:true});
    assert.equal(mag.geometry.drawRange.count,mag.userData.emptyCount);
    assert.equal(other.body.getObjectByName('magazine').geometry.drawRange.count,Infinity);
    view.sample('reload',(seat-.07)*span,{empty:true});
    assert.equal(mag.geometry.drawRange.count,Infinity);
    const prior=view.muzzle(new T.Vector3()).clone(),latched=mag.position.clone();
    view.beginLower();view.sample('lower',0);
    near(prior,view.muzzle(new T.Vector3()),id+' no pop when interrupted');
    view.sample('lower',1);
    near(mag.position,latched,id+' preserve interrupted hand pose');
    assert(view.muzzle(new T.Vector3()).y<prior.y-.2);
  }else if(blade){
    const sweep=axeSweep(view);
    for(const [clip,p] of [['combo_1',.38],['combo_2',.48],['bigshot',.43]]){
      view.sample(clip,p*view.duration(clip));sweep('thunder',clip,p,.4,1);
      const trail=view.root.getObjectByName('thunder-sweep');
      assert(trail.visible&&trail.geometry.drawRange.count>0);
      assert(trail.geometry.attributes.position.array.every(Number.isFinite));
      angles.push(view.body.rotation.toArray().slice(0,3));
    }
    assert(new Set(angles.map(value=>JSON.stringify(value))).size===3);
    const camera=new T.PerspectiveCamera(75,1.6,.01,5);
    camera.updateMatrixWorld();
    report.crossings={};
    // Check the live silhouette with the same 75 degree lens used in play.
    view.sample('idle_0',0);
    const guard=rest.clone().project(camera);
    assert(guard.x>.32&&guard.x<.72&&guard.y>0,'axe obstructs the sight line');
    const offHand=view.anchors.left.getWorldPosition(new T.Vector3());
    assert(offHand.x<-.16&&offHand.y>-.205,'free wrist below the frame');
    for(const [action,clip] of [['light','combo_1'],['thrust','combo_2'],['heavy','bigshot']]){
      const {hitStart,hitEnd,interval}=KNIFE[action];
      const track=[hitStart,(hitStart+hitEnd)*.5,hitEnd].map(t=>{
        view.sample(clip,t/interval*view.duration(clip));
        return view.muzzle(new T.Vector3()).project(camera);
      });
      const axis=action==='heavy'?'y':'x';
      assert(track[0][axis]*track[2][axis]<0,action+' reaches centre');
      assert(Math.hypot(track[1].x,track[1].y)<.02,action+' centred in contact window');
      report.crossings[action]=track.map(point=>[+point.x.toFixed(4),+point.y.toFixed(4)]);
      // A centred poll or a sideways shove can also cross the reticle.
      // Check travel against the actual honed side over the whole window.
      const at=t=>view.sample(clip,t/interval*view.duration(clip)).muzzle(new T.Vector3());
      for(let i=0;i<=32;i++){
        const t=T.MathUtils.lerp(hitStart,hitEnd,i/32);
        const velocity=at(t+.0005).sub(at(t-.0005)).multiplyScalar(1000);
        at(t);
        const edge=new T.Vector3(0,0,-1).applyQuaternion(view.body.quaternion);
        assert(velocity.length()>2&&velocity.normalize().dot(edge)>.88,action+' edge leads '+i);
      }
      if(action!=='heavy')assert(Math.sign(track[2].x)===(action==='light'?-1:1));
      // Match the actual sweep time, independently of the render rate.
      // Contact clamps the trail as well as the swing, not the attack timer.
      const play=(t,contact)=>view.sample(clip,t,{attack:{kind:action,t,contact}});
      const tip=(t,contact)=>play(t,contact).muzzle(new T.Vector3());
      const exits={miss:0,wall:0};
      for(const surface of ['miss','wall']){
        for(let i=1;i<=Math.round((interval-hitStart)*120);i++){
          const point=tip(hitStart+i/120,surface==='miss'?null:surface).project(camera);
          if(action==='thrust'?point.x>1:point.y< -1)exits[surface]++;
        }
      }
      assert(exits.miss>=5&&!exits.wall,action+' must follow through only on a miss '+JSON.stringify(exits));
      if(action==='heavy')assert(tip(.286,null).project(camera).y>1,'no overhead load');
      const centre=tip(hitStart,null);
      const bladeDir=new T.Vector3(0,0,-1).applyQuaternion(view.body.quaternion);
      const projected=centre.clone().project(camera);
      assert(Math.hypot(projected.x,projected.y)<.001,action+' misses sweep time');
      const follow=[];
      let fullTrail;
      for(const contact of [null,'body','wall']){
        near(centre,tip(hitStart,contact),'contact jumps '+action);
        follow.push(tip(hitStart+.08,contact).sub(centre).dot(bladeDir));
        sweep('thunder',clip,view.seconds/interval,interval,1);
        const trail=view.root.getObjectByName('thunder-sweep');
        if(!contact)fullTrail=trail.geometry.drawRange.count;
        else assert(trail.geometry.drawRange.count<fullTrail,'trail passes through contact');
        for(const hz of [30,60,120]){
          const first=Math.ceil(hitStart*hz)/hz;
          const hit=tip(first,contact);
          assert(hit.distanceTo(centre)<.21,action+' late at '+hz);
          assert.equal(view.pose.rightOpen,0);
        }
        near(rest,tip(interval,contact),'failed recovery '+action);
      }
      assert(follow[0]>follow[1]&&follow[1]>0&&follow[2]<0,action+' resistance '+follow);
      // Attack clocks differ from preview clocks. Test the same 60 Hz
      // sight-line displacement a player sees, including the first frame
      // across hitStart. Braking must happen after the blow, even on a miss.
      const pixel=t=>tip(t,null).project(camera).multiply(new T.Vector3(576,360,0));
      const n=Math.ceil(hitStart*60);
      const speeds=[];
      for(let frame=n-3;frame<=n;frame++){
        speeds.push(pixel(frame/60).distanceTo(pixel((frame-1)/60)));
      }
      assert(speeds[3]>speeds[0]*1.15&&speeds[3]>=speeds[2]*.96,action+' braking early '+speeds);
      const travel=pixel(hitStart+.012).sub(pixel(hitStart-.012));
      assert(action==='thrust'?travel.y>10:travel.y< -20,action+' cutting direction');
      const before=tip(hitStart-.04,null);
      assert(view.stroke.advance>.65&&before.distanceTo(centre)>.12,action+' drive leads edge '+view.stroke.advance+' '+before.distanceTo(centre));
      tip(interval,null);
      assert.deepEqual(view.stroke,{advance:0,flare:0,raise:0});
    }
    // Holding and releasing have the same first contact. Blend into the
    // second stroke only in the gap outside both visible trail intervals.
    const span=view.duration('combo_1');
    for(const next of ['combo_2','idle_0']){
      let prior;
      for(let i=-96;i<=96;i++){
        const dt=i*span/96;
        const clip=i<0?'combo_1':next,t=i<0?span+dt:dt;
        view.sample(clip,t,{rollTime:dt});
        const q=view.body.quaternion.clone(),pos=view.body.position.clone();
        assert.equal(view.pose.rightOpen,0);
        if(prior){
          assert(prior.q.angleTo(q)<.12,'abrupt turn '+next+' '+i);
          assert(prior.pos.distanceTo(pos)<.025,'abrupt reach '+next+' '+i);
        }
        if(i===0)assert(pos.x<.025,'low guard between cuts');
        if(i<=-38||i>=24){
          view.sample(clip,t);
          near(view.body.position,pos,'carry leaked into strike');
          assert(view.body.quaternion.angleTo(q)<1e-5);
        }
        prior={q,pos};
      }
    }
    // Check held transitions in both directions with the actual simulation
    // clock. Releasing after the latch must unwind from the same guard.
    for(const [from,to] of [['light','thrust'],['thrust','light']]){
      const clip={light:'combo_1',thrust:'combo_2'};
      for(const target of [to,null]){
        let prev;
        for(let i=-28;i<=30;i++){
          const dt=i/240,kind=i<0?from:target,t=i<0?span+dt:dt;
          view.sample(clip[kind]||'idle_0',t,{linkFrom:from,rollTime:dt,attack:kind?{kind,t}:null});
          const pos=view.body.position.clone(),q=view.body.quaternion.clone();
          if(!i)assert(from==='light'?pos.x<0:pos.x>.28&&pos.y>-.17,'wrong guard '+from);
          if(prev){
            assert(prev.pos.distanceTo(pos)<.032,'linked step '+from+' '+i);
            assert(prev.q.angleTo(q)<.14,'linked wrist '+from+' '+i);
          }
          prev={pos,q};
        }
        if(!target)near(rest,view.muzzle(new T.Vector3()),'release from '+from);
        else{
          const t=KNIFE[target].hitStart;
          view.sample(clip[target],t,{linkFrom:from,rollTime:t,attack:{kind:target,t}});
          const edge=view.muzzle(new T.Vector3()).project(camera);
          assert(Math.hypot(edge.x,edge.y)<.001,'linked strike misses '+target);
        }
      }
    }
  }else{
    const a=view.projectile(),b=view.projectile();
    assert.notEqual(a,b);
    assert.equal(a.children[0].geometry,b.children[0].geometry);
    assert.equal(a.children[0].material,b.children[0].material);
    const ring=view.body.getObjectByName('action');
    view.sample('prefire',.1);assert(ring.visible);
    view.sample('prefire',.56);assert(!ring.visible);
    view.sample('prefire',1,{releaseIn:0});
    const launch=view.muzzle(new T.Vector3());
    view.sample('fire',0);
    near(view.muzzle(new T.Vector3()),launch,id+' release');
  }
  report.weapons[id]={full,low,parts:view.parts.length,clips};
}
assert.equal(seenTextures.size,2);
assert.equal(report.finishes,13);
console.log(JSON.stringify(report,null,2));
