import * as T from 'three';

// Two storeys, 1 m cells. Gather only nearby light sources at load time.
// Four half-float records per cell avoid a full light loop on every pixel.
export function lightGrid(lamps){
  const nx=100,nz=66,count=4,n=nx*nz*2;
  const data=new Uint16Array(n*count*4),weight=new Float32Array(n*count);
  const half=T.DataUtils.toHalfFloat;
  for(const [x,y,z] of lamps){
    const level=y>4?1:0;
    const record=[half(x),half(y),half(z),half(1)];
    for(let j=Math.max(0,Math.floor(z+26));j<Math.min(nz,z+40);j++){
      for(let i=Math.max(0,Math.floor(x+43));i<Math.min(nx,x+57);i++){
        const dist=(i-49.5-x)**2+(j-32.5-z)**2;
        if(dist>42.25)continue;
        const base=((level*nz+j)*nx+i)*count;
        let index=base;
        for(let a=1;a<count;a++)if(weight[base+a]<weight[index])index=base+a;
        const w=1/(1+dist);
        if(weight[index]>=w)continue;
        weight[index]=w;
        data.set(record,index*4);
      }
    }
  }
  const grid=new T.DataTexture(data,nx*count,nz*2,T.RGBAFormat,T.HalfFloatType);
  grid.name='canal-lantern-cells';grid.needsUpdate=true;
  return grid;
}

// No screen texture, reflected camera or frame history. The thin film responds
// directly to the current eye vector, the stone normal and the lamp positions.
export const lanternLight=`
  vec3 N=inverseTransformDirection(normal,viewMatrix);
  vec3 V=normalize(cameraPosition-cPos);
  vec2 cell=clamp(floor(cPos.xz+vec2(50.,33.)),vec2(0.),vec2(99.,65.));
  float floorIndex=step(3.53,cPos.y);
  vec2 lookup=vec2((cell.x*4.+.5)/400.,(cell.y+.5+66.*floorIndex)/132.);
  float lampDiffuse=0.,lampSpecular=0.;
  for(int i=0;i<4;i++){
    vec4 bulb=texture2D(lampGrid,lookup+vec2(float(i)/400.,0.));
    if(bulb.w==0.)continue;
    vec3 toLamp=bulb.xyz-cPos;
    float d2=max(dot(toLamp,toLamp),.002);
    vec3 L=toLamp*inversesqrt(d2);
    float facing=max(0.,dot(N,L));
    float fade=1.-smoothstep(15.,33.,d2);
    float energy=fade/(.72+d2);
    lampDiffuse+=energy*(.065+.935*facing);
    vec3 H=(L+V)*inversesqrt(max(dot(L+V,L+V),.00001));
    float nH=clamp(dot(N,H),0.,1.);
    float a=clamp(roughnessFactor*roughnessFactor+.032+.08*inversesqrt(1.+d2),.064,.56);
    float q=a/(1.-nH*nH*(1.-a*a));
    lampSpecular+=energy*q*q*facing;
  }
  vec3 warm=vec3(1.,.394,.116);
  float rim=1.-clamp(dot(N,V),0.,1.);
  float spec=.043+.36*pow(rim,4.);
  outgoingLight+=warm*(diffuseColor.rgb*lampDiffuse*2.8+lampSpecular*spec*.53);
`;

export const roadColour=`
  float aggregate=texture2D(roughnessMap,vMapUv).g;
  float joint=1.-smoothstep(.017,.092,texture2D(map,vMapUv).g);
  float mineral=texture2D(roughnessMap,vMapUv*2.67).g;
  float film=clamp(f.b+.51*(.68-aggregate)+.24*(.68-mineral),.0,1.);
  float pool=smoothstep(.51,.72,film)*(1.-joint*.93);
  diffuseColor.rgb*=mix(.89,.43,film)*(1.-.24*joint);
`;

export const roadNormal=`
  vec2 grain=texture2D(normalMap,vNormalMapUv*3.73).rg-.5;
  vec2 tile=cPos.xz*1.48;
  float seed=fract(dot(fract(floor(tile)*vec2(.256,.391)),vec2(17.31,38.15)));
  vec2 delta=fract(tile)-.5+.28*vec2(sin(seed*33.),cos(seed*71.));
  float phase=fract(seed+cTime*(.76+seed*.5));
  float wave=length(delta)-phase*.31;
  float ring=wave*exp(-wave*wave*1700.)*(1.-phase)*pool;
  vec3 slope=vec3(grain.x,0.,grain.y)*.052+vec3(delta.x,0.,delta.y)*ring*12.;
  normal=normalize(mix(normal,nonPerturbedNormal,.83*pool)+mat3(viewMatrix)*slope);
`;

export const roadLight=`
  float edge=pow(rim,2.45);
  float glaze=(.056+.41*film+.54*pool)*(1.-joint*.82);
  float lightWell=f.a*(.5+.5*f.r);
  // Broad overcast sky, broken up by the rough stone and sheltered by eaves.
  vec3 skySheen=vec3(.31,.54,.88)*(.042+.32*edge)*(.17+.83*lightWell);
  outgoingLight+=glaze*(skySheen+warm*lampSpecular*(.15+.65*edge));
`;
