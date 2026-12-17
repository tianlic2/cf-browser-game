// Treasury figure. The brush, ray proxy and reflection all follow the
// seated figure in the same local frame, looking down the central stair.
import * as T from 'three';
import {makeGLTFLoader} from './gltf.js';
import {indexTransportMesh} from './transport_geometry_index.js';

const {sin,cos,PI,abs,pow,exp}=Math;
const turn=2*PI, axis=2, floor=-15.12, seat=23.52, back=24.05, seatHeight=2.12;
const brass=['gold',0xd9985f], shadow=['bronze',0x80543e], gilt=['gold',0xffedba];
const vermilion=['red',0xc87952], peacock=['teal',0x49bca2], jade=['teal',0x739f90];
const basalt=['stone',0x68646d], limestone=['stone',0xffeacf], ember=['lamp',0xffac46];
const sides=[-1,1];

export async function loadPalaceCarving(){
  const path=new URL('../assets/lingyin/hall-preview/ruins-palace.glb',import.meta.url);
  const file=await makeGLTFLoader().loadAsync(path.href);
  return ['Near','Middle','Far'].map(key=>file.scene.getObjectByName(key).geometry);
}

function fixed(k,x,y,z,w,h,d){
  const b=k.hit(axis+x,floor+y,z,w,h,d);
  b.walkable=false;
  return b;
}

// A curved patch with continuous normals along the flutes. Reuse its
// tessellation for every leaf in a tier before merging into the batches.
function leaves(k,n,rows,cols,position,material){
  const patch=new T.BufferGeometry(),p=new T.Float32BufferAttribute(new Float32Array((rows+1)*(cols+1)*3),3);
  const indices=[];
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const a=j*(cols+1)+i,b=a+cols+1;
    indices.push(a,a+1,b,b,a+1,b+1);
  }
  patch.setAttribute('position',p);patch.setIndex(indices);
  for(let h=0;h<n;h++){
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++)
      p.setXYZ(j*(cols+1)+i,...position(h,i*2/cols-1,j/rows));
    patch.computeVertexNormals();
    k.add(patch,material(h));
  }
  patch.dispose();
}

