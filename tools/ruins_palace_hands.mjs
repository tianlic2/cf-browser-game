// The raised right hand and the cupped left hand of the seated image.
// In the carving frame u runs from little finger to thumb, v from wrist
// to fingertips, w from the back towards the palm. The second frame is
// left handed. All profiles are in metres at the scale of the statue.
const {PI,cos,sin,exp,max,min,sqrt}=Math;
const blend=(a,b,t)=>a+(b-a)*t;
const bell=(x,r)=>exp(-((x/r)**2));
function ease(x,a,b){
  const k=min(1,max(0,(x-a)/(b-a)));
  return k*k*(3-2*k);
}

export function hands({vertex,face,reach}){
  // Both sides of the hand meet around the outer edge. At a fork, the
  // last section still spans the full palm. Close the little saddle left
  // between the first distinct sections of two neighbouring fingers.
  for(const up of [true,false]){
    const points=[],tris=[],N=12;
    function point(u,v,w,cut=0,soften=0){
      points.push({u,v,w,cut,soften});
      return points.length-1;
    }
    function tri(a,b,c){
      if(a!==b&&b!==c&&a!==c)tris.push([a,b,c]);
    }
    function join(prev,next){
      for(let i=1;i<next.length;i++){
        const [a,b]=prev[i-1],[c,d]=prev[i];
        const [l,m]=next[i-1],[r,s]=next[i];
        tri(a,c,l);tri(l,c,r);
        tri(b,m,d);tri(m,s,d);
      }
    }
    function fork([a,b],[l],[r]){
      tri(l,a,b);tri(r,b,a);
    }
    function section(u,v,front,back,cut,soften){
      const a=point(u,v,front,cut,soften);
      return [a,front===back?a:point(u,v,back,0,soften)];
    }

    // Wrist, heel and thenar eminence. The two pads flank a shallow
    // hollow. An arcing incision runs around the base of the thumb.
    let palm;
    const base=[
      [-.39,-.29,.29,.26],[-.28,-.281,.278,.241],[-.15,-.268,.265,.212],
      [-.081,-.266,.264,.207],[-.048,-.26,.263,.204],[-.016,-.26,.26,.20],
      [.007,-.256,.26,.195],[.041,-.263,.266,.202],[.084,-.274,.278,.21],
      [.128,-.289,.309,.208],[.181,-.313,.353,.201],[.227,-.334,.388,.195],
      [.27,-.351,.42,.189],[.318,-.366,.452,.179],[.364,-.379,.471,.174],
      [.414,-.39,.495,.166],[.459,-.399,.514,.16],[.501,-.406,.529,.156],
      [.539,-.41,.54,.154],[.58,-.413,.55,.153],[.619,-.416,.561,.153]
    ];
    function relief(u,v,depth,round){
      const side=bell(u+.266,.129)*bell(v-.41,.309);
      const thenar=bell(u-.144-.317*v,.182)*bell(v-.392,.249);
      const hollow=bell(u+.039,.152)*bell(v-.54,.188);
      const life=bell(u-(.045+.88*(v-.302)**2),.031)*bell(v-.431,.227);
      const heart=bell(v-.712-.226*u+.361*u*u,.028)*bell(u+.155,.255);
      const head=bell(v-.595-.283*u-.074*sin(9*u),.028)*bell(u-.083,.24);
      const crease=bell(v+.011+.089*u*u,.019)*bell(u,.203);
      const line=.91*life+.82*heart+.62*head+.8*crease;
      const pads=.071*side+.112*thenar-.039*hollow;
      const h=round*(depth+.018*bell(v-.811,.126)+pads-.01*line);
      const back=round*(depth+.012*side+.011*bell(v-.12,.098));
      return [h,back,.181*line*round];
    }
    for(const [v,lo,hi,radius] of base){
      const row=[],spread=ease(v,-.054,.619);
      for(let i=0;i<=5*N;i++){
        const k=min(4,Math.floor(i/N)),t=i/N-k,s=i/(5*N);
        const cuts=[0,.178,.386,.604,.748,1];
        const arc=(1-cos(t*PI))*.5;
        const x=blend((1-cos(s*PI))*.5,blend(cuts[k],cuts[k+1],blend(t,arc,.49)),spread);
        const u=blend(lo,hi,x),round=max(0,4*x*(1-x))**.432;
        const w=.163*ease(u,.173,.55)*ease(v,.145,.619)+.029*spread*(1.-x)**3;
        const [front,back,cut]=relief(u,v,radius,round);
        const soft=ease(v,.435,.619)*ease(u,.135,.302);
        row.push(section(u,v,w+front,w-back,cut,soft));
      }
      if(palm)join(palm,row);
      else {
        const cap=point(0,v,0);
        for(let i=1;i<row.length;i++){
          tri(cap,row[i][0],row[i-1][0]);tri(cap,row[i-1][1],row[i][1]);
        }
      }
      palm=row;
    }

    // Separate the thumb before the other fingers. The transverse arch
    // of the palm and the arc of knuckles remain continuous up to the webs.
    const thumbRoot=palm.slice(4*N);
    palm=palm.slice(0,4*N+1);
    const edge=[-.423,-.238,-.026,.201,.418],web=[.838,.927,.975,.988,.94];
    const middle=[.026,-.021,-.036,.006];
    const thick=[.089,.099,.107,.104];
    let upper;
    for(const t of [.105,.198,.285,.368,.458,.548,.634,.706,.764,.821,.879,.948,1]){
      const row=[];
      for(let i=0;i<=4*N;i++){
        const k=min(3,Math.floor(i/N)),q=i/N-k,arc=(1-cos(q*PI))*.5;
        const across=blend(q,arc,.51+.49*ease(t,0,1));
        const x=blend(edge[k],edge[k+1],across);
        const u=x-.114*ease(x,.08,.418)*(1-ease(t,-.17,.743));
        const v=blend(.619,blend(web[k],web[k+1],across)+.024*sin(q*PI),t);
        const s=i/(4*N);
        const round=max(0,4*s*(1-s))**.39;
        const [front,back,cut]=relief(u,v,.152-.018*t,round);
        const left=k===0?middle[k]:(middle[k-1]+middle[k])*.5;
        const right=k===3?middle[k]:(middle[k+1]+middle[k])*.5;
        const ridge=sin(q*PI)**.68;
        const w=blend(.029*(1.-s)**3+.045*s**4,blend(left,right,q),ease(t,.06,.88));
        const motion=ease(t,.285,1);
        const bump=.022*ridge*bell(t-.628,.208);
        const thickness=thick[k]*(.47+.53*ridge);
        const soft=ease(t,.728,1)+(1-ease(t,.098,.396))*ease(u,.16,.3);
        const side=i===0||i===4*N;
        const tendon=bell(q-.5,.209)*.016*ease(t,0,.33);
        const baseCrease=bell(t-.876,.049)*ridge;
        row.push(section(u,v,side?w:w+blend(front,thickness,motion)+bump-.008*baseCrease,
          side?w:w-blend(back,thickness,motion)-tendon,cut+.113*baseCrease,soft));
      }
      join(palm,row);palm=row;
      if(!upper)upper=row;
    }

    // Independently curved digital rays. The palmar pads project between
    // flexion creases. On the opposite surface a shallow groove describes
    // the nail fold around a slightly raised and flattened plate.
    const ends=up?[1.526,1.789,1.89,1.776,1.309]:[1.544,1.817,1.92,1.808,1.395];
    const splay=up?[-.066,-.028,.006,.061,.0]:[-.039,-.016,.01,.024,0];
    const curl=up?[-.011,-.036,-.06,-.023,.20]:[.08,.013,-.02,.04,.211];
    const phases=[.042,.081,.137,.202,.263,.321,.364,.397,.418,.445,.489,.534,
      .581,.625,.659,.682,.706,.734,.76,.786,.821,.861,.903,.943,.963,.981,.994];
    let last;
    for(let k=0;k<5;k++){
      const thumb=k===4;
      let prev=thumb?thumbRoot:palm.slice(k*N,(k+1)*N+1);
      const root=thumb?.619:(web[k]+web[k+1])*.5+.02;
      const r=thumb?.121:(edge[k+1]-edge[k])*.5;
      for(const t of phases){
        const ring=[],base=1-ease(t,0,.215);
        const joint=bell(t-.411,.066),distal=bell(t-.689,.062);
        const taper=sqrt(max(0,1-(max(0,t-.818)/.182)**2));
        const scale=(.993-.156*t+.047*joint+.049*distal+.04*bell(t-.827,.105))*taper;
        const v=blend(root,ends[k],t);
        let u,w,twist;
        if(thumb){
          // Opposition brings the thumb pad in front of the palm while
          // rotating the nail towards its radial edge.
          u=up?.444+.126*t+.080*sin(PI*t):.441-.129*t+.095*sin(PI*t);
          w=blend(.143,curl[k],t)+(up?.047:.091)*sin(PI*t);
          twist=(up?1.086:1.461)*ease(t,0,.72);
        }else{
          u=(edge[k]+edge[k+1])*.5+splay[k]*t;
          w=blend(middle[k],curl[k],t)-sin(PI*t)*(up?.05:.079);
          twist=(k-1.5)*(up?.089:.195)*ease(t,0,.621);
        }
        const width=r*scale*(.97-.036*sin(t*PI));
        const depth=(thumb?.122:thick[k])*scale;
        for(let i=0;i<=N;i++){
          const a=i*PI/N,x=-cos(a),d=i===0||i===N?0:sin(a)**.799;
          const drift=thumb?0:.5*base*x*(web[k+1]-web[k]);
          const line=bell(t-.419-.012*x*x,.021)+.82*bell(t-.688-.012*x*x,.021);
          const nail=((x/.724)**4+((t-.871)/.094)**4)**.25;
          const fold=bell(nail-1,.173),plate=1-ease(nail,.757,1);
          function emit(front){
            const cut=front?.192*line:.277*fold;
            const relief=front?1-.103*line+.056*bell(t-.251,.103)+.108*bell(t-.824,.09):
              1+.044*joint+.021*distal-.077*fold+.072*plate;
            const z=(front?1:-1)*d*depth*relief,h=width*x;
            return point(u+h*cos(twist)-z*sin(twist),v+drift,
              w+h*sin(twist)+z*cos(twist),cut*d,base);
          }
          const top=emit(true);ring.push([top,d===0?top:emit(false)]);
        }
        if(t===phases[0]){
          if(thumb)fork(thumbRoot[0],upper.at(-1),ring[0]);
          else if(k)fork(prev[0],last,ring[0]);
          last=ring[N];
        }
        join(prev,ring);prev=ring;
      }
      const tip=point(thumb?(up?.57:.312):(edge[k]+edge[k+1])*.5+splay[k],ends[k],curl[k]);
      join(prev,prev.map(()=>[tip,tip]));
    }

    // Fair the webs and heel, preserving the knuckles, cut marks and
    // rounded fingertip silhouettes.
    const neighbors=points.map(()=>new Set());
    for(const [a,b,c] of tris){
      neighbors[a].add(b);neighbors[b].add(c);neighbors[c].add(a);
    }
    for(let n=0;n<5;n++){
      const next=points.map(({u,v,w,soften},i)=>{
        const heel=.41*ease(v,-.15,0)*(1-ease(v,.11,.217));
        const arch=.66*bell(v-.615,.145);
        const smoothing=max(soften,heel,arch);
        if(smoothing<.001)return;
        let x=0,y=0,z=0;
        for(const j of neighbors[i]){
          x+=points[j].u;y+=points[j].v;z+=points[j].w;
        }
        const size=neighbors[i].size,t=.61*smoothing;
        return {u:blend(u,x/size,t),v:blend(v,y/size,t),w:blend(w,z/size,t)};
      });
      next.forEach((p,i)=>{if(p)Object.assign(points[i],p);});
    }
    const indices=points.map(({u,v,w,cut})=>{
      const sleeve=min(1,max(0,(.068-v)/.458))*ease(-v,-.068,.106);
      if(up){
        return vertex(-1.72+u-.12*sleeve-.191*ease(v,0,1.89),
          2.85+v,2.14+reach.raised+w-.16*sleeve,1,cut);
      }
      return vertex(1.30-v-.04*sleeve,1.54+w+.05*sleeve-.051*bell(v-.979,.428),
        2.17+reach.resting+u-.14*sleeve+.053*ease(v,0,1.53),1,cut);
    });
    for(const [a,b,c] of tris)face(indices[a],indices[up?b:c],indices[up?c:b]);
  }
}
