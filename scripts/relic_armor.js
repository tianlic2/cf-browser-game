// Original ceremonial harness and ceramic field chassis. Coordinates are
// metres about the existing joints. +Z is the face, +X the support arm.
import {dies} from './relic_relief.js';
const conduit=0x969599;
const steel=0x968d85,bright=0xd7d5ce,shadow=0x676469,gold=0xe5ac5b,bronze=0x996032,
  black=0x303138,iron=0x414045,dark=0x272328,hide=0x503226,thread=0xc48147,
  velvet=0x891827,lining=0x52101a,mail=0x545355,porcelain=0xe5d7be,
  enamel=0xc4b9aa,orange=0xff8022,amber=0xffaa27,copper=0xc07545;
const metals=new Set([steel,bright,shadow,gold,bronze,iron,copper]);
export function alloyClass(c){
  if(c===conduit)return 6;
  if(metals.has(c))return 1;
  if(c===porcelain||c===enamel||c===orange)return 2;
  if(c===velvet||c===lining)return 3;
  if(c===mail)return 4;
  if(c===amber)return 5;
  return 0;
}
const {sin,cos,abs,PI}=Math,TAU=PI*2,sides=[-1,1],H=15;
const mix=(a,b,t)=>a+(b-a)*t;
const samples=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n).slice(0,3));
function wire(g,k,c,fn,r=.002,n=12){g.tube(k,c,samples(n,fn),r,5)}
function bead(g,k,c,p,r=.003){g.pad(k,c,...p.slice(0,3),r,r,r,.95,6)}
function row(rows,t){
  const a=t*(rows.length-1),i=Math.min(rows.length-2,Math.floor(a));
  return rows[i].map((x,j)=>mix(x,rows[i+1][j],a-i));
}
// Radial fasteners, bearing seats and iris sockets. Disc axes may be tilted.
function disk(g,k,c,p,axis,r,depth=.004,n=12){
  g.tube(k,c,[p,p.map((v,i)=>v+axis[i]*depth)],r,n);
}
function core(g){
  g.loft(H,black,[[-.145,.048,.054,.009],[-.11,.073,.082,.01],[-.067,.089,.094],
    [.011,.087,.101],[.07,.066,.074],[.095,.042,.042],[.108,.019,.027]],20);
}
function knightHead(g,h){
  core(g);
  // Bevor with a folded medial ridge and a swept V-shaped chin.
  function bevor(u,v){
    const x=u*2-1,l=abs(x);
    const w=.104-.022*(1-v)**2;
    return [x*w,-.143+.041*l+v*(.149-.048*l+.007*l*l),
      .141-.028*(1-v)**2-.036*l-.058*l**3,.72+.26*v];
  }
  g.panelGrid(H,steel,bevor,32,12,false,0,dies.bevor);
  g.panelGrid(H,iron,(u,v)=>{
    const [x,y,z]=bevor(u,1);
    return [x*(1-.08*v),y-.002*v,z-.017*v];
  },32,1);
  for(const v of [0,.075,.94,1])wire(g,H,v===.075||v===.94?shadow:gold,t=>bevor(t,v),.0024,22);
  for(const s of sides){
    for(let i=0;i<=4;i++){
      const x=.05+i*.079;
      wire(g,H,gold,t=>bevor(.5+s*x*(.18+t*.82),.145+.8*t),.00165,8);
    }
    // A rolled, continuous side closure instead of a square cheek pad.
    const cheek=(u,v)=>{
      const [x,y,z]=bevor(s<0?0:1,v);
      return [x+s*(.005*sin(PI*u)-.022*u),y-.019*u,z-.123*u,.74+.2*v];
    };
    g.panelGrid(H,shadow,cheek,12,6,s<0);
    wire(g,H,gold,t=>cheek(t,.08),.0022,9);
    for(let j=0;j<3;j++)bead(g,H,gold,bevor(.5+s*(.29+j*.076),.17),.0026);
  }
  wire(g,H,bright,t=>bevor(.5,t),.0026);
  // Separate sallet crown. The tail descends behind the ear as the front
  // edge rises over the dark sight opening.
  const rings=[[0,1.09],[.055,1.04],[.16,1],[.35,.955],[.56,.855],
    [.73,.705],[.88,.482],[.96,.30],[1,.02]];
  function cap(u,v){
    const a=(u-.5)*TAU,f=cos(a),[t,r]=row(rings,v);
    const flute=.0057*cos(10*a+.3*sin(2*a))*sin(PI*t);
    const ridge=Math.pow(Math.max(f,0),22);
    return [sin(a)*(.119*r+flute),mix(-.073+.094*Math.max(f,0)**1.32+.058*Math.min(0,f),.17,t)+.008*ridge*sin(PI*t),
      f*(.144*r+flute)-.008-.02*Math.max(0,-f)*(1-t)**5+.009*ridge*(1-t),.84+.12*t+.06*cos(10*a)];
  }
  h.panelGrid(H,steel,cap,64,18,false,0,dies.sallet);
  // Central comb sweeps from the brow over the crown.
  const comb=(u,v)=>{
    const a=PI*v;
    const [x,y,z]=cap(.5+.019*(2*u-1),.012+.978*v);
    const lift=(.003+.009*sin(a))*(1-Math.abs(2*u-1));
    return [x,y+lift*sin(a*.58),z+lift*cos(a*.58)];
  };
  h.panelGrid(H,bright,comb,4,18);
  wire(h,H,gold,t=>comb(.5,t),.002,21);
  bead(h,H,steel,[0,.168,-.008],.004);
  h.panelGrid(H,iron,(u,v)=>{
    const [x,y,z]=cap(u,v*.55);
    return [x*.965,y+.001,z*.965];
  },44,6,true);
  // Graphite recess beneath the ridged brow.
  g.loft(H,0x101014,[[-.019,.094,.109,.012],[.012,.097,.115,.013],[.045,.086,.096,.012]],24);
  // Return the visor lip to the black liner. All three rings share
  // the same meridians, including at the cutaway over the sight slit.
  h.panelGrid(H,bronze,(u,v)=>{
    const [x,y,z]=cap(u,0);
    return [x*(1-.05*v),y+.001*v,z*(1-.05*v)];
  },64,1,true);
  for(const v of [0,.047])wire(h,H,v?shadow:gold,t=>cap(t,v),.0024,64);
  for(let j=-4;j<=4;j++){
    const a=j*.098;
    wire(h,H,gold,t=>cap(.5+a*(1-.09*sin(PI*t)),t*.94),j?.0018:.0035,15);
  }
  for(const s of sides){
    for(const u of [.68,.729]){
      const [x,y,z]=cap(u,.14);
      disk(h,H,bronze,[s*x,y,z],[s,0,0],.009,.004);
      disk(h,H,gold,[s*(x+.004),y,z],[s,0,0],.006,.002);
    }
    for(let j=0;j<3;j++)bead(h,H,bronze,cap(.5+s*(.21+.049*j),.066),.004);
  }
}
function machineHead(g,h){
  core(g);
  // Two independently curved shells leave the optical strip recessed.
  function chin(u,v){
    const a=(u-.5)*2.65,l=abs(a)/1.325;
    const w=.056+.054*(1-(1-v)**2);
    return [sin(a)*w,-.144+.085*l**2+v*(.139-.058*l*l-.021*l),
      .138-.022*(1-v)**2-.095*(1-cos(a))-.012*l-.012*Math.max(0,l-.51),.84+.16*v];
  }
  g.panelGrid(H,porcelain,chin,32,12,false,0,dies.jaw);
  wire(g,H,enamel,t=>chin(t,1),.0023,20);
  wire(g,H,iron,t=>chin(t,0),.003,20);
  const dome=[[.018,.112,.141],[.03,.114,.142],[.068,.109,.128],[.106,.094,.102],
    [.133,.064,.067],[.149,.035,.041],[.154,.004,.004]];
  function brow(u,v){
    const a=TAU*(u-.5),f=cos(a),[y,w,d]=row(dome,v);
    // Arch above the ear cartridge, leaving a reveal for its seal.
    const arch=Math.exp(-((f+.13)**2)/.145);
    const rise=.091*arch-.051*(1-f)-.004*Math.max(0,f);
    return [sin(a)*w,y+(1-v)**2*rise,f*d-.006,.93+.07*v];
  }
  h.panelGrid(H,porcelain,brow,48,16,false,0,dies.visor);
  wire(h,H,iron,t=>brow(t,0),.0023,48);
  h.panelGrid(H,shadow,(u,v)=>{
    const [x,y,z]=brow(u,0);
    return [x*(1-.13*v),y-.003*v,z*(1-.11*v)];
  },48,1,true);
  g.loft(H,0x0e1217,[[-.027,.087,.102,.008],[.006,.106,.116,.008],[.028,.099,.105,.009],[.055,.082,.091]],24);
  g.loft(H,iron,[[-.112,.063,.05,-.032],[-.071,.084,.075,-.026],[-.022,.103,.086,-.014],[.051,.097,.094,-.01],[.087,.072,.072]],20);
  for(const s of sides){
    // Shell split, recessed fasteners and a curved cheek return.
    const arc=(u,v)=>{
      // The ivory cheekbone bridges the lower jaw and the upper casing.
      const [y,a,b,x]=row([[-.094,.04,.07,.073],[-.061,.013,.066,.099],
        [-.029,.028,.063,.113],[.003,.029,.054,.112],[.03,.014,.049,.114],
        [.053,-.035,.036,.107],[.067,-.066,.008,.098]],v);
      return [s*(x+.004*sin(PI*u)),y+.015*u*(v-.6),mix(a,b,u),.84+.14*v];
    };
    g.panelGrid(H,porcelain,arc,6,12,s>0);
    for(const side of [0,1])wire(g,H,side?enamel:iron,t=>arc(side,t),.0024,12);
    // Inset the temple gasket into the dome at the machined part line.
    wire(h,H,shadow,t=>{
      const [x,y,z]=brow(.5+s*(.176+.115*t),.79*t);
      return [x*.996,y-.0006,z*.996];
    },.00165,20);
    for(const v of [.08,.47])bead(h,H,iron,brow(.5+s*(.168+.15*v),v),.0024);
    // Concentric annuli with flat faces and individual end stops.
    const hub=(u,v)=>{
      const a=TAU*u;
      return [s*(.117+.004*v),-.016+(.041-.01*v)*cos(a),-.019+(.041-.01*v)*sin(a)];
    };
    const axis=[s,0,0];
    disk(g,H,black,[s*.077,-.016,-.019],axis,.049,.04,24);
    g.panelGrid(H,steel,hub,32,2,s<0);
    for(const [i,c] of [iron,black,bright,iron,bronze,black,copper].entries())
      disk(g,H,c,[s*(.116+i*.0018),-.016,-.019],axis,[.032,.028,.022,.019,.014,.01,.004][i],.0022,24);
    for(let j=0;j<6;j++){
      const [x,y,z]=hub(j/6,.54);
      disk(g,H,black,[x,y,z],axis,.0025,.001,7);
    }
    g.pad(H,orange,s*.113,-.04,.042,.006,.019,.008,.61);
    for(const y of [-.029,-.05])disk(g,H,black,[s*.118,y,.042],axis,.0033,.002,8);
    wire(g,H,copper,t=>[s*(.087-.027*t),-.048-.148*t,-.054-.014*sin(t*PI)],.005);
    wire(g,H,conduit,t=>[s*(.077-.026*t),-.063-.108*t,-.036-.021*sin(t*PI)],.008,8);
    // Optic bell, brass iris, amber ring and pin light.
    const lens=[.052*s,.0005,.102],normal=[s*.4,0,.916];
    for(const [i,c] of [iron,black,amber,bronze,amber].entries())
      disk(g,H,c,lens.map((v,j)=>v+i*.0028*normal[j]),normal,[.016,.012,.0056,.0042,.002][i],.003,16);
    for(const v of [.16,.81])bead(g,H,iron,chin(.5+.458*s,v),.0024);
  }
  // Recessed occipital heat exchanger and an overlapping ceramic cowl.
  const nape=(u,v)=>{
    const a=(u-.5)*2.35;
    return [sin(a)*(.095+.018*v),-.097+.034*Math.abs(sin(a))+.108*v,-.011-cos(a)*(.098+.023*v)];
  };
  g.panelGrid(H,enamel,nape,20,6,true);
  for(const v of [.21,.36,.51])
    wire(g,H,iron,t=>nape(.29+.42*t,v),.003,12);
}
function torso(g,knight){
  const {loft,pad}=g;
  // Separate sockets keep rigid plates clear of the spine bend.
  loft(0,black,[[-.128,.083,.063],[-.084,.128,.087],[0,.142,.095],[.092,.132,.098]],20);
  loft(1,knight?mail:black,[[-.35,.154,.102,0,0,.7,0,1],[-.22,.147,.108,0,0,.84,0,.55],
    [-.12,.144,.102],[.04,.175,.121],[.132,.201,.108],[.187,.191,.09],[.229,.096,.069]],24);
  loft(2,iron,[[-.045,.054,.047],[.066,.046,.048],[.16,.045,.045]],16);
  if(!knight){
    for(let i=0;i<4;i++){
      const y=.035*i;
      loft(2,shadow,[[y,.057,.056],[y+.008,.061,.059],[y+.025,.057,.054]],12,.76);
    }
    // A bellows inside the clavicle protects the socket when aiming.
    for(let j=0;j<3;j++){
      const y=.133+j*.021,w=.086-.01*j;
      loft(1,j===0?shadow:iron,[[y,w,.113],[y+.007,w+.005,.116],[y+.016,w,.106]],16,.71);
    }
    for(const s of sides){
      const yoke=(u,v)=>{
        const a=(v-.5)*2.68;
        return [s*(.037+.144*u),.172+.035*sin(PI*u)+.026*sin(a),.082-.033*u+.023*cos(a)+.016*(1-u)];
      };
      g.panelGrid(1,porcelain,yoke,12,6,s<0);
      wire(g,1,iron,t=>yoke(t,0),.0038);
      wire(g,1,copper,t=>[s*(.048+.138*t),.136+.028*sin(t*PI),.112-.054*t],.006,10);
      for(const u of [.12,.81])bead(g,1,iron,yoke(u,.44),.0036);
    }
  }
  for(let i=0;i<4;i++){
    const y=-.304+.047*i,w=.157-.009*sin(i),d=.118;
    loft(1,knight?shadow:iron,[[y,w,d,0,0,.71,0,.78-.16*i],[y+.012,w+.006,d+.006,0,0,1,0,.78-.16*i],
      [y+.041,w-.002,d-.006,0,0,.89,0,.71-.16*i]],18,.88);
  }
  if(knight){
    loft(2,steel,[[-.052,.142,.119],[-.02,.119,.105],[.018,.094,.088],[.054,.093,.09]],22);
    // The upper rim is open through the middle of the gorget.
    wire(g,2,gold,t=>[.096*sin(t*TAU),.049,.092*cos(t*TAU)],.003,28);
    loft(2,shadow,[[.05,.083,.077],[.058,.087,.079],[.086,.075,.072]],24);
    wire(g,2,bronze,t=>[.082*sin(t*TAU),.073,.077*cos(t*TAU)],.0025,24);
    for(const f of [1,-1]){
      const curves=[[-.169,.156,.135],[-.152,.161,.14],[-.103,.164,.151],[-.04,.19,.161],
        [.044,.207,.159],[.107,.199,.144],[.174,.177,.12],[.222,.12,.101]];
      function cuirass(u,v){
        const [y,w,d]=row(curves,v),a=(u-.5)*PI,factor=cos(a),k=abs(sin(a));
        return [w*sin(a),y+.039*k**2*(2*v-1),f*(d*factor+.013*(1-k)**3+(.004*cos(17*a)*sin(v*PI))),
          .82+.11*v+.09*factor];
      }
      g.panelGrid(1,steel,cuirass,32,14,f<0);
      for(const y of [.01,.055,.98])wire(g,1,y===.055?bronze:gold,t=>cuirass(t,y),.003,28);
      for(let j=-4;j<=4;j++)wire(g,1,j?gold:bright,t=>cuirass(.5+.094*j*(.21+.79*t),.04+.94*t),j?.0025:.004,15);
      for(const s of sides){
        wire(g,1,gold,t=>cuirass(.5+s*(.03+.416*t),.065+.125*sin(PI*t)),.0026);
        for(let j=0;j<4;j++)bead(g,1,bronze,cuirass(.5+s*.413,.2+j*.215),.004);
      }
      // Curved leather cross-belt follows the bulge of the breastplate.
      const belt=(u,v)=>{
        const [x,y,z]=cuirass(.165+.56*v+(u-.5)*.057,.085+.91*v-.035*(u-.5));
        return [x,y,z+.009*f];
      };
      g.panelGrid(1,hide,belt,4,20,f<0);
      for(const edge of [.04,.96])wire(g,1,thread,t=>belt(edge,t),.0011,20);
      wire(g,1,gold,t=>belt(.5+.57*cos(TAU*t),.67+.054*sin(TAU*t)),.003,16);
    }
    loft(0,velvet,[[-.118,.094,.126],[-.063,.127,.132],[.028,.169,.131]],20,.89,.035);
    for(const y of [.025,.083]){
      loft(0,hide,[[y,.179,.137],[y+.007,.185,.14],[y+.045,.182,.14],[y+.05,.178,.136]],26);
      pad(0,bronze,0,y+.024,.141,.043,.027,.006);
      pad(0,dark,0,y+.024,.147,.032,.018,.003);
      for(const s of sides){
        pad(0,thread,s*.074,y+.024,.131,.008,.031,.006);
        for(let i=0;i<3;i++){
          const a=.6+.18*i;
          bead(g,0,bronze,[s*.184*sin(a),y+.025,.14*cos(a)],.0035);
        }
      }
      wire(g,0,gold,t=>[.031*t,y+.024,.151],.0028,3);
    }
    // Millegrain cloak clasp with an eight-lobed embossed rosette.
    const sash=(u,v)=>{
      const a=u*1.8-.35,pleat=.009*sin(19*u+3*v)*(.5+.5*sin(PI*v));
      return [.128+(.106+.07*u)*v,.169+.126*sin(1.8*v)*cos(a)-.081*u+pleat,.147+.071*v*sin(a)-.069*v**4+pleat,.72+22*pleat];
    };
    g.loft(1,velvet,[[.12,.08,.058,.086,.175],[.166,.098,.077,.08,.178],[.227,.077,.066,.066,.177],[.264,.048,.048,.061,.174]],16,.93,.092);
    g.panelGrid(1,velvet,sash,22,10);
    g.panelGrid(1,velvet,sash,22,10,true,1);
    const p=[.123,.158,.182];
    disk(g,1,bronze,p,[0,0,1],.047,.012,24);
    disk(g,1,gold,[.123,.158,.194],[0,0,1],.039,.005,24);
    wire(g,1,bronze,t=>{const a=t*TAU,r=.023+.009*cos(8*a);return [.123+r*cos(a),.158+r*sin(a),.20]},.0022,48);
    bead(g,1,gold,[.123,.158,.202],.011);
  }else{
    // Floating pectoral ceramic panels with a machined centre rib.
    for(const f of [1,-1])for(const s of sides){
      const spec=[[-.132,.097,.135,.132],[-.118,.064,.163,.145],[-.039,.019,.201,.164],
        [.038,.018,.211,.168],[.106,.018,.183,.156],[.151,.02,.163,.136],[.195,.085,.153,.10]];
      function plate(u,v){
        const [y,a,b,d]=row(spec,v),x=mix(a,b,u);
        return [s*x,y+.029*u*(1-v)-.01*sin(PI*u),
          f*(d-.089*(x/.21)**2+.004*sin(PI*u)-.006*Math.pow(2*u-1,8)),.87+.12*v];
      }
      g.panelGrid(1,porcelain,plate,12,12,s*f<0,0,dies.shell);
      // Fold the shell back to the chassis. The far edge is visible
      // through the gap between the upper arm and chest in an aiming pose.
      function flange(u,v){
        const [x,y,z]=plate(1,v);
        return [x*(1-.13*u),y,z*(1-u),1-.42*u];
      }
      g.panelGrid(1,enamel,flange,4,12,s*f<0);
      g.panelGrid(1,iron,plate,8,8,s*f>0,1);
      for(const u of [0,1])wire(g,1,enamel,t=>plate(u,t),.0036);
      wire(g,1,enamel,t=>plate(t,.03),.004);
      for(const u of [.09,.91])bead(g,1,shadow,plate(u,.45),.0035);
      wire(g,1,copper,t=>[s*(.121+.023*sin(t*PI)),.05-.327*t,f*.081],.009);
      pad(1,orange,.084*s,-.078,.148*f,.015,.012,.009);
    }
    for(const f of sides)for(let i=0;i<5;i++){
      const y=.122-i*.039;
      pad(1,iron,0,y,f*.138,.019,.016,.012,.57,8);
      if(i===1||i===4)pad(1,copper,0,y,f*.15,.01,.006,.003);
    }
    for(let i=0;i<9;i++)pad(1,shadow,0,.131-i*.048,-.125,.029,.019,.019,.5,8);
    for(const s of sides){
      for(let j=0;j<3;j++){
        const piston=t=>[s*(.084-.031*t),-.051+.192*t,.069-.049*j+.012*sin(PI*t)];
        wire(g,2,[conduit,copper,steel][j],piston,j ? .007 : .009,8);
        for(const t of [.096,.645]){
          g.tube(2,iron,[piston(t),piston(t+.12)],.012,10);
          g.tube(2,steel,[piston(t+.012),piston(t+.043)],.0126,10);
        }
        wire(g,1,j===1?copper:iron,t=>[s*(.111-.04*sin(t*PI)+j*.012),-.29+.216*t,.104-.006*j],.006);
      }
      // Sloped hip shields leave the femoral bearing free to turn.
      for(const f of sides){
        const hip=(u,v)=>{
          const a=u*1.45;
          return [s*(.021+.168*sin(a))*(.61+.39*v),-.121+.153*v+.098*u-.047*u*v,
            f*(.132*cos(a)+.012*sin(PI*v)),.82+.18*v];
        };
        g.panelGrid(0,porcelain,hip,12,6,s*f<0);
        wire(g,0,enamel,t=>hip(t,.012),.0037);
        bead(g,0,iron,hip(.58,.8),.004);
      }
      pad(0,shadow,s*.122,-.016,0,.048,.062,.063,.94);
    }
    for(const f of sides){
      pad(0,enamel,0,-.042,.105*f,.052,.077,.03,.91);
      pad(0,orange,0,-.014,.139*f,.015,.034,.005);
      for(const y of [-.03,.006])bead(g,0,iron,[0,y,.145*f],.003);
    }
  }
}

