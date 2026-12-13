// Camera-correct metal and enamel for the Thunder set. The source skins are
// triangle lists. Match their duplicated edges once, including across UV seams.
import * as T from 'three';

export function facetDistances(positions){
  const count=positions.count;
  const values=new Float32Array(3*count).fill(1);
  const edges=new Map(),points=[new T.Vector3(),new T.Vector3(),new T.Vector3()];
  const ab=new T.Vector3(),ac=new T.Vector3(),normal=new T.Vector3();
  const pointId=p=>[Math.round(p.x*25000),Math.round(p.y*25000),Math.round(p.z*25000)].join(',');
  function mark({first,corner,height}){
    for(let k=0;k<3;k++)values[3*(first+k)+corner]=k===corner?height:0;
  }
  for(let first=0;first<count;first+=3){
    for(let k=0;k<3;k++)points[k].fromBufferAttribute(positions,first+k);
    const [a,b,c]=points;
    normal.crossVectors(ab.subVectors(b,a),ac.subVectors(c,a));
    const area2=normal.length();
    if(area2<1e-10)continue;
    normal.multiplyScalar(1/area2);
    const ids=points.map(pointId);
    for(let corner=0;corner<3;corner++){
      const i=(corner+1)%3,j=(corner+2)%3;
      const id=ids[i]<ids[j]?ids[i]+'|'+ids[j]:ids[j]+'|'+ids[i];
      const height=area2/points[i].distanceTo(points[j]);
      const other=edges.get(id);
      if(!other){
        edges.set(id,{first,corner,height,normal:normal.clone()});
      }else{
        // Ignore coplanar triangulation and back-to-back shell faces.
        const cosine=normal.dot(other.normal);
        if(cosine<.90&&cosine>-.94){
          mark(other);mark({first,corner,height});
        }
      }
    }
  }
  return new T.BufferAttribute(values,3);
}

// View models sit under an identity camera. Bring environment samples back
// into world space so a turn changes the highlight instead of locking it to
// the screen. Preserve the map's ambient colour and use broad, filtered lobes.
const reflections=T.ShaderChunk.envmap_physical_pars_fragment
  .replace('textureCubeUV( envMap, worldNormal,','textureCubeUV( envMap, stormBasis * worldNormal,')
  .replace('vec4 envMapColor = textureCubeUV( envMap, reflectVec, roughness );',`
    vec3 ray=stormBasis*reflectVec;
    vec4 envMapColor=textureCubeUV(envMap,ray,roughness);
    float blur=.036+1.15*roughness*roughness;
    float elevation=dot(ray,vec3(.14,.98,-.14));
    float softbox=1.-smoothstep(.055,.055+blur,abs(elevation-.38));
    float rimLight=1.-smoothstep(.014,.014+blur,abs(dot(ray,vec3(.89,-.16,.42))+.19));
    float luminance=dot(envMapColor.rgb,vec3(.26,.65,.09));
    vec3 neutral=mix(envMapColor.rgb,vec3(luminance),.27);
    envMapColor.rgb=neutral*(.68+.46*smoothstep(-.34,.29,elevation));
    envMapColor.rgb+=(.14+min(.9,luminance))*(1.-smoothstep(.15,.46,roughness))
        *(1.62*softbox*vec3(.94,.97,1.)+1.22*rimLight*vec3(1.,.91,.75));
  `);

const common=`
  uniform mat3 stormBasis;
  varying vec3 stormEdge;
  float fineLine(float d,float radius,float px){
    float coverage=1.-smoothstep(max(0.,radius-px*.56),radius+px*.69,abs(d));
    return coverage*min(1.,1.85*radius/max(px,.00001));
  }
  // Sharp, tapered bolt on the recessed medallion.
  float boltMark(vec2 p,float aa){
    if(p.y<0.)p=-p;
    float t=clamp((p.y+.076)/.68,0.,1.);
    float ax=mix(-.286,.242,t);
    float bx=mix(.012,.242,t);
    return 1.-smoothstep(-aa,aa,max(max(ax-p.x,p.x-bx),p.y-.604));
  }
`;

