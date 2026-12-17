// Interior carpentry. The rear bent and central posts of frame() still
// stand. The south-west hip has taken the front corner of the coffer with
// it, so there is an uninterrupted path from the roof opening to the icon.
const rear=-17.34,front=-10.66,axis=-14,post=4.44;
const ends=[-1,1];
const oxblood=['red',0xc3aa9b],soot=['wood',0x795e50],pine=['wood',0xd3b088];
const blue=['wood',0x8bbec1],ochre=['gold',0xb69972],oxide=['bronze',0x799a80];

// Housed cross beams have a wide flat soffit, chamfered arrises and a
// slightly recessed painted face. Transverse and longitudinal cuts share
// an identical section. u is distance from the centreline of the bent.
function moulding(k,at,a,b,w,h){
  const outline=[[-w*.36,-h*.5],[w*.36,-h*.5],[w*.5,-h*.34],[w*.5,h*.35],
    [w*.4,h*.5],[-w*.4,h*.5],[-w*.5,h*.35],[-w*.5,-h*.34]];
  const edge=(u,i)=>at(u,...outline[i%8]);
  for(let j=0;j<8;j++)k.face([edge(a,j),edge(b,j),edge(b,j+1),edge(a,j+1)],
    j===0?'teal':j%2?pine:oxblood);
  for(const u of [a,b])k.face(outline.map(([d,h])=>at(u,d,h)),soot);
}

// Profile of the short upturned brace running from a column collar
// to a tenon under the tie. The outer chamfer follows the curved cut.
function haunch(k,at,reach){
  const knots=[[0,7.025],[.27,7.082],[.345,7.323],[.42,7.483],[.56,7.57],
    [.627,7.627],[.687,7.778],[.76,7.863],[.88,7.935],[1,7.98]];
  for(let j=0;j+1<knots.length;j++){
    const point=(i,d,dy)=>at(knots[i][0]*reach,d,knots[i][1]+dy);
    const a=(d,h)=>point(j,d,h),b=(d,h)=>point(j+1,d,h);
    k.face([a(-.075,0),b(-.075,0),b(.075,0),a(.075,0)],oxblood);
    for(const s of ends){
      k.face([a(.075*s,0),b(.075*s,0),b(.115*s,.048),a(.115*s,.048)],pine);
      k.face([a(.115*s,.048),b(.115*s,.048),b(.115*s,.154),a(.115*s,.154)],'teal');
      k.face([a(.115*s,.154),b(.115*s,.154),at(knots[j+1][0]*reach,s*.093,8.19),
        at(knots[j][0]*reach,s*.093,8.19)],oxblood);
    }
  }
  for(const i of [0,9]){
    const [u,y]=knots[i];
    k.face([at(u*reach,-.075,y),at(u*reach,.075,y),at(u*reach,.115,y+.048),
      at(u*reach,.093,8.19),at(u*reach,-.093,8.19),at(u*reach,-.115,y+.048)],soot);
  }
  // Short saddle at the tip and a pegged through-tenon at the column.
  k.beam(at(.692*reach,0,8.12),at(1.049*reach,0,8.12),.338,.132,'teal');
  k.beam(at(-.324,0,7.85),at(.551,0,7.85),.283,.279,'red');
  k.pipe(at(.374,-.171,7.85),at(.374,.171,7.85),.055,ochre,7);
}

function bent(k){
  for(const s of ends){
    const x=post*s;
    moulding(k,(u,d,h)=>[x+d,8.37+h,u],rear-.134,front+.154,.363,.421);
    for(const t of ends){
      const z=t<0?rear:front;
      k.pipe([x,7.016,z],[x,7.168,z],.278,'teal',12,.334);
      k.pipe([x,7.165,z],[x,7.221,z],.336,'bronze',12);
      haunch(k,(u,d,y)=>[x-s*u,y,z+d],t<0?1.76:1.53);
      haunch(k,(u,d,y)=>[x+d,y,z-t*u],1.41);
    }
  }
  // The tie closest to the breach has pulled out of its western mortise.
  // The back half of the square and its two angled corner braces still
  // support the octagonal curb. Leave the torn end open to daylight.
  const lintel=-14.39;
  moulding(k,(u,d,h)=>[u,8.418+h,lintel+d],-1.01,post+.12,.323,.336);
  k.beam([-post,8.42,lintel],[-3.42,8.195,lintel],.307,.342,soot);
  for(const s of ends){
    const x=s*1.473;
    const end=s<0?-15.58:lintel+.077;
    k.beam([x,8.476,rear],[x,8.476,end],.223,.276,'teal');
    k.beam([x,8.586,rear+.97],[s*.541,8.586,rear+.025],.156,.183,oxblood);
    k.beam([x,8.322,rear],[x,8.543,rear+.805],.173,.182,pine);
  }
  k.beam([1.481,8.586,lintel-.986],[.536,8.586,lintel],.156,.183,oxblood);
  k.beam([-1.471,8.505,-15.955],[-1.357,8.171,-15.594],.119,.127,pine);
  k.beam([-.885,8.403,lintel],[-1.253,8.307,lintel-.061],.107,.126,pine);
}