// Chamfered stone plinth, a recessed lacquer waist, and two rows of
// overlapping lotus petals. The collision uses the same arrises as the foot.
function plinth(k){
  const width=4.65,depth=2.37,cut=.797;
  const b=fixed(k,0,seatHeight/2,seat,width*2,seatHeight,depth*2);
  b.planes=[[0,-1,0,-floor],[0,1,0,floor+seatHeight]];
  for(const dx of sides)for(const dz of sides){
    const a=dx*Math.SQRT1_2,c=dz*Math.SQRT1_2;
    b.planes.push([a,0,c,axis*a+seat*c+(width+depth-cut)*Math.SQRT1_2]);
  }
  const course=(y,r)=>{
    const w=width-r,d=depth-r,c=cut-.5858*r;
    return [[w-c,d],[-w+c,d],[-w,d-c],[-w,c-d],[c-w,-d],[w-c,-d],[w,c-d],[w,d-c]]
      .map(([x,z])=>[axis+x,floor+y*seatHeight/1.54,seat+z]);
  };
  let prev;
  const antique=['gold',0x978568],copper=['gold',0xc4ae8b],burnished=['gold',0xffe5b5];
  for(const [y,r,m] of [[0,.041],[.053,0,basalt],[.204,0,'stone'],[.238,.027,limestone],
    [.25,.084,'stone'],[.29,.117,basalt],[.323,.116,'bronze'],[.349,.151,copper],
    [.37,.221,shadow],[.412,.277,'bronze'],[.547,.39,shadow],[.813,.397,'bronze'],
    [1.204,.373,shadow],[1.455,.294,'bronze'],[1.521,.323,shadow],
    [1.54,.345,antique]]){
    const ring=course(y,r);
    if(prev)for(let i=0;i<8;i++){
      const j=(i+1)%8;
      k.face([prev[i],prev[j],ring[j],ring[i]],m);
    }
    prev=ring;
  }
  // Inset cap with a dark contact under the fabric, visible from above.
  for(let i=0;i<8;i++){
    const point=(j,r)=>[axis+(prev[j][0]-axis)*r,prev[j][1],seat+(prev[j][2]-seat)*r];
    for(const [a,c,m] of [[1,.928,'bronze'],[.928,.85,shadow],[.85,0,['red',0x50281b]]])
      k.face([point(i,a),point((i+1)%8,a),point((i+1)%8,c),point(i,c)],m);
  }
  // Sample the chamfered course by arc length so the leaves maintain
  // their width on the short returns and on the long front.
  const ring=course(0,.27),dist=[0];
  for(let i=0;i<8;i++){
    const p=ring[i],q=ring[(i+1)%8];
    dist.push(dist[i]+Math.hypot(q[0]-p[0],q[2]-p[2]));
  }
  function edge(t,h,lift){
    const r=(t-Math.floor(t))*dist[8];
    let i=0;
    while(i<7&&dist[i+1]<r)i++;
    const p=ring[i],q=ring[(i+1)%8],len=dist[i+1]-dist[i];
    const x=(q[0]-p[0])/len,z=(q[2]-p[2])/len;
    return [p[0]+x*(r-dist[i])+z*lift,floor+h*seatHeight/1.54,p[2]+z*(r-dist[i])-x*lift];
  }
  // Stagger the upper and lower corollas. Each petal has a deep central
  // fold, a turned outer edge, and a narrow, brighter chased rib.
  const count=28;
  for(const upper of [true,false]){
    function petal(i,u,t,lip=0){
      const swell=sin(PI*t),fold=exp(-52*u*u),rim=exp(-125*(abs(u)-.79)**2);
      const d=(upper?.627:.597)*pow(.014+swell,.58)*(.8+.386*t);
      const lift=upper?-.102+.333*t-.16*t**6:-.058+.206*t;
      const depth=lift+swell*(.13+.049*fold+.05*rim-.255*u*u)-.13*t**7;
      const h=(upper?.845:.341)+(upper?.621:.708)*t-.099*swell*u*u;
      return edge((i+(upper?.5:0)+u*d)/count,h,depth+lip);
    }
    leaves(k,count,8,10,petal,i=>upper?(i%3?copper:antique):antique);
    leaves(k,count,7,2,(i,u,t)=>petal(i,.05*u,t,.009*(1-u*u)),()=>burnished);
    // The fine curling edge catches the flame only on the rolled arris.
    for(const side of sides)leaves(k,count,6,2,(i,u,t)=>
      petal(i,side*(.80+.046*u),.19+.8*t,.009*(1-u*u)),()=>burnished);
  }
  // Smaller leaves bridge the seam below the knees and cast a lip over
  // the two deep courses. The tips alternate with the main corolla.
  for(const [h,r,mat] of [[1.478,.17,shadow],[1.512,.074,antique],
    [1.528,.106,burnished],[1.54,.345,antique]]){
    const ring=course(h,r);
    for(let j=0;j<8;j++){
      const q=(j+1)%8;
      k.face([prev[j],prev[q],ring[q],ring[j]],mat);
    }
    prev=ring;
  }
  function crown(i,u,t,lip=0){
    const arc=sin(PI*t),w=.543*pow(.001+arc,.68)*(1.31-.59*t);
    const depth=.08+.161*t+.089*arc+.029*exp(-29*u*u)-.143*arc*u*u;
    return edge((i+w*u)/count,1.16+.364*t-.035*u*u*arc,depth+lip);
  }
  leaves(k,count,8,8,crown,i=>i%2?copper:antique);
  for(const side of sides)leaves(k,count,7,2,(i,u,t)=>
    crown(i,side*(.742+.057*u),.106+.87*t,.009*(1-u*u)),()=>burnished);
}

