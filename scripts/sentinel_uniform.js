// Original Sentinel patrol. Garment blocks, stitched boots and sling rigging
// are adapted from this project's own frost_patrol.js tailoring code. Only
// positions in metres and analytically generated skin weights are used.
import {armorRelief} from './relic_relief.js';
import {forgeOutfit,alloyClass} from './relic_armor.js';
import * as T from '../vendor/three/build/three.module.js';
const TAU=Math.PI*2, V=(...xyz)=>new T.Vector3(...xyz), sides=[-1,1];
const oil=0x21232a,rubber=0x353534,shell=0x657277,panel=0x46535a,
  web=0x504b40,tape=0xc5b488,edge=0x918366,bag=0x726a56,armor=0x4c5049,
  signal=0xf8f6f1,steel=0x8c8d84,leather=0x49443b,seal=0x161a20,glass=0xc57b37;
const pelvis=0,chest=1,neck=2;
export const offsets=[[0,.95,0],[0,1.29,0],[0,1.51,0]];
// Paired shoulder, elbow, palm, hip, knee and ankle reference stations.
for(const s of sides)offsets.push([s*.185,1.495,0],[s*.185,1.175,0],
  [s*.185,.885,0],[s*.1,.91,0],[s*.1,.49,0],[s*.1,.09,0]);

// Closed garment sections with an adjustable curvature and fabric tension.
// Heights are local to a joint. Near articulated creases only the inner
// sleeve is blended, so the rigid hardware on top never stretches.
offsets.push([0,1.695,0]); // eye station
// Only the outdoor colour pass uses the reduced topology. Keep this out of
// userData so copying the helmet or serializing a hit mesh stays inexpensive.
const patrolSilhouettes=new WeakMap();
export function distantPatrolGeometry(source){return patrolSilhouettes.get(source);}

function surface(forged=false){
  const pos=[],idx=[],uv=[],colors=[],indices=[],weights=[],seams=[],response=[];
  // Assemble complete islands in descending size so the renderer can
  // omit subpixel stitches and fittings without extra draw calls.
  const islands=[[],[],[]],distant=[];
  function classify(first,size,start,n,open=false){
    // Retain the larger rolled edges on the middle LOD.
    const fine=forged ? .0038 : .0045;
    const mid=forged ? .0105 : .0085;
    const dest=islands[size<=fine?2:size<=mid?1:0];
    for(let i=first;i<idx.length;i++)dest.push(idx[i]);
    if(dest!==islands[0])return;
    // Sample the same UV seam and skin weights around each ring. Retain the
    // lengthwise rows at elbows and knees so bending never opens a gap.
    const last=count()-n-1, stride=(n+1)*(open?2:1);
    const sides=Math.min(n,Math.max(5,Math.min(10,Math.ceil(n/2))));
    for(let k=0;k<sides;k++){
      const i=Math.round(n*k/sides),j=Math.round(n*(k+1)/sides);
      for(let a=start;a<last;a+=stride){
        const b=a+stride;
        distant.push(a+i,a+j,b+j,a+i,b+j,b+i);
      }
      if(!open&&k>0&&k<sides-1)distant.push(start,start+j,start+i,last,last+i,last+j);
    }
  }
  const hue=new T.Color();
  const count=()=>pos.length/3;
  const add=(bone,x,y,z,u,v,tone,shade=1,blend=-1,w=0,die=0)=>{
    const off=offsets[bone];
    pos.push(off[0]+x,off[1]+y,off[2]+z);
    indices.push(bone,blend<0?bone:blend,0,0);
    weights.push(1-w,w,0,0);
    const tile=tone===armor?7:tone===signal?6:tone===glass?5:tone===steel?4:tone===oil||tone===seal?3:
      tone===rubber||tone===leather?2:tone===panel||tone===shell?0:1;
    const kind=forged?alloyClass(tone):0;
    response.push(((kind===1||kind===6?4:kind===2?3:kind===3?1:kind===4?2:kind===5?3:tile)+.5)/8,.5+kind+8*die);
    if(die)uv.push(u,v);else uv.push(u+bone*.23,v+bone*.09);
    hue.setHex(tone);
    // Compensate the mean dye value after sRGB decoding.
    shade*=6.1;
    colors.push(hue.r*shade,hue.g*shade,hue.b*shade);
  };
  const join=(a,b,n)=>{
    for(let j=0;j<n;j++)idx.push(a+j,a+j+1,b+j+1,a+j,b+j+1,b+j);
  };
  function cap(i,n,upper){
    for(let a=1;a<n-1;a++)upper?idx.push(i,i+a,i+a+1):idx.push(i,i+a+1,i+a);
  }
  const curve=(t,e)=>Math.sign(t)*Math.pow(Math.abs(t),e);
  function loft(key,color,rows,n=14,power=.93,wrinkle=0,slope=0){
    // Bias-cut compression folds cluster at elbows and trouser cuffs.
    const cloth=(color===shell||color===panel)&&wrinkle>.046;
    if(cloth){
      n+=4;
      const dense=[];
      for(let j=0;j<rows.length;j++){
        const hi=rows[j],lo=rows[j-1];
        if(j&&hi[0]-lo[0]>.031&&lo.length<7&&hi.length<7){
          dense.push(Array.from({length:6},(_,i)=>((lo[i]??(i===5?1:0))+(hi[i]??(i===5?1:0)))*.5));
        }
        dense.push(hi);
      }
      rows=dense;
    }
    const first=idx.length;
    const start=count(), repeats=Math.max(1,Math.round(5*Math.max(...rows.map(r=>r[1]+r[2]))));
    for(let l=0;l<rows.length;l++){
      const [y,a,b,z=0,x=0,shade=1,blend=-1,w=0]=rows[l];
      const row=count(),phase=key*2.13+l*.19;
      for(let j=0;j<=n;j++){
        const angle=TAU*j/n,s=Math.sin(angle),t=Math.cos(angle);
        let fold=wrinkle*(Math.sin(angle*3+phase+12*y)*.47+Math.cos(angle*6+32*y-phase)*.37+
          Math.sin(angle*4+42*y+phase)*.41);
        if(cloth){
          const crease=108*y+2.6*s+Math.sin(3*angle+key)+.54*key;
          const foldLine=Math.sin(crease)*.57+.37*Math.sin(2*crease+.9);
          fold+=wrinkle*foldLine*(.75+.29*Math.cos(3*angle+48*y));
        }
        const gather=wrinkle*b*(.73*Math.sin(2*angle+phase)+.42*Math.cos(angle-11*y));
        add(key,x+curve(s,power)*a*(1+fold),y+gather,z+curve(t,power)*b*(1+fold)+slope*curve(s,power)*a,
          j/n*repeats,y*1.74,color,shade*(1+fold*(cloth?2.02:1.5)),blend,w);
      }
      seams.push([row,row+n]);
      if(l)join(row-n-1,row,n);
    }
    cap(start,n,false);cap(count()-n-1,n,true);
    const span=Math.max(...rows.map(r=>Math.min(r[1],r[2])));
    classify(first,Math.min(span,(rows[rows.length-1][0]-rows[0][0])*.5),start,n);
  }
  function pad(key,color,x,y,z,a,h,b,power=.6,n=10){
    loft(key,color,[[-1,.76,.57],[-.7,1,.85],[.66,1,1],[1,.76,.85]].map(
      ([v,f,o])=>[y+v*h,a*f,b*f,z,x,o]),n,power);
  }
  function tube(key,color,points,r,n=6){
    const first=idx.length;
    let axis=V(...points[1]).sub(V(...points[0])).normalize();
    let across=Math.abs(axis.y)>.96?V(1,0,0):V(0,1,0);
    const start=count();
    for(let j=0;j<points.length;j++){
      const center=V(...points[j]),row=count();
      axis=V(...points[Math.min(j+1,points.length-1)]).sub(V(...points[Math.max(0,j-1)])).normalize();
      const normal=axis.clone().cross(across).normalize();across=normal.clone().cross(axis).normalize();
      const radius=Array.isArray(r)?r[j]:r;
      for(let k=0;k<=n;k++){
        const point=center.clone().addScaledVector(across,Math.cos(k*TAU/n)*radius)
          .addScaledVector(normal,Math.sin(k*TAU/n)*radius);
        add(key,point.x,point.y,point.z,k/n,j*.1,color,.9);
      }
      if(j)join(row-n-1,row,n);
      seams.push([row,row+n]);
    }
    cap(start,n,false);cap(count()-n-1,n,true);
    const radius=Array.isArray(r)?Math.max(...r):r;
    // Recessed fastener faces ride on a larger housing. The housing alone
    // carries their silhouette when the projection is only a few pixels.
    const shallow=forged&&points.length===2&&V(...points[0]).distanceTo(V(...points[1]))<.0065;
    const optic=forged&&alloyClass(color)===5;
    classify(first,optic ? .011 : shallow ? Math.min(radius,.003) : radius,start,n);
  }
  function visor(color,w,h,z){
    const first=idx.length,n=32,start=count();
    for(let j=0;j<=10;j++){
      const t=(j-5)/5,row=count();
      for(let i=0;i<=n;i++){
        const f=i*2/n-1;
        const x=w*f*(1-.155*Math.pow(t,4));
        const y=.012+h*t+.017*Math.exp(-45*f*f)*Math.max(0,-t)-.004*f*f+.004*t*f*f;
        // The seal and narrower lens share one radius of curvature.
        const d=z-.060*(x/.109)**2-.006*t*t;
        add(15,x,y,d,i/n,j/10,color,(.82+.23*t)*(1-.35*f*f));
      }
      if(j)join(row-n-1,row,n);
    }
    classify(first,h,start,n,true);
  }
  // Parametric armor panels share the same vertex format and distance
  // budget as the uniform. Keep both endpoints in the coarse silhouette.
  function panelGrid(key,color,fn,n,m,reverse=false,detail=0,die=0){
    const start=count();
    for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
      const u=i/n,v=j/m,[x,y,z,shade=1,other=-1,weight=0]=fn(u,v);
      add(key,x,y,z,die?u:u*n*.031,die?v:v*m*.053,color,shade,other,weight,die);
    }
    function grid(dst,step){
      const row=n+1;
      for(let j=0;j<m;j+=step)for(let i=0;i<n;i+=step){
        const a=start+j*row+i,b=a+Math.min(step,n-i),dy=Math.min(step,m-j)*row;
        if(reverse)dst.push(a,b+dy,b,a,a+dy,b+dy);
        else dst.push(a,b,b+dy,a,b+dy,a+dy);
      }
    }
    const k=idx.length;
    grid(idx,1);
    for(let i=k;i<idx.length;i++)islands[detail].push(idx[i]);
    if(!detail)grid(distant,2);
  }
  function finish(){
    const g=new T.BufferGeometry();
    for(const [name,val,size] of [['position',pos,3],['uv',uv,2],['color',colors,3]])
      g.setAttribute(name,new T.Float32BufferAttribute(val,size));
    {
      g.setAttribute('skinIndex',new T.Uint16BufferAttribute(indices,4));
      g.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
    }
    g.setAttribute('uv1',new T.Float32BufferAttribute(response,2));
    g.setIndex(islands.flat());
    g.userData.ranges=[idx.length,islands[0].length+islands[1].length,islands[0].length];
    g.addGroup(0,idx.length,0);g.computeVertexNormals();
    const normals=g.attributes.normal;
    const a=V(),b=V();
    for(const [i,j] of seams){
      a.fromBufferAttribute(normals,i).add(b.fromBufferAttribute(normals,j)).normalize();
      normals.setXYZ(i,a.x,a.y,a.z);normals.setXYZ(j,a.x,a.y,a.z);
    }
    occlude(g);g.computeBoundingSphere();
    const far=new T.BufferGeometry();
    for(const [key,attribute] of Object.entries(g.attributes))far.setAttribute(key,attribute);
    far.setIndex(distant);
    far.boundingSphere=g.boundingSphere;
    far.userData.ranges=[distant.length,distant.length,distant.length];
    patrolSilhouettes.set(g,far);
    return g;
  }
  return {loft,pad,tube,visor,panelGrid,finish};
}

