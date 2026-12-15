import {treadLip} from './transport_palace_joinery.js';
import {buildTheatreWindows,theatreWall} from './transport_palace_window.js';
import * as THREE from 'three';

const gold=0xe2b46c, champagne=0xffdf9e, ivory=0xeee3ce, ink=0x152838, teak=0x754127;
const onyx=0x163849,light=0xffc579, tau=2*Math.PI;
const at=(r,a,h)=>[Math.sin(a)*r,h,Math.cos(a)*r];
function polygon(k,points,c,f='gold'){
  const p=[];
  for(let i=1;i<points.length-1;i++)p.push(...points[0],...points[i],...points[i+1]);
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  g.computeVertexNormals();k.add(g,c,f);
}

function rim(k,r,w,y,c,f='gold'){
  k.add(new THREE.RingGeometry(r-w,r,144).rotateX(-Math.PI/2).translate(0,y,0),c,f);
}
export function hallLights(k){
  for(const s of [-1,1]){
    for(const z of [-6.85,.0,6.85])k.light(s*10.3,2.93,z,0xffc07b,5.12,1.9);
    for(const z of [-10,10])k.light(s*3,3.25,z,0xffd296,4.96,1.5);
  }
}

export function buildMarble(k){
  hallLights(k);
  // Bookmatched marble fields with recessed joints and brass corner keys.
  k.box(0,-.098,0,24,.19,24,0x817562,false,'stone');
  k.collide(-12,12,-.2,0,-12,12);
  for(let x=-11;x<12;x+=2)for(let z=-11;z<12;z+=2){
    const stone=Math.abs(x)===11||Math.abs(z)===11?0xc2a584:((x+z)%4?0xe3d4ba:0xf3e8d5);
    k.box(x,-.015,z,1.991,.03,1.991,stone,false,'stone');
    if(x<11&&z<11)k.add(new THREE.PlaneGeometry(.085,.085).rotateZ(Math.PI/4).rotateX(-Math.PI/2).translate(x+1,.002,z+1),gold,'gold');
  }
  for(const side of [-1,1]){
    for(const [d,w,c,f] of [[9.82,.19,onyx,'stone'],[9.66,.026,gold,'gold'],[9.98,.035,gold,'gold']]){
      k.box(d*side,.001,0,w,.003,d*2,c,false,f);
      k.box(0,.001,d*side,d*2,.003,w,c,false,f);
    }
  }
  for(const [r,w,c,f] of [[5.16,.023,gold],[5.04,.35,ink,'stone'],[4.7,.039,gold],[5.05,.038,gold],[4.54,.027,gold],
    [3.52,.032,onyx,'stone'],[3.46,.018,gold],[1.55,.028,gold],[1.48,.021,ink,'stone']])
    rim(k,r,w,.005+(c===gold?.001:0),c,f);
  // Eight long marble points share the inner corners. Put the shadow face
  // on the same side of every ray so the rose reads from both decks.
  for(let j=0;j<64;j++){
    const a=j*tau/64,w=j%4?.003:.012;
    polygon(k,[at(4.76,a,.008),at(4.87,a-w,.008),at(4.98,a,.008),at(4.87,a+w,.008)],gold);
  }
  for(let i=0;i<8;i++){
    const a=i*tau/8,r=i%2?3.91:4.54;
    for(const side of [-1,1]){
      const point=at(r,a,.011),knee=at(1.035,a+side*Math.PI/8,.011);
      polygon(k,[[0,.011,0],knee,point],side>0?0x102338:0xd4af70,side>0?'stone':'gold');
      // Thin fillet between the dark stone and the ivory field.
      polygon(k,[point,knee,at(1.12,a+side*Math.PI/8,.011)],champagne);
    }
    const b=a+Math.PI/8;
    polygon(k,[at(3.96,b,.009),at(4.22,b-.024,.009),at(4.47,b,.009),at(4.22,b+.024,.009)],gold);
  }
  rim(k,.17,.036,.015,gold);
  k.pipe([0,.012,0],[0,.016,0],.134,ink,'stone',36);
  rim(k,.081,.069,.018,gold);
}

