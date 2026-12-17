// Drapery master for the seated figure. Local metres, +Z toward the court,
// +X to the viewer's right. Sample the cuts before baking ambient occlusion.
import {Vector3 as V,MathUtils} from '../lingyin-map/node_modules/three/build/three.module.js';
const {sin,cos,PI,sqrt,abs,max,min,exp}=Math,turn=2*PI;
const {smoothstep:ramp,lerp:mix}=MathUtils;
const bell=(x,w)=>exp(-((x/w)**2));
const wave=x=>.68*sin(x)+.28*sin(2*x-.6)+.11*cos(3*x+.3);
const signed=(a,n)=>Math.sign(a)*abs(a)**n;

// A rolled lip on the loaded side, a narrow undercut below it and a
// softer return on the trailing side. d and w share the local units.
function fold(d,w){
  const t=d/w;
  return bell(t-.42,.897)-.777*bell(t+.648,.393)+.224*bell(t+1.246,.52);
}

// Non-uniform cubic interpolation through the anatomical landmarks.
function profile(rows,t){
  let k=0;
  while(k<rows.length-2&&rows[k+1][0]<t)k++;
  const a=rows[k],b=rows[k+1],p=rows[max(0,k-1)],q=rows[min(rows.length-1,k+2)];
  const h=b[0]-a[0],u=min(1,max(0,(t-a[0])/h));
  return a.slice(1).map((x,j)=>{
    const i=j+1,y=b[i],s=h*(y-p[i])/(b[0]-p[0]),e=h*(q[i]-x)/(q[0]-a[0]);
    return mix(x,y,u)+u*(1-u)*((1-u)*(s+x-y)+u*(y-x-e));
  });
}

