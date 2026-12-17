// A broken double-eaved hall. Axis +Z faces the gate. All stonework and
// support surfaces are expressed in metres above the lower courtyard.
import * as T from 'three';
import {installIcon} from './ruins_icon.js';
import {lotusDais} from './ruins_lotus.js';
import {shrineRafters} from './ruins_rafters.js';

const centre=-14, floor=1.28, sides=[-1,1], pi=Math.PI;
const slate=['stone',0xa5a293], ash=['wood',0x8d8273], lacquer=['red',0xb99e8f];
const brass=['gold',0xaa946d], wet=['stone',0x807c70];
const noise=t=>.5+.5*Math.sin(t*71.37+Math.cos(t*3.4)*2.6);
const shift=([x,y,z],dy)=>[x,y+dy,z];

function block(k,...args){
  const b=k.hit(...args);
  b.walkable=false;
}

function terrace(k) {
  // The two collars project from the foundation, not beyond the slab.
  k.box(0,.13,centre,22.99,.26,13.99,wet);
  k.box(0,.642,centre,22.78,.81,13.78,slate);
  k.box(0,.973,centre,22.885,.12,13.885,'stone');
  k.box(0,1.142,centre,23,.276,14,'paving');
  k.hit(0,floor/2,centre,23,floor,14);
  for(const sign of sides){
    for(const side of [true,false]){
      const n=side?8:14,size=(side?13.87:22.87)/n;
      for(let j=0;j<n;j++){
        const a=(j+.5-n*.5)*size;
        if(!side&&Math.abs(a)<3.7)continue;
        const at=(u,y,d,w,h,t,m)=>side?
          k.box(sign*(11.39+d),y,u+centre,t,h,w,m):k.box(u,y,centre+sign*(6.89+d),w,h,t,m);
        at(a,.61,.002,size-.023,.624,.071,j%4?'stone':slate);
        at(a,1.093,.09,size-.02,.133,.062,j%5?'stone':slate);
        at(a,1.21,.10,size-.02,.1,.045,'stone');
      }
    }
    const stepZ=i=>centre+sign*(7+.4*(7.5-i));
    for(let i=0;i<8;i++){
      const y=(i+1)*.16,z=stepZ(i);
      k.hit(0,y/2,z,7.6,y,.4);
      k.box(0,y/2-.009,z,7.6,y-.018,.40,wet);
      const count=i%2?4:5,w=7.6/count;
      for(let j=0;j<count;j++){
        const x=(j+.5-count*.5)*w;
        // Each stair has a recessed riser and a two-plane bullnose.
        const m=(i+j*5)%7===2?slate:'stone';
        k.box(x,y-.063,z-sign*.011,w-.012,.126,.378,m);
        const pt=(s,h,d)=>[x+s*(w*.5-.006),y-h,z+sign*d];
        k.face([pt(-1,0,.177),pt(1,0,.177),pt(1,.021,.2),pt(-1,.021,.2)],m);
        k.face([pt(-1,.021,.2),pt(1,.021,.2),pt(1,.082,.2),pt(-1,.082,.2)],m);
      }
      for(const s of sides){
        const x=s*4;
        k.box(x,(y+.21)*.5,z,.4,y+.21,.4,slate);
        k.box(x,y+.22,z,.428,.07,.4,'stone');
        block(k,x,(y+.74)*.5,z,.42,y+.74,.4);
      }
    }
    for(const s of sides){
      const x=4*s;
      for(const i of [0,4,7]){
        const y=.16*(i+1),z=stepZ(i);
        k.box(x,y+.57,z,.282,.77,.285,'stone');
        k.box(x,y+.91,z,.359,.107,.359,slate);
        k.pipe([x,y+.961,z],[x,y+1.113,z],.164,'stone',8,.098);
        k.pipe([x,y+1.113,z],[x,y+1.185,z],.098,'stone',8,.028);
      }
      for(const h of [.33,.76]){
        k.beam([x,.16+h,stepZ(0)],[x,1.28+h,stepZ(7)],h>.5?.231:.155,.135,'stone');
      }
      for(let i=1;i<7;i++)if(i!==4)k.box(x,.16*(i+1)+.56,stepZ(i),.085,.382,.124,slate);
    }
  }
}

function post(k,x,z,top,r){
  const turn=(h,y,low,high,m,n=12)=>k.pipe([x,y,z],[x,y+h,z],low,m,n,high);
  k.box(x,floor+.09,z,r*2.52,.18,r*2.52,slate);
  turn(.112,1.46,r*1.28,r*1.12,'stone',8);
  turn(.15,1.572,r*1.13,r*.914,'stone');
  turn(.056,1.722,r*1.04,r*1.01,wet);
  turn(top-1.778,1.778,r,r*.862,Math.sin(x*3.46+z)>.4?lacquer:'red',16);
  turn(.116,1.779,r*1.008,r*1.01,'bronze');
  turn(.064,top-.385,r*.909,r*.906,'teal');
  turn(.041,top-.32,r*.926,r*.912,brass);
  block(k,x,(top+floor)/2,z,2*r,top-floor,2*r);
}

