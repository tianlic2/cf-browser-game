import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const source=await readFile(new URL('../scripts/render_budget.js',import.meta.url),'utf8');
const {RenderBudget}=await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
const budget=new RenderBudget();
assert.equal(budget.setViewport(1280,720,2),1.75);
assert.ok(1920*1080*budget.setViewport(1920,1080,2)**2<=3000001,'bounded pixel cost on Retina');
assert.equal(budget.setViewport(1280,720,1),1,'ordinary screens retain native rendering');
let nativeReduced=null;
for(let t=0;t<15000;t+=30){const value=budget.sample(30,t,true);if(value!==null)nativeReduced=value;}
assert.ok(nativeReduced<1&&nativeReduced>=.64,'sustained slow native screens can now actually reduce GPU pixel cost');
assert.ok(budget.scale<1&&budget.scale>=.64,'bounded quality reduction is applied');
budget.setViewport(1280,720,2);
budget.sample(16,15001,false);
for(let t=15002;t<17990;t+=30)assert.equal(budget.sample(30,t,true),null,'ignore loading/entry settling');
let lowered=null;
for(let t=18000;t<23000;t+=30){const next=budget.sample(30,t,true);if(next!==null){lowered=next;break;}}
assert.ok(lowered<1.75&&lowered>=1,'sustained slow frames reduce only rendering resolution');
const frozen=budget.ratio;
for(let t=23000;t<30000;t+=200)assert.equal(budget.sample(250,t,true),null,'debugger/background gaps are not a GPU signal');
assert.equal(budget.ratio,frozen);
assert.equal(budget.sample(16,30000,false),null);
let restored=false;
for(let t=30001;t<50000;t+=16.67)if(budget.sample(16.67,t,true)>frozen){restored=true;break;}
assert.ok(restored,'quality returns gradually after sustained stable frames');
const main=await readFile(new URL('../scripts/main.js',import.meta.url),'utf8');
assert.match(main,/renderBudget\.sample\(rawDt\*1000/);
assert.match(main,/!document\.hidden&&!matchPaused/);
assert.doesNotMatch(source,/camera|player\.|damage|collider|pitch|yaw/,'budget cannot change aiming, movement or simulation');
console.log('render budget passed: pixel cap, native start, working sub-native fallback, cooldown, hidden-tab immunity, recovery');

// On the estate, one missed refresh in four is visible even at a 16.7 ms median.
function cadence(period,exterior=true){
  const test=new RenderBudget();
  test.setViewport(1920,1080,1);
  let t=0;
  for(let i=1;i<=900;i++){
    const ms=i%period?16.67:33.33;
    test.sample(ms,t+=ms,true,exterior);
  }
  return {test,t};
}
assert.equal(cadence(4,false).test.scale,1,'town keeps its existing thresholds');
assert.equal(cadence(20).test.scale,1,'isolated drops retain native resolution');
const mixed=cadence(4);
assert.ok(Math.abs(mixed.test.scale-.8)<1e-6);
for(let i=0;i<850;i++)mixed.test.sample(16.67,mixed.t+=16.67,true,true);
assert.ok(mixed.test.scale>.8&&mixed.test.scale<=1,'stable cadence restores resolution');
console.log('Outdoor cadence, occasional drops and recovery passed');

const {setRenderArea}=await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
for(const [w,h,dpr] of [[1920,1080,1],[1441,907,1.43],[1366,768,1.75]]){
  const surface={width:Math.floor(w*dpr),height:Math.floor(h*dpr),style:{}};
  Object.freeze(surface);
  let rect;
  const renderer={domElement:surface,getPixelRatio:()=>dpr,
    setViewport:(...v)=>rect=v.map(n=>Math.floor(n*dpr))};
  for(const scale of [.92,.84,.8,.64,.96,1]){
    setRenderArea(renderer,w,h,scale);
    assert.deepEqual(rect,[0,0,Math.floor(surface.width*scale),Math.floor(surface.height*scale)]);
    if(scale===1){
      assert.equal(surface.style.transform,'');
      assert.equal(surface.style.transformOrigin,'');
    }else{
      const [sx,sy]=surface.style.transform.slice(6,-1).split(',').map(Number);
      assert(Math.abs(rect[2]*sx-surface.width)<1e-6);
      assert(Math.abs(rect[3]*sy-surface.height)<1e-6);
    }
  }
}
console.log('Adaptive viewport matches the original screen at three pixel ratios without reallocating');

// A 50 fps sweep used to fall below both the median and hitch thresholds.
// Aim for an early response without following every isolated expensive frame.
for(const [every,ordinary,delay,limit] of [[8,16.67,33.33,.8],[1,20,20,.72],[1,33.33,33.33,.64]]){
  const test=new RenderBudget();
  test.setViewport(1512,982,2);
  let t=0,first=null,previous=-Infinity;
  for(let i=1;i<=560;i++){
    const ms=i%every?ordinary:delay;
    const ratio=test.sample(ms,t+=ms,true,true);
    if(ratio===null)continue;
    first??=t;
    assert(t-previous>=1700,'no change on every turn');
    previous=t;
    assert.equal(ratio,test.target());
  }
  assert(first>=1700&&first<2700,'respond during the first outdoor sweep');
  assert(Math.abs(test.scale-limit)<1e-6);
  test.sample(16,t+=16,false,true);
  for(let i=0;i<90;i++)assert.equal(test.sample(33,t+=33,true,false),null,'indoors starts with a fresh window');
}
console.log('Outdoor sweeps, bounded changes and indoor transition passed');

const ultra=new RenderBudget({maxPixels:1680000});
ultra.setViewport(3840,2160,2);
let elapsed=0;
for(let i=0;i<250;i++)ultra.sample(34,elapsed+=34,true,true);
const trough=ultra.scale;
assert(trough<1);
for(let i=0;i<900;i++)ultra.sample(16.67,elapsed+=16.67,true,true);
assert(ultra.scale>trough,'small ratio increments must still restore 4K viewport quality');

// Town keeps the slower cadence policy but adjusts an already allocated
// viewport. A 4K recovery step can be much smaller than a .035 DPR change.
const town=new RenderBudget();
town.setViewport(3840,2160,2);
let now=0;
for(let i=0;i<250;i++)town.sample(34,now+=34,true,false,true);
const low=town.scale;
assert(low<1);
for(let i=0;i<2200;i++)town.sample(16.67,now+=16.67,true,false,true);
assert.equal(town.scale,1,'town returns to its full 4K pixel budget');
console.log('Town viewport restored at 4K without changing the cadence policy');