function coat({loft,pad,tube}){
  loft(pelvis,panel,[[-.125,.146,.086,-.007,0,.47],[-.099,.181,.128,-.008],
    [-.065,.176,.128,-.006],[.014,.186,.139],[.107,.176,.125]],18,.86,.052);
  loft(chest,shell,[
    [-.396,.163,.118,-.004,0,.66,pelvis,.97],[-.346,.173,.129,-.004,0,.7,pelvis,.86],[-.337,.167,.121,-.004,0,.92,pelvis,.81],
    [-.312,.16,.111,0,0,.76,pelvis,.77],[-.285,.179,.137,0,0,1,pelvis,.69],
    [-.262,.177,.134,0,0,.76,pelvis,.53],[-.236,.186,.143,0,0,1,pelvis,.38],
    [-.218,.176,.133,0,0,.64,pelvis,.25],[-.209,.172,.129],
    [-.161,.162,.124],[-.072,.173,.129],[.019,.192,.139],
    [.082,.198,.13],[.135,.206,.124],[.177,.215,.112],
    [.203,.191,.096],[.237,.104,.08],[.25,.092,.077]],22,.86,.065);
  loft(chest,panel,[[.175,.141,.102,-.026],[.199,.141,.114,-.025],
    [.215,.125,.103,-.024,0,.61],[.238,.124,.106,-.02],
    [.255,.102,.095,-.016,0,.52],[.281,.096,.093,-.009,0,.7],[.288,.082,.085,-.01]],24,.96,.082);
  loft(neck,oil,[[-.036,.082,.078],[.013,.085,.083],[.052,.077,.068],[.117,.072,.067]],14,1,.045);
  // A rolled neck gaiter fills the gap behind the jaw at full extension.
  loft(neck,panel,[[-.034,.099,.093,.016,0,.7],[-.002,.106,.098,.012],
    [.011,.095,.092,.013,0,.64],[.023,.10,.095,.014],[.042,.089,.09,.018,0,.52],
    [.052,.094,.088,.015],[.082,.076,.08,.02,0,.62]],22,.89,.085);
  // Waterproof yoke, scalloped shoulder straps and front closures.
  loft(chest,web,[[-.246,.186,.143,0,0,.64,pelvis,.53],[-.223,.185,.149,0,0,.74,pelvis,.37],[-.182,.182,.152,0,0,.62],[-.165,.189,.154],[-.052,.196,.16],
    [.084,.196,.155],[.133,.18,.149],[.163,.172,.141]],20,.72,.019);
  for(const s of sides){
    const x=s*.111;
    loft(chest,edge,[[.036,.024,.012,.151,x],[.131,.025,.021,.128,x],
      [.188,.029,.025,.093,x],[.226,.03,.046,.052,x],[.235,.026,.093,-.002,x],
      [.242,.022,.063,-.004,x]],10,.5);
    pad(chest,oil,x,.104,.149,.034,.024,.013);
    pad(chest,web,x,.104,.161,.023,.013,.006);
    pad(chest,edge,x,.101,.17,.019,.004,.002);
    for(const j of sides)tube(chest,web,[[x+.027*j,.145,.142],[x+.027*j,.195,.101],
      [x+.028*j,.228,.061],[x+.025*j,.24,-.025],[x+.025*j,.185,-.121]],.004);
    pad(chest,web,x,.146,.134,.025,.014,.012);
    pad(chest,rubber,x,.147,.146,.022,.006,.004);
    tube(chest,edge,[[x-.018,.147,.15],[x+.018,.147,.15]],.002);
    pad(chest,web,x,.012,-.132,.035,.159,.02);
    // Side waist fasteners remain below the elbow bend.
    pad(pelvis,bag,s*.164,.012,-.047,.047,.074,.068);
    pad(pelvis,web,s*.182,.054,-.046,.038,.025,.07);
    pad(pelvis,oil,s*.213,.019,-.048,.011,.025,.015);
    pad(pelvis,steel,s*.222,.025,-.048,.004,.005,.009);
  }
  for(const f of [-1,1]){
    for(let j=0;j<3;j++){
      const z=f*(.155-j*.001);
      pad(chest,panel,0,.023+j*.024,z,.083,.007,.004);
    }
    pad(chest,oil,0,.105,f*.15,.061,.022,.006);
    for(let i=-1;i<=1;i++){
      tube(chest,i?edge:tape,[[i*.027-.012,.101,f*.158],[i*.027,.112,f*.158],
        [i*.027+.012,.101,f*.158]],.003);
    }
  }
  loft(pelvis,oil,[[.009,.194,.153],[.063,.19,.15]],18,.8);
  pad(pelvis,edge,0,.036,.154,.044,.027,.007);
  pad(pelvis,rubber,0,.036,.16,.033,.016,.004);
  for(const s of sides){
    pad(pelvis,web,s*.097,.036,.141,.013,.034,.011);
    pad(pelvis,web,s*.096,.036,-.141,.013,.034,.011);
  }
  // Wide lower cummerbund and stitched side ladders under the arms.
  loft(chest,bag,[[-.23,.187,.152,0,0,.76,pelvis,.42],
    [-.213,.19,.156,0,0,.95,pelvis,.30],[-.174,.193,.161],[-.15,.195,.162]],24,.72,.014);
  for(let j=0;j<4;j++){
    const y=-.132+.044*j;
    loft(chest,bag,[[y,.197,.16],[y+.008,.201,.163],[y+.023,.199,.163]],24,.72);
    for(const side of sides)for(let k=-1;k<=1;k++){
      pad(chest,web,side*(k===0?.202:.196),y+.012,k*.053,.008,.014,.011,.52,8);
    }
  }
  for(const side of sides){
    pad(chest,oil,.142*side,-.046,.133,.025,.076,.035);
    pad(chest,bag,.148*side,-.084,.145,.027,.064,.038);
    pad(chest,web,.148*side,-.052,.18,.023,.012,.007);
    tube(chest,edge,[[.14*side,.121,.138],[.164*side,.074,.143],[.16*side,.036,.143]],.011,7);
    pad(pelvis,bag,.151*side,.053,.11,.037,.056,.028,.65);
    pad(pelvis,web,.151*side,.083,.129,.038,.024,.019);
    pad(pelvis,steel,.151*side,.073,.149,.008,.006,.003);
  }
  for(const s of [-1,0,1]){
    const x=s*.084,z=.174-Math.abs(s)*.007;
    loft(chest,bag,[[-.188,.032,.026,z,x,.61],[-.174,.039,.035,z,x,.84],
      [-.113,.04,.034,z,x],[-.07,.039,.031,z,x,.75],[-.053,.035,.025,z,x]],10,.48,.037);
    pad(chest,web,x,-.071,z+.022,.04,.029,.018,.61);
    pad(chest,panel,x,-.12,z+.035,.011,.052,.004);
    pad(chest,oil,x,-.112,z+.041,.014,.013,.005);
    pad(chest,edge,x,-.11,z+.047,.009,.003,.002);
    for(const m of sides){
      tube(chest,edge,[[x+m*.031,-.056,z+.037],[x+m*.033,-.094,z+.038],
        [x+m*.031,-.104,z+.034],[x+m*.031,-.17,z+.031]],.0017);
    }
    tube(chest,oil,[[x-.009,-.127,z+.044],[x-.012,-.157,z+.049],
      [x,-.164,z+.052],[x+.012,-.157,z+.049],[x+.009,-.127,z+.044]],.003);
    pad(chest,web,x,-.151,z+.053,.014,.008,.003);
  }
  // Compact hydration pack with compression tabs and radio on the outer edge.
  loft(chest,bag,[[-.166,.102,.044,-.158,0,.5],[-.149,.142,.061,-.166],
    [.007,.148,.067,-.162],[.087,.135,.066,-.163],[.129,.121,.048,-.153]],14,.64,.048);
  for(const s of sides)pad(chest,web,s*.083,-.012,-.218,.014,.136,.013);
  pad(chest,panel,0,.09,-.211,.119,.039,.023);
  pad(chest,oil,0,.09,-.235,.072,.015,.002);
  for(let i=-2;i<=2;i++)pad(chest,i?edge:signal,i*.023,.09,-.239,.008,.009,.002);
  pad(chest,panel,0,-.046,-.223,.074,.073,.016,.57,12);
  for(let i=0;i<4;i++){
    pad(chest,web,0,-.098+i*.028,-.236,.061,.007,.005,.57,8);
  }
  for(const s of sides){
    pad(chest,rubber,.081*s,.024,-.232,.017,.021,.007);
    pad(chest,edge,.081*s,.024,-.239,.011,.007,.002);
  }
  for(const side of sides){
    const x=.118*side;
    tube(chest,web,[[x*.93,-.122,-.207],[x,-.1,-.218],[x,.046,-.219],
      [x,.084,-.215],[x*.83,.117,-.196]],.009);
    tube(chest,edge,[[x*.93,-.122,-.215],[x,-.1,-.225],[x,.046,-.226],[x,.084,-.223]],.0022);
    pad(chest,oil,x,.023,-.229,.008,.015,.004);
    pad(chest,steel,x,.014,-.236,.006,.006,.003);
    tube(chest,seal,[[x,.014,-.237],[x-.012,-.018,-.246],[x+.004,-.017,-.245],[x,.014,-.237]],.0021);
    for(const y of [-.092,-.052])pad(chest,armor,side*.136,y,-.17,.019,.009,.033);
  }
  tube(chest,web,[[-.05,.122,-.177],[-.045,.158,-.177],[.041,.158,-.177],[.05,.122,-.177]],.011,7);
  pad(chest,oil,-.149,.036,-.131,.034,.085,.039);
  tube(chest,rubber,[[-.153,.11,-.148],[-.153,.155,-.148],[-.176,.286,-.17]],[.012,.009,.004],6);
  for(let i=0;i<4;i++)pad(chest,edge,-.149,.081-.011*i,-.168,.02,.002,.003,.64,6);
  tube(chest,oil,[[-.172,.105,-.13],[-.214,.15,-.04],[-.187,.19,.064],[-.155,.11,.115]],.008);
}