// An open-work octagonal well set over the north half of the bay.
// All tiers share the same eight panel boundaries. The stepped brackets
// carry each narrower lip on the projecting ends of the preceding one.
function coffer(k){
  const step=Math.PI/4;
  const at=(i,r,y)=>[Math.cos(step*i)*r,y,-15.86+Math.sin(step*i)*r];
  for(let i=0;i<8;i++){
    if(i===3)continue;
    const a=i===4?3.765:i-.5,b=i+.5;
    const rail=(r,y,w,h,m)=>k.beam(at(a,r,y),at(b,r,y),w,h,m);
    rail(1.549,8.694,.192,.225,oxblood);
    rail(1.495,8.583,.176,.061,blue);
    rail(1.373,8.845,.134,.114,'teal');
    rail(1.173,9.064,.174,.132,oxblood);
    rail(1.113,9.158,.142,.068,pine);
    for(const j of [-.285,0,.285]){
      const t=i+j;
      if((i===2&&j>0)||(i===4&&j<0))continue;
      k.beam(at(t,1.53,8.715),at(t,1.215,8.968),.111,.146,blue);
      k.beam(at(t,1.282,8.904),at(t,1.018,9.035),.129,.098,'teal');
      k.beam(at(t,1.266,8.984),at(t,1.268,9.119),.127,.135,pine);
    }
    // The inner field is not a disc decal. The inclining staves meet a
    // turned boss, framing two offset courses of carved lotus leaves.
    k.face([at(a,1.125,9.171),at(b,1.125,9.171),at(b,.85,9.372),at(a,.85,9.372)],'teal');
    rail(.877,9.353,.115,.14,'red');
    k.beam(at(a,1.157,9.143),at(a,.86,9.371),.08,.102,pine);
  }
  k.pipe(at(0,0,9.36),at(0,0,9.465),.841,soot,16);
  for(let i=0;i<16;i++){
    const outer=i%2===0;
    const leaf=(t,u)=>{
      const belly=Math.sin(Math.PI*t);
      const y=9.204+t*.167-belly*(outer?.082:.15)+.067*u*u*belly;
      return at(.5*i+.357*belly*u,.117+t*(outer?.7:.536),y);
    };
    for(let j=0;j<5;j++)for(const s of ends){
      const t=j*.2,b=t+.2;
      k.face([leaf(t,s),leaf(b,s),leaf(b,0),leaf(t,0)],outer?(s>0?'teal':blue):(s>0?ochre:'bronze'));
    }
  }
  k.pipe(at(0,0,9.197),at(0,0,9.37),.181,oxblood,12,.223);
  k.pipe(at(0,0,9.054),at(0,0,9.21),.088,ochre,12,.193);
  k.pipe(at(0,0,9.006),at(0,0,9.069),.021,'bronze',12,.099);
}

function joists(k){
  // The back roof is intact. Below its last purlin, the rafters terminate
  // on the rear half of the column head, never over the missing west hip.
  const slope=d=>{
    const t=(8.42-d)/5.08;
    return 5.97+1.89*t*(.256+.744*t)-.238;
  };
  for(let i=-17;i<=17;i++){
    const x=i*.446;
    const end=i===-5?4.05:i===11?4.84:3.34;
    const pt=d=>[x,slope(d),axis-d];
    k.beam(pt(6.37),pt(5.062),.124,.155,i%3?'wood':pine);
    k.beam(pt(5.062),pt(end),.124,.155,i%3?'wood':pine);
  }
  // Short beams support the common purlin over the back row of doors.
  k.box(0,slope(5.062)-.142,axis-5.062,15.98,.174,.213,'teal');
  for(const x of [-7.85,-4.44,4.44,7.85]){
    k.beam([x,6.08,axis-5.062],[x,slope(5.062)-.133,axis-5.062],.195,.196,oxblood);
    k.beam([x,6.192,axis-5.037],[x+Math.sign(x)*-.622,slope(5.062)-.137,axis-5.037],.111,.127,pine);
  }
}

export function shrineRafters(k){
  bent(k);
  joists(k);
  coffer(k);
}