// A single sweep across the arc of a gallery or an entire stair. Shared
// vertices keep grazing reflections continuous at the original chord joints.
function handrail(k,points,h,r,c,f){
  const p=[],tri=[],segments=10;
  for(let i=0;i<points.length;i++){
    const [x,y,z]=points[i];
    const a=points[Math.max(0,i-1)],b=points[Math.min(i+1,points.length-1)];
    const along=new THREE.Vector3().fromArray(b).sub(new THREE.Vector3().fromArray(a)).normalize();
    const across=new THREE.Vector3(along.z,0,-along.x).normalize();
    const up=new THREE.Vector3().crossVectors(along,across);
    for(let j=0;j<segments;j++){
      const ang=j*tau/segments,u=r*Math.cos(ang),v=r*Math.sin(ang);
      p.push(x+across.x*u+up.x*v,y+h+up.y*v,z+across.z*u+up.z*v);
      if(i){
        const l=segments*i+j,m=segments*i+(j+1)%segments;
        tri.push(l-segments,m-segments,l,l,m-segments,m);
      }
    }
  }
  const g=new THREE.BufferGeometry().setIndex(tri);
  g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  g.computeVertexNormals();
  k.add(g,c,f);
}

// Continuous high-gloss handrail and channel, clear fluted safety glass,
// dark spine and jewel mounts. The posts are batched with the gallery.
function balustrade(k,points,solid=true){
  for(const [h,r,c,f] of [[.99,.046,0x713f22,'wood'],[.933,.021,champagne,'gold'],[.095,.036,gold,'gold'],[.16,.012,gold,'gold']])
    handrail(k,points,h,r,c,f);
  for(let i=1;i<points.length;i++){
    const [x,y,z]=points[i-1],[X,Y,Z]=points[i];
    const pt=(t,h)=>[x+(X-x)*t,y+(Y-y)*t+h,z+(Z-z)*t];
    polygon(k,[pt(0,.116),pt(0,.918),pt(1,.918),pt(1,.116)],0x86b4be,'glass');
    const n=Math.ceil(Math.hypot(X-x,Z-z)/.98);
    for(let j=0;j<n;j++){
      // Alternate the anchor shoes with frameless glass joints on the
      // closely tessellated corners.
      if(n===1&&i%2===0)continue;
      k.pipe(pt(j/n,.012),pt(j/n,.99),.027,gold,'gold');
      for(const h of [.11,.83])k.pipe(pt(j/n,h),pt(j/n,h+.06),.053,champagne,'gold');
      if(n>1)k.pipe(pt((j+.5)/n,.17),pt((j+.5)/n,.92),.009,gold,'gold',5);
    }
    if(solid)k.collide(Math.min(x,X)-.045,Math.max(x,X)+.045,Math.min(y,Y)-.02,Math.max(y,Y)+1,
      Math.min(z,Z)-.045,Math.max(z,Z)+.045,false,gold);
  }
}