function sleeve({loft,pad,tube},s,upper){
  const fore=upper+1,hand=fore+1;
  loft(upper,shell,[
    [-.337,.047,.043,0,0,.68,fore,.64],[-.326,.068,.067,0,0,.89,fore,.48],
    [-.302,.075,.068,0,0,1,fore,.29],[-.281,.065,.059,0,0,.65,fore,.17],
    [-.265,.073,.07],[-.246,.069,.063,0,0,.65],[-.213,.075,.072],
    [-.186,.072,.069],[-.122,.078,.075],[-.087,.079,.074],[-.055,.08,.076],
    [-.017,.072,.07],[.026,.059,.063,0,-.006*s,.89,chest,.15],
    [.046,.042,.049,0,-.018*s,.82,chest,.38],[.057,.023,.028,0,-.025*s,.74,chest,.65]
  ],14,.94,.107);
  // Reinforced round shoulder seam and a two-colour visibility band.
  loft(upper,panel,[[-.085,.081,.084],[-.071,.084,.085],[-.044,.084,.085],
    [-.006,.082,.085,0,-.003*s],[.024,.071,.074,0,-.014*s],[.05,.051,.056,0,-.027*s],
    [.058,.037,.038,0,-.043*s,.87,chest,.42]],14,1,.036);
  loft(upper,web,[[-.181,.077,.075],[-.173,.082,.079],[-.136,.082,.08],
    [-.131,.081,.078]],16,1,.02);
  loft(upper,signal,[[-.170,.083,.081],[-.148,.084,.082]],16,1,.02);
  // Tabs run down the outer sleeve. Only a little hardware lies on the bend.
  pad(upper,web,s*.077,-.13,.002,.013,.061,.039);
  pad(upper,oil,s*.089,-.128,.002,.004,.054,.033);
  pad(upper,armor,s*.093,-.131,.002,.002,.049,.028);
  for(const j of [-1,1]){
    tube(upper,web,[[s*.09,-.18,j*.033],[s*.092,-.134,j*.034],[s*.09,-.077,j*.033]],.0025);
    tube(upper,tape,[[s*.096,-.136,.02*j],[s*.096,-.124,0]],.0025);
  }
  for(let j=0;j<3;j++)pad(upper,oil,s*.095,-.151-.007*j,.002,.001,.0018,.017,.61,6);
  tube(upper,web,[[s*.062,-.224,.031],[s*.072,-.166,.042],[s*.068,-.087,.044],[s*.071,-.031,.04]],.003);
  tube(upper,panel,[[s*.062,-.224,-.031],[s*.072,-.166,-.042],[s*.068,-.087,-.044],[s*.071,-.031,-.04]],.003);
  pad(upper,signal,s*.096,-.098,.004,.001,.007,.018);
  loft(fore,shell,[[-.307,.025,.026,0,0,.57],[-.286,.036,.037],[-.257,.045,.042],
    [-.232,.055,.053],[-.221,.047,.044,0,0,.56],[-.207,.055,.053],
    [-.187,.055,.055,0,0,.79],[-.156,.062,.063],[-.114,.07,.067],
    [-.092,.066,.063,0,0,.68],[-.071,.074,.071],[-.048,.072,.066,0,0,.71,upper,.13],
    [-.027,.077,.072,0,0,.85,upper,.29],[.004,.066,.065,0,0,.95,upper,.58],
    [.026,.052,.054,0,0,.65,upper,.79]],14,.94,.095);
  // Articulated elbow shell, recessed gusset and wrist keeper.
  loft(fore,web,[[-.118,.068,.069],[-.11,.072,.074],[-.094,.071,.073]],14,.92);
  pad(fore,web,s*.035,-.061,-.04,.04,.073,.043,.71);
  pad(fore,rubber,s*.039,-.06,-.052,.039,.065,.041,.78);
  pad(fore,armor,s*.047,-.059,-.073,.033,.05,.021,.66);
  pad(fore,oil,s*.046,-.061,-.091,.013,.026,.006,.7);
  loft(fore,oil,[[-.29,.04,.04],[-.274,.044,.044],[-.25,.041,.041]],14,.85);
  for(let j=0;j<3;j++)tube(fore,web,[[s*.034,-.088+j*.019,-.091],
    [s*.056,-.086+j*.019,-.096],[s*.077,-.086+j*.019,-.083]],.0037);
  loft(fore,rubber,[[-.277,.042,.042],[-.27,.047,.046],[-.246,.052,.05]],14);
  pad(fore,web,s*.049,-.263,0,.008,.012,.03);
  if(s===1){
    // Analog field watch worn on the supporting wrist.
    tube(fore,oil,[[.043,-.262,0],[.062,-.262,0]],.027,12);
    tube(fore,steel,[[.062,-.262,0],[.065,-.262,0]],.021,12);
    tube(fore,panel,[[.065,-.262,0],[.067,-.262,0]],.017,12);
    tube(fore,tape,[[.068,-.262,0],[.068,-.273,.005]],.0019);
  }
  gloves({loft,pad,tube},s,hand);
}

