// Original Sentinel patrol. Garment blocks, stitched boots and sling rigging
// are adapted from this project's own frost_patrol.js tailoring code. Only
// positions in metres and analytically generated skin weights are used.
import * as T from '../vendor/three/build/three.module.js';
const TAU=Math.PI*2, V=(...xyz)=>new T.Vector3(...xyz), sides=[-1,1];
const oil=0x1b1e23,rubber=0x30323a,shell=0x63727a,panel=0x3e4b57,
  web=0x474039,tape=0xe8d2a0,edge=0x9c896c,bag=0x77674e,
  signal=0xc14d24,steel=0xaaa39a,leather=0x463d36,seal=0x14171e,glass=0xe7a653;
const pelvis=0,chest=1,neck=2;
export const offsets=[[0,.95,0],[0,1.29,0],[0,1.51,0]];
// Paired shoulder, elbow, palm, hip, knee and ankle reference stations.
for(const s of sides)offsets.push([s*.185,1.495,0],[s*.185,1.175,0],
  [s*.185,.885,0],[s*.1,.91,0],[s*.1,.49,0],[s*.1,.09,0]);

// Closed garment sections with an adjustable curvature and fabric tension.
// Heights are local to a joint. Near articulated creases only the inner
// sleeve is blended, so the rigid hardware on top never stretches.
offsets.push([0,1.695,0]); // eye station
function surface(){
  const pos=[],idx=[],uv=[],colors=[],indices=[],weights=[],seams=[],response=[];
  const hue=new T.Color();
  const count=()=>pos.length/3;
  const add=(bone,x,y,z,u,v,tone,shade=1,blend=-1,w=0)=>{
    const off=offsets[bone];
    pos.push(off[0]+x,off[1]+y,off[2]+z);
    indices.push(bone,blend<0?bone:blend,0,0);
    weights.push(1-w,w,0,0);
    const tile=tone===glass?5:tone===steel?4:tone===oil||tone===seal?3:
      tone===rubber||tone===leather?2:tone===panel||tone===shell?0:1;
    response.push((tile+.5)/6,.5);
    uv.push(tile===5?.5:u,tile===5?.5:v);
    hue.setHex(tone);
    // The diffuse map encodes the real mean cloth albedo for the ship's
    // bounce-light sampler. Vertex tints restore the individual dyes.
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
  function loft(key,color,rows,n=14,power=.93,wrinkle=0){
    const start=count(), repeats=Math.max(1,Math.round(9*Math.max(...rows.map(r=>r[1]+r[2]))));
    for(let l=0;l<rows.length;l++){
      const [y,a,b,z=0,x=0,shade=1,blend=-1,w=0]=rows[l];
      const row=count(),phase=key*2.13+l*.19;
      for(let j=0;j<=n;j++){
        const angle=TAU*j/n,s=Math.sin(angle),t=Math.cos(angle);
        const fold=wrinkle*(Math.sin(angle*3+phase+12*y)*.47+Math.cos(angle*6+32*y-phase)*.37+
          Math.sin(angle*4+42*y+phase)*.41);
        const gather=wrinkle*b*(.73*Math.sin(2*angle+phase)+.42*Math.cos(angle-11*y));
        add(key,x+curve(s,power)*a*(1+fold),y+gather,z+curve(t,power)*b*(1+fold),
          j/n*repeats,y*2.8,color,shade*(1+fold*1.5),blend,w);
      }
      seams.push([row,row+n]);
      if(l)join(row-n-1,row,n);
    }
    cap(start,n,false);cap(count()-n-1,n,true);
  }
  function pad(key,color,x,y,z,a,h,b,power=.6,n=10){
    loft(key,color,[[-1,.76,.57],[-.7,1,.85],[.66,1,1],[1,.76,.85]].map(
      ([v,f,o])=>[y+v*h,a*f,b*f,z,x,o]),n,power);
  }
  function tube(key,color,points,r,n=5){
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
  }
  function visor(color,w,h,z){
    const n=24;
    for(let j=0;j<=6;j++){
      const t=(j-3)/3,row=count();
      for(let i=0;i<=n;i++){
        const f=i*2/n-1;
        const x=w*f*(1-.082*Math.pow(t,4));
        const y=.012+h*t+.017*Math.exp(-45*f*f)*Math.max(0,-t)-.005*f*f;
        // The seal and narrower lens share one radius of curvature.
        const d=z-.061*(x/.109)**2-.004*t*t;
        add(15,x,y,d,i/n,j/6,color,.71+.39*t+.72*Math.pow(Math.max(0,1-Math.abs(t-.36)*2),2));
      }
      if(j)join(row-n-1,row,n);
    }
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
    g.setIndex(idx);g.addGroup(0,idx.length,0);g.computeVertexNormals();
    const normals=g.attributes.normal;
    const a=V(),b=V();
    for(const [i,j] of seams){
      a.fromBufferAttribute(normals,i).add(b.fromBufferAttribute(normals,j)).normalize();
      normals.setXYZ(i,a.x,a.y,a.z);normals.setXYZ(j,a.x,a.y,a.z);
    }
    g.computeBoundingSphere();
    return g;
  }
  return {loft,pad,tube,visor,finish};
}

function coat({loft,pad,tube}){
  loft(pelvis,panel,[[-.125,.146,.086,-.007,0,.47],[-.099,.181,.128,-.008],
    [-.065,.176,.128,-.006],[.014,.186,.139],[.107,.176,.125]],18,.86,.052);
  loft(chest,shell,[
    [-.346,.153,.117,-.004,0,.7,pelvis,.86],[-.337,.167,.121,-.004,0,.92,pelvis,.81],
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
    pad(chest,tape,x,-.11,z+.047,.009,.003,.002);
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
  pad(chest,oil,-.149,.036,-.131,.034,.085,.039);
  tube(chest,rubber,[[-.153,.11,-.148],[-.153,.155,-.148],[-.176,.286,-.17]],[.012,.009,.004],6);
  for(let i=0;i<4;i++)pad(chest,edge,-.149,.081-.011*i,-.168,.02,.002,.003,.64,6);
  tube(chest,oil,[[-.172,.105,-.13],[-.214,.15,-.04],[-.187,.19,.064],[-.155,.11,.115]],.008);
}


function sleeve({loft,pad,tube},s,upper){
  const fore=upper+1,hand=fore+1;
  loft(upper,shell,[
    [-.346,.057,.055,0,0,.68,fore,.77],[-.326,.068,.067,0,0,.89,fore,.57],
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
  pad(upper,panel,s*.077,-.13,.004,.013,.059,.036);
  pad(upper,edge,s*.087,-.112,.004,.006,.014,.026);
  loft(fore,shell,[[-.307,.025,.026,0,0,.57],[-.286,.036,.037],[-.257,.045,.042],
    [-.232,.055,.053],[-.221,.047,.044,0,0,.56],[-.207,.055,.053],
    [-.187,.055,.055,0,0,.79],[-.156,.062,.063],[-.114,.07,.067],
    [-.092,.066,.063,0,0,.68],[-.071,.074,.071],[-.048,.072,.066,0,0,.71,upper,.13],
    [-.027,.077,.072,0,0,.85,upper,.29],[.004,.066,.065,0,0,.95,upper,.58],
    [.026,.052,.054,0,0,.65,upper,.79]],14,.94,.095);
  pad(fore,panel,s*.038,-.063,-.038,.038,.069,.041,.8);
  for(let j=0;j<3;j++)tube(fore,web,[[s*.035,-.088+j*.019,-.078],
    [s*.056,-.086+j*.019,-.068],[s*.076,-.086+j*.019,-.045]],.0037);
  loft(fore,rubber,[[-.277,.042,.042],[-.27,.047,.046],[-.246,.052,.05]],14);
  pad(fore,web,s*.049,-.263,0,.008,.012,.03);
  if(s===1){
    // Analog field watch worn on the supporting wrist.
    tube(fore,oil,[[.043,-.262,0],[.062,-.262,0]],.027,12);
    tube(fore,steel,[[.062,-.262,0],[.065,-.262,0]],.021,12);
    tube(fore,panel,[[.065,-.262,0],[.067,-.262,0]],.017,12);
    tube(fore,tape,[[.068,-.262,0],[.068,-.273,.005]],.0019);
  }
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
  for(let j=0;j<3;j++)pad(knee,edge,0,-.061+j*.026,.112,.027,.003,.004,.65,8);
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
  loft(ankle,oil,[[-.096,.071,.143,front],[-.081,.078,.152,front],
    [-.065,.078,.152,front]],16,.68);
  loft(ankle,leather,[[-.065,.075,.15,front],[-.044,.074,.145,front],
    [-.018,.071,.131,.047],[-.005,.065,.109,.028],[.024,.061,.089,.008],
    [.056,.062,.079,-.002]],16,.74);
  pad(ankle,rubber,0,-.043,.152,.068,.029,.054,.8,12);
  for(let j=0;j<7;j++){
    const z=-.06+.039*j;
    pad(ankle,oil,0,-.091,z,j===6?.058:.068,.009,.012,.6,8);
  }
}



// The liner, mask and communications set stay on the wearer if the shell
// breaks away. The convex lens has its own profile, finish and amber coating.
function face({loft,pad,tube,visor}){
  const b=15;
  loft(b,rubber,[[-.146,.045,.06,.02],[-.122,.061,.078,.013],
    [-.096,.073,.082,.015],[-.057,.082,.094,.009],[-.022,.088,.098,.005],
    [.019,.087,.101,.002],[.054,.086,.10],[.092,.076,.087,-.006],
    [.121,.054,.063,-.009],[.135,.02,.034,-.01]],22,.98,.023);
  loft(b,seal,[[-.005,.092,.106],[.043,.091,.108]],22);
  loft(b,bag,[[-.149,.045,.053,.04],[-.136,.061,.076,.035],
    [-.106,.077,.083,.03],[-.081,.081,.085,.033],[-.062,.079,.088,.037],
    [-.044,.076,.081,.039],[-.021,.053,.06,.064],[.009,.024,.033,.092]],20,.81,.021);
  for(const s of sides){
    // Angled carbon inlets with fins and a radiused face seal.
    for(const [x,z,r,o,c] of [[.047,.097,.036,.022,seal],[.069,.119,.034,.008,web],
      [.077,.127,.029,.003,steel],[.080,.13,.026,.004,oil]]){
      tube(b,c,[[s*x,-.079,z],[s*(x+o),-.079,z+o]],r,16);
    }
    for(let i=-2;i<=2;i++){
      const a=.015-.0013*i*i, y=-.079+i*.008;
      tube(b,web,[[s*(.084-a),y,.134+a],[s*(.084+a),y,.134-a]],.0022);
    }
    tube(b,seal,[[s*.093,.01,-.018],[s*.09,-.017,.034],[s*.064,-.055,.089]],.011);
    pad(b,seal,s*.096,.001,-.028,.018,.058,.043,.89,12);
    pad(b,web,s*.106,.002,-.027,.017,.051,.039,.83,12);
    pad(b,oil,s*.121,.004,-.027,.008,.034,.027,.85,10);
    tube(b,steel,[[s*.102,.065,-.03],[s*.126,.044,-.031],[s*.128,.018,-.052],
      [s*.126,-.019,-.05]],.004);
    tube(b,steel,[[s*.122,-.009,-.05],[s*.133,-.009,-.05]],.006,8);
  }
  for(const side of sides){
    // Reinforced seams on the rubber half mask; ridges from nose to jaw.
    tube(b,edge,[[side*.005,.004,.124],[side*.029,-.026,.122],
      [side*.049,-.044,.117],[side*.028,-.099,.109],
      [side*.015,-.128,.11]],.0042,7);
    tube(b,seal,[[side*.005,-.013,.129],[side*.018,-.043,.128],
      [side*.03,-.061,.12]],.0032,7);
    tube(b,steel,[[side*.073,.035,.098],[side*.095,.02,.079],[side*.098,.012,.047]],.005,7);
  }
  for(let j=0;j<4;j++){
    const y=-.03-j*.008;
    tube(b,seal,[[-.011,y,.126],[0,y+.004,.131],[.011,y,.126]],.0023,6);
  }
  tube(b,oil,[[0,-.091,.108],[0,-.091,.136]],[.031,.027],16);
  tube(b,edge,[[0,-.091,.135],[0,-.091,.14]],.023,16);
  tube(b,seal,[[0,-.091,.14],[0,-.091,.142]],.019,16);
  for(let j=-1;j<=1;j++)pad(b,web,0,-.091+j*.008,.142,.014,.002,.003);
  visor(oil,.108,.04,.13);
  visor(glass,.1,.031,.137);
}

// Shallow-cut composite helmet. Side rails, optic dovetail and retention
// elastics all belong to one detachable skin island.
function shellPlate({loft,pad,tube}){
  const b=15;
  loft(b,web,[[.047,.114,.131,-.006],[.055,.118,.134,-.006],[.075,.117,.131,-.007],
    [.098,.108,.121,-.009],[.121,.095,.108,-.01],[.139,.069,.081,-.012],
    [.152,.04,.054,-.011],[.157,.021,.026,-.01]],24,.91);
  loft(b,seal,[[.043,.115,.136,-.003],[.048,.12,.14,-.003],[.053,.118,.135,-.003]],24,.91);
  loft(b,edge,[[.052,.118,.135,-.006],[.066,.12,.135,-.006]],24,.92);
  pad(b,seal,0,.09,.11,.034,.031,.014,.52,10);
  pad(b,edge,0,.086,.123,.023,.022,.006,.55,10);
  pad(b,oil,0,.083,.13,.014,.011,.003,.46,8);
  for(const s of sides){
    tube(b,rubber,[[s*.043,.053,-.127],[s*.041,.105,-.111],[s*.037,.139,-.078],
      [s*.034,.156,-.022],[s*.031,.151,.032],[s*.03,.13,.079],[s*.028,.106,.108]],.005,6);
    pad(b,panel,s*.109,.079,-.009,.012,.016,.065,.57,10);
    pad(b,oil,s*.119,.078,-.009,.004,.007,.054,.5,8);
    for(let i=-2;i<=2;i++)pad(b,edge,s*.123,.077,-.011+i*.02,.002,.006,.005,.6,6);
    for(const j of [-1,1])tube(b,steel,[[s*.021,.087+j*.011,.128],[s*.021,.087+j*.011,.132]],.003,6);
  }
  pad(b,seal,0,.071,-.132,.058,.024,.012);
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

function ripstop(){
  // Tileable multi-scale, broken-edged dye over a twill and ripstop weave.
  // Mips keep the weave from shimmering at rifle range.
  const n=256,rgba=new Uint8Array(n*n*4),normal=new Uint8Array(n*n*4);
  const elevation=new Float32Array(n*n);
  let seed=31353;
  function random(){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  }
  const at=(i,j)=>(i&255)+((j&255)<<8);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=at(x,y),u=TAU*x/n,v=TAU*y/n;
    const coarse=Math.sin(5*u+3*v+1.4*Math.cos(4*v))+.7*Math.sin(7*v+2*u)
      +.41*Math.cos(15*u-8*v)+.26*Math.sin(17*u+21*v);
    const dyed=coarse>.93?11:coarse<-.55?-10:coarse<-.15?-4:0;
    const grain=random()-.5, stitch=((x+y*2)&3)===0?-1:0;
    const thread=(x%16===0||y%16===0)?1:0;
    const tone=110+dyed+grain*15+stitch*6+thread*6;
    rgba.set([tone,tone,tone+1,255],4*i);
    elevation[i]=thread*.24+grain*.23+stitch*.22;
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const dx=elevation[at(x-1,y)]-elevation[at(x+1,y)];
    const dy=elevation[at(x,y-1)]-elevation[at(x,y+1)];
    const scale=127/Math.hypot(dx,dy,1);
    normal.set([128+dx*scale,128+dy*scale,128+scale,255],at(x,y)*4);
  }
  const map=texture(rgba,n,n,'patrol-dye'),normalMap=texture(normal,n,n,'patrol-ripstop');
  map.colorSpace=T.SRGBColorSpace;
  for(const t of [map,normalMap]){
    t.generateMipmaps=true;t.wrapS=t.wrapT=T.RepeatWrapping;
    t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.anisotropy=4;
  }
  const finish=texture(new Uint8Array([
    255,224,0,255, 255,196,5,255, 255,162,5,255, 255,138,39,255,
    255,86,202,255, 255,42,144,255,
  ]),6,1,'patrol-surface');
  finish.channel=1;
  return {map,normalMap,roughnessMap:finish,metalnessMap:finish};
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