export function vestments({vertex,face,reach}){
  function patch(n,m,position,kind=0,reverse=false,loop=false){
    const N=loop?n:n+1;
    let last;
    for(let j=0;j<=m;j++){
      const ring=[];
      for(let i=0;i<N;i++){
        const [x,y,z,cut]=position(i/n,j/m);
        ring.push(vertex(x,y,z,kind,cut));
      }
      if(last)for(let i=0;i<n;i++){
        const k=(i+1)%N,a=last[i],b=last[k],c=ring[i],d=ring[k];
        if(reverse){face(a,c,b);face(c,d,b);}
        else{face(a,b,c);face(c,b,d);}
      }
      last=ring;
    }
  }
  // Hand-turned cord stitched to the actual edge of a sheet, including
  // the turn to its underside. The cross section flattens on the fabric.
  function binding(at,r,segments,kind=3){
    const rows=[];
    for(let i=0;i<=segments;i++){
      const t=i/segments,p=new V(...at(t));
      const dir=new V(...at(min(1,t+.001))).sub(new V(...at(max(0,t-.001)))).normalize();
      const side=new V(-dir.y,dir.x,0).normalize(),front=dir.clone().cross(side);
      rows.push([p,side,front]);
    }
    patch(8,segments,(u,v)=>{
      const [p,s,n]=rows[Math.round(v*segments)];
      const radius=r*(.88+.12*sin(PI*v));
      return p.clone().addScaledVector(s,radius*cos(turn*u)).addScaledVector(n,.82*radius*sin(turn*u)).toArray();
    },kind,false,true);
  }
  // Height, half width, sternum and spine. The pelvis sits well aft of
  // the knees. The back curves in at the waist and out at the scapulae.
  const torso=[[.82,.2,.59,.41],[1.37,1.61,1.84,-1.049],[2.32,1.59,1.997,-.924],
    [3.05,1.57,1.897,-.79],[3.89,1.74,2.012,-.907],[4.51,1.897,1.965,-.929],
    [4.88,1.846,1.861,-.794],[5.15,1.672,1.759,-.507],[5.303,1.271,1.72,-.284],
    [5.433,.862,1.696,-.055],[5.539,.716,1.641,.043],[5.684,.668,1.603,.139],
    [5.931,.676,1.656,.202],[6.171,.658,1.736,.239],[6.37,.601,1.51,.252],
    [6.536,.527,1.51,.327],[6.72,.433,1.43,.627]];
  function chest(a,y){
    const [rx,f,b]=profile(torso,y),x=sin(a)*rx,c=cos(a),front=max(0,c);
    const ridge=.036*bell(abs(x)-.701,.46)*bell(y-4.02,.335)
      -.032*bell(x,.123)*bell(y-4.13,.47)-.052*bell(x,.18)*bell(y-5.1,.086)
      +.026*bell(y-5.07-.088*abs(x),.062)*ramp(abs(x),.05,.7);
    const neck=ramp(y,5.29,5.58);
    const rings=.014*sin((y-5.241)*36-.9*c)*ramp(y,5.204,5.36)*(1-ramp(y,5.744,5.93));
    const shoulder=.087*bell(abs(x)-.83,.46)*bell(y-4.36,.67);
    return [x+rings*sin(a),y,(f+b)*.5+signed(c,.84+.16*neck)*(f-b)*.5+ridge*front+rings*c
      -shoulder*max(0,-c)];
  }
  const overChest=(x,y)=>{
    const [r]=profile(torso,y);
    return chest(Math.asin(max(-1,min(1,x/r))),y)[2];
  };
  patch(128,171,(u,v)=>chest(turn*u,mix(torso[0][0],torso.at(-1)[0],v)),1,false,true);

  // Carry the cloth around the back of the neck. Its upper edge follows
  // the shoulder blades, with longer folds hanging from the high side.
  function back(u,v){
    const a=PI+3.58*(u-.5),s=sin(a);
    const y=mix(1.026,5.309-.18*s*s+.094*s,v);
    const [x,,z]=chest(a,y),drop=1-v;
    const sag=2.76*s*s+1.91*s;
    const grain=.05*wave(21*drop+sag)+.057*wave(13*s-3*v+.66*sin(PI*v));
    const d=(.092+grain*ramp(drop,.034,.24)+.067*bell(drop-.023,.017)
      -.036*bell(drop-.061,.014))*(1-ramp(abs(a-PI),1.27,1.79)*1.37);
    return [x+d*s,y,z+d*cos(a),.263*bell(drop-.058,.013)];
  }
  patch(118,94,back);
  binding(u=>back(u,.985),.027,116);
  patch(118,6,(u,v)=>{
    const [x,y,z]=back(u,1),a=PI+3.58*(u-.5);
    return [x-.215*v*sin(a),y+.024*sin(v*PI),z-.215*v*cos(a)];
  });

  // A continuous folded under-robe, pulled obliquely over the left
  // shoulder. The folds gather as they pass beneath the raised elbow.
  function mantle(u,v){
    const x=-1.476+2.726*u;
    const rim=3.413+.479*x+.254*x*x+.051*sin(4.2*u)-.13*bell(x+1.25,.37);
    const y=mix(1.09,rim,v),drop=rim-y;
    const draw=drop-.427+.122*x-.159*x*x;
    const wrinkle=(.068*fold(-draw,.152)+.051*fold(-draw-.35+.13*x,.135)
      +.084*fold(y-2.341-.258*x-.142*x*x,.174)
      +.031*fold(y-1.82-.32*x,.119)+.009*wave(17*v+3*u))*ramp(drop,.104,.22);
    const thick=.145+wrinkle+.034*bell(drop-.053,.042)-.039*bell(drop-.143,.026)
      +.011*bell(drop-.189,.015)-.048*ramp(drop,.182,.218);
    const z=overChest(x,y)+thick+.032*cos(9*u+v*3)-.36*ramp(u,.89,1);
    const petals=bell(drop-.091,.039)*(.5+.5*cos(79*u+sin(240*u)));
    return [x,y,z+.009*petals,.24*petals+.29*bell(drop-.146,.017)];
  }
  patch(178,158,mantle);
  for(const v of [1,.943])binding(u=>mantle(u,v),v===1?.025:.014,156);
  patch(160,8,(u,t)=>{
    const [x,y,z]=mantle(u,1);
    return [x,y+.017*sin(t*PI),mix(z,overChest(x,y)-.019,t)];
  });

  // The outer stole drops vertically either side of the bare breast.
  // Roll the entire stole over the shoulders rather than ending at a seam.
  for(const s of [-1,1]){
    function stole(u,v){
      const over=max(0,v-.78)/.22,t=min(1,v/.78);
      const width=1.027+.18*cos(t*4.32)+.171*sin(t*PI);
      const inner=.849+.113*sin(t*4.56)-.231*bell(t-.19,.217)+.111*(s===-1?1:0);
      const h=5.445-.315*u-.131*u*u;
      const x=s*(inner+u*width+.104*sin(t*PI*2+u)*sin(t*PI)+.09*(1-t));
      const a=over*PI*.86;
      const y=1.023+(h-1.023)*t+.136*sin(a)-.343*(1-cos(a))
        -.164*(1-u)*ramp(t,.839,1)*(1-ramp(over,0,.443));
      const pinch=bell(t-.223,.18),gather=u-.376+.129*sin(t*5.6+s*.6)-.05*t;
      const ripple=.079*fold(gather,.131)+.048*fold(gather-.266+.076*sin(8*t),.102)
        +.041*pinch*fold(t-.83*u+.102,.083)
        +.031*bell(u-.079,.038)-.034*bell(u-.167,.03);
      const innerDepth=2.133+.135*bell(t-.36,.185)-.366*ramp(t,.714,1);
      const outerDepth=1.963+.194*bell(t-.278,.17)-.668*ramp(t,.614,1);
      const front=mix(innerDepth,outerDepth,u*u);
      // The loose edge rolls back into the arm. Bury the upper return
      // between the shoulder and the back panel, including both cords.
      const z=front-(.856+.396*(1-u))*(1-cos(a))+ripple+.045*sin(PI*t)
        -(.342+.183*sin(PI*t))*ramp(u,.788,1)-.077*ramp(t,.895,1)*u
        +(.526+.177*u)*ramp(over,.695,1);
      return [x,y,z,.24*bell(u-.164,.037)+.156*bell(u-.081,.044)*(.5+.5*sin(181*v))];
    }
    patch(68,128,stole,0,s<0);
    // Narrow gold selvedge, shadow in the deep fold immediately below it.
    binding(t=>stole(0,t),.037,147);
    binding(t=>stole(.117,t),.014,134);
    for(const edge of [0,1])patch(7,119,(u,v)=>{
      const [x,y,z]=stole(edge,v);
      return [x+.039*s*(edge?1:-1)*sin(PI*u),y,z-.53*u*(1-ramp(v,.743,.859)),.25*u];
    },0,edge===0?s>0:s<0);
    // Empty sleeve below the elbow. The fold at the inside of the elbow
    // is shorter and denser than the broad outside of the shoulder.
    const arm=[[1.024,2.09,.85,.24,.25],[1.283,2.161,.819,.695,1.053],
      [1.66,2.223,.768,.762,1.276],[2.25,2.181,.683,.662,1.219],
      [2.873,2.137,.522,.569,1.131],[3.739,1.968,.424,.584,1.137],
      [4.312,1.849,.426,.525,1.127],[4.872,1.578,.497,.526,1.029],
      [5.187,1.204,.555,.404,.78],[5.387,.946,.624,.201,.434],[5.424,.871,.643,.027,.054]];
    const raised=s<0;
    patch(138,144,(u,v)=>{
      const a=turn*u,h=1.024+4.4*v;
      const [cx,cz,w,d]=profile(arm,h),x=sin(a),z=cos(a);
      // Project folds over the outer sleeve from the shoulder to the
      // point of the elbow. The two wrists pull in different directions.
      const outer=ramp(s*x,-.33,.42),bend=bell(h-2.11,.793);
      const elbow=raised?2.081:1.908;
      const arc=Math.atan2(z,s*x);
      const draw=arc-.354-.392*(1-v)+.217*sin(v*5.38+.603*s);
      const fall=arc+.227+.315*cos(PI*v)+.182*bend+.071*s;
      const length=.097*fold(draw,.213)+.046*fold(draw-.419+.335*v,.119)*bell(v-.549,.185)
        +.116*fold(fall,.318)+.061*fold(fall+.29+.304*v,.168)*bell(h-3.24,.957)
        +.036*fold(arc+.423-.398*v,.138)*bell(v-.805,.212);
      const sag=h-elbow-.521*z-.437*z*z-.473*max(0,z)**2*(raised?1:.26);
      const packed=.102*fold(sag,.271)+.056*fold(sag+.393-.137*z,.152)
        +.075*fold(h-1.516+.217*z-.199*z*z,.149)
        +.045*fold(sag-.614+.14*z,.193)*bell(z+.117,.453);
      const groove=mix(.041*wave(7*a+3*v),length*ramp(sag,-.332,.645)+packed,outer)
        *ramp(v,.015,.124)*(1-ramp(v,.791,.968));
      return [s*(cx+.163*z*bend)+(w+groove)*x,h,cz+(d+groove)*z+.07*bell(h-3.8,.93)*s*x];
    },0,false,true);
    // Cuff rises to meet the exposed wrist. The returned mouth runs
    // beneath the hand, closing the gap even when seen in low profile.
    const start=new V(s*2.266,raised?1.753:2.202,.974);
    const end=raised?new V(-1.767,2.655,2.064+reach.raised):new V(1.463,1.559,2.087+reach.resting);
    const axis=end.clone().sub(start).normalize();
    const outward=raised?new V(.94,-.341,0).normalize():new V(0,1,.066).normalize();
    const forward=raised?new V(.16,.94,.31).normalize():new V(-.794,-.085,.602).normalize();
    const cuff=(u,v)=>{
      const a=u*turn,t=min(1,v/.87),lip=max(0,v-.87)/.13;
      const center=start.clone().lerp(end,t);
      center.x+=s*.168*sin(t*PI);center.z+=.17*sin(t*PI);center.y-=.094*sin(t*PI);
      const tangent=axis.clone().lerp(forward,ramp(t,.17,.96)).normalize();
      const side=tangent.clone().cross(outward).normalize();
      const up=side.clone().cross(tangent);
      const edge=1-t;
      const pull=t-.631+.201*cos(a)+.046*sin(a*2+s);
      const folds=.061*fold(pull,.111)+.048*fold(pull+.271-.054*sin(a),.134)
        +.028*fold(pull-.177,.055);
      const below=raised?max(0,-side.y*sin(a)-up.y*cos(a)):max(0,sin(a));
      const train=below**2*.196*sin(PI*t);
      const r=.428+.312*edge+folds*ramp(edge,.045,.231)+.016*wave(6*a+t*2)+train
        -.014*bell(edge-.124,.027)+.023*bell(edge-.054,.03);
      const size=mix(r,.201,lip)*(.572+.428*ramp(t,0,.309));
      center.addScaledVector(up,cos(a)*size*(raised?1.14:.873))
        .addScaledVector(side,sin(a)*size*(raised?.973:1.073))
        .addScaledVector(tangent,.035*sin(lip*PI)-.091*lip);
      return [...center.toArray(),.33*bell(edge-.126,.027)+.268*lip];
    };
    patch(96,108,cuff,0,false,true);
    binding(t=>cuff(t,.864),.022,116);
  }

  // Trace the two tucked shins from the lap round the kneecaps and
  // back under the seated pelvis. Each station gives the footprint XZ,
  // the bearing line XZ just above it, and the height of that line.
  // The shin rises across the thigh. The back of the thigh slopes down
  // and in, leaving a hollow behind the bend and a flat, loaded base.
  const lap=[
    [0,0,3.045,0,2.357,1.298],
    [1,1.022,3.017,.897,2.248,1.291],
    [2,1.974,2.964,1.758,2.133,1.352],
    [3,2.78,2.836,2.574,1.986,1.42],
    [4,3.414,2.597,3.055,1.896,1.507],
    [4.78,3.792,2.199,3.256,1.824,1.547],
    [5.53,3.902,1.783,3.277,1.572,1.518],
    [6.19,3.76,1.292,3.079,1.293,1.414],
    [7,3.415,.633,2.743,.886,1.293],
    [8,3.086,-.277,2.409,.438,1.263],
    [9,2.533,-.785,1.925,.092,1.297],
    [10,1.803,-.964,1.391,-.289,1.361],
    [11,1.024,-1.112,.74,-.449,1.423],
    [12,0,-1.146,0,-.461,1.452]
  ];
  // Relative elevation, distance inward from the hem to the bearing
  // line, and return under the sleeve. The bottom course meets the seat
  // on a broad patch, keeping the low edge off the rolled lotus leaves.
  const section=[
    [0,-.046,.527,0],[.046,-.012,.139,0],[.105,.044,.055,0],
    [.166,.126,.031,0],[.274,.246,.062,0],[.427,.424,.028,0],
    [.62,.657,.051,0],[.733,.805,.196,0],[.819,.934,.508,0],
    [.897,.998,.946,0],[.961,.959,1,.334],[1,.74,1,1]
  ];
  function edgeLine(l,s){
    return .193+.052*(l-1.38)+.107*sin(1.191*l-1.49)+s*.058*sin(l*.82)
      +.119*ramp(l,2.697,3.912)-.608*ramp(l,3.789,5.625);
  }
  function foldedLeg(u,v){
    const s=u<=.5?1:-1,l=(s===1?u:1-u)*24;
    const [x,z,kx,kz,h]=profile(lap,l),[rise,inset,inside]=profile(section,v);
    const knee=bell(l-4.882,1.038),shin=ramp(l,.57,1.85)*(1-ramp(l,4.18,5.63));
    const thigh=ramp(l,4.81,6.37)*(1-ramp(l,9.013,11.337));
    const asymmetric=s*ramp(l,.121,2.33)*(1-ramp(l,9,11.89));
    const height=h+asymmetric*(.043*shin-.029*knee+.036*thigh);
    const under=bell(v-.372,.171),press=bell(v-.876,.088);
    const y=rise*height-.038*press*bell(l-2.71,.75);
    const edge=y-edgeLine(l,s);
    // Taut bands spring from the ankle toward the crown of the knee.
    // A second leaf comes over the top and dies under the forearm.
    const drape=.458+.167*l-.127*sin(l*1.297)+s*(.183-.081*l);
    const line=y-drape+.149*ramp(l,3.223,5.287);
    const tucked=ramp(l,.92,1.775)*(1-ramp(l,3.669+s*.391,4.982+s*.159));
    const doubleBack=line+.239+.054*sin(2.48*l+s*.42);
    const tuck=tucked*(.087*fold(line,.185)+.029*fold(line-.227,.092)*bell(l-2.35,.78)
      -.018*bell(line+.206,.211)+.053*fold(doubleBack,.111)*bell(l-3.197,.881))
      +shin*(.066*fold(edge,.107)+.043*fold(edge-.174+.068*cos(2*l),.084)*bell(l-2.221,1.021));
    // The cloth changes direction at the knee. Draw a diagonal hollow
    // back to the elbow, then let short compression folds settle on the seat.
    const bend=y-1.299+.328*(l-5.586)+.113*sin(1.38*l+.417*s);
    const trail=y-.374-.163*(l-7.345)**2-.083*s;
    const crease=thigh*(.119*fold(bend,.209)*bell(l-6.525,1.236)
      +.067*fold(bend+.359,.139)*bell(l-6.974,.81)
      +.092*fold(trail,.196)*bell(l-8.291,1.073)
      -.109*under*bell(l-7.016,.693));
    const base=y-.171-.088*sin(l*1.53+s*.223)-.032*sin(l*3.23);
    const pile=(.058*fold(base,.089)+.047*fold(base-.189,.113)*bell(l-7.273,1.693))
      *ramp(l,1,3.14)*(1-ramp(l,9.17,10.83));
    const pull=bell(l-5.482,.83)*.049*fold(y-.399-.261*(l-5.15),.181);
    const relief=(tuck+crease+pile+pull)*ramp(v,.052,.177)*(1-ramp(v,.866,.99));
    const nx=x-kx,nz=z-kz,len=sqrt(nx*nx+nz*nz);
    const roll=inset-relief/len;
    const pooled=bell(v-.127,.119)*bell(l-8,.996);
    const X=mix(x,kx,roll)+.047*asymmetric*knee+.142*pooled;
    const Z=mix(z,kz,roll)+asymmetric*(.048*knee-.029*shin)+.076*under*knee;
    // At the top the folds affect the elevation, especially where they
    // gather against the sleeves. The return ends inside the torso.
    const top=press*(.068*fold(l-2.823+2.713*(v-.9)+.21*s,.282)*shin
      -.072*bell(l-6.82,.358)+.044*bell(l-6.323,.234))*ramp(v,.53,.8);
    const cut=shin*(.277*bell(edge+.072,.036)+.176*bell(line+.106,.042))
      +.23*thigh*bell(bend+.132,.064);
    return [s*mix(X,.394*kx,inside),y+top,mix(Z,.548+.427*kz,inside),cut];
  }
  patch(316,143,foldedLeg,0,false,true);
  // A single folded border ducks under the bent knee. Both ends tuck
  // inside the cloth. No continuous piping along the outside of the thigh.
  for(const s of [-1,1])binding(t=>{
    const l=mix(.883,5.831,t),u=s>0?l/24:1-l/24;
    const aim=edgeLine(l,s)+.021;
    let lo=0,hi=.753;
    for(let j=0;j<12;j++){
      const m=(lo+hi)/2;
      if(foldedLeg(u,m)[1]<aim)lo=m;
      else hi=m;
    }
    const [x,y,z]=foldedLeg(u,(lo+hi)/2);
    return [x,y,z-.064*(1-ramp(t,0,.117))];
  },.017,123);
  // The end of the robe passes over the lap and fans onto the seat. Use
  // the same profile for folded edges, so the hem follows every ridge.
  const trail=[[0,.008,1.857],[.027,.027,2.553],[.05,.072,2.871],[.164,.219,3.088],[.43,.663,3.252],
    [.663,1.129,3.091],[.832,1.317,2.779],[1,1.393,1.701]];
  function fan(u,t){
    const a=u*2-1,spread=1.683-.889*t;
    const [h,d]=profile(trail,t),r=turn*(3.882*u+.21*sin(3.47*u+t*2)+.104*t);
    // The centre falls away from the weight of the palm. Allow each
    // pleat to open independently as the cloth comes to rest.
    const opening=u+.113*t+.067*sin(t*3.839+u*4.12);
    const flutes=.121*fold(opening-.312,.078)+.087*fold(opening-.178,.052)
      +.133*fold(.591-opening,.093)+.086*fold(.839-opening,.064)
      +.037*fold(.953-opening,.041);
    const pleat=mix(flutes,.066*wave(r)+.026*sin(r*.541+1.568*t),ramp(t,.559,.802));
    const x=spread*a-.133+.261*t+.238*sin(3*t)-.222*(1-t)**2+.05*a*sin(9*t)*bell(t-.274,.211);
    const roll=.028*bell(t-.115,.023)-.033*bell(t-.149,.019);
    const z=d+pleat*(1-ramp(t,.708,1))+roll-.076*a*a-.165*a*a*(1-ramp(t,.126,.47));
    const lap=h+.081*a*a+pleat*(.31+.29*ramp(t,.581,1))+.042*sin(u*5.71)*bell(t-.247,.245);
    return [x,lap-.065*bell(x-1.141,.216)*bell(t-.861,.091),
      z,.281*bell(t-.149,.019)];
  }
  patch(164,106,fan);
  for(const t of [.071,.129])binding(u=>fan(u,t),.019,115);
  for(const u of [0,1]){
    binding(t=>fan(u,t),.026,110);
    patch(14,81,(v,t)=>{
      const [x,y,z]=fan(u,t);
      const round=sin(PI*v*.5);
      return [x+(u?1:-1)*(.066*sin(PI*v)-.179*v*v),y-.086*v,z-.576*round,.12*v];
    },0,u===0);
  }
}