function gloves({loft,pad,tube},s,hand,trim=web){
  const web=trim;
  // Palms use the weapon's local axes while in contact. The trigger hand
  // wraps around a near-vertical grip, the other hand cradles the fore-end.
  // Keep the hollow inside the grip clear. Dorsal reinforcement, padded
  // phalanges and leather highlights are on the exterior of the glove.
  if(s<0){
    loft(hand,leather,[
      [-.043,.013,.023,-.009,-.019],[-.031,.016,.033,-.011,-.023],
      [-.006,.018,.036,-.011,-.025],[.022,.018,.033,-.012,-.024],
      [.038,.013,.028,-.013,-.021],[.044,.008,.017,-.016,-.013]],12,.72);
    for(let j=0;j<4;j++){
      const y=.034-j*.02;
      const v=j===3?-.007:0;
      const points=[[-.026,y,.009+v],[-.023,y,.027+v],
        [-.001,y+.001,j?.033+v:.052],[.016,y+.002,j?.023+v:.065],
        [.018,y+.003,j?.007+v:.071]];
      tube(hand,rubber,points,[.0108,.0103,.0094,.009,.0065],8);
      pad(hand,web,-.038,y-.002,.008+v,.006,.008,.014,.71,7);
      pad(hand,oil,-.043,y-.002,.012+v,.004,.007,.008,.71,7);
      tube(hand,leather,[[-.017,y-.004,.032+v],[-.007,y-.004,j?.036+v:.049]],
        .0044,6);
    }
    tube(hand,leather,[[-.022,.014,-.029],[.001,.027,-.031],
      [.02,.03,-.017],[.023,.027,.007],[.019,.023,.018]],
      [.017,.014,.012,.011,.008],8);
    tube(hand,web,[[-.037,-.024,-.018],[-.041,0,-.023],[-.036,.024,-.023]],.003,6);
  }else{
    loft(hand,leather,[[-.035,.014,.026,-.006,.017],[-.029,.026,.042,-.003,.009],
      [-.017,.035,.045,0,.002],[-.004,.024,.037,-.002,.009],
      [.006,.01,.027,0,.019]],12,.74);
    for(let j=0;j<4;j++){
      const z=.034-j*.021,tip=.046-j*.003;
      tube(hand,rubber,[[.019,-.016,z],[-.012,-.02,z],[-.031,-.009,z],
        [-.032,.014,z],[-.029,tip-.007,z],[-.021,tip,z]],
        [.012,.011,.0106,.0101,.009,.006],8);
      pad(hand,web,-.023,-.017,z,.011,.008,.008,.7,8);
      pad(hand,oil,-.029,-.018,z,.008,.006,.007,.7,7);
      pad(hand,leather,-.039,.008,z,.004,.012,.008,.65,6);
    }
    tube(hand,leather,[[.019,-.008,-.021],[.032,.01,-.008],[.035,.037,.01],
      [.028,.05,.033],[.023,.054,.044]],[.018,.015,.012,.01,.007],8);
  }
}

