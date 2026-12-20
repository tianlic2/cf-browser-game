import * as T from 'three';
import {satinMap,satinGLSL} from './metal.js';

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

// Match the polish of the receiver and its raised metalwork. Reliefs are
// authored in mm, while the lower tier inlays have already been scaled.
export function lustre(color,roughness=.28,gem=false,units=1){
  const mat=new T.MeshStandardMaterial({color,roughness,metalness:gem?.12:.885,
    emissive:gem?color:0,emissiveIntensity:gem?.13:0,envMapIntensity:gem?.66:.93});
  if(gem)mat.defines.CUT_STONE=1;
  mat.defines.MILL_SCALE=units.toFixed(1);
  mat.onBeforeCompile=s=>{
    s.uniforms.brushedAlloy={value:satinMap()};
    s.vertexShader='varying vec3 vChase;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvChase=position*MILL_SCALE;');
    s.fragmentShader=satinGLSL+'varying vec3 vChase;\n'+s.fragmentShader.replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      #ifndef CUT_STONE
        vec3 lap=brushing(vChase);
        roughnessFactor=clamp(roughnessFactor+.11*lap.r-.19*lap.g+.067*lap.b,.115,.52);
        diffuseColor.rgb*=.96+.13*lap.r+.27*lap.g+.045*lap.b;
      #endif
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      #ifndef CUT_STONE
        float ordinate=vChase.y+.64*vChase.x;
        vec2 axis=vec2(dFdx(ordinate),dFdy(ordinate));
        normal=normalize(normal+vec3(axis/max(.04,length(axis)),0.)*(lap.r*.047+lap.g*.032));
      #endif
    `).replace('#include <opaque_fragment>',`
      vec3 eyeDir=isOrthographic?vec3(0.,0.,1.):normalize(vViewPosition);
      vec3 ray=inverseTransformDirection(reflect(-eyeDir,normal),viewMatrix);
      #ifdef FIELD_FINISH
        ray=finishFrame*ray;
      #endif
      float fres=pow(clamp(1.-dot(eyeDir,normal),0.,1.),3.);
      float strip=dot(ray,vec3(.24,.913,-.29))+.0032*vChase.y-.00052*vChase.z;
      float blur=.022+roughnessFactor*roughnessFactor;
      float windowLight=1.-smoothstep(.032,.164+blur,abs(strip-.25));
      float lip=1.-smoothstep(.007,.008+blur,abs(strip-.47));
      float flag=1.-smoothstep(.028,.05+blur,abs(strip-.393));
      vec3 tint=mix(diffuse,vec3(.96,.98,1.),.065+.33*fres);
      #ifdef CUT_STONE
        float facet=pow(.5+.5*cos(8.*ray.y+5.*ray.x),4.);
        outgoingLight=outgoingLight*(.24+.62*facet)+diffuse*(.058+1.04*facet)
          +mix(tint,vec3(1.),.76)*(1.4*lip+.47*fres+.14*windowLight);
      #else
        outgoingLight=outgoingLight*(.82+.27*windowLight-.39*flag)
          +tint*(.062+.32*windowLight+.84*lip+.14*fres+max(0.,lap.g)*.36);
      #endif
      #include <opaque_fragment>`);
  };
  return mat;
}

// Lit metal carries the fine glint even with the energy effect at rest.
export function luminousWire(color){
  const mat=lustre(color,.195);
  mat.metalness=.71;
  mat.emissive.setHex(color);mat.emissiveIntensity=.45;
  return mat;
}
