// Offline, in temple coordinates. X points towards the pool, Z runs from
// the crown down to the soles. See assets/lingyin/hall-preview/ruins-icon.md.
import * as T from '../lingyin-map/node_modules/three/build/three.module.js';
import {extremities} from './ruins_extremities.mjs';

const {sin,cos,abs,min,max,exp,PI}=Math,clamp=x=>max(0,min(1,x));
const soft=(a,b,x)=>{const s=clamp((x-a)/(b-a));return s*s*(3-2*s);};
const bell=(x,w)=>exp(-((x/w)**2));
const mix=(a,b,t)=>a+t*(b-a);

// A cross section through a stone fold. One bank curls over a narrow
// chisel return. The other falls away slowly into the weight of the cloth.
function lip(d,w){
  const q=d/w;
  return .73*bell(q+.54,q<-.5?1.19:.62)-.63*bell(q-.34,.42)+.13*bell(q-1.23,.86);
}
// Four guide positions on the robe from the bed to the high shoulder.
// The varying gather at the endpoints is what brings neighbouring folds
// together near a fastening and separates them over the chest or knee.
function guide(t,a,b,c,d){
  const v=1-t;
  return v*v*v*a+3*v*v*t*b+3*v*t*t*c+t*t*t*d;
}
function folds(z,t,layout){
  let r=0;
  for(const row of layout){
    const [a,b,c,d,w,depth,lo,hi,tip=0]=row;
    const u=soft(lo,lo+.166,t)*soft(hi,hi-.19,t);
    if(!u)continue;
    const route=guide(t,a,b,c,d)+tip*sin(PI*t*2);
    const e=z-route;
    if(abs(e)<4*w)r+=lip(e,w*(.54+.46*u))*depth*u;
  }
  return r;
}
// Long diagonal tension lines from the clavicle, a loose return over the
// breast, broken groups below the wrist, and the robe pooling on the bed.
const corpus=[
  [-14.13,-14.52,-14.23,-14.79,.152,.085,.22,1.19],
  [-13.91,-14.26,-13.98,-14.69,.093,.076,.19,.92,.028],
  [-13.42,-14.23,-13.53,-14.5,.115,.086,-.07,.82,-.065],
  [-13.22,-13.84,-13.29,-14.22,.182,.099,-.2,.99,.036],
  [-12.32,-12.96,-12.71,-13.96,.122,.086,.015,1.03,-.02],
  [-11.96,-12.87,-12.19,-13.41,.086,.077,.1,.75],
  [-11.73,-12.33,-12.07,-13.29,.137,.109,-.2,1.08,.112],
  [-11.71,-12.04,-11.45,-12.94,.07,.067,.21,.83,.076],
  [-11.35,-11.73,-11.17,-12.99,.196,.079,-.1,.86,.021],
  [-10.75,-11.4,-11.03,-10.46,.131,.084,-.16,.64],
  [-10.6,-10.82,-10.58,-10.17,.075,.042,.06,.65],
  [-10.16,-10.89,-9.5,-10.81,.176,.103,-.12,1.1,-.12],
  [-9.91,-10.34,-9.47,-10.66,.107,.081,.08,.96,-.112],
  [-9.36,-9.75,-9.2,-10.47,.129,.082,-.16,1.07,.019],
  [-8.99,-9.55,-8.75,-9.49,.12,.105,-.2,.78],
  [-8.87,-8.95,-8.37,-9.65,.085,.057,.13,.92],
  [-8.3,-8.96,-8.03,-9.13,.168,.088,-.19,1.17],
  [-8.16,-8.48,-7.9,-8.61,.079,.059,.05,.9],
  // Secondary returns die out on the broad, taut banks of the drape.
  [-14.46,-14.08,-14.84,-14.5,.054,.028,.12,.72,.041],
  [-13.08,-13.9,-12.95,-14.51,.056,.034,.15,.79,-.025],
  [-12.94,-13.47,-13.02,-13.89,.048,.025,-.07,.46],
  [-12.3,-12.6,-12.84,-12.85,.061,.042,-.03,.5,.071],
  [-11.1,-11.51,-11.59,-11.81,.051,.036,.12,.57,.028],
  [-10.22,-10.43,-10.62,-10.81,.053,.03,-.01,.32,-.055],
  [-9.27,-9.82,-9.98,-9.88,.064,.036,.12,.68]
];
const arm=[
  [-14.87,-14.38,-14.68,-14.02,.081,.059,.17,1.04],
  [-14.42,-13.87,-14.46,-13.85,.151,.058,-.2,1.18],
  [-14.19,-13.66,-14.29,-13.6,.055,.041,.26,.97],
  [-13.74,-13.24,-13.71,-13.2,.124,.062,-.15,.78],
  [-13.36,-13.49,-13.01,-13.53,.076,.073,.03,1.15],
  [-13.33,-12.79,-13.06,-12.81,.12,.082,-.15,1.18],
  [-12.97,-12.51,-12.9,-12.67,.063,.056,.17,.98],
  [-12.56,-12.18,-12.9,-12.12,.09,.058,-.18,1.12],
  [-12.43,-12.01,-12.49,-12.09,.061,.051,-.18,.67],
  [-12.04,-11.74,-12.38,-11.88,.075,.076,.09,1.12]
];
// z, lateral centre, elevation, depth radius, vertical radius.
const profiles={
  trunk:[
    [-15.21,-20.73,-1.86,.137,.24],[-14.98,-20.65,-1.86,.528,.69],
    [-14.64,-20.56,-1.79,.79,1.059],[-14.27,-20.47,-1.819,.857,1.137],
    [-13.77,-20.453,-1.852,.913,1.196],[-13.21,-20.47,-1.917,.847,1.117],
    [-12.68,-20.504,-2.043,.736,.978],[-12.28,-20.54,-2.026,.802,1.018],
    [-11.71,-20.558,-1.944,.896,1.122],[-11.33,-20.567,-1.942,.885,1.086],
    [-10.54,-20.545,-2.01,.836,1.009],[-10.01,-20.509,-2.037,.788,1.02],
    [-9.63,-20.493,-2.033,.755,1.039],[-9.19,-20.529,-2.139,.634,.915],
    [-8.69,-20.562,-2.236,.587,.821],[-8.12,-20.56,-2.262,.619,.754],
    [-7.88,-20.549,-2.256,.659,.758],[-7.747,-20.56,-2.25,.635,.736],
    [-7.703,-20.556,-2.28,.519,.642],[-7.695,-20.563,-2.291,.43,.514]
  ],
  sleeve:[
    [-15.058,-20.628,-1.184,.108,.098],[-14.89,-20.538,-1.101,.407,.378],
    [-14.561,-20.352,-.998,.49,.466],[-14.17,-20.22,-.991,.467,.428],
    [-13.71,-20.119,-1.018,.427,.399],[-13.183,-20.014,-1.08,.387,.383],
    [-12.968,-19.975,-1.097,.4,.39],[-12.73,-19.936,-1.152,.425,.393],
    [-12.33,-19.8,-1.204,.389,.381],[-11.91,-19.727,-1.309,.354,.349],
    [-11.57,-19.723,-1.36,.345,.341],[-11.419,-19.744,-1.361,.319,.319],
    [-11.391,-19.751,-1.356,.257,.263],[-11.405,-19.746,-1.349,.227,.207]
  ],
  support:[
    [-17.46,-20.47,-2.688,.081,.141],[-17.31,-20.44,-2.655,.349,.316],
    [-16.99,-20.357,-2.66,.487,.38],[-16.43,-20.231,-2.677,.506,.384],
    [-15.97,-20.123,-2.63,.511,.43],[-15.43,-20.08,-2.55,.539,.476],
    [-14.974,-20.11,-2.526,.497,.54],[-14.61,-20.25,-2.475,.482,.545],
    [-14.21,-20.61,-2.394,.241,.344]
  ]
};

