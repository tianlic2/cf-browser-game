// Light through the collapsed bay. A single CPU projection of the actual
// roof, screen and joinery records the first hit seen from the sun.
// No second scene, shadow pass or camera render target.
import * as T from 'three';

function projectHall(parts,slope){
  const size=480,plane=size/32;
  const heights=new Float32Array(size*size);
  const q=new T.Vector3();
  for(const mesh of parts){
    const g=mesh.geometry,p=g.attributes.position,id=g.index;
    const x=new Float32Array(p.count),z=new Float32Array(p.count),h=new Float32Array(p.count);
    for(let i=0;i<p.count;i++){
      q.fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld);
      x[i]=(q.x-q.y*slope.x+13)*plane-.5;
      z[i]=(q.z-q.y*slope.y+32)*plane-.5;
      h[i]=q.y;
    }
    for(let i=0;i<(id?.count??p.count);i+=3){
      const a=id?id.getX(i):i,b=id?id.getX(i+1):i+1,c=id?id.getX(i+2):i+2;
      const ax=x[a],az=z[a],bx=x[b],bz=z[b],cx=x[c],cz=z[c];
      const det=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz);
      if(Math.abs(det)<.0001)continue;
      const x0=Math.max(0,Math.ceil(Math.min(ax,bx,cx))),x1=Math.min(size-1,Math.floor(Math.max(ax,bx,cx)));
      const z0=Math.max(0,Math.ceil(Math.min(az,bz,cz))),z1=Math.min(size-1,Math.floor(Math.max(az,bz,cz)));
      for(let v=z0;v<=z1;v++)for(let u=x0;u<=x1;u++){
        const r=((bz-cz)*(u-cx)+(cx-bx)*(v-cz))/det;
        const s=((cz-az)*(u-cx)+(ax-cx)*(v-cz))/det;
        if(r<0||s<0||r+s>1)continue;
        const k=v*size+u;
        heights[k]=Math.max(heights[k],r*h[a]+s*h[b]+(1-r-s)*h[c]);
      }
    }
  }
  // Prefilter visibility, never depth. This avoids dark cutouts around
  // thin slats and gives four samples up a ray at 2, 4, 6 and 8 metres.
  const data=new Uint8Array(size*size*4);
  for(let i=0;i<heights.length;i++)for(let j=0;j<4;j++){
    const threshold=j*2+2;
    let sum=0;
    for(let h=-1;h<=1;h++)for(let k=-1;k<=1;k++){
      if(i%size+k<0||i%size+k>=size||i+h*size<0||i+h*size>=heights.length)continue;
      if(heights[i+h*size+k]<threshold)sum+=(h?1:2)*(k?1:2);
    }
    data[i*4+j]=Math.round(sum*255/16);
  }
  const field=new T.DataTexture(data,size,size);
  field.magFilter=field.minFilter=T.LinearFilter;
  field.needsUpdate=true;
  return field;
}

const sample=`
  uniform sampler2D hallDaylight;
  uniform vec2 hallSlope;
  float throughBay(vec3 p){
    vec4 v=texture2D(hallDaylight,(p.xz-p.y*hallSlope+vec2(13.,32.))/32.);
    vec3 t=clamp(p.y*.5-vec3(1.,2.,3.),0.,1.);
    return v.x+dot(t,v.yzw-v.xyz);
  }
`;