// Projecting arms are narrower as they extend from the column. The eave
// purlin rests on the terminal blocks in the second tier.
function bracket(k,x,y,z,alongX,s){
  const xyz=(u,h,d)=>alongX?[x+u,y+h,z+s*d]:[x+s*d,y+h,z+u];
  const timber=(u,h,d,w,a,b,m)=>k.box(...xyz(u,h,d),alongX?w:b,a,alongX?b:w,m);
  timber(0,0,.08,.51,.225,.615,ash);
  timber(0,.18,.28,.26,.193,1.07,'red');
  timber(0,.37,.66,1.39,.22,.23,'teal');
  timber(0,.475,.41,.19,.18,1.47,ash);
  for(const side of sides){
    timber(side*.53,.521,.66,.237,.171,.278,lacquer);
    k.beam(xyz(side*.53,.551,.21),xyz(side*.53,.739,1.31),.146,.147,'wood');
    timber(side*.53,.735,1.19,.235,.173,.231,'teal');
    k.beam(xyz(side*.22,.31,.67),xyz(side*.77,.69,.67),.122,.14,'teal');
  }
}

function screen(k,a,b,plane,side,sign,index) {
  const mid=(a+b)/2,l=b-a-.43;
  const xyz=(u,y,d)=>side?[plane+sign*d,y,centre+mid+u]:[mid+u,y,plane+sign*d];
  const box=(u,y,d,w,h,t,m)=>k.box(...xyz(u,y,d),side?t:w,h,side?w:t,m);
  const span=(u,y,d,w,h,t)=>block(k,...xyz(u,y,d),side?t:w,h,side?w:t);
  const blind=index%4===2;
  const top=5.11;
  // The cracked plaster is a skin over masonry. Keep the broken edges
  // against the wall and let the original brick bed show through.
  const sill=blind?top:2.37;
  box(0,(floor+sill)/2,0,l,sill-floor,.324,'brick');
  span(0,(floor+sill)/2,0,l,sill-floor,.324);
  for(const f of sides){
    // Damp rises from the sill. Flakes break away along mostly horizontal
    // masonry joints with an occasional taller damp pocket at the jamb.
    const n=44;
    const edge=i=>{
      const q=i/n,t=q+index*.22,seed=index*13+i*3.741;
      const pocket=Math.exp(-(((q-.17-.6*noise(index))/.196)**2));
      const raw=.078+.057*Math.cos(t*14)+.137*pocket+.022*Math.sin(t*47);
      const level=1.58+Math.floor(raw*(sill-1.66)*12)/12+.052*noise(seed);
      const u=(q-.5)*l;
      return [xyz(u,level-.016,.161*f),xyz(u,level,.174*f),xyz(u,sill-.025,.174*f)];
    };
    for(let i=0;i<n;i++){
      const a=edge(i),b=edge(i+1);
      k.face([a[0],a[1],b[1],b[0]],slate);
      k.face([a[1],a[2],b[2],b[1]],'plaster');
    }
  }
  box(0,1.43,0,l,.27,.425,slate);
  box(0,1.626,0,l,.118,.376,'stone');
  if(blind)return;
  box(0,sill,0,l,.157,.457,'wood');
  const h=top-sill;
  // A collapsed section has only a sill. Leave real light openings in
  // the adjacent bays but keep the surviving mullions solid as a group.
  const gone=index===1||index===10;
  if(gone)return;
  span(0,(top+sill)/2,0,l,h,.131);
  const w=l/3;
  for(let leaf=-1;leaf<=1;leaf++){
    const m=leaf*w;
    for(const s of sides)box(m+s*(.5*w-.04),sill+h*.5,0,.077,h,.134,'red');
    for(const y of [.16,.582,h-.16])box(m,sill+y,0,w-.12,.105,.122,lacquer);
    box(m,sill+.357,0,w-.171,.307,.082,ash);
    const broken=noise(index+leaf*.72)>.65;
    for(let i=1;i<=4;i++){
      const len=(h-.82)*(broken?.19+.66*noise(index+i*.61):1);
      box(m+(i-2.5)*(w-.158)/5,top-.186-len*.5,0,.032,len,.042,'wood');
    }
    for(let i=0;i<4;i++){
      if(i>0&&broken)continue;
      box(m,top-.374-i*.452,0,w-.128,.045,.064,'wood');
    }
    if(!broken)for(const s of sides){
      k.beam(xyz(m,sill+1.95,.042),xyz(m+s*w*.33,sill+1.53,.042),.045,.035,'teal');
      k.beam(xyz(m,sill+1.08,.042),xyz(m+s*w*.33,sill+1.53,.042),.045,.035,'teal');
    }
  }
}