// The backing carries the wheel on its reverse. A second, pierced canopy
// springs from the shoulder of the plate, well clear of the side aisles.
function mandorla(kit){
  // Move the whole casting, including the rear wheel, as one piece.
  // Keep the two support feet inside the flat course of the lotus.
  const setback=1.47;
  const shift=([x,y,z])=>[x,y,z+setback];
  const k={
    face:(points,m)=>kit.face(points.map(shift),m),
    pipe:(a,b,...args)=>kit.pipe(shift(a),shift(b),...args),
    ring:(x,y,z,...args)=>kit.ring(x,y,z+setback,...args)
  };
  const center=5.83,head=8.94;
  const ground=['bronze',0xcab899],oldGold=['gold',0xb5ac8e],edgeGold=['gold',0xe7dfba];
  const recess=['bronze',0xb89b7f],rim=['gold',0xfff8df];
  const pt=(a,y,w,h,z)=>[axis+sin(a)*w,floor+y+cos(a)*h,z];
  function frame(y,n,rows){
    for(let j=1;j<rows.length;j++){
      const [w,h,z,m]=rows[j],[a,b,c]=rows[j-1];
      for(let i=0;i<n;i++){
        const t=turn*i/n,u=turn*(i+1)/n;
        k.face([pt(t,y,w,h,z),pt(u,y,w,h,z),pt(u,y,a,b,c),pt(t,y,a,b,c)],m);
      }
    }
  }
  frame(center,72,[
    [0,0,24.088],[3.185,4.014,24.088,ground],[3.215,4.044,24.068,oldGold],
    [3.25,4.08,24.053,edgeGold],[3.286,4.117,24.109,shadow],
    [3.447,4.277,24.116,recess],[3.499,4.331,24.07,edgeGold],
    [3.55,4.38,24.163,oldGold],[3.55,4.38,24.375,'bronze'],
    [3.459,4.28,24.39,edgeGold],[0,0,24.39,'red']
  ]);
  // Raised ridges on the fine leafwork. Main stems have a closed diamond
  // section so the pierced silhouette reads from the side and the back.
  function chase(n,point,mat,returnMat=oldGold,solid=false){
    let prev;
    for(let i=0;i<=n;i++){
      const [x,y,z,r]=point(i/n);
      const [a,b]=point(Math.max(i-.01,0)/n),[c,d]=point(Math.min(n,i+.01)/n);
      const radius=Math.max(.002,r),s=radius/Math.max(.00001,Math.hypot(c-a,d-b));
      const dx=(b-d)*s,dy=(c-a)*s;
      const next=[[x-dx,y-dy,z],[x,y,z-radius*.73],[x+dx,y+dy,z],[x,y,z+radius*.82]];
      if(prev)for(let j=0;j<(solid?4:2);j++){
        const q=(j+1)%4;
        k.face([prev[j],next[j],next[q],prev[q]],j===0?mat:j===1?returnMat:recess);
      }
      prev=next;
    }
  }
  // Two ogee arches meet beneath the crest. The hollow at either
  // shoulder cradles a larger flame. Below, the ends sit in the plinth.
  function arch(a,t,z,r){
    const crown=.494*exp(-10*sin(a)**2)*(1+cos(a))*.5;
    const hollow=.354*exp(-(((abs(a)-.674)/.106)**2));
    const p=pt(a,center,3.483+t*(1.877-hollow),4.312+t*(.812-hollow),z);
    p[1]+=crown*t;
    return [...p,r];
  }
  // Votive images cast into the two widest bays. Their recessed waists
  // and splayed lotus seats read even when the relief is a few pixels high.
  function votive([x,y]){
    let prev;
    for(const [h,w,d,m] of [[-.39,.027,.047],[-.32,.27,.065,recess],[-.266,.416,.112,edgeGold],
      [-.225,.409,.131,oldGold],[-.192,.322,.152,rim],[-.105,.266,.096,edgeGold],
      [.131,.224,.088,oldGold],[.206,.114,.077,edgeGold],[.221,.093,.086,recess],
      [.277,.11,.107,edgeGold],[.361,.103,.098,edgeGold],[.415,.083,.072,recess],
      [.462,.021,.023,oldGold],[.478,.001,.002,edgeGold]]){
      const row=Array.from({length:12},(_,j)=>[x+w*sin(j*PI/6),y+h,24.094-d*cos(j*PI/6)]);
      if(prev)for(let j=0;j<12;j++)k.face([prev[j],row[j],row[(j+1)%12],prev[(j+1)%12]],m);
      prev=row;
    }
    k.ring(x,y+.293,24.148,.202,.022,edgeGold,'z',14);
    for(const s of sides)chase(7,t=>[x+s*(.18+.109*sin(PI*t)-.15*t*t),
      y+.13-.257*sin(PI*t*.56),24.046-.097*t,.045+.027*sin(PI*t)],rim,oldGold);
    for(let j=-3;j<=3;j++){
      const p=(u,t,z)=>[x+(j+u)*.106,y-.371+.119*t+.0055*j*j,z];
      k.face([p(-.53,1,24.063),p(0,.83,23.911),p(0,0,24.073)],edgeGold);
      k.face([p(.53,1,24.063),p(0,.83,23.911),p(0,0,24.073)],oldGold);
    }
  }
  for(const side of sides){
    for(const [v,z,r,m] of [[.967,24.23,.082,recess],[1.007,24.173,.046,rim],
      [.906,24.145,.029,edgeGold],[.083,24.149,.042,edgeGold]]){
      chase(75,t=>arch(t*side*2.395,v,z,r),m,oldGold,true);
    }
    chase(9,t=>arch(side*(2.395+.008*sin(t*PI)),t,24.209,.112-.046*t),edgeGold,recess,true);
    chase(7,t=>[axis+side*(3.632-.462*t),floor+2.081-.586*t,24.202,.092+.054*t],oldGold,recess,true);
    // The vines cross alternately in front and behind. Half-turns carry
    // a tendril or lotus flower, the outer turns branch into the rim.
    const start=.331,span=.292;
    for(const phase of sides)chase(116,t=>{
      const a=start+7*span*t,w=7*PI*t;
      return arch(a*side,.492+phase*.429*cos(w),24.197+.067*phase*sin(w),.039+.011*cos(2*w));
    },phase===side?edgeGold:oldGold,recess,true);
    for(let i=0;i<=7;i++){
      const a=start+i*span;
      const at=(u,v,z,r)=>arch(side*(a+u*span),v,z,r);
      for(const sign of sides){
        chase(21,t=>{
          const b=turn*t*1.24,r=.348-.31*t;
          return at(sign*(.031+r*sin(b)),.51+sign*r*1.18*cos(b),24.139+.043*sin(b),.035-.021*t);
        },edgeGold,recess);
        for(const s of sides)chase(5,t=>at(sign*(.027+.323*t),.493+sign*(.428-.195*t+s*.068*sin(t*PI)),
          24.136-.061*sin(PI*t),.051*sin(t*PI)),s>0?oldGold:edgeGold,recess);
        if(i===7)continue;
        // A smaller spray springs from each crossing to brace the two
        // rim wires. The lobes sit forward of the wire they wrap around.
        chase(15,t=>{
          const bend=turn*t*1.218,r=.193-.174*t;
          return at(.5+sign*r*sin(bend),.494+sign*(.277+r*cos(bend)),24.107+.033*cos(bend),.029-.011*t);
        },edgeGold,oldGold);
        for(const h of sides)chase(5,t=>at(.5+h*(.096*t+.047*sin(t*PI)),
          .49+sign*(.023+.235*t),24.109-.066*sin(PI*t),.037*sin(t*PI)),rim,oldGold);
      }
      if(i===4)votive(at(0,.492,0));
      else if(i%2===0||i===5){
        const [x,y]=at(0,.492,0);
        const count=i===5?11:8,size=i===5?.365:.291;
        for(let j=0;j<count;j++){
          const v=j*turn/count;
          const p=(a,r,z)=>[x+size*r*sin(a),y+size*r*cos(a),z];
          const bud=p(v,.094,24.109),rib=p(v,.635,24.038),tip=p(v,1,24.135);
          for(const h of sides){
            const l=p(v+h*2.88/count,.72,24.095);
            k.face([bud,l,rib],h>0?edgeGold:recess);
            k.face([l,tip,rib],h>0?rim:oldGold);
          }
        }
        k.pipe([x,y,24.23],[x,y,24.001],.099,oldGold,7,.054);
      }
    }
    // Carved lozenges in the narrow lip between the shoulder and the
    // tendrils. Each facet folds inward at its seat in the casting.
    for(let i=0;i<36;i++){
      const a=(i+.5)*2.37/36;
      const point=(u,h,z)=>arch(side*(a+.032*u),h,z).slice(0,3);
      const ridge=point(0,-.058,24.016);
      for(const s of sides){
        const tip=point(s,-.052,24.085);
        k.face([point(0,-.124,24.089),ridge,tip],s>0?edgeGold:oldGold);
        k.face([tip,ridge,point(0,.008,24.102)],s>0?recess:edgeGold);
      }
    }
    // A finer vine lies on the copper shoulder. The stems curl back
    // under the head halo and disappear behind the folded sleeves.
    const shoulder=(a,d,z,r)=>[...pt(side*a,center,3.221-d,4.047-d,z),r];
    chase(46,t=>shoulder(.463+1.389*t,.472,24.046,.031),oldGold,recess);
    for(let i=0;i<7;i++){
      const a=.578+i*.198;
      chase(21,t=>{
        const b=turn*1.259*t,r=.242-.219*t;
        return shoulder(a+.471*r*sin(b),.235-r*cos(b),24.021+.019*sin(b),.026-.009*t);
      },edgeGold,oldGold);
      for(const h of sides)chase(6,t=>shoulder(a-.094+.048*t+.024*h*sin(PI*t),
        .36-.264*t,24.032-.057*sin(PI*t),.033*sin(PI*t)),h>0?oldGold:edgeGold,recess);
    }
    // The tips turn skywards as they wrap around the sides. A broader
    // billowing tongue carries two smaller flames at each shoulder.
    for(let i=0;i<18;i++){
      const a=.089+i*.124,large=i===5;
      const rise=Math.max(0,-cos(a));
      const span=large?1.164:.637+.209*sin(a)+.135*cos(i*2.26);
      const lean=.091+1.116*sin(a)+1.542*rise+.067*sin(4*a);
      const move=(u,h,z,r)=>arch((a+u*.124)*side,1+h*span/(1.21+.748*sin(a)+.254*rise),z,r);
      for(const s of sides)chase(14,t=>{
        const arc=sin(PI*t),blaze=sin(PI*t*(1.4-.4*t));
        const spine=.158-lean*t+.139*sin(turn*t-.1)+.051*sin(turn*2*t);
        const mouth=(large?.44:.29)*blaze*(1.39-1.06*t);
        const w=(.034+.075*blaze+.022*arc)*(1-.84*t);
        return move(spine+s*mouth,t,24.236-.058*arc+.014*s,w);
      },side===s?edgeGold:oldGold,recess,true);
      chase(8,t=>move(.337-.46*lean*t+.162*sin(PI*t),.013+.605*t,
        24.172-.075*sin(PI*t),.057*(1-t*t)),edgeGold);
      chase(10,t=>{
        const q=turn*t*.891,r=.245-.211*t;
        return move(-.103-.211*lean+r*sin(q),.192-r*.702*cos(q),24.103+.042*sin(q),.043-.03*t);
      },oldGold,recess);
    }
    chase(14,t=>[axis+side*(.464*sin(PI*t)*(1.2-.64*t)+.123*sin(turn*t)),
      floor+11.41+.839*t,24.14-.066*sin(PI*t),.065*(1-t**3)],rim,oldGold,true);
    chase(23,t=>{
      const a=turn*t*1.23,r=.362-.309*t;
      return [axis+side*(.424+r*sin(a)),floor+11.314+.61*r*cos(a),24.093,.031-.012*t];
    },edgeGold,oldGold);
  }
  // A close-set circular nimbus in front of the shoulder plate. Filigree
  // follows two opposing waves, with a bud opening in each almond.
  const halo=[
    [0,24.02],[1.355,24.02,ground],[1.389,23.983,recess],[1.421,23.941,edgeGold],
    [1.468,23.998,oldGold],[1.889,23.998,recess],[1.941,23.93,edgeGold],
    [1.985,23.96,oldGold],[2.014,24.013,edgeGold],[2.014,24.128,'bronze'],[0,24.128,shadow]
  ];
  frame(head,64,halo.map(([r,z,m])=>[r,r,z,m]));
  const nimbus=(a,r,z,w)=>[...pt(a,head,r,r,z),w];
  for(const s of sides)chase(168,t=>nimbus(turn*t,1.68+s*.197*cos(turn*t*12),
    23.947+s*.027*sin(turn*t*12),.024),s>0?rim:edgeGold,oldGold);
  for(let i=0;i<24;i++){
    const a=turn*i/24;
    for(const s of sides){
      chase(6,t=>nimbus(a+s*.064*sin(PI*t),1.52+.304*t,
        23.947-.051*sin(PI*t),.038*sin(PI*t)),s>0?oldGold:edgeGold,recess);
      chase(8,t=>nimbus(a+.131+s*.048*sin(PI*t),1.983+.157*t,
        24.003-.047*sin(PI*t),.031*(1-t*t)),edgeGold,recess);
    }
    k.pipe(pt(a,head,1.675,1.675,23.99),pt(a,head,1.675,1.675,23.873),.058,edgeGold,6,.034);
  }
  // A wheel and eight broad spokes face the ambulatory at the back.
  frame(center,48,[[0,0,24.62],[.36,.36,24.55,'gold'],[.643,.643,24.566,peacock],
    [.71,.71,24.62,gilt],[.784,.784,24.557,brass],[.815,.815,24.37,'bronze']]);
  frame(center,64,[[2.45,2.45,24.37],[2.45,2.45,24.55,shadow],[2.49,2.49,24.58,gilt],
    [2.79,2.79,24.56,'teal'],[2.86,2.86,24.61,'gold'],[2.913,2.913,24.37,'bronze']]);
  for(let i=0;i<8;i++){
    const a=i*turn/8,p=r=>pt(a,center,r,r,24.464);
    k.pipe(p(.69),p(1.14),.18,brass,8,.066);
    k.pipe(p(1.14),p(2.286),.071,'gold',8,.117);
    k.pipe(p(2.286),p(2.518),.109,brass,8,.203);
    k.pipe(p(2.518),p(2.776),.213,'gold',8,.024);
  }
  // Two mortises carry the screen past the lower edge of the ellipse.
  for(const s of sides){
    const x=axis+s*1.927,socket=seat+1.825;
    kit.box(x,floor+3.26,socket,.33,3.46,.405,'red');
    for(const y of [1.72,2.337,4.79])kit.box(x,floor+y,socket,.407,.168,.49,'bronze');
    kit.beam([x+s*.858,floor+2.015,socket],[x,floor+3.251,24.19+setback],.194,.191,'wood');
  }
  fixed(kit,0,5.86,24.228+setback,7.06,6.31,.473);
  fixed(kit,0,9.687,24.061+setback,4.5,2.296,.472);
}