function cloak(g){
  // The short mantle folds around the support shoulder. Lower pleats
  // blend into the waist so the legs can stride without a stiff tail.
  function drape(u,v){
    const t=1-v,a=mix(1.29,3.73,u),pleat=sin(u*31+1.7*t-1.8*t*t)+.47*sin(u*68-2*t)+.24*sin(u*89+3*t);
    const r=.094+.17*Math.sqrt(t)+(.01+.009*t)*pleat;
    const x=.145*(1-t)+sin(a)*r-.014*t;
    const z=mix(.081,-.078,Math.min(1,t*6))+.83*r*cos(a)-.018*t;
    const hem=.063*cos(u*6)+.024*pleat+.005*sin(u*129)+.012*sin(u*56+.73);
    return [x,.248-.991*t+hem*t**5-.026*cos(a)*v-.07*sin(PI*u)*sin(PI*t),z,.74+.23*pleat,0,Math.min(1,t*2.2)**2];
  }
  g.panelGrid(1,velvet,drape,56,22,false,0,dies.brocade);
  g.panelGrid(1,lining,drape,56,22,true,1);
  for(const s of sides){
    const b=s<0?6:12;
    const tab=(u,v)=>{
      const l=s===1?u:1-u;
      return [s*(.024+.15*l-.016*v)-s*.10,-.44+.406*v+.084*l+.02*sin(PI*l),.113+.011*cos(11*u+v)-.031*l*l+.011*v,.72+.16*cos(11*u+v)];
    };
    g.panelGrid(b,velvet,tab,16,10,false,0,dies.standard);
    g.panelGrid(b,lining,tab,16,10,true,1);
    for(const u of [.043,.96])wire(g,b,thread,t=>tab(u,t),.0024);
  }
}

