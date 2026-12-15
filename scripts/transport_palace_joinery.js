import * as THREE from 'three';

const bronze=0x80532e,brass=0xe0b570,ivory=0xffdb9d;

// The lamps share the architectural batch. Their curved opal bowl and
// returned lip remain legible in silhouette even with the lights off.
export function ceilingRose(k,x,y,z,r,ornate=false){
  const sides=ornate?32:14;
  function turn(points,c,f='gold'){
    const shape=points.map(([a,b])=>new THREE.Vector2(a*r,-b*r));
    k.add(new THREE.LatheGeometry(shape,sides).translate(x,y,z),c,f);
  }
  turn([[.84,.124],[.97,.11],[1,.064],[.98,0]],bronze);
  turn([[0,.365],[.28,.353],[.57,.308],[.79,.22],[.855,.144]],ivory,'glow');
  turn([[.765,.234],[.845,.22],[.89,.165],[.88,.116],[.81,.095]],brass);
  if(!ornate)return;
  turn([[0,.46],[.108,.44],[.125,.389],[.238,.372],[.254,.34]],brass);
  turn([[.97,.026],[1.14,.019],[1.18,.009],[1.21,0]],0xd8c7a4,'stone');
  for(let j=0;j<12;j++){
    const angle=j*Math.PI/6;
    const point=(d,t)=>[x+Math.cos(angle)*r*d,y-r*t,z+Math.sin(angle)*r*d];
    k.pipe(point(.18,.371),point(.55,.318),r*.013,brass,'gold',5);
    k.pipe(point(.55,.318),point(.814,.224),r*.012,brass,'gold',5);
  }
}

// A continuous section across a step. The short curved face catches a
// grazing highlight, while the landing and tread brushes stay unchanged.
export function treadLip(k,x,y,z,span,alongX,color,finish='stone',scale=1){
  const p=[],indices=[];
  const section=[[.015,0],[0,0],[-.012,-.003],[-.019,-.011],[-.021,-.025],[-.018,-.037],[-.008,-.043],[.004,-.044]];
  for(const [d,h] of section){
    const i=p.length/3;
    for(const s of [-1,1])p.push(x+(alongX?span*.5*s:d*scale),y+scale*h,z+(alongX?d*scale:span*.5*s));
    if(i)indices.push(i-2,i-1,i,i,i-1,i+1);
  }
  const g=new THREE.BufferGeometry().setIndex(indices);
  g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  g.computeVertexNormals();
  k.add(g,color,finish);
}