function frame(k) {
  const bays=[-10.6,-7.3,-3.95,3.95,7.3,10.6];
  let index=0;
  for(const s of sides){
    const z=centre+s*6.12;
    for(const x of bays){
      if(s>0&&x< -5){
        const h=x< -8?2.68:3.57;
        stump(k,x,z,h,.284);continue;
      }
      post(k,x,z,5.26,.284);
      bracket(k,x,5.1,z,true,s);
    }
    for(let j=0;j<5;j++)if(j!==2){
      if(s<0||j>1)screen(k,bays[j],bays[j+1],z,false,s,index);
      index++;
    }
    for(const i of sides){
      const x=10.6*s;
      post(k,x,centre+i*2.05,5.26,.28);
      bracket(k,x,5.1,centre+i*2.05,false,s);
      if(s<0&&i>0){index++;continue;}
      bracket(k,x,5.1,centre+i*6.12,false,s);
      screen(k,i>0?2.05:-6.12,i>0?6.12:-2.05,x,true,s,index++);
    }
    // Outer lintels and the smaller purlins past the brackets.
    for(const [y,d,h,w,m] of [[5.09,0,.37,.42,'red'],[5.315,0,.112,.49,'teal'],[5.88,1.25,.211,.232,'wood']]){
      const a=10.845+d,b=6.325+d;
      if(s>0){
        const cut=-5.12-d*.37;
        k.box((a+cut)*.5,y,z+d,a-cut,h,w,m);
        k.beam([cut,y,z+d],[cut-1.36,y-.79-d*.29,z+d+.2],w,h,m);
      }else k.box(0,y,z-d,2*a,h,w,m);
      if(s<0){
        const cut=2.83+.18*d;
        k.box(-10.6-d,y,centre+(cut-b)*.5,w,h,b+cut,m);
        k.beam([-10.6-d,y,centre+cut],[-10.4-d,y-1.276,centre+cut+1.77],w,h,m);
      }else if(!d){
        // Two trimmed lintels frame the opening to the covered bridge.
        for(const end of sides)k.box(10.6,y,centre+end*(b+1.92)*.5,w,h,b-1.92,m);
      }else k.box(10.6+d,y,centre,w,h,2*b,m);
    }
    for(const x of [-7.85,-4.44,4.44,7.85]){
      const iz=centre+s*3.34;
      if(s>0&&x< -7){
        stump(k,x,iz,4.271,.293);
        k.box(x,6.047,centre-2.27,.299,.322,8.08,'wood');
        continue;
      }
      post(k,x,iz,8.579,.293);
      bracket(k,x,8.39,iz,true,s);
      if(Math.abs(x)>7)bracket(k,x,8.39,iz,false,Math.sign(x));
      if(s>0){
        // Raised tie between the full-height posts: preserve the outside
        // tails under the low eave and clear the gallery at standing height.
        if(x<0)k.box(x,6.047,centre,.299,.322,12.62,'wood');
        else{
          k.box(x,6.817,centre,.299,.322,6.96,'wood');
          for(const end of sides){
            k.box(x,6.047,centre+end*4.846,.299,.322,2.928,'wood');
            k.beam([x,6.06,centre+end*3.34],[x,6.75,centre+end*2.64],.215,.167,'red');
          }
        }
      }
    }
    const corner=s>0?1:0;
    k.box(corner*1.54,8.385,centre+3.34*s,16.41-3.08*corner,.391,.355,'red');
    k.box(7.85*s,8.401,centre-(1-corner)*1.71,.387,.397,7.112-3.42*(1-corner),'red');
    k.box(corner*2.084,9.09,centre+4.467*s,18.27-4.168*corner,.211,.253,'wood');
    k.box(9.04*s,9.09,centre-(1-corner)*2.1,.232,.21,9.14-4.2*(1-corner),'wood');
    for(let j=s>0?-11:-21;j<=21;j++)if(j!==-12&&j!==15)
      k.box(j*.36,7.97,centre+3.34*s,.066,.495,.096,'wood');
    // Retain the great doors folded against the jambs. Their depth
    // stays clear of the 3 m offsets on the longitudinal aisles.
    for(const i of sides){
      const x=3.73*i,p=z-s*1.429;
      block(k,x,3.08,p,.177,3.54,2.315);
      for(let j=0;j<9;j++){
        const h=(s<0&&j>5)?2.3+noise(j)*1.21:3.54;
        k.box(x,1.304+h/2,p+j*.255-1.02,.148,h,.249,j%5?'red':lacquer);
      }
      for(const y of [1.72,3.21]){
        k.box(x-.092*i,y,p,.064,.154,2.285,'bronze');
        for(let j=-2;j<=2;j++){
          const at=p+j*.47;
          k.pipe([x-.12*i,y,at],[x-.162*i,y,at],.056,brass,6,.036);
        }
      }
      k.ring(x-.15*i,2.86,p-.803*s,.132,.021,'bronze','x',12);
      k.box(x-.117*i,2.994,p-.803*s,.111,.189,.129,'bronze');
    }
  }
}