function trousers({loft,pad,tube},s,hip){
  const knee=hip+1,ankle=knee+1;
  loft(hip,panel,[[-.452,.061,.068,0,0,.7,knee,.79],[-.417,.079,.082,0,0,.8,knee,.52],
    [-.389,.076,.078,0,0,.7,knee,.28],[-.367,.082,.089,-.005,0,.96,knee,.12],
    [-.346,.073,.078,0,0,.61],[-.319,.081,.092],[-.287,.087,.091],
    [-.235,.088,.102],[-.195,.099,.103],[-.159,.094,.095,0,0,.7],
    [-.113,.101,.112],[-.081,.103,.122,-.007],[-.035,.109,.124,-.01,0,.93,pelvis,.13],
    [.004,.091,.121,-.009,0,.82,pelvis,.36],[.045,.069,.096,0,0,.7,pelvis,.61]
  ],20,.87,.064);
  // Gusseted pockets stitched down the outer thigh.
  loft(hip,bag,[[-.293,.013,.045,-.005,s*.089,.65],[-.277,.025,.063,0,s*.094],
    [-.174,.026,.066,-.003,s*.1],[-.142,.018,.06,0,s*.097]],10,.53,.061);
  pad(hip,web,s*.119,-.174,0,.013,.029,.067);
  pad(hip,rubber,s*.132,-.184,0,.004,.013,.021);
  loft(knee,panel,[[-.307,.061,.064],[-.283,.064,.067],
    [-.25,.071,.077,-.004,0,.7],[-.216,.076,.084,-.008],[-.182,.075,.081,-.005,0,.64],
    [-.155,.083,.089,-.01],[-.128,.079,.085,-.008],[-.096,.073,.074,-.004,0,.71],
    [-.058,.077,.078,0,0,.92,hip,.17],[-.01,.078,.081,0,0,.98,hip,.4],
    [.031,.07,.072,0,0,.68,hip,.81]],18,.93,.077);
  loft(knee,rubber,[[-.117,.081,.086,-.001],[-.092,.08,.084]],14);
  loft(knee,web,[[-.116,.04,.024,.061],[-.082,.067,.034,.064],
    [-.023,.07,.043,.063],[.031,.061,.034,.062],[.049,.04,.023,.061]],12,.68);
  pad(knee,rubber,0,-.035,.094,.054,.068,.019,.77,12);
  loft(knee,armor,[[-.102,.028,.009,.098],[-.089,.046,.012,.1],[-.065,.056,.012,.107],
    [-.015,.052,.013,.107],[.018,.044,.01,.102],[.032,.028,.008,.095]],14,.66);
  for(let j=0;j<3;j++)pad(knee,oil,0,-.066+j*.023,.118,.025,.003,.002,.65,8);
  for(const m of sides){
    tube(knee,oil,[[m*.038,-.074,.108],[m*.044,-.033,.116],[m*.035,.008,.109]],.003);
    tube(knee,steel,[[m*.038,-.01,.11],[m*.038,-.01,.116]],.004,7);
  }
  loft(hip,rubber,[[-.367,.083,.088],[-.342,.087,.092]],18);
  tube(hip,web,[[s*.08,-.307,.018],[s*.123,-.272,.046],[s*.124,-.178,.061],[s*.111,-.142,.044]],.003);
  pad(hip,web,s*.119,-.235,0,.005,.008,.061);
  pad(hip,oil,s*.122,-.225,0,.007,.042,.012);
  // Bloused trouser cuffs meet laced waterproof boots.
  loft(knee,leather,[[-.409,.055,.068,0,0,.7,ankle,.83],[-.378,.066,.079,0,0,.95,ankle,.37],[-.302,.069,.073],
    [-.277,.073,.074]],14,.82);
  loft(knee,panel,[[-.308,.072,.081],[-.284,.085,.087],[-.268,.078,.079],
    [-.255,.083,.081],[-.241,.076,.074]],14,.85,.059);
  for(let i=0;i<4;i++){
    for(const m of sides){
      const y=-.369+.018*i;
      tube(knee,web,[[m*.032,y,.069],[0,y+.009,.082],[-m*.032,y+.018,.068]],.004);
    }
  }
  const front=.056;
  for(const m of sides){
    tube(ankle,web,[[m*.058,.026,.048],[m*.067,-.015,.092],[m*.066,-.036,.13],[m*.06,-.045,.162]],.004);
    tube(ankle,rubber,[[m*.058,.034,-.043],[m*.07,-.02,-.04],[m*.068,-.064,-.054]],.007);
    for(let j=0;j<5;j++){
      const z=.074+.013*j,y=.049-.011*j;
      tube(ankle,oil,[[m*.037,y,z-.015],[m*.037,y,z]],.007,6);
      tube(ankle,bag,[[m*.037,y,z],[0,y-.002,z+.014],[-m*.035,y-.011,z+.014]],.003,5);
    }
  }
  loft(ankle,oil,[[-.096,.071,.143,front],[-.081,.078,.152,front],
    [-.065,.078,.152,front]],16,.68);
  loft(ankle,leather,[[-.065,.075,.15,front],[-.044,.074,.145,front],
    [-.018,.071,.131,.047],[-.005,.065,.109,.028],[.024,.061,.089,.008],
    [.056,.062,.079,-.002]],16,.74);
  pad(ankle,rubber,0,-.043,.152,.067,.025,.054,.8,16);
  for(let j=0;j<7;j++){
    const z=-.06+.039*j;
    pad(ankle,oil,0,-.091,z,j===6?.058:.068,.009,.012,.6,8);
  }
}