const finish=`
  // Different atlas exposures. Only the luminance supplies cavity
  // and tooling detail. Colour boundaries come from the rest pose instead.
  float scaleMark=mix(mix(2.24,1.,storm.w),1.31,storm.z);
  vec3 p=vStorm/scaleMark;
  p.y=reliefY/scaleMark;
  float value=min(1.,sqrt(max(0.,relief))*mix(1.,2.94,storm.w));
  value=mix(value,.26+.74*value,storm.z);
  float reliefTone=.60+.40*smoothstep(.015,.87,value);
  float shade=mix(.36,1.,smoothstep(.009,.22,value));
  float nearEdge=min(stormEdge.x,min(stormEdge.y,stormEdge.z))/scaleMark;
  float px=clamp(length(fwidth(p))*.64,.00006,.012);
  float edgePixel=min(.01,fwidth(nearEdge));
  float lip=1.-smoothstep(.0,.00155+edgePixel*.25,nearEdge);
  lip*=1.-smoothstep(.0005,.00255,max(edgePixel,px*.75));

  // Long continuous blue enamel channels, framed by two differently
  // polished borders. Band width follows the side profile of each skin.
  float s=p.z;
  float h=p.y;
  float ridge=mix(-.014,.0005,storm.w);
  float centre=ridge+.009*smoothstep(.085,.144,s)-.008*smoothstep(.248,.34,s);
  float span=mix(.009,.008,storm.w)+.005*(1.-smoothstep(.08,.22,s));
  // Taper the blade inlay into the curved tip, leaving a bright silver edge.
  if(storm.z>.5){
    centre=.006+.005*smoothstep(.15,.53,z);
    span=(.023+.005*smoothstep(.18,.56,z))*(1.-smoothstep(.72,1.,z));
    centre*=1.-smoothstep(.79,1.,z);
  }
  float dist=abs(h-centre)-span;
  float outer=1.-smoothstep(-px,px,dist);
  float band=1.-smoothstep(-.0027-px,-.0027+px,dist);
  float gold=fineLine(dist-.0005,.00062,px)+.62*fineLine(dist-.0033,.00024,px);
  gold=min(1.,gold)*(1.-smoothstep(.0015,.004,px));
  float stripe=fineLine(dist+.00205,.00038,px);
  float shoulder=.043+.006*smoothstep(.12,.25,s);
  float under=1.-smoothstep(-.058-px,-.056+px,h);
  float spine=smoothstep(shoulder-px,shoulder+px,h);
  // Slender polished rims follow the borders of the two enamel panels.
  float border=min(abs(h+.056),abs(h-shoulder));
  gold=max(gold,fineLine(border,.00072,px));
  float groove=fineLine(border-.0017,.00047,px);
  float heel=smoothstep(.084,.087,-h);
  float cobalt=max(band,max(under*(1.-.83*heel*storm.w),spine));
  if(storm.z>.5){
    float cuff=1.-smoothstep(-.012,.007,z);
    float guard=fineLine(z-.016,.0034,px)+fineLine(z+.017,.0021,px);
    cobalt=max(mix(band,1.,cuff),.82*spine);
    gold=max(fineLine(dist,.0016,px),max(gold,min(1.,guard)));
    under=cuff;
  }
  float reveal=max(0.,outer-band);
  // Filtered longitudinal satin grain. No screen-space noise.
  float brush=(h+.43*p.x)*3340.+.65*sin(s*125.);
  float brushWidth=fwidth(brush);
  float grain=sin(brush)*(1.-smoothstep(.8,3.6,brushWidth))
           +.51*sin(brush*2.31)*(1.-smoothstep(.35,1.54,brushWidth));
  // Dark and bright lobes on either side of a shallow chased line.
  float flute=sin((h+.38*p.x)*310.+.54*cos(s*27.))*(1.-smoothstep(.0018,.006,px));
  float cutPhase=(s+.74*h)*115.;
  float hatch=fineLine(abs(fract(cutPhase)-.5),.047,px*120.)*(1.-smoothstep(.15,.5,px*120.));
  float panel=max(under,spine);
  float cut=band*hatch;
  float pin=h+.062+.003*smoothstep(.19,.255,s);
  float rail=fineLine(pin,.00055,px)*under;
  // A tapering double pinstripe on the upper enamel, ending at each shoulder.
  float arch=h-.076-.006*smoothstep(.125,.19,s)+.007*smoothstep(.253,.33,s);
  float taper=smoothstep(.066,.108,s)*(1.-smoothstep(.28,.326,s))*storm.w;
  gold=max(max(gold,.76*rail),fineLine(arch,.00067,px)*taper);
  stripe=max(stripe,.73*fineLine(arch-.003,.00031,px)*taper);
  float wave=.5+.5*cos(122.*s-3.*sin(43.*h));
  vec3 silver=mix(vec3(.55,.64,.75),vec3(.94,.957,.985),.24+.76*value);
  vec3 blue=mix(vec3(.004,.011,.041),vec3(.033,.166,.49),.14+.6*value+.18*wave);
  blue*=1.+panel*(.056*flute+.085*grain);
  vec3 champagne=vec3(.99,.647,.228);
  float grainMask=(1.-cobalt)*(1.-gold);
  vec3 finishColor=mix(silver,blue,cobalt)*reliefTone;
  finishColor*=1.+grain*.045*grainMask-.52*reveal-.21*cut-.42*groove;
  finishColor=mix(finishColor,vec3(.58,.79,.96),stripe*.82);
  finishColor=mix(finishColor,champagne,gold);
  finishColor=mix(finishColor,vec3(.88,.928,.99),lip*.25)*shade;
  float mirror=max(.39*lip,max(gold,stripe));
  float finishMetal=mix(.905,.585,cobalt);
  float finishRough=.27+.036*(1.-value)+grain*.045*grainMask-.058*cobalt+.032*cut;
  finishMetal=mix(finishMetal,.98,mirror);
  finishRough=mix(finishRough,.135,mirror);
  // Separate the unfiltered relief from the antialiased colour masks.
  // Never take a derivative of a value which already contains fwidth().
  float roll=1.-smoothstep(0.,.0018,nearEdge);
  float heightField=-.000235*roll*roll+.000083*smoothstep(-.001,.001,dist)
       +.000066*(1.-smoothstep(.0,.00135,border))
       +.000056*taper*(1.-smoothstep(.0,.00125,abs(arch)));

  // A fluted chapter ring, sunburst dial and polished centre, with a
  // narrow light leak around the insignia. Only this UV island uses it.
  vec2 dial=(vMapUv-vec2(.226,.910))/.064;
  dial.y=-dial.y;
  // The blade has no round UV island. Project a matching inset on both faces.
  if(storm.z>.5)dial=vec2((z-.115)*sign(vStorm.x),vStorm.y-.009)/.045;
  float r=length(dial);
  float dialPx=clamp(fwidth(r),.006,.105);
  float dialMask=(storm.w+storm.z)*(1.-smoothstep(.94,.998,r));
  float emblem=0.;
  if(dialMask>0.){
    float angle=atan(dial.y,dial.x+.000001);
    float bezel=fineLine(r-.862,.068,dialPx);
    float rim=fineLine(r-.765,.012,dialPx)+fineLine(r-.957,.012,dialPx);
    float rays=.5+.5*sin(angle*48.);
    float knurl=rays*(1.-smoothstep(.032,.091,dialPx));
    float mainTicks=smoothstep(.82,.986,cos(angle*12.));
    float markers=mainTicks*fineLine(r-.676,.057,dialPx);
    float facets=cos(4.*angle+1.5*r);
    float flash=boltMark(dial,dialPx*.81);
    float trim=max(max(bezel,markers),flash);
    vec3 azure=vec3(.008,.072,.315)*(.78+.51*facets+.5*knurl)*(1.-.6*smoothstep(.42,.76,r));
    vec3 face=mix(azure,champagne*(.65+.35*knurl),max(markers,bezel));
    face=mix(face,vec3(.88,.955,1.),max(flash,min(1.,rim)));
    finishColor=mix(finishColor,face,dialMask);
    finishMetal=mix(finishMetal,mix(.33,.97,trim),dialMask);
    finishRough=mix(finishRough,.135+.07*bezel,dialMask);
    float dome=.00057*(1.-r*r)+.00052*(1.-smoothstep(.036,.115,abs(r-.86)));
    heightField=mix(heightField,dome+.00031*boltMark(dial,.047),dialMask);
    emblem=flash*(.29+.68*smoothstep(-.018,.018,dial.x-.54*dial.y))+.14*fineLine(r-.584,.014,dialPx);
  }
  diffuseColor.rgb=finishColor;
  plasma=mix(plasma,emblem*vec3(.44,1.05,1.62)*(1.+charge+.12*cos(5.*storm.x)),dialMask);
`;