function shape(zone,z,y,ca,sa,t){
  let r=0,edge=0;
  const show=soft(-.6,.26,ca);
  if(zone==='trunk'){
    r=folds(z,t,corpus);
    // The full width overlap and the narrow folded selvedge turn with
    // the same contour. No painted border projected across the entire body.
    const line=guide(t,-12.6,-13.58,-12.7,-14.099)+.092*sin(t*PI*2);
    const d=z-line,lap=soft(-.04,.024,d)*soft(.39,.088,d);
    r+=.102*lap+.04*lip(d-.05,.038)+.049*lip(d-.259,.041);
    edge=max(soft(.007,.046,d)*soft(.267,.223,d),.71*bell(d-.308,.019));
    r+=.073*bell(d-.207,.084)-.04*bell(d+.042,.056);
    r+=.022*lip(d-.155,.036)*soft(.94,.71,t);
    // Tension along the lower leg, worn-through edges at the ankle.
    const hem=z+7.942+.045*sin(3*t*PI)+.035*ca;
    r+=.056*lip(hem+.05,.064)+.04*lip(hem-.077,.041);
    edge=max(edge,soft(-.113,-.059,hem)*soft(.108,.065,hem));
    const weight=soft(-11.89,-11.27,z)*soft(-9.83,-10.4,z)*soft(-2.06,-1.61,y);
    r=mix(r,r*.092-.023,weight);
    const pinch=y+1.978-.118*sin((z+11.74)*3);
    r+=(.038*lip(pinch,.078)+.02*lip(pinch+.142,.063))*soft(-11.92,-11.28,z)*soft(-10.11,-10.56,z);
    // Two shins press through the folds. Their parting fades above
    // the bent knees. Extra stone has been left under the lower thigh.
    r-=.068*bell(t-.505,.086)*soft(-10.66,-9.49,z);
    const scarp=y+2.84+.059*cos(z*5.2)+.046*sin(9.1*z);
    r+=(.051*lip(scarp,.079)+.061*lip(scarp-.168,.1))*soft(-2.11,-2.61,y);
    r*=soft(-15.16,-14.62,z)*soft(-7.69,-7.86,z);
  }else if(zone==='sleeve'){
    // A raised elbow pinches the cloth below, pulling the upper bank taut.
    const bend=t-.32-.26*(z+13.28)**2;
    r=folds(z,t,arm)*(1-.76*bell(z+13.7,.38)*soft(.36,.94,t));
    r+=soft(-14.32,-13.67,z)*soft(-12.76,-13.07,z)*
       (.059*lip(bend,.109)+.026*lip(bend+.138,.061));
    const seam=z+11.59+.066*sin(t*PI)-.074*sa;
    r+=.052*lip(seam+.081,.045)+.047*lip(seam-.054,.036)+.044*bell(seam,.094);
    edge=soft(-.119,-.071,seam)*soft(.091,.043,seam);
    r*=soft(-15.05,-14.79,z)*soft(-11.405,-11.56,z);
  }else{
    const d=z+15.34+.112*sa+.051*cos(t*6.);
    r=.061*lip(d,.081)+.039*lip(d-.217,.076)+.063*lip(d-.496,.142)
      +.037*lip(d+.452,.114)-.052*bell(t-.41,.16)*soft(-15.1,-16.1,z);
    edge=soft(.01,.07,d)*soft(.245,.184,d);
  }
  return [r*(.13+.87*show),edge*show];
}