// Rigid respirator and its elastomer bellows. Paired sloping intake
// cassettes seat against the cheeks, below the continuous goggle gasket.
function face({loft,pad,tube,visor}){
  const b=15;
  loft(b,panel,[[-.161,.054,.062,.013],[-.145,.068,.081,.009],
    [-.126,.074,.087,.01],[-.096,.082,.098,.01],[-.065,.087,.097,.009],
    [-.022,.09,.101,.005],[.04,.089,.104],[.087,.078,.09,-.006],
    [.121,.054,.063,-.009],[.133,.02,.034,-.01]],24,1,.041);
  loft(b,seal,[[-.006,.094,.107],[.044,.093,.107]],24);
  loft(b,rubber,[[-.145,.04,.054,.048,0,.53],[-.133,.064,.069,.042],
    [-.109,.081,.078,.039],[-.066,.085,.088,.036],
    [-.041,.079,.079,.044],[-.022,.062,.067,.059],[.006,.022,.036,.092]],24,.78,.014);
  loft(b,armor,[[-.133,.032,.019,.088],[-.12,.046,.024,.095],
    [-.091,.052,.024,.105],[-.062,.047,.018,.117],
    [-.032,.029,.014,.119],[-.004,.012,.01,.119]],16,.65);
  for(const s of sides){
    // Bonded cheek frame follows the taper of the jaw, with a recessed
    // angled louvre and captive corner pins. The outer edge turns rearward.
    function vent(color,ratio,depth){
      const layers=[[-.112,.017,.045,.097],[-.103,.028,.051,.102],
        [-.064,.031,.064,.096],[-.049,.024,.069,.09],[-.043,.015,.07,.088]];
      const pts=layers.map(([y,w,x,z])=>{
        const t=1-ratio;
        return [-.077+(y+.077)*ratio,w*ratio,.012*ratio,z+depth+t*(.095-z),s*(x+t*(.059-x))];
      });
      loft(b,color,pts,12,.47,0,-s*.76);
    }
    vent(seal,1.13,0);vent(armor,1,.006);vent(oil,.85,.015);vent(seal,.76,.018);
    for(let j=0;j<6;j++){
      const x=.052+j*.0032,y=-.099+j*.008,z=.126-j*.0024;
      const r=j===5?.012:j===0?.014:.017;
      tube(b,rubber,[[s*(x-r),y,z+.94*r],[s*x,y+.001,z+.003],[s*(x+r),y,z-.94*r]],.0026,5);
    }
    for(const [x,y,z] of [[.077,-.058,.108],[.048,-.104,.137]]){
      tube(b,steel,[[s*x,y,z-.004],[s*(x+.002),y,z]],.0024,6);
    }
    tube(b,oil,[[s*.008,0,.13],[s*.021,-.018,.134],[s*.043,-.044,.126],
      [s*.022,-.096,.132],[s*.02,-.126,.113]],.004,7);
    tube(b,web,[[s*.097,-.01,-.021],[s*.094,-.025,.036],[s*.079,-.056,.086]],.009);
    tube(b,seal,[[s*.085,-.022,-.073],[s*.084,-.077,-.019],[s*.067,-.123,.044],[s*.035,-.139,.079]],.008);
    pad(b,armor,s*.081,-.08,-.003,.009,.013,.018);
    // Low-profile ear cup, metal headband and rotating hinge.
    pad(b,seal,s*.093,.001,-.024,.017,.059,.047,.85,14);
    pad(b,armor,s*.104,.002,-.026,.019,.052,.041,.8,14);
    pad(b,rubber,s*.119,.004,-.026,.009,.036,.029,.8,12);
    for(const j of sides){
      tube(b,steel,[[s*.104,.062,-.026],[s*.12,.04,-.024+j*.018],
        [s*.127,.005,-.024+j*.033],[s*.126,-.017,-.024+j*.026]],.0028,6);
      tube(b,oil,[[s*.122,-.009,-.026+.028*j],[s*.13,-.009,-.026+.028*j]],.006,9);
    }
    tube(b,web,[[s*.093,.005,.065],[s*.099,.008,.044],[s*.105,.019,-.002]],.012,8);
    for(let j=0;j<4;j++)pad(b,seal,s*.127,.018-j*.009,-.026,.002,.002,.013,.8,6);
  }
  for(let j=0;j<5;j++){
    const y=-.029-j*.007;
    tube(b,seal,[[-.012,y,.134],[0,y+.005,.139],[.012,y,.134]],.0019,6);
  }
  for(const [z,r,t] of [[.117,.025,seal],[.133,.021,armor],[.138,.017,oil],[.141,.014,seal]])
    tube(b,t,[[0,-.09,z],[0,-.09,z+.005]],r,18);
  for(let j=-2;j<=2;j++){
    const x=.012-j*j*.001;
    tube(b,rubber,[[-x,-.09+.004*j,.147],[x,-.09+.004*j,.147]],.0011,5);
  }
  // The rim follows the actual lens curvature rather than a flat strip.
  visor(seal,.107,.038,.132);
  visor(glass,.099,.03,.137);
  for(const t of sides){
    const points=[];
    for(let i=-14;i<=14;i++){
      const f=i/14,x=f*.089;
      points.push([x,.012+.033*t+.017*Math.exp(-45*f*f)*Math.max(0,-t)-.004*f*f+.004*t*f*f,.132-.06*(x/.109)**2]);
    }
    tube(b,oil,points,.0038,6);
    for(const m of sides){
      tube(b,rubber,[[m*.089,.012+t*.034,.093],[m*.098,.012+t*.026,.082],[m*.103,.012+t*.014,.076],[m*.103,.012,.073]],.005,8);
      pad(b,armor,m*.102,.013,.067,.006,.015,.007);
      tube(b,steel,[[m*.102,.012,.067],[m*.11,.012,.067]],.003,7);
    }
  }
  tube(b,oil,[[-.118,-.021,-.011],[-.123,-.042,.042],[-.112,-.072,.102],
    [-.083,-.111,.134],[-.052,-.118,.145]],.0034,7);
  tube(b,seal,[[-.062,-.118,.144],[-.041,-.116,.148],[-.031,-.113,.148]],[.008,.011,.008],10);
}


// Shallow-cut composite helmet. Side rails, optic dovetail and retention
// elastics all belong to one detachable skin island.
function shellPlate({loft,pad,tube}){
  const b=15;
  loft(b,panel,[[.047,.114,.131,-.006],[.055,.118,.134,-.006],[.075,.117,.131,-.007],
    [.098,.108,.121,-.009],[.121,.095,.108,-.01],[.139,.069,.081,-.012],
    [.152,.04,.054,-.011],[.157,.021,.026,-.01]],36,.94,.019);
  loft(b,seal,[[.043,.115,.136,-.003],[.048,.12,.14,-.003],[.053,.118,.135,-.003]],24,.91);
  loft(b,armor,[[.052,.118,.135,-.006],[.057,.12,.135,-.006],
    [.065,.119,.134,-.006]],36,.92);
  loft(b,web,[[.065,.119,.134,-.006],[.072,.118,.134,-.006]],36,.92);
  // Injection-moulded shroud and the dovetail receiver.
  pad(b,armor,0,.079,.124,.038,.021,.007,.45,12);
  pad(b,rubber,0,.11,.105,.022,.012,.009);
  for(const s of sides){
    tube(b,armor,[[s*.038,.059,.126],[s*.031,.096,.119],[s*.017,.118,.106],[0,.12,.107]],.006,7);
    tube(b,oil,[[s*.034,.066,.126],[s*.034,.066,.134]],.005,9);
    tube(b,steel,[[s*.034,.066,.134],[s*.034,.066,.135]],.002,6);
    tube(b,seal,[[s*.106,.074,.056],[s*.096,.074,.077],[s*.074,.078,.104],[s*.046,.069,.126],[s*.034,.066,.13]],.0026);
    tube(b,web,[[s*.04,.119,.103],[s*.048,.137,.065],[s*.045,.155,.016],
      [s*.044,.154,-.039],[s*.046,.126,-.091],[s*.049,.091,-.128]],.0068,7);
    for(let i=0;i<5;i++){
      const a=i*.13;
      tube(b,armor,[[s*(.119-.014*a),.096,-.047+.014*i],
        [s*(.111-.009*a),.101,-.047+.014*i]],.003,7);
    }
    tube(b,web,[[s*.083,.074,.091],[s*.079,.109,.083],[s*.063,.137,.038],
      [s*.058,.144,-.019],[s*.061,.128,-.069],[s*.077,.09,-.101],[s*.087,.067,-.105]],.0033,6);
    tube(b,oil,[[s*.028,.112,.104],[-s*.026,.144,.057],[-s*.034,.154,-.032],[-s*.023,.126,-.104]],.0028);
    for(let i=-2;i<=2;i++){
      const x=.117-.002*i*i;
      pad(b,armor,x*s,.089,-.012+i*.019,.006,.005,.008,.47,8);
      pad(b,oil,(x+.004)*s,.089,-.012+i*.019,.004,.003,.005,.4,6);
    }
    pad(b,rubber,s*.105,.097,.026,.005,.012,.018,.71);
    pad(b,web,s*.104,.102,-.05,.006,.011,.029);
  }
  pad(b,seal,0,.09,.11,.034,.031,.014,.52,10);
  pad(b,armor,0,.086,.128,.024,.022,.006,.55,10);
  pad(b,seal,0,.084,.135,.017,.014,.003,.46,8);
  pad(b,web,0,.083,.138,.013,.006,.0014,.4,8);
  pad(b,oil,0,.083,.14,.011,.003,.001,.4,8);
  pad(b,steel,0,.1,.134,.011,.001,.0016);
  for(const s of sides)pad(b,rubber,.019*s,.084,.133,.002,.012,.005);
  for(const s of sides){
    tube(b,rubber,[[s*.043,.053,-.127],[s*.041,.105,-.111],[s*.037,.139,-.078],
      [s*.034,.156,-.022],[s*.031,.151,.032],[s*.03,.13,.079],[s*.028,.106,.108]],.005,6);
    pad(b,panel,s*.109,.079,-.009,.012,.016,.065,.57,10);
    pad(b,oil,s*.119,.078,-.009,.004,.007,.054,.5,8);
    for(let i=-2;i<=2;i++)pad(b,edge,s*.123,.077,-.011+i*.02,.002,.006,.005,.6,6);
    for(const j of [-1,1])tube(b,steel,[[s*.021,.087+j*.011,.128],[s*.021,.087+j*.011,.132]],.003,6);
  }
  pad(b,seal,0,.071,-.132,.058,.024,.012);
  pad(b,armor,0,.086,-.133,.048,.011,.013);
  for(const s of sides){
    pad(b,web,.046*s,.081,-.14,.007,.021,.006);
    tube(b,seal,[[.048*s,.093,-.135],[.069*s,.084,-.12],[.085*s,.072,-.108],[.104*s,.04,-.075]],.003);
  }
  for(const s of sides)pad(b,signal,.027*s,.071,-.145,.019,.008,.002);
}

