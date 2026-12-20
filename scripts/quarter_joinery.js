import * as T from 'three';

// Prismatic boards with a milled edge. The length of each strip is the
// V direction of the scanned timber, including the two diagonal cleats.
export function cargoJoinery(kit,at,yaw,x,y,w,h,seed){
  const rnd=()=>((seed=seed*16807%2147483647)/2147483647);
  const tint=[0xe7c49c,0xc8b292,0xd3baa0,0xf3d1a5][Math.floor(rnd()*4)];
  const rail=Math.min(.138,w*.12,h*.12),gap=.006;
  const plank=(u,v,angle,length,width,back,depth,tone)=>{
    const c=Math.cos(angle),s=Math.sin(angle),L=length/2,W=width/2;
    const off=rnd(),q=rnd(),bevel=Math.min(.009,depth*.35);
    const pt=(l,b,z)=>at(u+c*l-s*b,v+s*l+c*b,back+z);
    const points=[],uv=[];
    const edge=[[-W,0],[-W,depth-bevel],[-W+bevel,depth],[W-bevel,depth],[W,depth-bevel],[W,0]];
    const push=(a,b,z,m)=>{points.push(...pt(a,b,z));uv.push(off+(b+m)/.66,q+a/1.65)};
    for(let i=0;i<5;i++){
      const [b,z]=edge[i],[d,t]=edge[i+1];
      push(-L,b,z,0);push(L,b,z,0);push(L,d,t,0);
      push(-L,b,z,0);push(L,d,t,0);push(-L,d,t,0);
    }
    for(const f of [-1,1]){
      const l=L*f;
      push(l,-W*f,0,0);push(l,W*f,0,0);push(l,W*f,depth,.04);
      push(l,-W*f,0,0);push(l,W*f,depth,.04);push(l,-W*f,depth,.04);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(points,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.userData.localUV=true;g.computeVertexNormals();kit.add(g,['timber',tone]);
  };
  const halfW=w/2-rail,halfH=h/2-rail;
  const vertical=rnd()>.55;
  const count=Math.max(3,Math.round((vertical?halfW:halfH)*2/.196));
  const size=(vertical?halfW:halfH)*2/count;
  for(let i=0;i<count;i++){
    const u=(i-(count-1)/2)*size;
    plank(x+(vertical?u:0),y+(vertical?0:u),vertical?Math.PI/2:0,
      (vertical?halfH:halfW)*2,size-gap,.001,.013+rnd()*.004,
      new T.Color(tint).multiplyScalar(.72+rnd()*.43).getHex());
  }
  for(const f of [-1,1]){
    plank(x+f*(halfW+rail*.5),y,Math.PI/2,h-gap,rail-gap,0,.054,0xe9cda9);
    plank(x,y+f*(halfH+rail*.5),0,halfW*2,rail-gap,0,.054,0xecd3b0);
    for(const b of [-1,1]){
      const u=x+f*(w/2-.119),v=y+b*(h/2-.066);
      kit.box(...at(u,v,.056),.232,.10,.012,'strap',yaw);
      for(const z of [-.056,.056])kit.pipe(at(u+z,v,.061),at(u+z,v,.069),.015,'zinc',6);
    }
  }
  const a=halfW-.068,b=halfH-.068,hand=rnd()<.5?-1:1;
  plank(x,y,hand*Math.atan2(b,a),2*Math.hypot(a,b),.122,.017,.038,0xf0d6af);
  for(const f of [-1,1]){
    const u=x+f*a,v=y+hand*f*b;
    kit.pipe(at(u,v,.054),at(u,v,.064),.019,'zinc',8);
    kit.box(...at(x+f*halfW*.77,y,.059),.035,h-gap,.008,'strap',yaw);
  }
  if(w>1.25&&h>1.25){
    const u=x-hand*w*.165,v=y+h*.237;
    kit.sign(...at(u,v,.022),.43,.126,'UT  /  '+(100+Math.floor(rnd()*899)),yaw,'#252725');
    kit.sign(...at(u,v-.138,.022),.4,.10,'↑ ↑    '+Math.round(w*h*32)+' KG',yaw,'#f1deb6');
  }
}