// Nested lames with a rolled edge. The high point of each arch lies over
// the outside of the joint, away from the stock and the inside elbow.
function lame(g,b,s,y,w,d,h,deep,knight,flare=0){
  function shape(u,v){
    const a=(u-.5)*deep*s;
    const edge=.043*Math.pow(1-v,12);
    const rad=1+edge+.07*sin(v*PI)-(knight ? .18 : .12)*v**4+flare*(1-v);

    return [s*w*rad*cos(a),y+h*v-.024*cos(2*a)*(1-v)+.028*cos(a)*v,d*rad*sin(a)*s,.82+.15*v];
  }
  g.panelGrid(b,knight?steel:porcelain,shape,20,6,s>0,0,knight?dies.tracery:dies.shell);
  if(!knight){
    // Return lip around the open shell and the dark inset lining.
    const inside=(u,v)=>{const [x,y,z]=shape(u,v);return [.89*x,y+.002-.01*v,.89*z]};
    g.panelGrid(b,shadow,inside,16,4,s<0,1);
    for(const side of [0,1]){
      const rim=(a,d)=>shape(side,a).slice(0,3).map((q,i)=>mix(q,inside(side,a)[i],d));
      g.panelGrid(b,enamel,rim,6,1,side ? s<0 : s>0);
      wire(g,b,enamel,t=>shape(side,t),.003,6);
    }
  }
  wire(g,b,knight?gold:enamel,t=>shape(t,.018),.0038,16);
  for(const u of [.10,.90])bead(g,b,shadow,shape(u,.34),.004);
  if(knight){
    for(const u of [.193,.5,.807])
      wire(g,b,gold,t=>shape(u+.025*sin(TAU*u)*t,.02+t*.87),.0019,7);
  }
}
function bearing(g,b,s,r,x){
  for(const [k,c] of [black,steel,iron,copper,shadow,dark].entries())
    disk(g,b,c,[s*(x+.004*k),0,0],[s,0,0],r*[1,.84,.72,.51,.43,.27][k],.005,20);
  for(let j=0;j<6;j++){
    const a=TAU*j/6;
    disk(g,b,bright,[s*(x+.011),r*.617*cos(a),r*.617*sin(a)],[s,0,0],.0026,.002,6);
  }
}
function shield(g){
  const crest=(u,v)=>{
    const x=2*u-1;
    return [-.182+.055*x*(.06+.94*Math.sqrt(v)),.045+.129*v+.008*x*x,.161+.009*x-.011*x*x+.008*sin(PI*v)];
  };
  g.panelGrid(1,porcelain,crest,12,10,false,0,dies.rose);
  for(const u of [0,1]){
    g.panelGrid(1,bronze,(v,t)=>{
      const [x,y,z]=crest(u,v);
      return [x,y,z-.006*t];
    },10,1,u===1);
  }
  for(const e of [0,1]){
    wire(g,1,gold,t=>crest(e,t),.003);
    wire(g,1,gold,t=>crest(t,e),.003);
  }
  const ink=(x,y)=>{const p=crest(x,y);p[2]+=.002;return p};
  for(const u of [.13,.87])bead(g,1,bronze,ink(u,.91),.003);
}
function jointCore(g,k,b,rows){
  g.loft(b,k?mail:black,k?rows:rows.map(([y,w,d])=>[y,w*.735,d*.74]),16);
}
function arms(g,s,b,k){
  const e=b+1;
  jointCore(g,k,b,[[-.34,.046,.048],[-.286,.06,.058],[-.19,.073,.067],
    [-.1,.082,.077],[.012,.084,.087],[.061,.067,.063],[.084,.022,.024]]);
  jointCore(g,k,e,[[-.294,.041,.042],[-.226,.048,.05],[-.125,.06,.054],
    [-.061,.062,.062],[.014,.054,.051],[.052,.021,.023]]);
  if(k){
    if(s<0)for(let i=0;i<3;i++)lame(g,b,s,-.181+i*.055,.084+i*.009,.085+i*.009,.096,4.45,true,.056);
    g.loft(b,s<0?steel:velvet,[[.004,.099,.10],[.053,.087,.085],[.086,.054,.049],[.103,.012,.017]],18);
    if(s<0){
      const crown=(u,v)=>{
        const a=(u-.5)*4.27,r=.105-.038*v*v;
        return [-r*cos(a),.019+v*(.074+.021*cos(a))-.017*cos(2*a)*(1-v),r*sin(a),.75+.23*v];
      };
      g.panelGrid(b,steel,crown,28,6);
      for(const v of [.02,.96])wire(g,b,gold,t=>crown(t,v),.0031,28);
      for(let j=0;j<7;j++){
        const u=.08+.14*j;
        wire(g,b,gold,t=>crown(u+.069*(t*2-1),.09+.84*sin(t*PI)),.002,12);
        bead(g,b,bronze,crown(u,.24),.0037);
      }
    }
    if(s>0){
      const wrap=(u,v)=>{
        const a=(u-.5)*5.38,t=1-v,r=(.009*sin(21*u+4*v)+.004*sin(8*v+39*u))*(.33+.67*t);
        const rad=.008+.124*sin(Math.min(1.57,2.86*Math.sqrt(t)))+r;
        return [rad*cos(a)-.013*v,.112-.277*t-.057*sin(PI*u)*t-.038*sin(a)*t,rad*sin(a),.77+r*13];
      };
      g.panelGrid(b,velvet,wrap,44,18,true,0,dies.brocade);
      for(const v of [.024,.047])wire(g,b,thread,t=>wrap(t,v),.00185,36);
    }
    g.loft(e,steel,[[-.255,.051,.051],[-.247,.055,.055],[-.206,.053,.056],
      [-.119,.067,.065],[-.074,.068,.066]],16);
    for(const y of [-.26,-.24,-.088]) {
      const r=y<-.2?.057:.071;
      g.loft(e,gold,[[y,r,r],[y+.007,r,r]],16);
    }
    for(let j=0;j<7;j++){
      const a=j*TAU/7;
      wire(g,e,j%2?bronze:bright,t=>[(.054+.015*t)*cos(a),-.236+.15*t,(.057+.01*t)*sin(a)],.0023,4);
    }
    lame(g,e,s,-.07,.071,.075,.117,3.73,true,.105);
  }else{
    for(const q of sides){
      wire(g,b,q<0?iron:shadow,t=>[s*(.035+.026*sin(t*PI)),-.312+.36*t,q*(.03+.021*sin(t*PI))],.014,7);
      wire(g,b,bright,t=>[s*(.019+.014*sin(t*PI)),-.316+.351*t,q*(.031+.026*sin(t*PI))],.0098,7);
    }
    g.loft(b,iron,[[-.095,.052,.052],[-.025,.076,.076],[.025,.077,.072],[.067,.051,.059],[.081,.023,.023]],16);
    bearing(g,b,s,.052,.068);
    lame(g,b,s,-.051,.099,.102,.101,4.2,false);
    g.loft(b,porcelain,[[.038,.086,.093],[.063,.081,.083],[.088,.06,.064],[.099,.032,.037],[.103,.009,.012]],18);
    lame(g,b,s,-.248,.072,.076,.134,4.48,false);
    for(const f of sides){
      wire(g,b,copper,t=>[s*(.025+.022*sin(PI*t)),-.29+.28*t,f*(.029+.029*sin(PI*t))],.007);
      g.pad(b,orange,.045*s,-.098,.062*f,.013,.018,.008);
    }
    for(let j=0;j<9;j++){
      const a=j*TAU/9;
      wire(g,e,[shadow,conduit,bright,copper][j%4],t=>{
        const r=.043+.017*t+.012*sin(t*PI);
        return [cos(a+.43*t)*r,-.258+.201*t,r*sin(a+.43*t)];
      },j%3===0?.011:.0075,7);
    }
    bearing(g,e,s,.054,.05);
    for(const j of [0,1]){
      const y=-.076-j*.139,r=j?.057:.071;
      g.loft(e,j?iron:shadow,[[y-.005,r,r],[y+.001,r+.001,r+.001],[y+.009,r,r]],16);
    }
    for(const y of [-.273,-.245])g.loft(e,shadow,[[y,.051,.053],[y+.014,.052,.053]],12,.67);
  }
}
function legs(g,s,b,k){
  const e=b+1,f=b+2;
  jointCore(g,k,b,[[-.441,.058,.057],[-.395,.065,.065],[-.313,.073,.082],
    [-.178,.088,.096],[-.066,.096,.102],[.038,.084,.09],[.071,.056,.063]]);
  jointCore(g,k,e,[[-.414,.047,.051],[-.335,.043,.052],[-.224,.057,.071,-.01],
    [-.121,.067,.078,-.014],[-.047,.062,.059],[.02,.058,.059],[.047,.032,.034]]);
  if(k){
    for(let j=0;j<3;j++)lame(g,b,s,-.263+j*.084,.099+j*.005,.112,.128,3.38,true,.066);
    g.loft(e,steel,[[-.382,.058,.068,.006],[-.343,.05,.063],[-.29,.051,.061],
      [-.181,.067,.082,-.01],[-.129,.073,.088,-.01],[-.054,.063,.07]],16,.84);
    for(const s1 of sides){
      wire(g,e,gold,t=>[s1*(.016+.028*t),-.374+.3*t,.064-.01*sin(PI*t)],.0025);
      for(const y of [-.32,-.157])g.pad(e,hide,s1*(y<-.2?.051:.071),y,-.014,.008,.013,.025);
    }
  }else{
    for(const q of sides){
      g.tube(b,iron,[[.036*s,-.352,q*.025],[.053*s,-.172,q*.046],[.05*s,-.061,q*.035]],.022,9);
      g.tube(e,shadow,[[.01*s,-.34,q*.03],[.022*s,-.126,q*.049],[.018*s,-.051,q*.036]],.017,9);
    }
    g.loft(e,iron,[[-.055,.039,.042],[-.016,.062,.059],[.03,.058,.056],[.065,.042,.042]],14);
    bearing(g,e,s,.064,.054);
    for(const a of [-1.1,-.42,.38,1.1,2.3,3.2,4.1]){
      wire(g,b,a===1.1?copper:shadow,t=>[s*cos(a)*(.062+.032*t),-.377+.298*t,sin(a)*(.068+.035*t)],.009,5);
    }
    lame(g,b,s,-.346,.085,.094,.191,3.7,false);
    lame(g,b,s,-.224,.097,.11,.195,3.49,false);
    g.pad(b,orange,.09*s,-.127,.041,.011,.025,.012);
    lame(g,e,s,-.293,.067,.08,.221,3.39,false);
    const shin=(u,v)=>{
      const a=(u-.5)*1.95, r=.043+.028*sin(v*2.15);
      return [sin(a)*r,-.369+.294*v+.039*sin(a)**2,.015+r*cos(a)-.012*(1-v)*sin(a)**2];
    };
    g.panelGrid(e,porcelain,shin,10,8);
    for(const u of [0,1])wire(g,e,enamel,t=>shin(u,t),.003);
    g.panelGrid(e,porcelain,(u,v)=>{
      const a=(u-.5)*2.44,r=.045+.029*sin(PI*v);
      return [r*sin(a),-.328+.243*v+.044*sin(a)**2,-.013-r*cos(a)];
    },10,8,true);
    g.pad(e,iron,0,-.266,.078,.014,.057,.005);
    g.pad(e,copper,0,-.268,.083,.004,.041,.002);
    for(const q of sides)wire(g,e,q===1?copper:bright,t=>[s*.036,-.38+.27*t,q*(.046+.022*t)],.009,6);
    g.loft(e,enamel,[[-.39,.055,.064],[-.35,.053,.061],[-.335,.047,.056]],12);
  }
  // Faceted poleyn, peaked in front with recessed edge piping.
  const front=(u,v)=>{
    const a=(u-.5)*2.68,bulge=sin(v*PI);
    const r=.049+.03*bulge;
    return [r*sin(a),-.111+.18*v+.037*(1-v)*abs(sin(a)),.027+cos(a)*r+.012*(1-abs(sin(a)))**2,.79+.19*v];
  };
  g.panelGrid(e,k?steel:porcelain,front,12,8);
  g.panelGrid(e,iron,front,12,8,true,1);
  g.pad(e,k?iron:shadow,0,-.03,.044,.059,.071,.037,.91);
  for(const v of [.02,.96])wire(g,e,k?gold:enamel,t=>front(t,v),.0034);
  if(k)for(const q of sides){
    wire(g,e,gold,t=>front(.5+q*.44*sin(PI*t),.12+.72*t),.0017,12);
    bead(g,e,bronze,front(.5+.32*q,.72),.0035);
  }
  if(k)for(const j of [-1,0,1])wire(g,e,gold,t=>front(.5+j*.32*sin(1.8*t),t),.0023,8);
  g.loft(f,black,[[-.1,.061,.143,.057],[-.094,.068,.148,.057],[-.074,.069,.15,.057],[-.065,.066,.143,.057]],16,.63);
  g.loft(f,k?iron:shadow,[[-.072,.061,.136,.057],[-.052,.06,.109,.046],[-.012,.058,.075,.018],[.023,.051,.052]],16,.62);
  g.loft(f,k?steel:enamel,[[-.075,.069,.073,-.021],[-.037,.068,.074,-.02],[.014,.062,.065,-.008],[.038,.054,.057]],14,.76);
  for(let j=0;j<4;j++){
    const toe=(u,v)=>{
      const a=(u-.5)*3.03,t=j+1-v;
      return [.068*sin(a)*(1-.28*Math.max(0,t-3)**2),-.074+cos(a)*(.115-.019*t-.009*(1-v)**3),
        .026+.046*t+.02*(1-v)-.019*sin(a)**2];
    };
    g.panelGrid(f,k?steel:porcelain,toe,12,4);
    if(j===3)g.panelGrid(f,k?shadow:enamel,(u,v)=>{
      const [x,y,z]=toe(u,0);
      return [x,mix(-.077,y,v),z+.003*sin(PI*v)];
    },12,2);
    wire(g,f,k?bronze:enamel,t=>toe(t,.02),.0029);
  }
}
export function forgeOutfit(id,g,head,helmet,gloves){
  const k=id==='knight';
  if(k){knightHead(head,helmet);cloak(g);shield(g)}
  else machineHead(head,helmet);
  torso(g,k);
  for(const s of sides){
    const b=s<0?3:9;
    arms(g,s,b,k);
    legs(g,s,b+3,k);
    const hand=b+2,shell=k?steel:porcelain;
    gloves(g,s,hand,shell);
    // Cap the exterior of each phalanx, preserving the original contact
    // surfaces against the trigger, grip and handguard.
    for(let j=0;j<4;j++){
      if(s<0){
        const y=.034-j*.02,z=.009-(j===3?.007:0);
        g.pad(hand,shell,-.045,y,z,.004,.0085,.011,.77,7);
        g.tube(hand,shell,[[-.036,y,z+.011],[-.03,y,z+.024],[-.02,y,z+.029]],.0076,7);
      }else{
        const z=.034-j*.021;
        g.pad(hand,shell,-.043,.006,z,.004,.011,.0087,.71,7);
        g.pad(hand,shell,-.04,.026-.002*j,z,.0038,.0067,.008,.8,7);
      }
    }
  }
}
