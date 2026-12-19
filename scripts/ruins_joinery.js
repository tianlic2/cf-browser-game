// Main hall polychromy. Build the visible contours with the same local
// frame as the roof and the column grid. Only the paint has a separate UV set.
import * as T from 'three';
import {indexTransportMesh} from './transport_geometry_index.js';

const blue=['teal',0x91bacc],red=['red',0xbc8572],gold=['gold',0xffda92];
const ink=['dark',0x9dacaf],slate=['ridge',0xb6c9dc],sides=[-1,1];
const dragon=[.002,.674,.998,.996],cloud=[.004,.339,.996,.66];
const fret=[.003,.273,.997,.326],lozenge=[.003,.079,.997,.255];

export function joinery(k,map){
  const pos=[],uv=[],idx=[],color=[];
  function paint(a,b,c,d,crop,shade=1){
    const i=pos.length/3,[l,lo,r,hi]=crop;
    pos.push(...a,...b,...c,...d);
    uv.push(l,lo,r,lo,r,hi,l,hi);
    for(const occlusion of [1,1,.79,.79]){
      const tone=shade*occlusion;
      color.push(tone,tone,tone);
    }
    idx.push(i,i+1,i+2,i+2,i+3,i);
  }
  // Tapered arms with an upturned shoulder, a gold fillet below the
  // painted face and a stepped saddle supporting the next tier.
  function arm(p,span,h,d,r,width){
    const curve=[[0,0],[.37,0],[.54,.12],[.63,.48],[.78,.56],[.89,.91],[1,1]];
    for(const s of sides){
      for(let i=1;i<curve.length;i++){
        const [u,v]=curve[i-1],[w,q]=curve[i];
        const edge=(t,a,b)=>p(s*span*t,h+r*a,d+b*width);
        const a=edge(u,v,1),b=edge(w,q,1),c=edge(w,1.61,1),e=edge(u,1.61,1);
        k.face([a,b,c,e],blue);
        k.face([a,b,edge(w,q,-1),edge(u,v,-1)],ink);
        k.face([edge(u,v,-1),edge(w,q,-1),edge(w,1.61,-1),edge(u,1.61,-1)],blue);
        k.face([e,c,edge(w,1.61,-1),edge(u,1.61,-1)],red);
        k.face([edge(u,v,1.026),edge(w,q,1.026),edge(w,q+.16,1.026),edge(u,v+.16,1.026)],gold);
      }
      const x=span*s;
      k.face([p(x,h+r,d-width),p(x,h+r,d+width),p(x,h+1.61*r,d+width),p(x,h+1.61*r,d-width)],gold);
    }
  }
  function set(p,full){
    const box=(u,h,d,w,b,t,m)=>k.box(...p(u,h,d),w,b,t,m);
    const strip=(x,y,z,w,h,tile,gain)=>paint(p(x-w/2,y-h/2,z),p(x+w/2,y-h/2,z),
      p(x+w/2,y+h/2,z),p(x-w/2,y+h/2,z),tile,gain);
    // A projecting cantilever runs back into the tie instead of ending at
    // the fascia. Front and rear brackets share the same bearing heights.
    box(0,.078,.158,.515,.176,.49,blue);
    box(0,.123,.234,.437,.043,.395,gold);
    box(0,.216,.49,.321,.137,.84,red);
    box(0,.268,.85,.379,.065,.247,gold);
    arm(p,.63,.253,.825,.119,.112);
    arm(p,.746,.525,1.246,.122,.106);
    for(const side of sides){
      const offset=.48*side;
      box(offset,.482,.833,.205,.112,.251,red);
      k.beam(p(offset,.439,.75),p(offset,.687,1.433),.136,.14,blue);
      box(offset,.736,1.346,.206,.101,.238,red);
      box(offset,.775,1.346,.224,.034,.247,gold);
      strip(offset,.724,1.469,.158,.071,[.038,.139,.116,.214]);
    }
    k.beam(p(0,.31,.73),p(0,.671,1.657),.174,.144,red);
    box(0,.668,1.641,.212,.141,.116,blue);
    strip(0,.671,1.705,.207,.128,[.021,.348,.139,.488]);
    strip(0,.389,.942,.661,.106,lozenge);
    if(full){
      // A fret-cut spandrel under each shoulder, clear of door leaves.
      for(const s of sides){
        const knots=[[.185,-.858],[.32,-.754],[.412,-.561],[.577,-.537],
          [.647,-.39],[.87,-.368],[.987,-.208]];
        for(let j=1;j<knots.length;j++){
          const [a,b]=knots[j-1],[c,d]=knots[j];
          const pt=(u,v,w)=>p(s*u,v,w);
          for(const f of sides)k.face([pt(a,b,f*.139),pt(c,d,f*.139),pt(c,-.172,f*.139),pt(a,-.172,f*.139)],blue);
          k.face([pt(a,b,-.139),pt(c,d,-.139),pt(c,d,.139),pt(a,b,.139)],ink);
          k.beam(pt(a,b,.147),pt(c,d,.147),.031,.028,gold);
        }
        k.pipe(p(.352*s,-.364,.137),p(.352*s,-.364,.166),.078,gold,10,.052);
      }
    }
  }
  function facade(){
    for(const s of sides){
      const z=-14+6.12*s;
      const world=(x,h,d)=>[x,h,z+s*d];
      const at=x=>(u,h,d)=>world(x+u,5.1+h,d);
      const posts=s>0?[-3.95,3.95,7.3,10.6]:[-10.6,-7.3,-3.95,3.95,7.3,10.6];
      for(const x of posts){
        set(at(x),true);
        for(const [h,r,m] of [[1.472,.348,slate],[1.699,.296,slate],[1.805,.287,gold],[1.887,.284,gold],
          [4.714,.261,gold],[4.855,.271,blue]])k.ring(x,h,z,r,.012,m,'y',16);
        k.pipe([x,4.774,z],[x,4.977,z],.26,blue,16,.312);
      }
      for(let i=1;i<posts.length;i++){
        const a=posts[i-1],b=posts[i],span=b-a,n=span>5?4:2;
        for(let j=1;j<n;j++)set(at(a+j*span/n),false);
        const band=(left,right,y,h,d,tile,gain=1)=>paint(world(left,y,d),world(right,y,d),
          world(right,y+h,d),world(left,y+h,d),tile,gain);
        for(const [h,w,d,m] of [[4.874,.084,.48,blue],[4.915,.028,.505,gold],[5.272,.038,.519,gold],
          [5.855,.162,.265,blue],[5.773,.033,.281,gold]]){
          k.box((a+b)/2,h,z+(h>5.6?s*1.246:0),span,w,d,m);
        }
        const count=span>5?3:1;
        for(let j=0;j<count;j++){
          const u=a+.192+(span-.384)*j/count,v=a+.192+(span-.384)*(j+1)/count;
          band(u,v,4.93,.336,.218,j===Math.floor(count/2)?dragon:cloud,1.04);
          band(u,v,4.93,.336,-.218,dragon,.96);
          band(u,v,5.297,.071,.251,fret);
          band(u,v,5.795,.143,1.384,lozenge,.93);
        }
      }
    }
  }

  function tile(at,i,across,sign){
    const base=at(i,0),step=at(i+1,0);
    const point=(t,h,d)=>[base[0]+(step[0]-base[0])*t+(across?0:sign*d),
      base[1]+(step[1]-base[1])*t+h,base[2]+(step[2]-base[2])*t+(across?sign*d:0)];
    // End discs sit on the same curve as the pan tiles. The shallow V of
    // the water lip remains visible in silhouette against the underside.
    const axis=d=>point(0,-.014,d);
    k.pipe(axis(-.044),axis(.108),.103,slate,10,.106);
    k.pipe(axis(.108),axis(.133),.056,['bronze',0xcbb98f],7,.033);
    for(const t of [0,1]){
      const a=point(t,-.057,.076),b=point(.5,-.149,.104);
      k.face([a,b,point(.5,-.149,-.059),point(t,-.057,-.059)],slate);
      k.face([a,b,point(.5,-.178,.104),point(t,-.086,.076)],slate);
    }
    paint(point(0,-.298,.116),point(1,-.298,.116),point(1,-.163,.116),point(0,-.163,.116),
      [.055,.09,.245,.25],.92);
    k.beam(point(0,-.307,.112),point(1,-.307,.112),.022,.023,gold);
    // Painted end grain of the projecting flying rafters.
    const end=point(.5,-.343,.014);
    k.beam(end,at(i+.5,1.72,-.294),.114,.124,blue);
    k.pipe(point(.5,-.344,.027),point(.5,-.344,.086),.051,gold,7,.036);
  }

  function finish(group,obstacles){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setAttribute('color',new T.Float32BufferAttribute(color,3));
    g.setIndex(idx);g.computeVertexNormals();
    const m=new T.MeshStandardMaterial({name:'polychrome',map,bumpMap:map,bumpScale:.003,
      roughness:.61,metalness:.14,side:T.DoubleSide,vertexColors:true});
    // Mineral blue paint stays matte. Only the exposed gold leaf catches
    // the long, warm highlight scattered up from the court.
    m.onBeforeCompile=s=>{
      s.fragmentShader=s.fragmentShader.replace('#include <aomap_fragment>',`
        #include <aomap_fragment>
        float gilded=smoothstep(.015,.229,diffuseColor.r-diffuseColor.b*.87);
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.45,.417,.372);
        float grazing=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.);
        reflectedLight.indirectSpecular+=gilded*vec3(.076,.047,.018)*(.35+grazing);
      `);
    };
    const o=new T.Mesh(g,m);o.name='ruins-painted-ties';o.receiveShadow=true;
    o.userData.impactSurface='wood';group.add(o);indexTransportMesh(o);obstacles.push(o);
  }
  return {facade,tile,finish};
}