// Both roofs have the same horizontal ridge axis. On moving uphill, the
// perimeter shrinks equally on all four sides so adjacent hips meet exactly.
function hipRoof(k,upper){
  const halfX=upper?9.66:12.92,halfZ=upper?5.16:8.42;
  const run=halfZ-(upper?0:3.34),base=upper?9.22:5.97,rise=upper?3.58:1.89;
  const rows=8;
  for(const sign of sides)for(const across of [true,false]){
    const breadth=across?halfX:halfZ,depth=across?halfZ:halfX;
    const n=Math.ceil(breadth*2/.38);
    const at=(i,j,offset=0)=>{
      const q=i*2/n-1,t=j/rows;
      const along=(breadth-t*run)*q,d=depth-run*t;
      const corner=Math.abs(q)**5*(1-t)**2;
      const x=across?along:sign*d,dz=across?sign*d:along;
      const crack=Math.max(0,Math.min(1,(-x-2.37)*.234))
        *Math.max(0,Math.min(1,(dz+(upper?2.12:.41))*.29));
      const y=base+rise*(.256*t+.744*t*t)+corner*(upper?1.12:1.28)+offset;
      return [x,y-crack*(upper?1.23*(1-t*t):.946),centre+dz];
    };
    const lost=(i,j)=>{
      if(j<0||j>=rows||i<0||i>=n)return false;
      const [x,y,z]=at(i+.5,j+.5);
      // The missing hip tore both adjoining roof planes. Keep the torn
      // line independent of the opposite roof to retain the rear gable.
      if(!upper&&x< -4.96-.51*noise(j*.83)&&z> -11.258-.741*noise(j*.973))return true;
      if(upper&&x< -3.69-.65*noise(j*.86)&&z> -13.77-.42*noise(j*.372))return true;
      if(upper&&across&&sign===1){
        const r=((x+4.3)/3.57)**2+((z-centre-2.18)/2.48)**2;
        if(r<1.17+.28*Math.cos(i*6.8+j*4.2))return true;
      }
      if(!upper&&across&&sign===1){
        if(x< -5.23+noise(i+j)&&x> -9.82+.54*noise(i)&&j<3.95+noise(i)*2.2)return true;
      }
      if(!upper&&!across&&sign===1&&z<centre-2.43&&z>centre-5.8&&j<1.59+noise(i)*1.87)return true;
      if(!upper&&across&&sign===-1&&x>4.3&&x<7.1&&j<1+noise(i)*3)return true;
      return false;
    };
    const seal=(a,b)=>k.face([a,b,shift(b,-.183),shift(a,-.183)],'ridge');
    for(let i=0;i<n;i++){
      const tile=noise(i+sign*5)>.85?['roof',0xb9b4a6]:'roof';
      for(let j=0;j<rows;j++){
        if(lost(i,j))continue;
        const a=at(i,j),b=at(i+1,j),c=at(i+1,j+1),d=at(i,j+1);
        k.face([a,b,c,d],tile);
        k.face([shift(a,-.183),shift(d,-.183),shift(c,-.183),shift(b,-.183)],ash);
        if(!j||lost(i,j-1))seal(a,b);
        if(j===rows-1||lost(i,j+1))seal(d,c);
        if(lost(i-1,j))seal(d,a);
        if(lost(i+1,j))seal(b,c);
        // Rounded cover tiles span the joints. Taper the rows toward the
        // short ridge and close the undersides at the fallen edges.
        if(i&&(!upper||across||j<6)){
          const crown=(j,o)=>at(i+o,j,o?.004:.071);
          for(const s of sides){
            const h=.214*s;
            k.face([crown(j,0),crown(j,h),crown(j+1,h),crown(j+1,0)],'ridge');
          }
        }
      }
      if(!lost(i,0)){
        k.beam(at(i,0,-.23),at(i+1,0,-.23),.18,.22,'red');
        if(i%2===0)k.beam(at(i+.5,.099,-.312),at(i+.5,2.8,-.286),.117,.17,ash);
        if(i%3===0)k.beam(at(i+.05,.07,-.039),at(i+.05,.34,-.039),.117,.101,'ridge');
      }else if(i%4===0){
        // Split purlins stop short of the missing fascia. Some still
        // pass through the open roof but none float out over the court.
        const j=[0,1,2,3,4,5,6,7].findLast(r=>lost(i,r))??0;
        if(j<7)k.beam(at(i+.5,Math.max(.2,j-1.65),-.512),at(i+.5,j+1.57,-.18),.101,.127,ash);
      }
    }
    // One hip per roof corner, with a turned tip and a hanging finial.
    if(!across&&sign<0)continue;
    const hipIndex=(across?sign:-sign)>0?n:0;
    for(let j=0;j<rows;j++){
      const pt=t=>at(hipIndex,t,.116);
      k.beam(pt(j),pt(j+1),.333,.244,'ridge');
      k.beam(shift(pt(j),.141),shift(pt(j+1),.141),.157,.091,wet);
    }
    const tip=at(hipIndex,0,.118);
    const e=across?[sign,sign]:[sign,-sign];
    const tipPoint=(d,h)=>[tip[0]+d*e[0],tip[1]+h,tip[2]+d*e[1]];
    k.beam(tip,tipPoint(.384,.335),.297,.24,'ridge');
    k.beam(tipPoint(.384,.335),tipPoint(.49,.71),.184,.193,'ridge');
    k.pipe(tipPoint(0,-.161),tipPoint(0,-.645),.018,'bronze',5);
    k.pipe(tipPoint(0,-.987),tipPoint(0,-.632),.157,'bronze',9,.054);
    k.pipe(tipPoint(0,-.964),tipPoint(0,-1.093),.038,brass,6);
  }
  if(upper){
    const y=base+rise;
    k.box(.339,y+.103,centre,8.536,.372,.465,'ridge');
    k.box(.463,y+.319,centre,8.376,.086,.578,slate);
    for(const s of sides){
      const axis=(d,h)=>[s*(4.5+d),y+h,centre];
      if(s<0){
        k.beam(axis(-1.26,.138),axis(.207,-.434),.374,.359,'ridge');
        k.beam(axis(-.769,.21),axis(.055,-.109),.391,.092,slate);
        continue;
      }
      k.beam(axis(-.43,.215),axis(.259,.592),.537,.464,'ridge');
      k.beam(axis(.259,.592),axis(.406,1.056),.365,.373,'ridge');
      k.beam(axis(.406,1.056),axis(.218,1.38),.298,.194,'ridge');
      k.pipe(axis(-.098,.53),axis(-.098,.852),.155,'bronze',8,.088);
      for(let j=0;j<5;j++){
        const x=s*(.58+j*.72);
        k.pipe([x,y+.337,centre],[x,y+.487,centre],.102,slate,8,.07);
      }
    }
  }
}