function texture(bytes,width,height,name){
  let t;
  if(name==='patrol-dye' && typeof document!=='undefined'){
    // The diffuse bounce sampler in the transport scene accepts CanvasImageSource.
    const canvas=document.createElement('canvas');
    canvas.width=width;canvas.height=height;
    const ctx=canvas.getContext('2d'),rgba=ctx.createImageData(width,height);
    rgba.data.set(bytes);ctx.putImageData(rgba,0,0);
    t=new T.CanvasTexture(canvas);
    t.flipY=false;
  }else t=new T.DataTexture(bytes,width,height);
  t.name=name;t.needsUpdate=true;
  return t;
}

// The three sRGB channels pack independent tileable dye fields for the
// overgarment, woven webbing and hard equipment. One shared mip chain keeps
// distant sleeves stable. Roughness/metalness use the second UV as a key.
function ripstop(){
  const n=512,rgba=new Uint8Array(n*n*4),normal=new Uint8Array(n*n*4);
  const elevation=new Float32Array(n*n);
  let seed=31353;
  function random(){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  }
  const at=(i,j)=>(i&511)+((j&511)<<9);
  const field=new Float32Array(n*n);
  for(let step=64;step>=2;step/=2){
    const a=new Float32Array(n*n);
    for(let y=0;y<n;y+=step)for(let x=0;x<n;x+=step)a[at(x,y)]=random()-.5;
    const weight=(step/64)**.33;
    for(let y=0;y<n;y++){
      const j=y-y%step,v=(y-j)/step;
      for(let x=0;x<n;x++){
        const i=x-x%step,u=(x-i)/step;
        field[at(x,y)]+=weight*((1-v)*((1-u)*a[at(i,j)]+u*a[at(i+step,j)])+
          v*((1-u)*a[at(i,j+step)]+u*a[at(i+step,j+step)]));
      }
    }
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=at(x,y),grain=random()-.5,damask=field[i]+.12*grain;
    // Cut the larger pools of dye into two interlocking scales.
    const lichen=field[at(x*2,y*2)];
    const dyed=damask>.32?24:damask>.14?12:damask>-.07?-2:damask>-.34?-15:-25;
    const thread=(x%16<2||y%16<2), twill=((x+2*y)&7)<3;
    const warp=thread?6:twill?-5:0;
    const cloth=105+dyed+grain*20+warp+(lichen>.38?11:lichen<-.38?-13:0);
    const nylon=106+damask*22+grain*23+((y&3)===0?-9:4);
    const hard=108+grain*14+damask*15+(grain>.483?14:0);
    rgba.set([cloth,nylon,hard,255],i*4);
    elevation[i]=(thread?.23:0)+grain*.34+(twill?.21:0)+.12*damask;
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const dx=elevation[at(x-1,y)]-elevation[at(x+1,y)];
    const dy=elevation[at(x,y-1)]-elevation[at(x,y+1)];
    const scale=127/Math.hypot(dx,dy,1);
    normal.set([128+dx*scale,128+dy*scale,128+scale,255],at(x,y)*4);
  }
  // Bake a weathered crackle mask in the unused alpha of the existing
  // normal texture. Periodic, warped cells avoid seams and a new sampler.
  const centers=Float32Array.from({length:512},()=>.12+random()*.76);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=at(x,y),u=x/32+.16*field[i],v=y/32+.16*field[at(y,-x)];
    let a=8,b=8;
    const ix=Math.floor(u),iy=Math.floor(v);
    for(let cy=iy-1;cy<=iy+1;cy++)for(let cx=ix-1;cx<=ix+1;cx++){
      const k=((cy&15)*16+(cx&15))*2;
      const d=(u-cx-centers[k])**2+(v-cy-centers[k+1])**2;
      if(d<a){b=a;a=d}else if(d<b)b=d;
    }
    const crack=Math.max(0,1-25*(b-a))*Math.min(1,Math.max(0,.47+field[at(x*2,y*2)]));
    normal[i*4+3]=Math.round(255*crack);
  }
  const map=texture(rgba,n,n,'patrol-dye'),normalMap=texture(normal,n,n,'patrol-ripstop');
  map.colorSpace=T.SRGBColorSpace;
  for(const t of [map,normalMap]){
    t.generateMipmaps=true;t.wrapS=t.wrapT=T.RepeatWrapping;
    t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.anisotropy=4;
  }
  const finish=texture(new Uint8Array([
    255,218,0,255, 255,191,0,255, 255,165,2,255, 255,136,24,255,
    255,88,205,255, 255,32,105,255, 255,193,0,255, 255,145,23,255,
  ]),8,1,'patrol-surface');
  finish.channel=1;
  return {map,normalMap,roughnessMap:finish,metalnessMap:finish};
}

