import * as T from 'three';

// A local sky-visibility field for the hall. Sample the actual triangles
// once during construction so the torn roof, timber joints and rail gaps
// all influence the diffuse light. The player and direct sun stay dynamic.
export function bakeHallOcclusion(meshes){
  return rasterField(meshes,[172,88,132],6,[86,0,150],'ruins-hall-occupancy');
}

// All callers pass static batches with positions already in estate metres.
// The top few byte values encode the finish without another colour volume.
// Each nonzero value still represents at least 98% surface coverage.
export function rasterField(meshes,[nx,ny,nz],scale,[ox,oy,oz],name){
  const layer=nx*ny;
  let finish=255;
  const cells=new Uint8Array(layer*nz);
  const a=new T.Vector3(),b=a.clone(),c=a.clone();
  function vertex(p,i,q){
    q.fromBufferAttribute(p,i);
    q.set(q.x*scale+ox,q.y*scale+oy,q.z*scale+oz);
  }
  // Sweep each triangle along its dominant normal. This avoids interior
  // holes even in oblique faces and samples thin, edge-on roof ceramics.
  function raster(p,q,r,u,v,w,du,dv,dw,su,sv,sw){
    const x0=Math.max(0,Math.ceil(Math.min(p[u],q[u],r[u])-.5));
    const x1=Math.min(su-1,Math.floor(Math.max(p[u],q[u],r[u])-.5));
    const y0=Math.max(0,Math.ceil(Math.min(p[v],q[v],r[v])-.5));
    const y1=Math.min(sv-1,Math.floor(Math.max(p[v],q[v],r[v])-.5));
    const ax=q[u]-p[u],ay=q[v]-p[v],bx=r[u]-p[u],by=r[v]-p[v];
    const det=ax*by-ay*bx;
    if(Math.abs(det)<1e-7)return;
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
      const dx=x+.5-p[u],dy=y+.5-p[v];
      const s=(dx*by-dy*bx)/det,t=(dy*ax-dx*ay)/det;
      if(s<0||t<0||s+t>1)continue;
      const z=Math.floor(p[w]+s*(q[w]-p[w])+t*(r[w]-p[w]));
      if(z>=0&&z<sw)cells[x*du+y*dv+z*dw]=finish;
    }
  }
  const edge=new T.Vector3(),normal=new T.Vector3();
  const pigments={red:251,wood:252,teal:253,bronze:254,gold:254,dragon:254,casting:254};
  for(const o of meshes){
    finish=pigments[o.material.name]||255;
    const {index,attributes:{position}}=o.geometry;
    for(let i=0;i<(index||position).count;i+=3){
      vertex(position,index?index.getX(i):i,a);
      vertex(position,index?index.getX(i+1):i+1,b);
      vertex(position,index?index.getX(i+2):i+2,c);
      normal.subVectors(b,a).cross(edge.subVectors(c,a));
      const x=Math.abs(normal.x),y=Math.abs(normal.y),z=Math.abs(normal.z);
      if(y>=x&&y>=z)raster(a,b,c,'x','z','y',1,layer,nx,nx,nz,ny);
      else if(x>=z)raster(a,b,c,'y','z','x',nx,layer,1,ny,nz,nx);
      else raster(a,b,c,'x','y','z',1,nx,layer,nx,ny,nz);
    }
  }
  // Mips integrate increasingly large regions of the hemisphere.
  const field=new T.Data3DTexture(cells,nx,ny,nz);
  field.format=T.RedFormat;field.generateMipmaps=true;
  field.minFilter=T.LinearMipmapLinearFilter;field.magFilter=T.LinearFilter;
  field.needsUpdate=true;field.name=name;
  return field;
}

// Read just outside the face to avoid self-shadowing the sampled voxel.
// The wider samples estimate shelter from the sky. Never darken direct light.
export function shadeHall(meshes,field){
  for(const mesh of meshes){
    const base=mesh.material;
    const mat=base.clone();
    mat.customProgramCacheKey=()=>base.customProgramCacheKey()+'-hall-visibility';
    mat.onBeforeCompile=(s,renderer)=>{
      base.onBeforeCompile(s,renderer);
      s.uniforms.hallVolume={value:field};
      s.vertexShader='varying vec3 hallPoint;\n'+s.vertexShader.replace('#include <project_vertex>',
        '#include <project_vertex>\nhallPoint=(modelMatrix*vec4(transformed,1.)).xyz;');
      s.fragmentShader='varying vec3 hallPoint; uniform highp sampler3D hallVolume;\n'+s.fragmentShader
        .replace('#include <opaque_fragment>',`
          vec3 volumeSize=vec3(textureSize(hallVolume,0));
          vec3 unitCell=1./volumeSize;
          vec3 atCell=hallPoint*6.+vec3(volumeSize.x*.5,0.,150.);
          vec3 outward=inverseTransformDirection(nonPerturbedNormal,viewMatrix);
          vec3 nearCell=atCell+outward*1.91;
          float trimOcc=textureLod(hallVolume,nearCell*unitCell,1.23).r;
          float jointOcc=textureLod(hallVolume,(atCell+outward*2.92)*unitCell,2.28).r;
          float coverOcc=textureLod(hallVolume,(atCell+outward*4.36+vec3(0.,2.,0.))*unitCell,3.36).r;
          float shadeGain=.43+.57*exp(-1.29*trimOcc-1.7*jointOcc-1.31*coverOcc);
          vec3 indirect=reflectedLight.indirectDiffuse+reflectedLight.indirectSpecular;
          outgoingLight=max(vec3(0.),outgoingLight-indirect*(1.-shadeGain));
          #include <opaque_fragment>
        `);
    };
    mesh.material=mat;
  }
}