function offering(k){
  // The museum piece is a relief with a flat back. Its surviving mural
  // screen and carved stone foot make one compact shrine, walkable behind.
  const z=centre-2.23;
  lotusDais(k,z);
  block(k,0,floor+.525,z,4.52,1.05,2.06);
  k.box(0,4.417,z-.643,4.23,4.294,.309,'dark');
  block(k,0,4.417,z-.643,4.23,4.294,.309);
  for(let j=-6;j<=6;j++){
    const h=4.52-1.043*(j/6)**2+.117*noise(j);
    k.box(j*.314,2.312+h*.5,z-.825,.305,h,.105,ash);
  }
  for(const s of sides)k.box(s*2.06,4.478,z-.644,.192,4.419,.402,'red');
  // Two fallen shutters lie in the recesses behind the columns. Pegged
  // rails and snapped lattice slats share a pitched frame against the sill.
  for(const s of sides){
    const p=(u,v)=>[5.69*s+u+.081*v,1.366+.413*v,centre+s*(3.678+v*.884)];
    for(const x of [-.823,.822])k.beam(p(x,0),p(x,2.472),.107,.122,lacquer);
    for(const v of [.116,.585,2.353])k.beam(p(-.793,v),p(.792,v),.087,.093,ash);
    for(let i=0;i<9;i++){
      const x=(i-4)*.161;
      k.beam(p(x,.618),p(x,i%3?2.359:1.087+noise(i)*.728),.048,.038,ash);
    }
    for(const v of [.976,1.411,1.667,2.169])k.beam(p(-.768,v),p(.768,v),.042,.049,'wood');
    block(k,s*5.69+.117,1.891,centre+s*4.815,1.793,1.049,2.201);
  }
  // The upper tiers of the statue do not block the aisles on either side.
  block(k,0,3.123,z+.041,4.146,1.623,1.232);
  block(k,0,4.698,z-.119,2.76,1.55,.92);
  block(k,0,6.053,z-.023,1.071,1.25,1.053);
  for(let i=0;i<66;i++){
    const t=i*.84,x=(i%3===0?1:-1)*(5.29+2.81*noise(i*.37));
    const at=centre+(i%3===0?-1:1)*(4.09+1.52*noise(i*.726));
    const w=.092+noise(i)*.22;
    const pt=(a,r,h)=>[x+w*r*Math.cos(t+a),floor+h,at+w*r*Math.sin(t+a)];
    const m=i%7?'ridge':'wood';
    k.face([pt(0,1,.004),pt(2,.535,.012),pt(3,.27,.064)],m);
    k.face([pt(0,1,.004),pt(3,.27,.064),pt(4.1,.651,.003)],m);
  }
}

// A three-sided stair on the west: the two narrow paths past the
// grotto can still cross the ends of the stair without jumping a cheek wall.
function westStair(k){
  for(let i=0;i<7;i++){
    const run=.30,rise=floor/7,x=-11.5-(7-i)*run,z=.61+(7-i)*run,y=(i+1)*rise;
    k.hit((x-11.5)*.5,y-rise*.5,centre,-11.5-x,rise,2*z);
    const n=Math.ceil((z-run)*2/1.22),w=(z-run)*2/n;
    function stone(u,v,a,b,j){
      k.box(u,y-rise*.56,v,a-.004,rise*.88,b-.004,wet);
      k.box(u-.004,y-.045,v,a-.006,.09,b-.006,(i+j)%3?slate:'stone');
      k.box(u-.003,y-.096,v,a-.008,.021,b-.008,slate);
    }
    for(let j=0;j<n;j++)stone(x+run*.5,centre+w*(j+.5-n*.5),run,w,j);
    const count=1+Math.floor((6-i)/3),width=(-11.5-x)/count;
    for(const sign of sides)for(let j=0;j<count;j++)
      stone(x+(j+.5)*width,centre+sign*(z-run*.5),width,run,j+sign);
  }
}

function eastStair(k) {
  for(let i=0;i<8;i++){
    const x=11.5+.4*(7.5-i),top=.16*(i+1);
    k.hit(x,top/2,centre,.4,top,2.8);
    k.box(x-.014,(top-.024)/2,centre,.372,top-.024,2.8,slate);
    for(const s of sides){
      k.box(x,top-.048,centre+s*.697,.4,.096,1.381,(i+s)%3?'stone':slate);
      k.box(x,(top+.134)*.5,centre+s*1.528,.4,top+.134,.256,wet);
      k.box(x,top+.146,centre+s*1.528,.394,.058,.282,'stone');
      block(k,x,(top+.175)*.5,centre+s*1.528,.4,top+.175,.256);
    }
  }
}