export function dressPatrol(mat,band){
  mat.customProgramCacheKey=()=> 'sentinel-fabric-v5';
  mat.onBeforeCompile=shader=>{
    shader.uniforms.patrolBand=band;
    shader.uniforms.patrolRelief={value:armorRelief()};
    shader.fragmentShader='uniform sampler2D patrolRelief; uniform vec3 patrolBand;\n'+shader.fragmentShader.replace(
      '#include <map_fragment>',`
        float code=floor(vRoughnessMapUv.y);
        float finishId=mod(code,8.);
        float die=floor(code/8.);
        vec4 stamp=vec4(.502,.502,0.,0.);
        if(die>.5){
          vec2 footprint=fwidth(vMapUv);
          float distanceFade=1.-smoothstep(.021,.1,max(footprint.x,footprint.y));
          float k=die-1.;
          vec2 tile=vec2(mod(k,3.),floor(k/3.));
          vec2 at=(tile*384.+8.+368.*vMapUv)/1152.;
          stamp=mix(stamp,texture2D(patrolRelief,at),distanceFade);
        }
        float kit=floor(vRoughnessMapUv.x*8.);
        vec3 dye=texture2D(map,vMapUv).rgb;
        vec4 micro=texture2D(normalMap,vNormalMapUv);
        float cloth=1.-step(.5,kit);
        float strap=float(kit==1.||kit==6.);
        float lens=float(kit==5.);
        float pigment=mix(mix(dye.b,dye.g,strap),dye.r,cloth);
        if(finishId==2.)pigment=mix(.126,pigment,.39)*(1.-.51*micro.a);
        if(finishId==3.)pigment*=.85+1.4*(dye.g-.12);
        if(finishId==1.)pigment*=1.-.27*micro.a;
        diffuseColor.rgb*=mix(pigment,.164,lens);
        if(kit==6.)diffuseColor.rgb*=patrolBand;
        if(finishId==4.){
          // Offset rings of burnished mail. Fade before the rings alias.
          vec2 q=vMapUv*63.;
          float size=max(fwidth(q.x),fwidth(q.y));
          q.x+=.5*mod(floor(q.y),2.);
          vec2 oval=fract(q)-.5;
          oval.y+=.34*oval.x*(mod(floor(q.y),2.)*2.-1.);
          float d=length(oval*vec2(.82,1.22));
          float links=1.-smoothstep(.035,.148,abs(d-.32));
          diffuseColor.rgb*=mix(.27+links*(1.49+oval.y*3.),1.,smoothstep(.12,.53,size));
        }
        if(finishId==6.){
          vec2 p=vMapUv*vec2(12.,29.);
          float plait=sin((p.x+p.y)*6.283)*.77+sin((p.x-p.y)*6.283)*.23;
          diffuseColor.rgb*=.83+.51*plait*(1.-smoothstep(.12,.58,max(fwidth(p.x),fwidth(p.y))));
        }
      `).replace('#include <color_fragment>',`
        #include <color_fragment>
        if(die>.5){
          vec3 inlay=die>=7.?vec3(.75,.196,.021):vec3(.53,.273,.078);
          diffuseColor.rgb=mix(diffuseColor.rgb,inlay*(.76+dye.b),stamp.b*.95);
          diffuseColor.rgb*=1.-.98*stamp.a;
        }
      `).replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor+(.155-dye.b)*.9,.1,.95);
        if(finishId==2.)roughnessFactor=.32+.32*micro.a+(.155-dye.b);
        if(finishId==1.)roughnessFactor+=.16*micro.a;
        roughnessFactor=mix(roughnessFactor,.26,stamp.b);
      `).replace('#include <normal_fragment_maps>',`
        vec3 weave=micro.xyz*2.-1.;
        weave.xy*=normalScale*(.2+.8*cloth+.51*strap)*(1.-lens);
        if(finishId==1.||finishId==2.)weave.xy*=.32;
        if(finishId==3.)weave.xy*=1.18;
        weave.xy+=(stamp.rg-vec2(.502))*1.08;
        normal=normalize(tbn*weave);
      `).replace('#include <opaque_fragment>',`
        // A curved, copper-coated shield. The upper and lower lobes follow
        // the reflected world horizon and fade with the scene lighting.
        if(finishId==1.||finishId==2.||finishId==6.){
          // Broad reflected sky and a cool horizon on the bevels. The
          // scene's ordinary direct, environment and shadow terms stay live.
          vec3 V=normalize(vViewPosition);
          vec3 R=inverseTransformDirection(reflect(-V,normal),viewMatrix);
          float fres=pow(1.-saturate(dot(V,normal)),3.);
          float strip=exp(-abs(R.y+.16*R.x-.42)*15.);
          float glint=pow(saturate(dot(R,normalize(vec3(-.69,.22,.69)))),36.);
          float sky=.041+.27*smoothstep(-.03,.29,R.y)+1.19*strip+1.57*glint;
          sky+=.62*exp(-abs(R.y+.21*R.z-.68)*38.)*smoothstep(-.6,.4,R.x);
          sky+=.28*exp(-abs(R.y+.49)*17.);
          if(finishId==1.)outgoingLight*=.68;
          if(finishId==2.)sky*=1.28;
          vec3 tint=finishId!=2.?diffuseColor.rgb:vec3(.12);
          outgoingLight+=sky*(tint+.11*fres)*vec3(.93,.99,1.07);
        }
        if(finishId==3.){
          float pile=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
          outgoingLight+=diffuseColor.rgb*(.055+.73*pile);
        }
        if(finishId==5.)outgoingLight+=vec3(2.1,.46,.032);
        if(lens>.5){
          vec3 view=normalize(vViewPosition);
          vec3 ray=inverseTransformDirection(reflect(-view,normal),viewMatrix);
          float edge=pow(1.-saturate(dot(normal,view)),3.);
          float h=ray.y+(dye.g-.15)*.09;
          vec2 uv=vec2(ray.x+.48*ray.z,h)*vec2(.48,.24);
          float relief=texture2D(map,uv).r-.15;
          float sky=smoothstep(.005,.135,h+relief*.51);
          float band=exp(-abs(h-.2)*18.);
          vec3 coat=mix(vec3(.07,.021,.025),vec3(1.24,.43,.065),sky);
          coat+=vec3(1.63,1.18,.46)*band;
          coat*=1.+relief*(.83+1.13*band);
          coat+=vec3(1.,.91,.63)*pow(saturate(dot(ray,vec3(-.577,.321,.751))),90.)*3.;
          coat=mix(coat,vec3(.35,.62,.78),edge);
          outgoingLight=coat*(.12+.98*dot(totalDiffuse,vec3(.68,.31,.01)))+
            totalSpecular*.88+totalEmissiveRadiance;
        }
      #include <opaque_fragment>`);
  };
}

// Short-range occlusion in bind space. Only neighbouring surfaces on the
// same attachment can shade each other, so there are no baked arm shadows
// across the vest when a soldier raises his rifle.
function occlude(g){
  const {position:p,normal:n,skinIndex:b,color:c,uv1:k}=g.attributes;
  const grid=new Set(),cell=.009;
  const key=(j,x,y,z)=>j*16777216+(x+80)*65536+y*256+z;
  const px=i=>p.getX(i)/cell,py=i=>p.getY(i)/cell,pz=i=>p.getZ(i)/cell;
  for(let i=0;i<p.count;i++)grid.add(key(b.getX(i),Math.round(px(i)),Math.round(py(i)),Math.round(pz(i))));
  const faces=g.index.array;
  for(let f=0;f<faces.length;f+=3){
    const i=faces[f],j=faces[f+1],l=faces[f+2];
    grid.add(key(b.getX(i),Math.round((px(i)+px(j)+px(l))/3),Math.round((py(i)+py(j)+py(l))/3),Math.round((pz(i)+pz(j)+pz(l))/3)));
  }
  for(let i=0;i<p.count;i++){
    if(k.getX(i)===5.5/8)continue;
    const x=px(i),y=py(i),z=pz(i),bone=b.getX(i);
    let shade=0;
    for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++)for(let w=-1;w<=1;w++){
      const cos=n.getX(i)*u+n.getY(i)*v+n.getZ(i)*w;
      if(cos<.45)continue;
      for(let step=1;step<=3;step++){
        if(grid.has(key(bone,Math.round(x)+u*step,Math.round(y)+v*step,Math.round(z)+w*step))){
          shade+=cos/(1+.5*step); break;
        }
      }
    }
    const ao=Math.max(.38,1-shade*.118);
    c.setXYZ(i,c.getX(i)*ao,c.getY(i)*ao,c.getZ(i)*ao);
  }
}

const wardrobe=new Map();
export function patrolOutfit(id){
  if(id==='patrol')return patrolUniform();
  if(id!=='knight'&&id!=='pioneer')throw new RangeError('Unknown patrol outfit: '+id);
  if(!wardrobe.has(id)){
    const kit=[surface(true),surface(true),surface(true)];
    forgeOutfit(id,...kit,gloves);
    const parts=kit.map(q=>q.finish());
    wardrobe.set(id,{parts,supports:parts.map(buildSupport)});
  }
  return wardrobe.get(id);
}
let shared;
export function patrolUniform(){
  if(shared)return shared;
  const body=surface(),head=surface(),helmet=surface();
  coat(body);face(head);shellPlate(helmet);
  for(const s of sides){
    const b=s<0?3:9;
    sleeve(body,s,b);trousers(body,s,b+3);
  }
  const parts=[body.finish(),head.finish(),helmet.finish()];
  // Only a small set of skin-space extremes is needed to support a fallen
  // actor. The set is generated once, never by traversing vertices per tick.
  const supports=parts.map(buildSupport);
  shared={parts,maps:ripstop(),supports};
  return shared;
}

function buildSupport(g){
  const {position,skinIndex,skinWeight}=g.attributes;
  const marks=new Set(),point=V();
  for(let b=0;b<offsets.length;b++){
    const samples=[];
    for(let i=0;i<position.count;i++)if(skinIndex.getX(i)===b && skinWeight.getX(i)>.55)samples.push(i);
    if(!samples.length)continue;
    for(const x of [-1,0,1])for(const y of [-1,0,1])for(const z of [-1,0,1]){
      if(!x&&!y&&!z)continue;
      let low=Infinity,index;
      for(const i of samples){
        point.fromBufferAttribute(position,i);
        const d=x*point.x+y*point.y+z*point.z;
        if(d<low){index=i;low=d;}
      }
      marks.add(index);
    }
  }
  return Array.from(marks);
}
