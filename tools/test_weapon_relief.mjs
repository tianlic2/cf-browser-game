import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
registerHooks({resolve(s,c,next){
  if(s==='three'||s.startsWith('three/addons/')){
    const f=s==='three'?'build/three.module.js':s.replace('three/addons/','examples/jsm/');
    return {url:new URL('../vendor/three/'+f,import.meta.url).href,shortCircuit:true};
  }
  return next(s,c);
}});
const T=await import('three');
const {evolutionRig}=await import('../scripts/evolution.js');

const {createThunderArcs}=await import('../scripts/editions/thunder_arcs.js');
const {satinMap}=await import('../scripts/editions/metal.js');
const texture=satinMap();
assert.equal(texture,satinMap());
assert.ok(texture.generateMipmaps&&texture.wrapS===T.RepeatWrapping&&texture.wrapT===T.RepeatWrapping);
const paths={
  ak:['eclipse'],barrett:['imperial'],
  cfv_m4a1:['imperial','aurora','thunder'],
  cfv_deagle:['imperial','aurora','thunder','eclipse']
};
let peak=0,calls=0;
for(const [id,series] of Object.entries(paths)){
  const body=new T.Group(),mag=new T.Group();
  mag.name='magazine';body.add(mag);
  const view={body,id,parts:[],clip:'idle',seconds:0,duration:()=>1};
  const frame={value:new T.Matrix3()};
  const apply=evolutionRig(view,frame);
  for(const skin of series)for(const rank of [6,7]){
    apply(skin,rank,0,0,0);
    const enabled=parent=>parent.children.filter(c=>c!==mag&&c.visible);
    const parts=enabled(body),badges=enabled(mag);
    assert.equal(parts.length,1);assert.equal(badges.length,1);
    const active=parts[0],badge=badges[0];
    let triangles=0,batches=0;
    body.traverseVisible(m=>{
      if(!m.isMesh)return;
      // All carriers, including the moving magazine, must read the same
      // live orientation without reallocating a texture or patching Three.
      const shader={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,
        fragmentShader:T.ShaderLib.standard.fragmentShader};
      m.material.onBeforeCompile(shader);
      assert.equal(shader.uniforms.finishFrame,frame);
      assert.equal(shader.uniforms.brushedAlloy.value,texture);
      assert.match(shader.fragmentShader,/finishFrame \* reflectVec/);
      assert.match(shader.fragmentShader,/finishFrame \* worldNormal/);
      const {position,normal}=m.geometry.attributes;
      assert.equal(position.count,normal.count);
      assert.ok(position.array.every(Number.isFinite)&&normal.array.every(Number.isFinite));
      triangles+=position.count/3;batches++;
    });
    assert.ok(triangles>500&&triangles<100000&&batches<=32,id+' '+skin+' '+rank+' '+triangles+' '+batches);
    peak=Math.max(peak,triangles);calls=Math.max(calls,batches);
    for(const clip of ['select','fire_0','reload','idle']){
      view.clip=clip;view.seconds=.34;
      apply(skin,rank,1.2,4,2);
      body.updateMatrixWorld(true);
      body.traverseVisible(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite)));
      if(id==='cfv_m4a1'&&(skin==='thunder'||skin==='aurora')&&rank===7){
        const end=skin==='thunder'?.16:.177;
        const v=new T.Vector3();
        active.traverseVisible(mesh=>{
          if(!mesh.isMesh)return;
          const pos=mesh.geometry.attributes.position;
          for(let i=0;i<pos.count;i++){
            v.fromBufferAttribute(pos,i).applyMatrix4(mesh.matrixWorld);
            assert.ok(-v.z<end,skin+' must leave the original fore-end and muzzle unobstructed');
          }
        });
      }
      // Imperial side inlays stay below the original handle and slide.
      // Check the moving attachments at full charge as well as the idle pose.
      if(skin==='imperial'&&id!=='barrett'){
        const m4=id==='cfv_m4a1',point=new T.Vector3();
        active.traverseVisible(mesh=>{
          if(!mesh.isMesh)return;
          const p=mesh.geometry.attributes.position;
          for(let i=0;i<p.count;i++){
            point.fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld);
            const limit=m4?(-point.z>.155?.115:.159):.098;
            assert.ok(point.y<=limit,id+' '+rank+' '+clip+' raised trim at '+point.y);
          }
        });
      }
    }
    if(rank===7&&(id==='ak'||id==='barrett'||(id==='cfv_m4a1'&&skin==='imperial'))){
      const wire=active.children.find(mesh=>mesh.material?.defines?.LIVE_WIRE);
      const glow=active.children.find(mesh=>mesh.material?.defines?.INLAY_HALO);
      assert.ok(wire&&glow&&glow.material.transparent&&!glow.material.depthWrite);
      const uniformsOf=mesh=>{
        const shader={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,
          fragmentShader:T.ShaderLib.standard.fragmentShader};
        mesh.material.onBeforeCompile(shader);
        return shader.uniforms;
      };
      const clock=uniformsOf(wire).carveClock.value;
      assert.equal(uniformsOf(glow).carveClock.value,clock);
      view.clip='fire';view.seconds=.02;apply(skin,rank,1.28,0,2);
      assert.ok(Math.abs(clock.y-.02)<1e-6&&clock.z<0&&clock.w>0);
      view.seconds=.10;apply(skin,rank,1.36,0,2);
      view.seconds=.01;apply(skin,rank,1.39,0,2);
      assert.ok(Math.abs(clock.y-.01)<1e-6&&Math.abs(clock.z-.13)<1e-6);
      view.clip='reload';apply(skin,rank,1.42,0,2);
      assert.ok(clock.y<0&&clock.z<0);
      view.clip='idle';apply(skin,rank,1.46,0,0);
      assert.equal(clock.w,0);
    }
    if(id==='cfv_m4a1'&&skin==='thunder'&&rank===7){
      const arcs=createThunderArcs('rifle'),geo=arcs.root.geometry;
      const signal=geo.attributes.signal;
      const sample=(clip,phase,time,stage,fx=2)=>{
        view.clip=clip;view.seconds=phase;
        const ports=apply(skin,rank,time,stage,fx);
        body.updateMatrixWorld(true);
        assert.equal(ports.vanes.length,6);
        assert.ok(active.getObjectByName('zeus-storm-eye')?.isMesh);
        for(const {mesh,contact,point} of ports.vanes){
          const tip=mesh.localToWorld(point.clone());
          const arc=new T.Vector3(.637*contact.x,.085+.637*contact.y,.045-.637*contact.z);
          assert.ok(tip.distanceTo(arc)<1e-6,'discharge must follow the moving tip');
        }
        arcs.update(time,1,ports);
        assert.ok(geo.instanceCount<=signal.data.count&&signal.data.array.every(Number.isFinite));
        let sparks=0;
        for(let i=0;i<geo.instanceCount;i++)if(signal.getZ(i)<0)sparks++;
        return {y:ports.vanes[0].contact.y,power:ports.power,surge:ports.surge,sparks};
      };
      const folded=sample('select',.05,1.25,0),open=sample('select',.72,1.58,0);
      assert.ok(open.y-folded.y>.08&&open.sparks>0&&folded.power===0);
      const idle=sample('idle',0,1.85,0),fired=sample('fire_0',.01,1.95,0);
      assert.ok(fired.sparks>0&&fired.power>idle.power&&fired.y>idle.y);
      sample('idle',0,2.05,4);
      assert.ok(sample('idle',0,2.22,4).surge>.8);
      const charged=sample('idle',0,3,4);
      assert.ok(charged.y>idle.y&&charged.power>idle.power&&charged.surge===0);
      assert.ok(sample('reload',.5,3.28,4).y<idle.y);
      const off=sample('fire_0',.01,3.37,4,0);
      assert.equal(off.power+off.sparks,0);
      assert.equal(sample('idle',0,3.43,0).surge,0);
      assert.equal(apply('stock',1,3.5,0,2),undefined);
    }
    apply(skin,5,2,0,0);
    assert.ok(!active.visible&&!badge.visible);
    apply(skin,rank,3,0,0);
    assert.equal(enabled(body)[0],active);assert.equal(enabled(mag)[0],badge);
    apply('stock',1,4,0,0);
    assert.equal(enabled(body).length+enabled(mag).length,0);
  }
}
console.log('PASS 18 relief variants, peak triangles',peak,'peak batches',calls);
