// The palm and each foot are single, closed pieces of the carving. U is
// depth towards the nails, V runs across a row of digits and W follows
// their length. In both local frames U cross V points along +W.
const mix=(a,b,t)=>a+(b-a)*t;
const bell=(a,width)=>Math.exp(-((a/width)**2));
const arc=q=>Math.max(0,4*q*(1-q));
const taper=(t,a,b)=>{
  const f=Math.min(1,Math.max(0,(t-a)/(b-a)));
  return f*f*(3-2*f);
};

export function extremities(point,index,skin){
  function face(a,b,c){
    if(a!==b&&b!==c&&c!==a)index.push(a,b,c);
  }
  // Dorsal and palmar strips meet at their outside edges. Only the
  // interdigital webs have thickness at both ends of a strip.
  function join(previous,next){
    for(let i=1;i<next.length;i++){
      const [a,b]=previous[i-1],[c,d]=previous[i];
      const [e,f]=next[i-1],[g,h]=next[i];
      face(a,c,e);face(e,c,g);
      face(b,f,d);face(f,h,d);
    }
  }

  function sculpt(emit,sections,edges,digits,hand){
    const N=hand?8:6,count=N*digits.length;
    const section=(v,w,back,front,light)=>{
      const a=emit(front,v,w,light);
      return [a,front===back?a:emit(back,v,w,.89)];
    };
    let prev;
    // Each row describes heel or wrist, instep or palm and then the
    // knuckle arc: W, inner/outer V limits, and underside/dorsum U.
    for(let j=0;j<sections.length;j++){
      const [z,lo,hi,sole,back]=sections[j],t=j/(sections.length-1);
      const ring=[];
      for(let i=0;i<=count;i++){
        const k=Math.min(digits.length-1,Math.floor(i/N));
        const q=i/N-k,across=.5-.5*Math.cos(Math.PI*q);
        const [v0,w0]=edges[k],[v1,w1]=edges[k+1];
        const v=mix(mix(lo,hi,i/count),mix(v0,v1,across),taper(t,.57,1));
        const w=z+taper(t,.65,1)*(mix(w0,w1,across)+.024*arc(q));
        const s=i/count,bend=hand?-.145*(s-.5):0;
        const mid=mix(sole,back,hand?.49:.34)+bend;
        const round=arc(s),knuckle=taper(t,.32,1);
        // Tendons flare into the metacarpal heads. Leave the hollow of the
        // arch and the flat of the sole intact on the two stacked feet.
        const peak=arc(q)*(1+.35*bell(t-.85,.085));
        const rise=knuckle*(hand?.024:.015)*peak;
        const ordinary=mid+(back+bend-mid)*round**.42+rise;
        const local=digits[k],edgeA=(digits[k-1]||local)[3],edgeB=(digits[k+1]||local)[3];
        const height=mix(mix(edgeA,edgeB,q),local[3],.5+.5*arc(q))+local[4]*arc(q)**.46;
        const target=mix(height,ordinary,.28);
        const upper=mix(ordinary,target,taper(t,.65,1)*round**.33);
        const lower=mid+(sole+bend-mid)*round**.29-(hand?.124*round*knuckle:0);
        ring.push(section(v,w,lower,upper,.98+knuckle*(peak*.068-.055)));
      }
      if(prev)join(prev,ring);
      else for(let i=1;i<=count;i++){
        const [a,b]=ring[i-1],[c,d]=ring[i];
        face(a,b,c);face(b,d,c);
      }
      prev=ring;
    }

    const phases=hand?[.108,.19,.29,.37,.42,.455,.498,.555,.63,.678,.712,.75,.779,.812,.874,.919,.947,.968,.986]:
      [.112,.204,.274,.37,.438,.495,.547,.603,.646,.697,.738,.851,.909,.952,.984];
    let web;
    for(let k=0;k<digits.length;k++){
      // Tip coordinates and height of the first joint determine the
      // relaxed curl individually. Index and little finger never track.
      const [tipV,tipW,tipU,jointU,thickness]=digits[k];
      const [left,z0]=edges[k],[right,z1]=edges[k+1];
      const start=sections.at(-1)[0]+(z0+z1)*.5+.02,r=(right-left)*.5;
      let prior=prev.slice(k*N,k*N+N+1);
      for(const t of phases){
        const ring=[],thumb=hand&&k===0;
        const end=Math.max(0,(t-.81)/.19),base=1-taper(t,.09,.57);
        const arc1=bell(t-(hand?.42:.345),.081);
        const arc2=bell(t-(hand?.699:.614),.069);
        const radius=(1.003-.088*t+.053*arc1+.041*arc2+.035*bell(t-.86,.1))*Math.sqrt(1-end*end);
        const vMid=mix((left+right)*.5,tipV,t)+(thumb?-.051:-.006)*Math.sin(Math.PI*t);
        const uMid=mix(jointU,tipU,t*t)+.016*Math.sin(Math.PI*t);
        for(let i=0;i<=N;i++){
          const a=Math.PI*i/N,across=-Math.cos(a);
          const crown=(i===0||i===N)?0:Math.sin(a)**.77;
          const v=vMid+across*r*radius*(1-.054*Math.sin(t*Math.PI));
          const w=mix(start,tipW,t)+base*across*(z1-z0)*.5;
          // A shallow recessed cut around the nail and a polished nail
          // bed are carved directly into the distal phalanx.
          const nailWidth=hand?.716:.78;
          const cut=Math.max(Math.abs(across)/nailWidth,Math.abs(t-(hand?.872:.83))/(hand?.098:.132));
          const groove=bell(cut-1,.171),nail=1-taper(cut,.74,1);
          const crownU=thickness*radius*crown;
          const u=uMid-(thumb?.03:0)*across*crown;
          const light=1-.22*groove+.052*nail-.067*bell(t-.49,.023);
          // The stone between a finger and the robe is left uncut.
          // Extend the palm side under the relief for the shared bed.
          const bed=hand?(.104+.084*across*across)*Math.min(1,radius*1.6):0;
          ring.push(section(v,w,u-crownU*1.08-bed*crown,
            u+crownU*(1+.11*arc1+.059*arc2-.061*bell(t-.49,.027))+
            crown*(.002*nail-.0045*groove),light));
        }
        if(t===phases[0]){
          if(k){
            const [a,b]=prior[0];
            face(a,ring[0][0],b);face(a,b,web);
          }
          web=ring[N][0];
        }
        join(prior,ring);prior=ring;
      }
      const tip=emit(tipU,tipV,tipW,.96);
      join(prior,prior.map(()=>[tip,tip]));
    }
  }

  sculpt((u,v,w,l)=>point(-20+u,-1.5+v,-11+w,skin,l),[
    [-.655,-.022,.262,.146,.364],[-.516,-.017,.303,.111,.409],
    [-.432,-.027,.311,.103,.421],[-.371,-.054,.306,.098,.423],
    [-.333,-.068,.297,.104,.414],[-.278,-.104,.283,.105,.428],
    [-.212,-.146,.278,.115,.442],[-.163,-.187,.278,.134,.467],
    [-.103,-.225,.279,.155,.485],[-.043,-.253,.273,.178,.49],
    [.017,-.265,.267,.19,.495],[.065,-.273,.262,.199,.49],
    [.095,-.274,.254,.202,.484],[.123,-.277,.25,.214,.473],
    [.151,-.274,.25,.224,.456]
  ],[[-.274,-.106],[-.138,-.083],[-.031,.014],[.072,.031],[.169,.004],[.25,-.064]],[
    [-.317,.373,.298,.364,.082],[-.129,.671,.262,.363,.073],
    [-.04,.714,.202,.328,.071],[.058,.657,.152,.268,.067],[.144,.523,.101,.198,.054]
  ],true);

  for(const side of [-1,1]){
    const y=side===1?-2.097:-2.668;
    const x=side===1?-20.423:-20.529;
    const edges=[[-.272,.009],[-.119,.034],[.001,.035],[.105,.012],[.198,-.032],[.279,-.081]];
    const toes=[[-.19,.817,.164,.206,.107],[-.052,.802,.171,.219,.089],
      [.063,.761,.183,.233,.078],[.165,.706,.195,.245,.073],[.249,.642,.216,.258,.067]];
    if(side<0){
      edges.reverse();toes.reverse();
      for(const row of [...edges,...toes])row[0]*=-1;
    }
    sculpt((u,v,w,l)=>point(x+w,y+v,-7-u+.032*side,skin,l),[
      [-.537,-.079,.079,.112,.282],[-.511,-.155,.155,.042,.384],
      [-.454,-.202,.202,.007,.483],[-.379,-.239,.239,-.028,.749],
      [-.307,-.249,.249,-.043,.993],[-.202,-.245,.245,-.034,1.064],
      [-.072,-.226,.226,.004,1.027],[.047,-.21,.21,.065,.91],
      [.146,-.211,.211,.121,.733],[.228,-.232,.232,.09,.577],
      [.301,-.258,.258,.044,.489],[.365,-.275,.275,.022,.441],
      [.418,-.283,.283,.015,.416],[.464,-.28,.28,.026,.386],
      [.496,-.272,.279,.046,.35]
    ],edges,toes,false);
  }
}
