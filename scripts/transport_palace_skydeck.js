import * as THREE from 'three';
import {theatreWall} from './transport_palace_window.js';

// Only the west arches clear the roof of the adjoining library. The aft
// glazing belongs to the shared auditorium wall, visible from either room.
const floor=7.95,wall=theatreWall.gardenHalf;
const bone=0xffefd0,brass=0xd6aa61,bright=0xf3d58f,jade=0x144c4d;

function ornament(k,name,positions,attrs,indices,material){
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  for(const [attr,array,size] of attrs)
    geometry.setAttribute(attr,new THREE.Float32BufferAttribute(array,size));
  geometry.setIndex(indices);
  if(name==='foliage')geometry.computeVertexNormals();
  const mesh=new THREE.Mesh(geometry,new THREE.ShaderMaterial({side:THREE.DoubleSide,...material}));
  mesh.name='xuanhai-conservatory-'+name;
  mesh.userData.decorative=true;
  k.group.add(mesh);
}

function horizon(k,clock){
  const p=[],uv=[],ix=[];
  function pane(point,a,b){
    const start=p.length/3;
    for(const [u,y] of [[a,.28],[b,.28],[b,2.594],[a,2.594]]){
      p.push(...point(u,y,wall));
      uv.push((u-a)/(b-a)*2-1,y);
    }
    ix.push(start,start+1,start+2,start,start+2,start+3);
  }
  function finish(){
    ornament(k,'ocean',p,[['pane',uv,2]],ix,{
      uniforms:{clock},
      vertexShader:`
        attribute vec2 pane;
        varying vec2 aperture;
        varying vec3 sight;
        void main(){
          aperture=pane;
          vec4 world=modelMatrix*vec4(position,1.);
          sight=world.xyz-cameraPosition;
          gl_Position=projectionMatrix*viewMatrix*world;
        }`,
      fragmentShader:`
        varying vec2 aperture;
        varying vec3 sight;
        uniform float clock;
        float hash(vec2 p){
          vec3 i=fract(p.xyx*vec3(.103,.113,.098));
          i+=dot(i,i.yzx+33.33);
          return fract((i.x+i.y)*i.z);
        }
        float field(vec2 p){
          vec2 i=floor(p),s=fract(p);
          s=s*s*(3.-2.*s);
          return mix(mix(hash(i),hash(i+vec2(1,0)),s.x),
                     mix(hash(i+vec2(0,1)),hash(i+1.),s.x),s.y);
        }
        float bank(vec2 p){
          mat2 m=mat2(1.65,-1.25,1.25,1.65);
          float b=.5*field(p);
          p=m*p+3.;
          b+=.255*field(p);
          p=m*p;
          return b+.135*field(p)+.07*field(m*p)+.04*field(m*m*p);
        }
        float band(float d,float w,float aa){
          return 1.-smoothstep(w-aa,w+aa,abs(d));
        }
        void main(){
          vec3 d=normalize(sight);
          vec3 sun=normalize(vec3(-.37,.092,1.));
          float h=d.y+.016;
          float dist=distance(d,sun);
          float glow=exp(-dist*2.65);
          float aa=max(.0006,fwidth(dist));
          vec3 amber=vec3(1.,.564,.178);
          vec3 haze=mix(vec3(.59,.73,.89),vec3(1.92,.87,.32),.23+.75*glow);
          // Project the sea and cloud banks onto two planes to avoid a
          // longitude seam and fade the fine waves before the horizon.
          vec2 q=vec2(d.x+.32*d.z,d.z-.32*d.x)/max(-h,.018);
          vec2 flow=vec2(.12,.14)*clock;
          vec2 wave=q*vec2(4.,15.);
          float footprint=length(fwidth(wave));
          vec3 c;
          if(h>=0.){
            vec2 p=3.36*d.xz/(.23+h)+vec2(.015,.003)*clock;
            p+=.45*field(p*1.48);
            float n=bank(p);
            float silver=clamp(.22+(n-bank(p+.18*sun.xz))*5.4,0.,1.);
            vec3 sky=mix(haze,vec3(.067,.284,.576),smoothstep(0.,.27,h));
            sky=mix(sky,vec3(.039,.119,.31),smoothstep(.28,.95,h));
            vec3 cloud=mix(vec3(.245,.292,.455),vec3(.935,.932,.941),silver);
            cloud+=amber*(.55+1.2*silver)*(.18+glow);
            c=mix(sky,cloud,.92*smoothstep(.41,.673,n)*smoothstep(.006,.07,h));
            c+=amber*(1.13*exp(-dist*9.)+.46*glow);
            c+=vec3(4.,2.67,1.32)*(1.-smoothstep(.016-aa,.016+aa,dist));
          }else{
            wave.y+=field(q*vec2(6.,4.)-.23*flow)*1.9;
            float swell=field(wave*.22+flow*.33);
            float crest=.5+.58*(swell-.5);
            crest+=.38*(field(wave-flow)-.5)*(1.-smoothstep(.4,2.,footprint));
            crest+=.28*(field(wave*vec2(2.56,2.1)+flow)-.5)*(1.-smoothstep(.21,1.,footprint));
            vec3 ocean=mix(vec3(.012,.065,.123),vec3(.082,.287,.41),smoothstep(.32,.72,crest));
            float glitter=exp(-length(d.xz-sun.xz)*7.);
            ocean+=amber*glitter*(.103+smoothstep(.49,.77,crest)*1.45);
            c=mix(haze*.62,ocean,smoothstep(0.,.14,-h));
          }
          // Quiet translucent celadon fanlights in the vault spandrels.
          vec2 a=vec2(aperture.x,max(0.,(aperture.y-1.77)/.714));
          float rho=length(a),w=max(.0008,fwidth(rho));
          float spoke=abs(sin(atan(a.x,max(.0001,a.y))*12.));
          float opal=smoothstep(.949-w,.949+w,rho);
          c=mix(c,c*vec3(.29,.55,.54)+vec3(.02,.086,.107),opal);
          float bead=band(rho-.91,.007,w)+band(rho-.875,.003,w);
          bead+=opal*band(spoke,.047,max(.02,fwidth(spoke)));
          c=mix(c,vec3(.54,.32,.104),clamp(bead,0.,1.));
          c*=.76+.24*smoothstep(.314,.59,aperture.y);
          gl_FragColor=vec4(c,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    });
  }
  return {pane,finish};
}

// Curved, folded blades and calla spathes. Local UVs retain the ribbing and
// translucent edges at arm's length, without transparent foliage sorting.
function garden(k){
  const p=[],uv=[],pigment=[],ix=[];
  let state=15357;
  const random=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
  function strip(rows,cols,colour,shape){
    const base=p.length/3,c=new THREE.Color(colour);
    for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
      const u=j*2/cols-1,v=i/rows;
      p.push(...shape(u,v));
      uv.push(u,v);
      pigment.push(c.r,c.g,c.b);
      if(i&&j){
        const id=base+i*(cols+1)+j;
        ix.push(id-cols-2,id-cols-1,id,id-cols-2,id,id-1);
      }
    }
  }
  const foliage=[0x286045,0x436339,0x6e9148,0x155744,0x92a558,0x457c59,0x165847];
  function plant(point,centre,width,scale){
    // Taller leaves rise behind the spathes. A fringe of narrow blades
    // spills forward over the lip, revealing both sides of the folded leaf.
    for(let i=0;i<32;i++){
      const fringe=i>=20,large=i<7;
      const u=centre+(((i*.61803)%1)-.5)*(width-.47)+.086*(random()-.5);
      const r=fringe?11.388+.065*random():11.48+.09*random();
      const angle=fringe?-Math.PI*random():i*2.4+random()*.4;
      const x=Math.cos(angle),z=Math.sin(angle);
      const spread=.18+random()*.23,twist=random()*1.6-.8;
      const h=scale*(large?.69+.58*random():.26+.42*random());
      const w=fringe?.017+.017*random():large?.072+.044*random():.035+.03*random();
      strip(large?6:fringe?4:5,large?4:2,foliage[i%7],(s,t)=>{
        const bend=Math.sin(Math.PI*t),across=w*s*(.012+bend**.8);
        const stem=spread*t*(.25+.75*t);
        const lift=fringe?.016*t+bend*(.134+h*.185)-.163*t*t:h*t+.184*bend;
        const face=angle+twist*t,fold=.46*Math.abs(across);
        const y=.549+lift+across*twist*t+fold*(fringe?.87:.22);
        return point(u+x*stem-Math.sin(face)*across+Math.cos(face)*fold,y,
          r+(fringe?1.:.42)*z*stem+Math.cos(face)*across+Math.sin(face)*fold);
      });
    }
    for(let i=0;i<4;i++){
      const u=centre+(i-1.5)*width*.192+.094*(random()-.5);
      const h=.93+scale*(.16+.48*random()),r=11.39+.075*random();
      const lean=(random()-.5)*.26;
      strip(1,3,0x6a8743,(s,t)=>point(u+.008*Math.sin(Math.PI*s)+lean*(1-t),
        .549+(h-.549)*t,r+.008*Math.cos(Math.PI*s)+(1-t)*.09));
      // The curved ivory bract wraps a separate saffron spadix.
      strip(4,6,i===2?0xf3c896:0xfff2d5,(s,t)=>{
        const a=s*(3.55-1.37*t)+.47*t,b=.009+.069*Math.sin(t*2.28);
        return point(u+Math.sin(a)*b-lean*t*.45,h-.016+t*(.243-.139*Math.abs(s)),
          r+Math.cos(a)*b-.096*t*t);
      });
      strip(2,4,0xe9a03a,(s,t)=>{
        const b=.012-.009*t**6;
        return point(u+Math.sin(s*Math.PI)*b-lean*t*.28,h+t*.175,r+Math.cos(s*Math.PI)*b-.095*t);
      });
    }
  }
  function finish(){
    ornament(k,'foliage',p,[['st',uv,2],['pigment',pigment,3]],ix,{
      vertexShader:`
        attribute vec2 st;
        attribute vec3 pigment;
        varying vec2 blade;
        varying vec3 tint;
        varying vec3 leafNormal;
        varying vec3 eye;
        void main(){
          blade=st;
          tint=pigment;
          leafNormal=normal;
          eye=cameraPosition-(modelMatrix*vec4(position,1.)).xyz;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        varying vec2 blade;
        varying vec3 tint;
        varying vec3 leafNormal;
        varying vec3 eye;
        void main(){
          vec3 n=normalize(leafNormal),v=normalize(eye);
          n=dot(v,n)<0.?-n:n;
          float s=abs(blade.x),t=blade.y;
          float leaf=1.-step(.5,tint.r);
          float midrib=1.-smoothstep(.01,.036+fwidth(s),s);
          float phase=(t-s*(.155+.074*t)+.047*s*s)*94.25;
          float veins=cos(phase)*(1.-smoothstep(.7,3.14,fwidth(phase)));
          vec3 l=normalize(vec3(-.37,.93,.24));
          float key=dot(n,l);
          float back=max(0.,-key),front=max(0.,key);
          float rim=pow(1.-clamp(dot(n,v),0.,1.),3.);
          vec3 col=tint*(.43+.73*front+.83*back+.29*t);
          col*=vec3(.84,.91,.98)+vec3(.38,.26,.015)*t;
          col+=leaf*tint*(.47*midrib+.105*veins+.31*s*s+.49*rim);
          col+=vec3(.98,.95,.72)*.108*pow(max(dot(reflect(-l,n),v),0.),17.);
          col*=mix(.61,.23,leaf)+mix(.39,.77,leaf)*smoothstep(.02,.61,t);
          gl_FragColor=vec4(col,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    });
  }
  return {plant,finish};
}

export function buildSkydeck(k){
  const clock={value:0},vista=horizon(k,clock),greenery=garden(k);
  const gold='gold',stone='stone';
  let sequence=0;
  for(const side of [-1,1])for(const alongX of [false,true]){
    const point=(u,h,r)=>alongX?[u,floor+h,r*side]:[r*side,floor+h,u];
    // Sweep one turned profile around a circle or a long oval. Keep each
    // bead separate so the change in pitch breaks the broad highlights.
    const band=(a,b,color,finish)=>{
      const count=a.length,indices=[];
      for(let i=0;i<count;i++){
        const j=(i+1)%count;
        indices.push(i,count+i,count+j,i,count+j,j);
      }
      if(alongX!== (side>0))indices.reverse();
      const geom=new THREE.BufferGeometry();
      geom.setAttribute('position',new THREE.Float32BufferAttribute([...a,...b].flat(),3));
      geom.setIndex(indices);
      k.add(geom,color,finish);
    };
    const turned=(u,r,length,n,section)=>{
      let prev;
      for(const [h,radius,color,finish=stone] of section){
        const ring=[];
        for(let j=0;j<n;j++){
          const end=j<n/2?1:-1;
          const angle=length?Math.PI*((j%(n/2))/(n/2-1)-end/2):2*Math.PI*j/n;
          ring.push(point(u+end*length+radius*Math.cos(angle),h,r+radius*Math.sin(angle)));
        }
        if(prev)band(prev,ring,color,finish);
        prev=ring;
      }
      return prev;
    };
    const block=(u,h,r,w,height,depth,color,finish=stone)=>{
      k.box(...point(u,h,r),alongX?w:depth,height,alongX?depth:w,color,false,finish);
    };
    const east=!alongX&&side===1,west=!alongX&&side===-1,aft=alongX&&side===1;
    const bays=east?[[-wall,-6.9,2],[-4.3,4.3,3],[6.9,wall,2]]:[[-wall,wall,aft?theatreWall.gardenBays:8]];
    for(const [low,high,count] of bays){
      const span=(high-low)/count;
      const post=u=>{
        turned(u,11.752,0,8,[
          [.342,.101],[.398,.105,brass,gold],
          [.447,.077,bone],[.485,.072,brass,gold],
          [1.646,.056,bone],[1.67,.07,brass,gold],[1.708,.075,bone],
          [1.744,.108,bone],[1.782,.11,brass,gold],[1.809,.079,bright,gold],
          [2.445,.072,bone],[2.498,.108,brass,gold],[2.576,.107,bone]
        ]);
      };
      // Stone sill and cornice cast a narrow shadow across the brass reveal.
      const moulding=profile=>{
        const path=profile.map(([y,r])=>new THREE.Vector2(y,r));
        const faces=THREE.ShapeUtils.triangulateShape(path,[]).flat();
        const section=u=>profile.map(([y,r])=>point(u,y,r));
        for(const u of [low,high]){
          const end=new THREE.BufferGeometry();
          end.setAttribute('position',new THREE.Float32BufferAttribute(section(u).flat(),3));
          end.setIndex(faces); k.add(end,bone,stone);
        }
        for(let i=0;i<profile.length;i++){
          const [h,r,color,finish=stone]=profile[i];
          const [y,d]=profile[(i+1)%profile.length];
          const face=new THREE.BufferGeometry();
          face.setAttribute('position',new THREE.Float32BufferAttribute([
            ...point(low,h,r),...point(high,h,r),...point(high,y,d),...point(low,y,d)
          ],3));
          face.setIndex([0,1,2,0,2,3]); k.add(face,color,finish);
        }
      };
      const mid=(low+high)*.5;
      moulding([[0,11.672,0x102f2c],[.069,11.672,brass,gold],[.087,11.696,jade],
        [.251,11.696,jade],[.28,11.649,brass,gold],[.298,11.629,bone],
        [.332,11.618,bone],[.363,11.631,bone],[.371,11.664,bone],
        [.371,11.949,bone],[0,11.949,jade]]);
      moulding([[2.464,11.708,brass,gold],[2.478,11.666,bright,gold],
        [2.497,11.675,bone],[2.534,11.635,bone],[2.561,11.577,brass,gold],
        [2.585,11.577,bone],[2.585,11.903,bone],[2.464,11.903,bone]]);
      for(let j=0;j<count;j++){
        const a=low+j*span,b=a+span,c=(a+b)*.5;
        if(west)vista.pane(point,a,b);
        else if(!aft){
          // A backlit opal panel against the cargo hold and stair core.
          const panel=new THREE.BufferGeometry();
          panel.setAttribute('position',new THREE.Float32BufferAttribute([
            ...point(a,.28,wall),...point(b,.28,wall),...point(b,2.594,wall),...point(a,2.594,wall)
          ],3));
          panel.setIndex([0,1,2,0,2,3]);
          panel.computeVertexNormals();
          k.add(panel,0xf2ddb1,'porcelain');
        }
        // A swept mullion meets the raked column capitals. Each segment
        // includes the recessed fillet on the inner side of the arch.
        const geom=new THREE.PlaneGeometry(1,1,16,3);
        const pos=geom.attributes.position;
        for(let i=0;i<=16;i++)for(let m=0;m<4;m++){
          const angle=i*Math.PI/16;
          const inset=m===0||m===3?.084:.0;
          pos.setXYZ(m*17+i,...point(c+Math.cos(angle)*(span*.5-inset),
            1.77+Math.sin(angle)*(.714-inset),m<2?11.804:11.681));
        }
        geom.computeVertexNormals();
        k.add(geom,bone,stone);
        block(c,2.443,11.677,.128,.166,.136,brass,gold);
        block(c,2.422,11.599,.061,.094,.024,bright,gold);
        if(j>0)post(a);
        if(j===0||(!east&&(j===2||j===6)))continue;
        const index=sequence++,w=(index%3===0?2.19:1.72);
        const u=a+.14*Math.sin(index*4);
        // A deep celadon bowl with a waisted foot and rolled rim. The soil
        // is below the rim so the inside wall stays visible from above.
        const bed=turned(u,11.52,w*.5-.26,12,[
          [0,.188],[.054,.191,0x112c2c],[.072,.185,brass,gold],
          [.099,.148,0x143a38],[.133,.161,jade],[.151,.177,brass,gold],
          [.207,.203,0x185359],[.415,.244,0x2e6767],[.482,.246,jade],
          [.515,.238,0x123e3c],[.536,.254,brass,gold],[.558,.26,bright,gold],
          [.581,.253,brass,gold],[.588,.235,bright,gold],[.578,.214,brass,gold],
          [.564,.207,0x1c3027]
        ]);
        const soil=new THREE.BufferGeometry();
        soil.setAttribute('position',new THREE.Float32BufferAttribute(bed.flat(),3));
        const faces=[];
        for(let j=1;j<bed.length-1;j++)faces.push(0,j+1,j);
        if(alongX!== (side>0))faces.reverse();
        soil.setIndex(faces);
        k.add(soil,0x44352a,'wood');
        // Brass shell inlaid into the sloping ceramic face.
        const shell=[];
        const inlay=(du,y)=>point(u+du,y,11.313-.041*(y-.207)/.208);
        for(let f=-4;f<=4;f++){
          const y=.412-.0063*f*f;
          shell.push(...inlay(f*.011,.23),...inlay(f*.069-.019,y-.004),
            ...inlay(f*.069+.019,y-.004));
        }
        const emblem=new THREE.BufferGeometry();
        emblem.setAttribute('position',new THREE.Float32BufferAttribute(shell,3));
        k.add(emblem,brass,gold);
        const x=point(u-w/2,0,11.26),z=point(u+w/2,.588,11.78);
        k.collide(Math.min(x[0],z[0]),Math.max(x[0],z[0]),x[1],z[1],Math.min(x[2],z[2]),Math.max(x[2],z[2]),false,jade);
        k.shadow(...point(u,.0,11.524),alongX?w*.77:.59,alongX?.59:w*.77,.72);
        greenery.plant(point,u,w,.69+.24*Math.cos(index*1.65)**2);
      }
      for(const u of [low,high]){
        const corner=Math.abs(u)===wall;
        post(u-Math.sign(u-mid)*(corner?.126:.115));
      }
    }
    for(const u of [-7.73,7.73])k.light(...point(u,1.57,11.45),west?0xcdeeff:aft?0xffbd78:0xffe2b9,4.72,aft?.46:.98);
  }
  vista.finish();
  greenery.finish();
  return t=>{clock.value=t;};
}