function balustrade(k) {
  // The outer margin on this plinth is too narrow to be a gallery.
  // Low parapets end flush at each stair and at the west viewing opening.
  for(const s of sides)for(const end of sides)for(const side of [false,true]){
    const collapsed=!side&&s>0&&end<0;
    const from=side?1.452:4.157,to=side?6.85:collapsed?5.82:11.343;
    const n=side?3:collapsed?1:4,step=(to-from)/n;
    const pt=(u,h)=>side?[s*11.34,floor+h,centre+end*u]:[end*u,floor+h,centre+s*6.85];
    const ashlar=(u,y,w,h,t,m)=>k.box(...pt(u,y),side?t:w,h,side?w:t,m);
    const w=to-from;
    block(k,...pt((from+to)*.5,.347),side?.275:w,.694,side?w:.275);
    for(let i=0;i<n;i++){
      const a=from+step*i,mid=a+step*.5;
      ashlar(mid,.113,step-.012,.226,.309,slate);
      ashlar(mid,.395,step-.148,.338,.103,i%2?'stone':slate);
      ashlar(mid,.591,step-.046,.094,.158,slate);
      ashlar(mid,.685,step-.028,.11,.213,'stone');
      for(const dir of sides){
        ashlar(mid+dir*(step*.5-.22),.378,.077,.35,.164,'stone');
        k.beam(pt(mid,.539),pt(mid+dir*.29,.356),.15,.049,'stone');
        k.beam(pt(mid,.239),pt(mid+dir*.29,.356),.15,.049,'stone');
      }
    }
    for(let i=0;i<=n;i++){
      if(i===n&&side)continue;
      const u=from+step*i,h=noise(i+s+end)<.2?.642:.86;
      ashlar(u,.5*h,.252,h,.251,slate);
      if(h<.75)continue;
      ashlar(u,h,.317,.106,.316,'stone');
      k.pipe(pt(u,h+.052),pt(u,h+.177),.128,slate,8,.067);
    }
  }
}

// The southwest pillars have sheared above their stone shoes. The old
// vertical load line is still readable in the surviving ends and plinth.
function stump(k,x,z,h,r){
  post(k,x,z,h,r);
  for(let j=0;j<9;j++){
    const t=j*2.4,dx=Math.cos(t)*.16,dz=Math.sin(t)*.16;
    k.pipe([x+dx,h-.013,z+dz],[x+dx*1.16,h+.062+noise(j+h)*.168,z+dz*1.16],
      .088,j%4?'wood':lacquer,5,.041);
  }
}

function tornBay(k){
  const foot=[-7.85,4.36,-10.66];
  // Members tied into the surviving upper storey hang from the broken
  // tenon, resting on the inner stump instead of crossing the open aisle.
  for(const [a,b,w,h,m] of [
    [[-4.995,8.389,-10.66],foot,.335,.419,'red'],
    [[-4.79,9.09,-9.533],[-7.806,4.497,-10.42],.285,.256,ash],
    [[-7.85,8.40,-14.09],foot,.367,.317,lacquer],
    [[-9.04,9.09,-13.75],[-8.04,4.419,-10.52],.23,.23,'wood'],
    [[-10.62,5.114,-11.156],[-10.58,2.81,-7.88],.221,.278,lacquer],
    [[-10.57,2.74,-7.86],[-7.27,3.574,-7.88],.312,.341,'red'],
    [[-7.27,3.574,-7.88],[-5.084,5.06,-7.88],.302,.341,'red'],
    [[-7.85,4.299,-10.59],[-7.127,3.51,-7.854],.33,.22,'wood'],
    [[-7.81,4.326,-10.62],[-10.658,2.752,-7.852],.256,.217,'wood'],
    [[-7.72,4.285,-10.62],[-6.431,4.254,-7.729],.205,.178,ash],
    [[-10.6,5.14,-11.136],[-7.81,4.39,-10.66],.193,.224,'teal']
  ])k.beam(a,b,w,h,m);
  // Several purlin ends and strips of boarding remain pegged to the
  // rafters at the fracture. Their different lengths interrupt the eave.
  for(let i=0;i<8;i++){
    const x=-10.42+i*.547,z=-11.62+noise(i)*.54;
    k.beam([x,5.63+.47*noise(i+.138),z-.64],
      [x+.293,3.84+.67*noise(i),z+1.41+noise(i+.83)],.126,.165,ash);
  }
  k.beam([-10.62,5.141,-11.82],[-7.84,6.037,-12.48],.291,.261,'red');
  k.beam([-10.21,5.48,-12.206],[-6.074,5.85,-11.911],.113,.222,'wood');
  // The clay infill is gone, leaving a stepped edge at the surviving
  // west jamb and a knee wall of short brick courses on the inside.
  for(let i=0;i<11;i++){
    const z=-11.733+i*.345,n=Math.floor(3+8*(1-i/10)**2+noise(i*.83)*1.9);
    k.box(-10.6,1.28+n*.0925-.028,z,.261,n*.185-.056,.345,wet);
    for(let j=0;j<n;j++){
      const lap=j%2?.103:0;
      k.box(-10.6,1.372+j*.185,z+lap,.292+noise(i+2*j)*.021,.176,.339,
        j%3?'brick':slate,j===n-1?(noise(i)-.5)*.24:0);
    }
    block(k,-10.6,1.28+n*.0925,z,.292,n*.185,.345);
  }
  for(let i=0;i<15;i++){
    const x=-10.32+.398*i,n=Math.floor(4+noise(i)*2.65+Math.max(0,i-11)*1.44);
    k.box(x,1.28+n*.084-.036,-7.918,.398,n*.168-.072,.291,wet);
    for(let j=0;j<n;j++)k.box(x+(j%2?.168:0),1.361+j*.168,-7.918,.39,.159,
      .318+.047*noise(i+5*j),j%5?'brick':wet,j===n-1?(noise(i)-.5)*.135:0);
    block(k,x,1.28+n*.084,-7.918,.398,n*.168,.34);
  }
}