export function sculpture(head){
  const xyz=[],type=[],value=[],band=[],idx=[],hair=2,skin=1,cloth=0;
  function point(x,y,z,kind,shade=1,border=0){
    type.push(kind);value.push(shade);band.push(border);
    xyz.push(x,y,z);return type.length-1;
  }
  const {position:p,normal:n,_finish:f}=head.attributes;
  const remap=new Map(),zone=i=>f.getW(i)*255>>6;
  const adapt=i=>{
    if(remap.has(i))return remap.get(i);
    const k=zone(i),cut=(f.getW(i)*255%64)/63;
    const id=point(-20.47+(p.getZ(i)-.534)*1.81,-1.616-1.81*p.getX(i),
      -16.08-(p.getY(i)-3.65)*1.81,k===2?hair:skin,(.53+.47*f.getX(i))*(1-.69*cut));
    remap.set(i,id);return id;
  };
  const raw=head.index.array;
  for(let i=0;i<raw.length;i+=3){
    if(!zone(raw[i])||!zone(raw[i+1])||!zone(raw[i+2]))continue;
    idx.push(adapt(raw[i]),adapt(raw[i+1]),adapt(raw[i+2]));
  }
  function form(zone,steps,sides){
    const rows=profiles[zone];
    const curves=[0,1,2,3,4].map(k=>rows.map(r=>r[k]));
    const count=rows.length-1;
    const curve=(a,i,t)=>{
      const b=a[max(0,i-1)],c=a[i],d=a[i+1],e=a[min(count,i+2)];
      return c+.5*t*((d-b)+t*((2*b-5*c+4*d-e)+t*(3*(c-d)+e-b)));
    };
    const start=type.length;
    for(let i=0;i<=steps;i++){
      const u=i/steps*count,k=min(count-1,Math.floor(u));
      const [z,x,y,rx,ry]=curves.map(a=>curve(a,k,u-k));
      for(let j=0;j<sides;j++){
        // Bias the sampling towards the visible relief. The angular
        // parameter is continuous across the hidden seam on the back.
        const w=2*PI*(j/sides-.5),a=w-.453*sin(w),ca=cos(a),sa=sin(a);
        const h=.5+sa*.5;
        const [d,edge]=shape(zone,z,y+ry*sa,ca,sa,h);
        const fx=x+(rx+d)*ca;
        const fy=y+(ry+d*.78)*sa;
        const relief=.0036*sin(z*44+ca*13+fy*23)+.0021*sin(25*fx+fy*52-z*27);
        const seat=fy< -2.907?-2.907-.105*Math.tanh((-2.907-fy)*11):fy;
        const q=point(fx+relief*ca,seat+relief*sa,z,cloth,1,edge);
        if(i){
          const j1=j===sides-1?q-sides+1:q+1;
          idx.push(q-sides,j1-sides,q,j1-sides,j1,q);
        }
      }
    }
    const end=start+steps*sides;
    for(let j=1;j<sides-1;j++)idx.push(start,start+j+1,start+j,end,end+j,end+j+1);
  }
  form('trunk',525,116);
  form('sleeve',237,80);
  form('support',141,64);
  extremities(point,idx,skin);
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  g.setIndex(idx);g.computeVertexNormals();
  for(const [i,j] of remap)g.attributes.normal.setXYZ(j,n.getZ(i),-n.getX(i),-n.getY(i));
  return {g,type,value,band};
}