function offerings(k){
  // Turned bronze parts share a radial profile, including the inner
  // walls of the oil dishes. Recesses keep a narrow soot-dark reveal.
  const turned=(x,z,n,profile)=>{
    const at=(a,y,r)=>[axis+x+r*sin(a),floor+y,z+r*cos(a)];
    for(let i=0;i<n;i++){
      const a=i*turn/n,b=(i+1)*turn/n;
      for(let j=1;j<profile.length;j++){
        const [v,s]=profile[j-1],[y,r,m]=profile[j];
        k.face([at(a,v,s),at(b,v,s),at(b,y,r),at(a,y,r)],m);
      }
    }
  };
  for(const s of sides){
    const x=3.61*s,z=20.565;
    fixed(k,x,.874,z,.742,1.748,.742);
    turned(x,z,16,[[0,.37],[.09,.379,basalt],[.137,.33,limestone],[.15,.265,shadow],
      [.204,.259,brass],[.29,.204,'bronze'],[.354,.111,'gold'],[.447,.121,gilt],
      [.813,.088,'bronze'],[.912,.165,'gold'],[1.049,.177,brass],[1.164,.093,shadow],
      [1.364,.092,'bronze'],[1.502,.199,'gold'],[1.579,.381,'bronze'],[1.678,.414,gilt],
      [1.712,.376,brass],[1.65,.33,shadow],[1.65,0,'bronze']]);
    for(let i=0;i<7;i++){
      const a=i*turn/7,px=axis+x+.229*sin(a),pz=z+.229*cos(a);
      const h=.115+.104*(.5+.5*cos(a*3));
      k.pipe([px, floor+1.636,pz],[px,floor+1.709,pz],.017,shadow,6);
      k.pipe([px,floor+1.688,pz],[px,floor+1.749,pz],.023,'lamp',7,.043);
      k.pipe([px,floor+1.749,pz],[px+.029,floor+1.749+h,pz+.016],.043,ember,7,.001);
    }
  }
  const z=20.474;
  fixed(k,0,.531,z,1.207,1.062,1.207);
  turned(0,z,24,[[0,.503],[.037,.566,basalt],[.17,.566,'stone'],[.201,.529,limestone],
    [.201,.385,basalt],[.276,.415,brass],[.322,.343,'bronze'],[.401,.298,shadow],
    [.483,.365,'bronze'],[.565,.552,brass],[.681,.596,'bronze'],[.758,.61,peacock],
    [.806,.61,gilt],[.905,.56,'bronze'],[.961,.471,brass],[1.027,.48,shadow],
    [1.055,.55,'gold'],[1.124,.542,brass],[1.117,.479,'gold'],[1.05,.459,shadow],
    [1.093,0,['stone',0x948a7b]]]);
  for(const s of sides){
    const x=axis+s*.587;
    k.ring(x,floor+1.08,z,.178,.035,'bronze','z',18);
    k.ring(x+s*.143,floor+1.079,z,.078,.024,'gold','z',12);
  }
  for(let j=-4;j<=4;j++){
    const x=axis+j*.076,h=1.311+.281*cos(j*2.4)**2;
    const p=t=>[x+.061*j*t*t,floor+1.026+(h-1.026)*t,z+.089*sin(j*6.8)];
    k.pipe(p(0),p(.95),.009,'red',5);k.pipe(p(.95),p(1),.009,ember,5);
  }
}