// A continuous inner curve in each corner. The matching collision follows
// successive chords instead of extending a rectangular floor across the void.
function gallery(k,y,inset,upper){
  const a=8.32+inset,b=9.26+inset,r=upper?3.65:2.8;
  // Sweep the same ogee section around the straight and curved edges,
  // with the lamp channel set back behind a polished lower lip.
  const trim=(A,B)=>{
    const point=([x,z],dy,depth)=>{
      const dx=Math.sign(x)*Math.max(0,Math.abs(x)-a+r);
      const dz=Math.sign(z)*Math.max(0,Math.abs(z)-b+r);
      const d=Math.hypot(dx,dz);
      return [x-depth*dx/d,y+dy,z-depth*dz/d];
    };
    const profile=[
      [-.477,-.095],[-.503,.008,gold],[-.505,.064,gold],[-.486,.090,gold],
      [-.444,.055,0x492d15],[-.411,.054,light,'glow'],[-.380,.088,gold],
      [-.36,.101,ivory,'stone'],[-.326,.107,ivory,'stone'],[-.117,.113,ivory,'stone'],
      [-.092,.102,ivory,'stone'],[-.075,.084,ivory,'stone'],[-.050,.081,gold],
      [-.039,.116,gold],[-.012,.116,gold],[0,.098,champagne],[0,-.034,gold]
    ];
    for(let i=1;i<profile.length;i++){
      const [lo,inset]=profile[i-1],[hi,edge,c,f]=profile[i];
      polygon(k,[point(A,lo,inset),point(A,hi,edge),point(B,hi,edge),point(B,lo,inset)],c,f);
    }
  };
  const deck=(x0,x1,z0,z1)=>{
    k.box((x0+x1)/2,y-.24,(z0+z1)/2,x1-x0,.48,z1-z0,upper?0xe1e7de:ivory,false,'stone');
    k.collide(x0,x1,y-.48,y,z0,z1,true);
  };
  for(const s of [-1,1]){
    deck(s<0?-12:a,s<0?-a:12,-b,b);
    deck(-12,12,s<0?-12:b,s<0?-b:12);
    trim([s*a,-b+r],[s*a,b-r]);
    trim([-a+r,s*b],[a-r,s*b]);
    balustrade(k,[[s*(a+.072),y,-b+r],[s*(a+.072),y,b-r]]);
    // Two openings face the heads of the grand stairs on the aft bridge.
    const segments=upper||s<0?[[-a+r,a-r]]:[[-a+r,-4.8],[-2.39,2.39],[4.8,a-r]];
    for(const [x0,x1] of segments)balustrade(k,[[x0,y,s*(b+.079)],[x1,y,s*(b+.079)]]);
    for(const t of [-1,1]){
      const rail=[];
      for(let i=0;i<=12;i++){
        const angle=i*Math.PI/24,cos=Math.cos(angle),sin=Math.sin(angle);
        const x=s*(a-r+r*cos),z=t*(b-r+r*sin);
        rail.push([x+s*.072*cos,y,z+t*.072*sin]);
        if(!i)continue;
        const xp=s*(a-r+r*Math.cos(angle-Math.PI/24)),zp=t*(b-r+r*Math.sin(angle-Math.PI/24));
        trim([xp,zp],[x,z]);
        for(const h of [y,y-.48])polygon(k,[[xp,h,zp],[x,h,z],[s*a,h,t*b]],ivory,'stone');
        if(Math.abs(s*a-xp)>.01)k.collide(Math.min(xp,s*a),Math.max(xp,s*a),y-.48,y,Math.min(z,zp),Math.max(z,zp),true);
      }
      balustrade(k,rail);
    }
    for(let i=-3;i<=3;i++){
      for(const [x,z] of [[s*(a+1.27),i*2.87],[i*2.98,s*(b+.88)]]){
        k.pipe([x,y-.48,z],[x,y-.51,z],.122,gold,'gold',14);
        k.pipe([x,y-.51,z],[x,y-.525,z],.091,0xffe5ba,'glow',14);
      }
    }
  }
}

function stair(k,s){
  const n=26,from=1.36,to=9.26,d=(to-from)/n,w=2.27;
  // Slight splay at the foot and a tighter turn onto the gallery.
  const axis=t=>s*(3.59+.48*(1-t)*(1-t)+.10*Math.sin(t*Math.PI));
  const path=[[],[]];
  for(let i=0;i<=n;i++){
    const h=i*4.5/n,p=from+i*d,x=axis(i/n);
    if(i%2===0)for(const side of [-1,1])path[side>0?1:0].push([x+side*(w/2-.042),h,p]);
    if(i===n)break;
    const y=(i+1)*4.5/n,mid=p+d/2;
    k.box(x,y-.165,mid,w,.33,d,ivory,true,'stone');
    treadLip(k,x,y+.001,p,w-.028,true,0xf3e4c9);
    // The step edge casts the shadow, with a small inset brass fillet below.
    k.box(x,y-.049,p-.003,w-.05,.009,.009,champagne,false,'gold');
    k.box(x,y+.001,p+.042,w-.09,.002,.011,gold,false,'gold');
    // Each riser hides the return of the one above. The underside and
    // both swept stringers meet the same continuous lower brass bead.
    const edge=(t,h,offset)=>{
      const u=(i+t)/n;
      return [axis(u)+offset,Math.max(.002,u*4.5+h),p+d*t];
    };
    if(i>1)polygon(k,[edge(0,-.36,-w/2),edge(0,-.36,w/2),edge(1,-.36,w/2),edge(1,-.36,-w/2)],teak,'wood');
    const section=[
      [-.36,-.05],[-.36,.042,teak,'wood'],[-.319,.072,gold],[-.282,.072,gold],
      [-.265,.056,ink,'stone'],[-.234,.065,ivory,'stone'],[.042,.063,ivory,'stone'],
      [.063,.052,gold],[.075,.045,light,'glow'],[.089,.064,gold],[.176,.061,gold],
      [.203,.032,champagne],[.203,-.108,gold],[.164,-.113,teak,'wood'],[-.037,-.113,teak,'wood'],
      [-.037,-.064,teak,'wood']
    ];
    for(const side of [-1,1]){
      const v=(t,[h,b])=>edge(t,h,(w/2+b)*side);
      for(let j=1;j<section.length;j++){
        const a=section[j-1],b=section[j];
        if(i<2&&b[0]+(i+1)*4.5/n<0)continue;
        polygon(k,[v(0,a),v(0,b),v(1,b),v(1,a)],b[2],b[3]);
      }
      if(i===0)polygon(k,section.slice(5,15).map(q=>v(0,q)),gold);
    }
  }
  for(const points of path){
    balustrade(k,points);
    for(const [x,h,z] of [points[0],points[points.length-1]]){
      const post=(radius,y0,y1,hex=gold,f='gold')=>k.pipe([x,h+y0,z],[x,h+y1,z],radius,hex,f,16);
      post(.116,.01,.19);post(.08,.19,1.01,onyx,'stone');
      for(const y of [.2,.29,.74,.945,1.02])post(.102,y,y+.038);
      post(.072,1.05,1.14,light,'glow');
      k.add(new THREE.SphereGeometry(.119,16,10).scale(.89,1,.89).translate(x,h+1.22,z),gold,'gold');
    }
  }
  k.shadow(s*3.97,0,3.8,2.3,5.4,.73);
}