// Sample the illuminated air itself, not the walls behind it. All slices
// share one draw and use the existing scene depth. The sky, a character
// in a doorway and the painted field then see the same shaft at the jamb.
function dustyAir(root,uniforms){
  const radius=6.42;
  const pos=[],faces=[];
  // Two complete midpoint grids share one mesh. In balanced mode sample
  // two intervals at once with the equivalent combined transparency.
  const fine=20,coarse=fine/2;
  for(const count of [fine,coarse])for(let i=0;i<count;i++){
    const z=(2*(i+.5)/count-1)*radius,r=Math.sqrt(radius*radius-z*z);
    const start=pos.length/3;
    for(let j=0;j<12;j++){
      const t=j*Math.PI/6;
      pos.push(r*Math.cos(t),r*Math.sin(t),z);
      if(j>1)faces.push(start,start+j-1,start+j);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(faces);
  const m=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
    vertexShader:`
      varying vec3 point,local;
      void main(){
        vec4 v=modelViewMatrix*vec4(0.,0.,0.,1.);
        v.xyz+=position;
        local=position*mat3(viewMatrix);
        point=modelMatrix[3].xyz+local;
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader:sample+`
      uniform float airStep;
      varying vec3 point,local;
      void main(){
        vec3 q=local/vec3(6.4,3.28,5.89);
        // The view-aligned discs enclose a much flatter ellipsoid.
        // Its empty caps have zero opacity at every quality level.
        float shell=dot(q,q);
        if(shell>=1.){gl_FragColor=vec4(0.);return;}
        float density=1.-smoothstep(.26,1.,shell);
        vec3 ray=point-cameraPosition;
        float d=length(ray);
        vec3 direction=ray/max(.01,d);
        float sun=max(0.,dot(direction,normalize(vec3(hallSlope.x,1.,hallSlope.y))));
        float angle=max(.5,abs((viewMatrix*vec4(direction,0.)).z));
        float light=throughBay(point);
        float opacity=density*smoothstep(.35,1.8,d)*light*(.013+.034*sun*sun)/angle;
        if(airStep>1.)opacity*=2.-opacity;
        gl_FragColor=vec4(1.,.843,.641,opacity);
      }`});
  const air=new T.Mesh(g,m);
  air.name='ruins-lit-air';
  air.position.set(-1.37,4.02,-14.28);
  air.renderOrder=2;root.add(air);
  const split=faces.length*fine/(fine+coarse);
  g.setDrawRange(0,split);
  return function setSamples(fast){
    uniforms.airStep.value=fast?2:1;
    g.setDrawRange(fast?split:0,fast?faces.length-split:split);
  };
}

export function hallDaylight(root,sun,quality){
  const slope=new T.Vector2(sun[0]/sun[1],sun[2]/sun[1]);
  root.updateMatrixWorld(true);
  const parts=[...root.getObjectByName('ruins-joinery').children,
    ...root.getObjectByName('ruins-sanctum').children,...root.getObjectByName('ruins-library').children,
    root.getObjectByName('ruins-landscape')];
  const uniforms={hallSlope:{value:slope},hallDaylight:{value:projectHall(parts,slope)}};
  const setSamples=dustyAir(root,{...uniforms,airStep:{value:1}});
  const points=[];
  for(let i=1;i<=580;i++){
    const rnd=k=>Math.abs(Math.sin((i+k)*23.526)*25731.267)%1;
    points.push(-5.7+10.4*rnd(0),1.72+6.22*rnd(603),-17.86+8.72*rnd(1217));
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  const clock={value:0};
  const m=new T.ShaderMaterial({uniforms:{...uniforms,clock},transparent:true,depthWrite:false,
    vertexShader:sample+`
      varying float strength;
      uniform float clock;
      void main(){
        float phase=37.26*position.x+23.16*position.z;
        vec3 p=position+.19*vec3(sin(clock*.6+phase),cos(clock*.48+phase),sin(clock*.43+phase));
        vec4 v=modelViewMatrix*vec4(p,1.);
        float d=-v.z;
        strength=throughBay(p)*smoothstep(.45,1.4,d)*(1.-smoothstep(9.,18.,d))*(.24+.23*sin(phase+clock));
        gl_PointSize=clamp(10./max(.1,d),1.,4.);
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader:`
      varying float strength;
      void main(){
        float a=strength*(1.-smoothstep(.06,.51,length(gl_PointCoord-.5)));
        gl_FragColor=vec4(1.,.86,.58,a);
      }`});
  const motes=new T.Points(g,m);
  motes.name='ruins-sunlit-dust';root.add(motes);
  return t=>{clock.value=t;setSamples(quality.value<2);};
}