// The gilt reflects the sanctuary's soft overhead aperture and two rows
// of votive lamps. The outdoor cubemap is occluded by the vault above.
function treasureFinish(leaf,uniforms){
  const m=new T.MeshStandardMaterial({name:'ruins-burnished-icon',metalness:.77,roughness:.414});
  m.side=T.DoubleSide;
  m.customProgramCacheKey=()=> 'ruins-palace-icon-3';
  m.onBeforeCompile=s=>{
    s.uniforms.giltLeaf={value:leaf};
    s.uniforms.roomMap=uniforms.roomMap;
    s.uniforms.metalGain=uniforms.metalGain;
    const vary='varying vec3 bronzePoint; varying vec4 bronzeFinish;\n';
    s.vertexShader=vary+'attribute vec4 _finish;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nbronzePoint=position;bronzeFinish=_finish;');
    s.fragmentShader=vary+'uniform sampler2D giltLeaf; uniform samplerCube roomMap; uniform float metalGain;\n'+s.fragmentShader
    .replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec3 N=inverseTransformDirection(normal,viewMatrix);
      vec3 w=pow(abs(N),vec3(4.)); w/=max(.001,dot(w,vec3(1.)));
      vec3 p=bronzePoint*1.52;
      vec3 leaf=texture2D(giltLeaf,p.zy).rgb*w.x+texture2D(giltLeaf,p.xz).rgb*w.y+
                texture2D(giltLeaf,p.xy).rgb*w.z;
      vec3 patina=texture2D(giltLeaf,p.xy*.206+p.z*vec2(.056,.163)).rgb;
      float code=bronzeFinish.a*255./64.;
      float zone=floor(code+.001);
      float cut=clamp((code-zone)*1.016,0.,1.);
      float skin=1.-step(.5,abs(zone-1.)),curls=1.-step(.5,abs(zone-2.));
      float jewel=step(2.5,zone);
      float occlusion=bronzeFinish.r;
      float channel=max(0.,bronzeFinish.b-.5);
      float grain=leaf.r-.5;
      float lost=smoothstep(.372,.654,.57*leaf.b+.54*patina.b+.41*channel
                   +.168*(1.-occlusion)-.078*skin);
      vec3 gold=mix(vec3(.82,.503,.191),vec3(.91,.619,.27),skin);
      gold=mix(gold,vec3(.177,.081,.032),lost);
      gold=mix(gold,vec3(.157,.119,.071),curls);
      gold=mix(gold,vec3(.855,.718,.386),jewel);
      // Chased foliate band below the turned-down hem of the robe.
      // Work in local metres to keep it fixed over LOD changes.
      float x=bronzePoint.x;
      float edge=3.413+.479*x+.254*x*x+.051*sin(4.2*(x+1.476)/2.726);
      float hem=edge-bronzePoint.y;
      vec2 uv=vec2(x+.138*x*x,hem-.276);
      float fade=1.-smoothstep(.017,.051,max(fwidth(uv.x),fwidth(uv.y)));
      float panel=(1.-skin)*(1.-jewel)*smoothstep(1.47,1.81,bronzePoint.z)*
        (1.-smoothstep(.91,1.125,abs(x)))*fade;
      float scroll=sin(uv.x*33.);
      float curl=abs(uv.y)-(.064+.045*scroll);
      float chase=(1.-smoothstep(.0,.013,abs(curl)))+.32*(1.-smoothstep(.01,.026,abs(uv.y-.084*scroll)));
      float leafEdge=panel*min(1.,chase);
      gold=mix(gold,vec3(.992,.786,.396),leafEdge*.76);
      float ink=1.-cut*(.36+.59*skin);
      diffuseColor.rgb=gold*ink*(.89+.75*grain-.35*channel);
      roughnessFactor=clamp(.361-.067*jewel-.061*leafEdge+.35*lost+.58*(leaf.g-.55)+.29*grain+.16*curls-.037*skin,.199,.71);
      metalnessFactor=.955-.46*lost-.39*curls;
      vec3 tx=dFdx(-vViewPosition),ty=dFdy(-vViewPosition);
      float relief=(leaf.r*.00237+patina.b*.0015-.00142*lost)*(1.-.48*skin)+leafEdge*.0026;
      vec3 ax=cross(ty,normal),ay=cross(normal,tx);
      float det=dot(tx,ax);
      vec3 grad=(dFdx(relief)*ax+dFdy(relief)*ay)*sign(det)/max(abs(det),1.e-8);
      normal=normalize(normal-grad*min(1.,.31/max(.001,length(grad))));
    `)
    .replace('#include <aomap_fragment>',`
      #include <aomap_fragment>
      vec3 wn=inverseTransformDirection(normal,viewMatrix);
      vec3 eye=inverseTransformDirection(normalize(vViewPosition),viewMatrix);
      vec3 refl=reflect(-eye,wn);
      vec3 pWorld=cameraPosition-eye*length(vViewPosition);
      vec3 key=normalize(vec3(-.46,.73,-.62));
      float seat=.37+.63*smoothstep(-.064,.268,bronzePoint.y);
      float occ=seat*(.088+.912*pow(occlusion,2.24));
      // Raised folds keep burnished edges. The channels between them
      // accumulate soot and cool tarnish from the copper underneath.
      occ*=1.-.43*smoothstep(.035,.41,channel);
      float gloss=1.-roughnessFactor;
      float grazing=pow(1.-clamp(dot(wn,eye),0.,1.),4.);
      // Project the sample to the walls before looking up the room. The
      // same lantern must move differently across the hand and the cheek.
      vec3 wall=mix(vec3(-16.,-16.2,-9.),vec3(20.,-1.5,33.),step(vec3(0.),refl));
      vec3 tHit=abs(wall-pWorld)/max(abs(refl),vec3(.0001));
      vec3 ray=pWorld+refl*min(tHit.x,min(tHit.y,tHit.z))-vec3(2.,-8.94,20.18);
      vec3 room=vec3(.114,.085,.06);
      if(metalGain>.0){
        float lod=1.22+roughnessFactor*5.66;
        room=textureLod(roomMap,ray,lod).rgb*1.12;
      }
      vec3 amber=vec3(1.,.693,.34),broad=vec3(1.,.93,.808);
      vec3 light=room*(1.52-1.4*roughnessFactor);
      float lobe=clamp(dot(refl,key),.0,1.);
      float side=clamp(dot(refl,normalize(vec3(.817,.34,-.448))),.0,1.);
      float width=gloss*gloss;
      // Overhead soft return, cooler edge from the outer walk, two
      // narrow warm pools from the altar lights below the seated image.
      float exposure=.31+.69*bronzeFinish.g;
      light+=exposure*broad*(.72*pow(lobe,8.)+5.81*pow(lobe,132.*width)*width);
      light+=vec3(.71,.88,1.03)*(.56*pow(side,8.)+3.6*pow(side,162.*width)*width);
      for(int i=0;i<2;i++){
        vec3 lamp=normalize(vec3(-1.61+float(i)*7.22,-13.32,20.565)-pWorld);
        float a=clamp(dot(refl,lamp),0.,1.);
        light+=amber*(.67*pow(a,16.)+4.8*width*pow(a,148.*width));
      }
      float rim=smoothstep(.11,.83,wn.z);
      light+=amber*(rim*1.31+grazing*.77);
      vec3 base=vec3(.066,.047,.029)+broad*(.052+.341*exposure*max(0.,dot(wn,key)))+
        amber*(.105*max(0.,-wn.y)+.066*max(0.,-wn.z));
      // The high lanterns return a soft, warm catch on the forehead
      // and cheeks. Keep the lobes in shade and the robe slightly satin.
      float brow=skin*smoothstep(5.54,6.37,bronzePoint.y)*max(0.,-wn.z);
      base+=vec3(.15,.123,.084)*brow*exposure;
      vec3 conductor=mix(material.specularColor,vec3(.96),grazing*.61*(1.-curls));
      // Thin, abraded gilding scatters the reflected peaks in old lacquer.
      light=light/(1.+light*.102);
      float haze=1.-exp(-.00036*dot(vViewPosition,vViewPosition));
      reflectedLight.directDiffuse=vec3(0.);
      reflectedLight.directSpecular=vec3(0.);
      reflectedLight.indirectDiffuse=mix(diffuseColor.rgb*occ*base,vec3(.22,.119,.06),haze);
      reflectedLight.indirectSpecular=conductor*light*occ*ink*(.649+.822*grain)*(1.-.83*lost)*(1.-haze);
    `);
  };
  return m;
}

export async function palaceIcon(k,root,obstacles,{levels,leaf},uniforms){
  plinth(k);mandorla(k);offerings(k);
  const m=treasureFinish(leaf,uniforms);
  const mesh=new T.Mesh(levels[1],m);
  mesh.name='ruins-palace-gilt-image';
  mesh.position.set(axis,floor+seatHeight,back);
  mesh.rotation.y=PI;
  mesh.userData.impactSurface='metal';
  root.add(mesh);
  // The shins overhang the front of the seat above a standing visitor.
  // Their volume starts at the seat, clear of both chamfered foot corners.
  fixed(k,0,3.26,23.117,8.15,2.45,4.066);
  fixed(k,0,5.936,23.502,5.571,3.053,2.924);
  fixed(k,0,8.971,22.967,2.29,2.874,2.14);
  const proxy=new T.Mesh(levels[1],m);
  proxy.matrixWorld=mesh.matrixWorld;
  indexTransportMesh(proxy);
  mesh.raycast=(ray,hits)=>{
    const first=hits.length;
    proxy.raycast(ray,hits);
    for(let i=first;i<hits.length;i++)hits[i].object=mesh;
  };
  obstacles.push(mesh);
  const focus=new T.Vector3(axis,floor+6.081,23.18);
  const reference=Math.tan(75*PI/360);
  let current=1;
  return camera=>{
    if(!camera)return;
    const zoom=camera.isPerspectiveCamera?Math.max(1,reference*camera.projectionMatrix.elements[5]):1;
    const d=camera.position.distanceTo(focus)/zoom;
    const next=d<(current===0?15.6:13.4)?0:d<(current===2?41:45)?1:2;
    if(next!==current){mesh.geometry=levels[next];current=next;}
  };
}