function fallenEave(k){
  // The western hip slid over the edge. Keep one deck of tiles together
  // on its battens. The rear rests on the stumps, the nose on broken ties.
  const cols=16,rows=9;
  const pt=(i,j,h=0)=>{
    const u=i/cols,v=j/rows;
    return [-11.18+4.963*u+.221*v,
      .629+u*.194+(2.267+.682*u)*v+.489*(1-u)**4*(1-v)**2+h,
      -4.371-3.711*v-.378*u];
  };
  const end=i=>i<2?2:i>13?1:i===9?1:0;
  const start=i=>i<3?1:i>11?2:i===7?1:0;
  const shade=['roof',0x807970];
  for(let i=0;i<cols;i++){
    const from=start(i),to=rows-end(i);
    k.beam(pt(i+.45,.22*from,-.31),pt(i+.45,to+.18,-.277),.168,.214,i%4?'wood':'red');
    for(let j=from;j<to;j++){
      const high=.018+.016*noise(i+j*2);
      const a=pt(i,j,high),b=pt(i+1,j,high),c=pt(i+1,j+1),d=pt(i,j+1);
      k.face([a,b,c,d],noise(i*.1+j)>.843?shade:'roof');
      k.face([shift(a,-.116),shift(d,-.116),shift(c,-.116),shift(b,-.116)],ash);
      for(const [p,q] of [[a,b],[a,d],[b,c],[d,c]])k.face([p,q,shift(q,-.116),shift(p,-.116)],'ridge');
      if(noise(i*2.36+j)>.84)continue;
      // Extruded cap tiles are open underneath where the eave has split.
      const tile=(a,t)=>pt(i+.26*Math.cos(a),j+t,.026+.098*Math.sin(a));
      for(let n=0;n<5;n++){
        const l=n*pi/5,r=(n+1)*pi/5;
        k.face([tile(l,-.064),tile(l,.989),tile(r,.989),tile(r,-.064)],'ridge');
        k.face([tile(l,-.064),tile(r,-.064),pt(i,j-.064,.015)],slate);
      }
    }
  }
  // Both fascia rails shear at the projecting return of the hip.
  k.beam(pt(0,0,-.146),pt(4,0,-.146),.198,.205,ash);
  k.beam(pt(4,0,-.146),pt(15.76,0,-.146),.224,.198,'red');
  for(const j of [2,4,6,7])k.beam(pt(.17,j,-.168),pt(15.87,j,-.168),.144,.125,ash);
  k.beam(pt(0,.7,.141),pt(2.53,5.19,.14),.371,.238,'ridge');
  k.beam(pt(2.53,5.19,.14),pt(4.19,8.17,.11),.351,.258,'ridge');
  k.beam(pt(0,.847,.139),pt(-.755,-.093,.669),.306,.253,slate);
  k.beam([-10.97,.25,-4.57],[-7.366,.239,-5.21],.338,.422,ash);
  k.pipe([-6.442,.29,-4.931],[-9.766,.802,-6.71],.261,'red',12,.29);
  k.pipe([-11.027,.35,-4.511],[-9.101,1.522,-7.082],.245,ash,12,.256);
  for(const y of [.426,.808,1.153])k.box(-10.229,y,-5.938,1.367,.382,.515,'stone',-.216);
  // A band of closely fitted proxies follows the support height gradient.
  // Low, scattered pieces underneath are already within these footprints.
  for(let j=0;j<6;j++)for(let i=0;i<3;i++){
    const u=(i+.5)*cols/3,v=(j+.5)*rows/6,p=pt(u,v);
    const low=p[2]<-7?floor:0;
    block(k,p[0],(p[1]+low)*.5,p[2],1.654,p[1]-low,.637);
  }
  // Dislodged tiles and exposed brick chips gather around the toe. Keep
  // both the main stair and the path beyond the west wall completely clear.
  for(let i=0;i<115;i++){
    const x=-11.266+5.328*noise(2.43*i),z=-3.922-.922*noise(i*.71)-.2*noise(i);
    const w=.11+.152*noise(i*.31),d=.107+.073*noise(.517*i),y=.012+noise(i)*.027;
    k.box(x,y,z,w,y*2,d,i%4?'ridge':'brick',i*2.4);
    if(i%4===0)k.beam([x,y*2,z],[x+w*.61,y*1.04,z+d*.61],.061,.041,slate);
  }
}