// Convert the bevel and inset height to a view-space normal gradient.
// Pixel footprints account for the scale of the animated skinned surface.
const edgeNormals=`
  vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
  vec3 sideX=cross(dy,normal),sideY=cross(normal,dx);
  float determinantN=dot(dx,sideX);
  float toView=length(dx)/max(.000001,length(dFdx(p)));
  vec3 tilt=(sideX*dFdx(heightField)+sideY*dFdy(heightField))*toView;
  float visibility=1.-smoothstep(.0014,.0045,px);
  normal=normalize(normal-visibility*sign(determinantN)*tilt/max(max(1.e-12,abs(determinantN)),3.2*length(tilt)));
`;

export function applyThunderFinish(shader,basis){
  shader.uniforms.stormBasis=basis;
  shader.vertexShader='attribute vec3 facetDistance; varying vec3 stormEdge;\n'+shader.vertexShader
    .replace('#include <begin_vertex>','#include <begin_vertex>\n stormEdge=facetDistance;');
  shader.fragmentShader=common+shader.fragmentShader
    .replace('#include <envmap_physical_pars_fragment>',reflections)
    .replace('/* thunder finish */',finish)
    .replace('#include <opaque_fragment>',`
      // Temper grazing reflections on the narrow blade so the enamel and
      // bezel retain their colour when the polished edge catches the sky.
      if(storm.z>.5){
        float glaze=max(cobalt*(1.-gold),dialMask);
        vec3 tint=mix(vec3(1.),vec3(.14,.36,.88),glaze);
        vec3 coated=outgoingLight*tint;
        coated=mix(coated,outgoingLight*vec3(1.,.78,.4),gold);
        outgoingLight=mix(coated,outgoingLight,clamp(dot(plasma,vec3(.6,.8,.6)),0.,1.));
      }
      #include <opaque_fragment>
    `)
    .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+edgeNormals)
    .replace('#include <roughnessmap_fragment>','float roughnessFactor=finishRough;')
    .replace('#include <metalnessmap_fragment>','float metalnessFactor=finishMetal;');
}
