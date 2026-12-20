import * as T from 'three';

// Ornaments use (station, height, lateral offset) in millimetres. Carriers
// and magazines keep their own local basis when a weapon animates.
export function rolled(xy,depth,bevel=.65,radius=5){
  const points=[];
  for(let j=0;j<xy.length;j+=2)points.push(new T.Vector2(xy[j],xy[j+1]));
  const shape=new T.Shape();
  points.forEach((p,i)=>{
    const end=q=>p.clone().lerp(q,Math.min(.38,radius/Math.max(.01,p.distanceTo(q))));
    const a=end(points[(i+points.length-1)%points.length]),b=end(points[(i+1)%points.length]);
    if(!i)shape.moveTo(a.x,a.y);else shape.lineTo(a.x,a.y);
    shape.quadraticCurveTo(p.x,p.y,b.x,b.y);
  });
  shape.closePath();
  return new T.ExtrudeGeometry(shape,{depth,bevelSize:bevel,bevelThickness:bevel,
    bevelSegments:2,curveSegments:3}).rotateY(Math.PI/2);
}

// A chased ridge with variable width, camber and thickness. The two flanks
// share a crest, but not normals, so the polished edge rolls as it turns.
export function chase(dst,m,x,knots,depth=2,signs=[-1,1]){
  const curve=new T.CatmullRomCurve3(knots.map(([a,y,w])=>new T.Vector3(a,y,w)),false,'catmullrom',.48);
  const n=Math.max(9,4*knots.length),p=[],ix=[],uv=[];
  const section=[[-1,0],[-.88,.48],[-.38,.86],[0,1],[0,1],[.69,.62],[1,.08],[1,-.26],[-1,-.26],[-1,0]];
  const count=section.length;
  for(let j=0;j<=n;j++){
    const t=j/n,v=curve.getPoint(t),d=curve.getTangent(t),l=Math.max(.0001,Math.hypot(d.x,d.y));
    const w=Math.max(.05,v.z),rise=Math.min(depth,w*1.2);
    for(let i=0;i<count;i++){
      const [u,h]=section[i],k=j*count+i;
      p.push(x+h*rise,v.y+u*w*d.x/l,-v.x+u*w*d.y/l);uv.push(t,(u+1)/2);
      if(j&&i&&i!==4)ix.push(k-count-1,k,k-count,k-count-1,k-1,k);
    }
  }
  // Close each end without triangulating across a duplicated seam.
  const edge=[0,1,2,3,5,6,7,8],last=n*count;
  for(let j=2;j<edge.length;j++)ix.push(0,edge[j-1],edge[j],last,last+edge[j],last+edge[j-1]);
  const base=new T.BufferGeometry();
  base.setAttribute('position',new T.Float32BufferAttribute(p,3));
  base.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  base.setIndex(ix);base.computeVertexNormals();
  for(const s of signs){
    const g=base.clone();
    if(s<0){
      g.scale(-1,1,1);
      const index=g.index.array;
      for(let i=0;i<index.length;i+=3)[index[i],index[i+1]]=[index[i+1],index[i]];
    }
    dst.add(g,m,0,0,0);
  }
}

// Step cut with a flat table, two offset crown rings and a recessed pavilion.
export function brilliant(w,h,d,n=10){
  const pos=[],uv=[],idx=[];
  for(const [rad,level,turn] of [[.04,-.84,0],[1,-.08,0],[.97,.1,0],[.72,.68,.5],[.48,1,0]]){
    const start=pos.length/3;
    for(let j=0;j<n;j++){
      const a=(j+turn)*Math.PI*2/n,u=Math.cos(a)*rad,v=Math.sin(a)*rad;
      pos.push(level*d,v*h,-u*w);uv.push(.5+.5*u,.5+.5*v);
      const k=start+j,l=start+(j+1)%n;
      if(start)idx.push(k-n,l-n,k,k,l-n,l);
      if(!start&&j>1)idx.push(0,k,k-1);
      if(start===4*n&&j>1)idx.push(start,k-1,k);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);
  const cut=g.toNonIndexed();cut.computeVertexNormals();return cut;
}

export function cutStone(dst,m,x,a,y,w,h,d){
  const g=brilliant(w,h,d);
  dst.add(g.clone(),m,x,y,-a);
  dst.add(g,m,-x,y,-a,0,Math.PI);
}

// The highlight follows the local bevel. Filter the hairlines by footprint
// so they vanish in a distant thumbnail rather than flicker during reload.
export function lustre(color,roughness=.28,gem=false){
  const mat=new T.MeshStandardMaterial({color,roughness,metalness:gem?.31:.78,
    emissive:gem?color:0,emissiveIntensity:gem?.19:0,envMapIntensity:.78});
  if(gem)mat.defines.CUT_STONE=1;
  mat.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 vChase;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvChase=position;');
    s.fragmentShader='varying vec3 vChase;\n'+s.fragmentShader.replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      float grainCoord=vChase.y+.22*vChase.x+.026*vChase.z;
      float grain=(sin(grainCoord*6.4)+.5*sin(12.1*grainCoord+.09*vChase.z))*(1.-smoothstep(.18,1.3,fwidth(grainCoord)));
      roughnessFactor=clamp(roughnessFactor+.031*grain,.13,.55);
      diffuseColor.rgb*=.93+.044*grain;
    `).replace('#include <opaque_fragment>',`
      vec3 eyeDir=normalize(vViewPosition);
      vec3 ray=reflect(-eyeDir,normal);
      float fres=pow(clamp(1.-dot(eyeDir,normal),0.,1.),3.);
      float strip=dot(ray,vec3(.34,.83,-.21))+.0027*vChase.y-.0007*vChase.z;
      float windowLight=1.-smoothstep(.03,.32,abs(strip+.13));
      float lip=1.-smoothstep(.008,.065,abs(strip-.28));
      vec3 tint=sqrt(max(diffuse,vec3(.001)));
      #ifdef CUT_STONE
        float refraction=pow(.5+.5*cos(8.*ray.y+5.*ray.x),4.);
        outgoingLight=outgoingLight*(.48+.57*refraction)+diffuse*(.15+1.25*refraction)
          +mix(tint,vec3(1.),.55)*(.62*lip+.54*fres+.21*windowLight);
      #else
        outgoingLight=outgoingLight*(.76+.19*windowLight)+tint*(.05+.17*windowLight+.34*lip+.28*fres);
      #endif
      #include <opaque_fragment>`);
  };
  return mat;
}