// The rear face of the shrine is visible through the moon gate. Paint spans
// the boards with one set of UVs, losing pigment at the open joints.
// Facing the same shrine as the painting on the reverse. The inset lotus
// is cut from the centre of the painted panel; the heavier outer edge is
// a cast return, split at a few of the original petal joints.
function halo(k,pos,uv,col){
  const y=5.82,z=centre-2.59;
  const patina=['bronze',0xab977b],lip=['gold',0xc69d64];
  const point=(r,t,d)=>[r*Math.cos(t),y+r*Math.sin(t),z+d];
  const paint=(r,t)=>{
    const a=point(r,t,.001);
    pos.push(...a);uv.push(.5+a[0]*.204,.506+(a[1]-y)*.312);
    const v=.24+.43*r*r;
    col.push(v,v*.854,v*.671);
  };
  const section=[[1.023,-.109],[1.091,.005,patina],[1.117,.036,lip],
    [1.15,.017,patina],[1.179,.027,brass],[1.208,.051,lip],[1.26,.012,patina],
    [1.414,.024,patina],[1.46,-.009,brass],[1.46,-.179,patina]];
  for(let i=0;i<96;i++){
    const a=2*pi*i/96,b=2*pi*(i+1)/96;
    paint(0,0);paint(1.13,a);paint(1.13,b);
    for(let j=1;j<section.length;j++){
      const [r,d]=section[j-1],[u,h,m]=section[j];
      k.face([point(r,a,d),point(u,a,h),point(u,b,h),point(r,b,d)],m);
    }
  }
  k.ring(0,y,z+.036,1.089,.017,brass,'z',96);
  k.ring(0,y,z+.031,1.434,.031,patina,'z',96);
  for(let i=0;i<36;i++){
    const t=pi*2*i/36;
    if(i===13||i===14||i===34)continue;
    const length=i===5||i===15?.219:.383+.048*noise(i);
    const p=(u,v)=>{
      const f=Math.sin(pi*v),spread=.087*Math.pow(.035+f,.63);
      return point(1.243+length*v,t+u*spread+.041*v*v,
        .024+f*(.089-.057*u*u)+.034*Math.sin(2*pi*v)-.067*v**3);
    };
    for(let j=0;j<6;j++)for(let h=-2;h<2;h++){
      const v=j/6,w=(j+1)/6,a=h*.5,b=a+.5;
      k.face([p(a,v),p(b,v),p(b,w),p(a,w)],h===-1||h===0?brass:patina);
    }
  }
  // Shouldered cap and pinned rails join the slate field to the posts.
  for(const sign of sides){
    for(const x of [1.628,1.747,1.875]){
      const h=6.313-(x-1.6);
      k.beam([x*sign,2.45,z-.104],[x*sign,h,z-.104],.074,.105,lacquer);
    }
    k.beam([sign*2.04,6.548,z-.168],[sign*.91,6.7,z-.168],.198,.194,ash);
    k.beam([sign*2.04,6.03,z-.159],[sign*1.41,6.598,z-.159],.121,.116,'red');
  }
}

async function screenPainting(k,root){
  const z=centre-3.114;
  for(const sign of sides){
    k.box(0,4.20+sign*1.43,z,4.114,.102,.094,'red');
    k.box(0,4.20+sign*1.34,z-.022,4.06,.034,.08,'bronze');
    k.box(sign*1.961,4.20,z,.132,2.862,.082,ash);
  }
  const painting=await new T.TextureLoader().loadAsync(
    new URL('../assets/lingyin/lotus-mural.jpg',import.meta.url).href);
  painting.colorSpace=T.SRGBColorSpace;
  const pos=[],uv=[],col=[];
  halo(k,pos,uv,col);
  for(let j=-6;j<=6;j++){
    const tone=.72+.25*noise(j+.114);
    for(let i=0;i<12;i++){
      const edge=2.89+.102*noise(i+3*j)+(j===-4?.231:0);
      const high=5.525-.077*noise(2*i+j);
      for(const [a,b] of [[0,0],[0,1],[1,1],[0,0],[1,1],[1,0]]){
        const x=j*.314+((i+a)/12-.5)*.298,y=b?high:edge;
        pos.push(x,y,z);
        uv.push(.5-x/4.02,(y-2.86)/2.7);
        col.push(tone,tone*.93,tone*.85);
      }
    }
  }
  const g=new T.BufferGeometry();
  for(const [id,array,size] of [['position',pos,3],['uv',uv,2],['color',col,3]])
    g.setAttribute(id,new T.Float32BufferAttribute(array,size));
  g.computeVertexNormals();
  const m=new T.MeshStandardMaterial({map:painting,roughness:.95,vertexColors:true});
  const art=new T.Mesh(g,m);art.receiveShadow=true;art.name='ruins-shrine-paint';
  root.add(art);
}

export async function buildSanctum(k,root,obstacles) {
  terrace(k);
  eastStair(k);westStair(k);
  balustrade(k);
  frame(k);
  hipRoof(k,false);
  hipRoof(k,true);
  tornBay(k);
  fallenEave(k);
  offering(k);
  shrineRafters(k);
  const [updateIcon]=await Promise.all([installIcon(root,obstacles,centre-2.698),screenPainting(k,root)]);
  return updateIcon;
}