// Turned brass mouldings break up the fluted pilasters at standing eye level.
function standard(k,x,z,dir){
  const p=(h,r,hei,c=gold,f='gold')=>k.pipe([x,h,z],[x,h+hei,z],r,c,f,20);
  p(0,.342,7.47,onyx,'stone');
  for(let i=0;i<16;i++){
    const a=tau*i/16,px=x+.335*Math.cos(a),pz=z+.335*Math.sin(a);
    k.pipe([px,.15,pz],[px,7.47,pz],.019,i%4?teak:gold,i%4?'wood':'gold',6);
  }
  for(const h of [0,4.5]){
    p(h,.421,.128);p(h+.13,.383,.15,teak,'wood');p(h+.28,.408,.054);
    for(const j of [1.45,2.41])p(h+j,.365,.047);
    const xx=x+dir*.391;
    k.pipe([xx,h+1.5,z],[xx,h+2.38,z],.114,0xffcf8a,'glow',12);
    for(let i=0;i<8;i++){
      const a=tau*i/8,px=xx+.113*Math.cos(a),pz=z+.113*Math.sin(a);
      k.pipe([px,h+1.49,pz],[px,h+2.4,pz],.012,gold,'gold',5);
    }
    for(const t of [1.475,2.38])k.pipe([xx,h+t,z],[xx,h+t+.06,z],.143,gold,'gold',12);
  }
  k.collide(x-.35,x+.35,0,7.47,z-.35,z+.35,false);
  k.shadow(x,0,z,1.13,1.13,.68);
}
// At the far end, two glazed lanterns hang on the inside of the gallery
// curves. Only their brass brackets meet the gallery slab, below the rail.
function lanternPier(k,s){
  const x=s*7.01,z=7.89;
  const rod=(a,r,y,h,w,c=gold,f='gold',n=8)=>{
    const px=x+r*Math.sin(a),pz=z+r*Math.cos(a);
    k.pipe([px,y,pz],[px,h,pz],w,c,f,n);
  };
  const turn=(y,p,c=gold,f='gold')=>{
    const section=p.map(([r,h])=>new THREE.Vector2(r,y+h));
    k.add(new THREE.LatheGeometry(section,40).translate(x,0,z),c,f);
  };
  // The teal mirror behind the flute glass keeps the thin lights legible.
  rod(0,0,3.96,10.59,.482,0x155266,'metal',40);
  for(let i=0;i<16;i++){
    const a=tau*i/16;
    rod(a,.473,4.08,10.44,.029,champagne,'gold');
    if(!(i%2))rod(a,.489,4.18,10.5,.018,light,'glow');
    rod(a+tau/32,.45,4.11,10.44,.092,0x7bcedc,'glass',12);
  }
  for(const y of [4.24,7.69]){
    for(const dy of [-.131,.113])k.pipe([x,y+dy,z],[x+s*.92,y+dy,z+.92],.093,gold,'gold',16);
    turn(y,[[.46,-.34],[.57,-.271],[.598,-.23],[.674,-.22],[.691,-.201],[.69,-.166],[.662,-.147],[.662,.149],[.7,.162],[.7,.207],[.607,.227],[.576,.289],[.465,.342]]);
    turn(y,[[.665,-.134],[.669,.121]],onyx,'stone');
    turn(y,[[.58,-.248],[.608,-.231]],light,'glow');
    for(let j=0;j<16;j++){
      const a=tau*j/16;
      const jewel=(t,h)=>[x+.679*Math.sin(a+t),y+h,z+.679*Math.cos(a+t)];
      polygon(k,[jewel(-.114,0),jewel(0,-.081),jewel(.114,0),jewel(0,.081)],champagne);
    }
  }
  turn(3.67,[[0,0],[.145,.012],[.177,.06],[.312,.10],[.391,.163],[.5,.224],[.493,.332]]);
  turn(3.67,[[.184,.052],[.346,.092],[.407,.154],[.469,.201]],0xffd89c,'glow');
  turn(10.6,[[.464,-.41],[.561,-.316],[.563,-.29],[.682,-.22],[.737,-.117],[.795,-.097],[.795,.001]]);
  turn(10.6,[[.744,-.109],[.781,-.098],[.782,-.061]],light,'glow');
}
function panel(k,x,y,z,s,span,height){
  // Inset bookmatched walnut framed in two narrow lines of brushed brass.
  const layer=(u,v,w,h,d,c,f='wood')=>k.box(x-s*d/2,y+v,z+u,d,h,w,c,false,f);
  layer(0,0,span-.045,height-.04,.044,teak);
  layer(0,0,span-.14,height-.21,.056,0x1d4252,'stone');
  for(const a of [-1,1]){
    layer(a*(span/2-.1),0,.03,height-.16,.074,gold,'gold');
    layer(0,a*(height/2-.11),span-.17,.028,.078,gold,'gold');
    for(let i=0;i<4;i++)layer(a*(span/2-.17-.065*i),0,.029,height-.28,.082,0xaa6740);
  }
  layer(0,0,span-.92,height-.71,.065,0x734127);
  layer(0,0,span-1.01,height-.8,.073,0x905436);
  // A fluted sunburst of satin brass over a midnight-blue lacquer field.
  if(Math.abs(z)>3&&Math.abs(z)<9){
    layer(0,0,1.73,height-1.06,.08,0x123542,'stone');
    const base=[x-s*.094,y-height*.5+.55,z];
    for(let j=-8;j<=8;j++){
      const q=j/8;
      const top=[x-s*.094,y+(height*.5-.57)*(1-.65*Math.abs(q)),z+q*.82];
      k.pipe(base,top,j%2?.009:.017,j%2?champagne:gold,'gold',5);
    }
  }
  // Cut the corners of the inner brass bead back to a stepped octagon.
  const u=span*.5-.6,v=height*.5-.51;
  for(const a of [-1,1]){
    layer(0,a*v,2*u-.38,.019,.086,gold,'gold');
    layer(a*u,0,.019,2*v-.38,.086,gold,'gold');
    for(const b of [-1,1]){
      const corner=t=>[x-s*.08,y+a*(v-.19*t),z+b*(u-.19*(1-t))];
      k.pipe(corner(0),corner(1),.012,gold,'gold',6);
    }
  }
}
// A carved sun above the upper stair, visible on the return from the
// conservatory. The two faces of each leaf catch the light differently.
function stairRelief(k){
  const centre=9.025,wall=12.171;
  const radial=(a,r,d)=>[wall+d,centre+Math.sin(a)*r,Math.cos(a)*r];
  for(const [r0,r1,d,c,f] of [[0,1.232,.006,onyx,'stone'],[1.154,1.178,.015,gold,'gold'],
    [1.216,1.236,.012,champagne,'gold'],[.464,.506,.026,teak,'wood'],[.449,.471,.034,gold,'gold']]){
    const disc=r0?new THREE.RingGeometry(r0,r1,64):new THREE.CircleGeometry(r1,64);
    k.add(disc.rotateY(Math.PI/2).translate(wall+d,centre,0),c,f);
  }
  for(let j=0;j<32;j++){
    const a=tau*j/32;
    const tip=radial(a,j%2?.92:1.128,.014),base=radial(a,.532,.057);
    for(const s of [-1,1]){
      const root=radial(a+s*.089,.527,.018),rib=radial(a+s*.071,.746,.022);
      polygon(k,[base,root,rib,tip],s>0?champagne:0xb47d3c);
    }
  }
  k.add(new THREE.SphereGeometry(.407,26,12).scale(.26,1,1).translate(wall+.013,centre,0),0xe8c17b,'gold');
  for(const s of [-1,1]){
    for(let j=0;j<4;j++){
      const start=radial(s>0?0:Math.PI,1.285+j*.45,.017);
      for(const v of [-1,1]){
        const bend=[wall+.036,centre+v*(.34-.065*j),s*(2.68+j*.16)];
        polygon(k,[start,bend,[wall+.018,centre+v*1.226,3.63*s],
          [wall+.016,bend[1]+v*.052,bend[2]-.04*s]],j%2?gold:champagne);
      }
    }
  }
}
function shell(k){
  const wall=(x0,x1,z0,z1,y0,y1,c=teak,f='wood')=>{
    k.box((x0+x1)/2,(y0+y1)/2,(z0+z1)/2,x1-x0,y1-y0,z1-z0,c,false,f);
    k.collide(x0,x1,y0,y1,z0,z1,false);
  };
  // Closed glazing still stops movement. Its actual pane, sill and frame
  // replace the opaque infill in the visual and light-baking geometry.
  function partition(axis,plane,bottom,top,gaps){
    const span=(l,r,low)=>{
      if(r<=l||low>=top)return;
      if(axis==='z'&&l<0&&r>0&&(bottom===0||bottom===7.95))
        k.collide(l,r,low,top,plane,plane+theatreWall.depth,false);
      else if(axis==='z')wall(l,r,plane,plane+theatreWall.depth,low,top,ink,'metal');
      else wall(plane,plane+.17,l,r,low,top);
    };
    let prev=-12;
    for(const [left,right,head] of gaps){
      span(prev,left,bottom);span(left,right,head);prev=right;
    }
    span(prev,12,bottom);
  }
  for(const [y,top,h] of [[0,4.5,3.45],[4.5,7.95,7.27]]){
    partition('x',-12.17,y,top,[[-1.4,1.4,h]]);
    partition('x',12,y,top,y?[[-2.11,2.11,h]]:[[-1.65,1.65,3.3]]);
    partition('z',theatreWall.z,y,top,[[-10.03,-theatreWall.lowerHalf,h],[theatreWall.lowerHalf,10.03,h]]);
  }
  partition('x',-12.17,7.95,10.6,[]);
  partition('x',12,7.95,10.6,[[-6.9,-4.3,10.43],[4.3,6.9,10.43]]);
  stairRelief(k);
  partition('z',theatreWall.z,7.95,10.6,[]);
  buildTheatreWindows(k);
  // The front bulkhead has independent ground and gallery openings.
  for(const [a,b] of [[-12,-1.11],[1.60,12]])wall(a,b,-12.12,-12,0,4.5);
  wall(-1.11,1.60,-12.12,-12,3.47,4.5);
  for(const [a,b] of [[-12,-11.75],[-8.65,8.58],[11.39,12]])wall(a,b,-12.12,-12,4.5,8);
  wall(-12,12,-12.12,-12,8,10.6);
  // Only the middle gallery has an opaque, fan-patterned back wall.
  for(let i=-5;i<=5;i++){
    if(Math.abs(i)===4)continue;
    const x=i*2.14;
    if(Math.abs(i)===5){
      k.box(Math.sign(i)*11.04,3.74,11.955,1.88,7.48,.07,teak,false,'wood');
      continue;
    }
    k.box(x,5.75,11.959,2.07,3.46,.066,0x285566,false,'stone');
    for(const side of [-1,1]){
      k.box(x+side*.965,5.75,11.88,.045,3.46,.091,gold,false,'gold');
      k.box(x+side*.901,5.75,11.91,.019,3.46,.034,champagne,false,'gold');
    }
    {
      const y=4.64,h=2.71;
      const base=[x,y+.16,11.884];
      for(let j=-5;j<=5;j++){
        const t=j/5,u=x+.883*t,v=y+h-.19-.55*t*t;
        const apex=[u,v,11.891],mid=[x+.495*t,y+.62*h-.135*t*t,11.853];
        for(const side of [-1,1]){
          const lip=[mid[0]+side*.034,mid[1],11.893];
          polygon(k,[base,mid,lip],side>0?gold:champagne);
          polygon(k,[mid,apex,lip],side>0?gold:champagne);
        }
      }
      for(const r of [.092,.143,.205]){
        const arc=new THREE.RingGeometry(r-.017,r,20,1,0,Math.PI);
        k.add(arc.translate(x,y+.16,11.844),champagne,'gold');
      }
      for(const t of [0,.11,h])k.box(x,y+t,11.84,1.968,.043,.11,gold,false,'gold');
    }
  }
  for(const s of [-1,1]){
    for(let j=-4;j<4;j++){
      for(const [y,h] of [[2.03,4.06],[5.97,2.94]]){
        if(j===-1||j===0)continue;
        panel(k,s*12,y,j*3+1.5,s,3,h);
      }
    }
    for(const z of [-8.1,-2.69,2.69,8.1])standard(k,s*11.51,z,-s);
    for(const z of [-7.42,7.42])standard(k,s*8.91,z,-s);
    for(const y of [.11,4.58]){
      const gap=s<0?1.54:y<1?1.76:2.21;
      for(const side of [-1,1]){
        const length=12-gap,z=side*(gap+length*.5);
        k.box(s*11.88,y,z,.23,.15,length,ink);
        k.box(s*11.87,y+.094,z,.25,.031,length,gold,false,'gold');
      }
    }
    for(let i=0;i<19;i++){
      const x=s*(1.91+i*.543);
      k.box(x,2,-11.924,.507,3.92,.14,i%3?0x81472a:onyx,false,i%3?'wood':'stone');
      k.box(x,2,-11.83,.023,3.95,.048,gold,false,'gold');
      k.box(s*(.22+i*.432),5.99,-11.88,.39,2.96,.18,onyx,false,'stone');
      k.box(s*(.22+i*.432),5.99,-11.766,.026,2.96,.063,gold,false,'gold');
    }
    // Deep jambs of the suite and the lower foyer.
    // Tangent quarter arches, above the height of the door leaves.
    for(const suite of [true,false]){
      const r=.5,h=suite?3.3:3.47;
      const arc=(a,R)=>{
        const y=h-r+Math.sin(a)*R;
        const u=s*((suite?1.65:1.355)-r+Math.cos(a)*R);
        return suite?[11.86,y,u]:[.245+u,y,-11.76];
      };
      const top=suite?[11.86,h,s*1.65]:[.245+s*1.355,h,-11.76];
      const fan=[top];
      for(let i=0;i<=12;i++){
        const a=i*Math.PI/24;
        fan.push(arc(a,r));
        if(!i)continue;
        const b=a-Math.PI/24;
        k.pipe(arc(b,r),arc(a,r),.034,gold,'gold');
        k.pipe(arc(b,r+.059),arc(a,r+.059),.014,light,'glow');
      }
      polygon(k,fan,ink,'wood');
    }
    for(const [w,c,f,i] of [[.27,teak,'wood',0],[.16,gold,'gold',1],[.083,ink,'metal',2],[.03,light,'glow',3]]){
      const d=.28+i*.06;
      k.box(12.02,1.63,s*1.75,d,3.26,w,c,false,f);
      k.box(.245+s*1.435,1.74,-11.97,w,3.48,d,c,false,f);
      if(s===1){
        k.box(12.02,3.41,0,d,w,3.7,c,false,f);
        k.box(.245,3.56,-11.97,3.11,w,d,c,false,f);
      }
    }
  }
  // Annular ceiling with a genuine 13 m aperture for the crown glazing.
  const outline=new THREE.Shape();
  outline.moveTo(-12,-12);outline.lineTo(12,-12);outline.lineTo(12,12);outline.lineTo(-12,12);outline.closePath();
  const hole=new THREE.Path();hole.absarc(0,0,6.5,0,tau,true);outline.holes.push(hole);
  k.add(new THREE.ShapeGeometry(outline,72).rotateX(Math.PI/2).translate(0,10.6,0),ivory,'stone');
  k.collide(-12,12,10.62,10.77,-12,12,false);
  for(const r of [6.7,7.02,8.1,8.3]){
    rim(k,r,.075,10.57,gold);
    rim(k,r-.086,.036,10.56,light,'glow');
  }
  for(let i=0;i<40;i++){
    const a=i*tau/40;
    k.pipe(at(7.08,a,10.56),at(7.93,a,10.56),.027,gold,'gold');
  }
}
// A compass-key border inset in the stone, leaving the walking line flush.
function galleryInlay(k){
  for(const s of [-1,1]){
    for(const [d,w,c,f] of [[.79,.103,onyx,'stone'],[.88,.025,gold,'gold'],[2.26,.024,gold,'gold'],[2.36,.102,onyx,'stone']]){
      k.box(s*(8.32+d),4.503,0,w,.006,2*(9.26+d),c,false,f);
      k.box(0,4.503,s*(9.26+d),2*(8.32+d)-w,.006,w,c,false,f);
    }
    for(let i=-6;i<=6;i++){
      for(const [x,z] of [[s*9.89,i*1.58],[i*1.44,s*10.83]]){
        for(const [r,h,c] of [[.113,4.51,gold],[.071,4.511,ink]])
          polygon(k,[[x-r,h,z],[x,h,z+r],[x+r,h,z],[x,h,z-r]],c,c===gold?'gold':'stone');
      }
    }
  }
}
// Frame every passage on both sides. Narrow brass sills bridge the full
// bulkhead depth at floor height, including the theatre's upper boxes.
function passages(k){
  function portal(x,z,alongX,y,head,w,sill=true){
    const point=(u,h,d)=>[x+(alongX?u:d),h,z+(alongX?d:u)];
    const radius=Math.min(.49,(head-y-2.16)*.75);
    const box=(u,h,d,span,rise,depth,c,f,solid=false)=>
      k.box(x+(alongX?u:d),h,z+(alongX?d:u),alongX?span:depth,rise,alongX?depth:span,c,solid,f);
    if(sill)box(0,y-.052,0,w,.104,.17,teak,'wood',true);
    for(const s of [-1,1]){
      box(s*(w*.5+.072),(y+head)/2,0,.144,head-y,.365,teak,'wood');
      box(s*(w*.5+.067),(y+head)/2,0,.032,head-y,.413,champagne,'gold');
      box(s*(w*.5+.145),(y+head)/2,0,.018,head-y,.38,gold,'gold');
      box(s*(w*.5+.07),y+.14,0,.19,.28,.404,ink,'stone');
      box(s*(w*.5+.07),y+.286,0,.19,.025,.418,gold,'gold');
      box(0,y+.002,s*.063,w,.004,.032,gold,'gold');
      // Concave carved spandrels turn into the soffit. Carry the narrow
      // brass moulding around both faces, leaving the opening clear below.
      const arc=(t,d,offset=0)=>point(s*(w*.5-radius+(radius+offset)*Math.cos(t)),
        head-radius+(radius+offset)*Math.sin(t),d);
      const depth=.181;
      for(let i=0;i<10;i++){
        const a=i*tau/40,b=(i+1)*tau/40;
        polygon(k,[arc(a,depth),arc(b,depth),arc(b,-depth),arc(a,-depth)],teak,'wood');
        for(const side of [-1,1]){
          const d=depth*side;
          polygon(k,[point(s*w*.5,head,d),arc(a,d),arc(b,d)],onyx,'stone');
          polygon(k,[arc(a,d*1.02),arc(b,d*1.02),arc(b,d*1.02,.033),arc(a,d*1.02,.033)],champagne);
        }
      }
      for(const side of [-1,1]){
        const depth=side*.187;
        const start=point(s*(w*.5-radius*.12),head-radius*.12,depth);
        for(let j=1;j<6;j++)k.pipe(start,arc(j*tau/24,depth,.04),.006,gold,'gold',5);
        k.pipe(point(s*w*.5,head-radius,depth),point(s*w*.5,y+.299,depth),.017,champagne,'gold',8);
      }
    }
    box(0,head+.043,0,w+.315,.093,.372,ink,'metal');
    box(0,head+.082,0,w+.33,.025,.387,gold,'gold');
    box(0,head+.014,0,w-2*radius,.026,.377,champagne,'gold');
  }
  for(const [y,head] of [[0,3.45],[4.5,7.27]]){
    portal(-12.085,0,false,y,head,2.8);
    for(const s of [-1,1])portal(s*8.79,12.085,true,y,head,2.48);
    portal(-17,12.085,true,y,head,3);
  }
  portal(12.085,0,false,4.5,7.27,4.22,false);
  for(const s of [-1,1])portal(12.085,s*5.6,false,7.95,10.43,2.6,false);
  k.box(-17,8.965,12.085,10,2.95,.17,teak,false,'wood');
  k.collide(-22,-12,7.49,10.44,12,12.17,false);
  // Wine-red runners lead to the boxes. The blue-green landing extends
  // just past the threshold to pick out the upper stair from the gallery.
  k.box(11.908,4.513,0,1.944,.014,2.61,0x185058,false,'rug');
  for(const s of [-1,1]){
    k.box(10.046*s,4.515,0,1.35,.012,20.96,0x762532,false,'rug');
  }
}

export function buildAtrium(k){
  hallLights(k);shell(k);passages(k);
  gallery(k,4.5,0,false);galleryInlay(k);
  gallery(k,7.95,.46,true);
  for(const s of [-1,1]){
    stair(k,s);
    lanternPier(k,s);
  }
}
