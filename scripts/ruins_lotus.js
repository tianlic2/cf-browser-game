import * as T from 'three';

const stone=['stone',0xb9b5a8],rim=['stone',0xcac3b4],bed=['rock',0x7c756c];
const recess=['bronze',0x706555],edge=['bronze',0xcab796];

// A continuous carved moulding. Cut its corners back rather than leaving
// the sharp intersections of a stack of slabs. Dimensions are half-extents.
function course(k,z,profile){
  let prev;
  for(const [y,w,d,c,material] of profile){
    const ring=[[-w+c,d],[w-c,d],[w,d-c],[w,c-d],[w-c,-d],[c-w,-d],[-w,c-d],[-w,d-c]]
      .map(([x,v])=>[x,y,z+v]);
    if(prev)for(let j=0;j<8;j++){
      const n=(j+1)%8;
      k.face([prev[j],prev[n],ring[n],ring[j]],material);
    }
    prev=ring;
  }
  k.face(prev,stone);
}

// The relief has a flat back. Wrap its lotus round the two exposed
// corners of the seat, stopping where the timber screen meets the stone.
const straight=1.58,r=.423,bend=straight+r*Math.PI/2,end=bend+.758;
function lip(z,s,y,d){
  const u=Math.abs(s),a=Math.min(Math.PI/2,Math.max(0,(u-straight)/r));
  return [Math.sign(s)*(Math.min(u,straight)+(r+d)*Math.sin(a)),y,
    z+.343+(r+d)*Math.cos(a)-Math.max(0,u-bend)];
}

function petals(k,z){
  // Each petal is a smooth patch with a turned-over rim, a pair of
  // flutes and a central spine. Both sides retreat into the cast core.
  const pitch=2*end/13;
  for(const inner of [true,false]){
    const rows=inner?6:12,cols=inner?8:16;
    const patch=new T.BufferGeometry();
    const pos=new T.BufferAttribute(new Float32Array((rows+1)*(cols+1)*3),3);
    const index=[];
    for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
      const a=j*(cols+1)+i,b=a+cols+1;
      index.push(a,a+1,b,b,a+1,b+1);
    }
    patch.setAttribute('position',pos);patch.setIndex(index);
    for(let n=inner?-5.5:-6;n<=6;n++){
      const phase=Math.sin(13.31*n+1.31);
      const height=(inner?.372:.446)+.014*phase;
      for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
        const t=j/rows,u=i*2/cols-1,v=Math.abs(u);
        const bell=Math.sin(Math.PI*t);
        const breadth=.57*Math.pow(Math.sin(.17+2.944*t),.64);
        const x=(n+u*breadth+.031*phase*bell)*pitch;
        const y=(inner?2.102:2.011)+t*height-.047*v*v*bell;
        const spine=.029*Math.exp(-u*u*44);
        const seam=.024*Math.exp(-((v-.72)**2)*90);
        const exposed=(.219-.012*phase+spine+seam-.277*v**4-.047*v)*bell;
        // The outer row tucks into the foot at one end and the upper
        // binding at the other. Curl the tips back under the binding.
        const d=inner?-.012+(.12-.186*v*v)*bell:
          -.098+.11*t+exposed+.036*Math.sin(2*Math.PI*t);
        pos.setXYZ(j*(cols+1)+i,...lip(z,x,y,d));
      }
      patch.computeVertexNormals();
      k.add(patch,inner?['bronze',0x897966]:['bronze',n===-4?0x927964:0xc8b18a]);
    }
    patch.dispose();
  }
}

function cushion(k,z){
  const samples=32;
  // Vertical casts carry the shoulders of the petals. The reveal between
  // the two bands is recessed so it stays dark even in the incoming sun.
  const section=[
    [1.984,-.087],[2.094,-.051,recess],[2.318,-.011,recess],
    [2.431,.006,recess],[2.445,.044,edge],[2.472,.057,edge],
    [2.492,.048,'bronze'],[2.506,.028,recess],[2.521,.035,stone],[2.536,.023,rim]
  ];
  const loop=(y,d)=>{
    const points=[];
    for(let i=0;i<=samples;i++)points.push(lip(z,end*(i*2/samples-1),y,d));
    points.push([straight+r+d,y,z-.858],[-straight-r-d,y,z-.858]);
    return points;
  };
  let prev;
  for(const [y,d,m] of section){
    const cur=loop(y,d);
    if(prev)for(let i=0;i<cur.length;i++){
      const j=(i+1)%cur.length;
      k.face([prev[i],prev[j],cur[j],cur[i]],m);
    }
    prev=cur;
  }
  // The scan's lowest folds bed down behind centre, leaving a dusty
  // margin at the front and a smaller contact under the right knee.
  const cap=(i,t)=>[prev[i][0]*t,2.536,z-.23+(prev[i][2]-z+.23)*t];
  for(let i=0;i<prev.length;i++){
    const j=(i+1)%prev.length;
    for(let h=0;h<7;h++){
      const a=h/7,b=(h+1)/7;
      const [x,,p]=cap(i,(a+b)/2);
      const u=p-z+.24;
      const contact=Math.max(Math.exp(-((x+.3)**2*.81+u*u*3.9)),
        .89*Math.exp(-((x-1.09)**2*3.18+u*u*5.86)));
      const grey=Math.round(181-113*contact);
      k.face([cap(i,a),cap(i,b),cap(j,b),cap(j,a)],['stone',grey*0x10101]);
    }
  }
}

export function lotusDais(k,z){
  course(k,z,[
    [1.28,2.236,1.012,.08],[1.314,2.26,1.03,.09,bed],
    [1.466,2.26,1.03,.09,stone],[1.495,2.241,1.009,.084,rim],
    [1.522,2.169,.951,.072,stone],[1.548,2.151,.937,.072,bed],
    [1.564,2.158,.944,.072,stone],[1.585,2.158,.944,.072,stone],
    [1.603,2.129,.922,.073,rim],[1.625,2.071,.868,.067,bed],
    [1.837,2.071,.868,.067,'rock'],[1.851,2.12,.914,.064,bed],
    [1.9,2.188,.953,.081,stone],[1.93,2.22,.975,.096,stone],
    [1.997,2.22,.975,.096,stone],[2.017,2.201,.954,.096,rim]
  ]);
  cushion(k,z);seatRoll(k,z);
  petals(k,z);
  oldOffering(k,z);
}

// The underside rises under each knee. A flattened roll of the carved robe
// takes the load above the stone, with a dark hem set back from the shins.
function seatRoll(k,z){
  const pieces=84;
  const seam=(i,v)=>{
    const a=i*2*Math.PI/pieces;
    const x=Math.sin(a),front=Math.cos(a);
    const swell=.89+.146*Math.sin(v*Math.PI);
    const h=.15+.258*x*x+.105*Math.max(x,0);
    const fold=.014*Math.sin(18*a+v*2.46)+.008*Math.sin(47*a-v*4.78);
    return [1.783*swell*x,2.523+h*v+fold*.48,z-.056+front*(.609*swell+fold)];
  };
  for(let i=0;i<pieces;i++){
    for(let j=0;j<9;j++){
      const a=j/9,b=(j+1)/9;
      k.face([seam(i,a),seam(i+1,a),seam(i+1,b),seam(i,b)],
        j===2?['bronze',0x947152]:['stone',j>5?0x522f21:0x90402b]);
    }
    k.face([seam(i,1),seam(i+1,1),[0,2.745,z-.056]],['stone',0x613d2a]);
  }
}

// A small bronze censer on the bare margin of the altar. The dark ash
// and burnt sticks remain unlit. No flames or emissive surfaces.
function oldOffering(k,z){
  const x=-.096,y=2.536,d=z+.667;
  const bronze=['bronze',0xb69e75],soot=['stone',0x3e362d];
  const at=(h,r,t)=>[x+Math.sin(t)*r*1.43,y+h,d+Math.cos(t)*r];
  const section=[[0,.058],[.014,.059,recess],[.024,.041,bronze],[.041,.072,recess],
    [.078,.091,bronze],[.097,.084,bronze],[.108,.071,recess],[.119,.074,edge],
    [.125,.084,bronze],[.132,.081,edge],[.131,.072,bronze],[.095,.061,recess]];
  for(let i=0;i<24;i++){
    const a=i*Math.PI/12,b=a+Math.PI/12;
    for(let j=1;j<section.length;j++){
      const [h,r,m]=section[j],[v,s]=section[j-1];
      k.face([at(v,s,a),at(v,s,b),at(h,r,b),at(h,r,a)],m);
    }
    k.face([at(.095,.061,a),at(.095,.061,b),at(.107,.001,0)],['stone',0x837b6d]);
    k.face([at(.001,.079,a),at(.001,.079,b),[x,y+.001,d]],soot);
  }
  for(const sign of [-1,1]){
    k.ring(x+sign*.122,y+.116,d,.029,.006,bronze,'z',14);
  }
  for(const [offset,h,lean] of [[-.056,.081,-.023],[-.027,.247,-.054],[.01,.19,.014],[.056,.034,.009]]){
    const p=t=>[x+offset+lean*t,y+.095+h*t,d-offset*.32+.015*t];
    k.pipe(p(0),p(.88),.0038,['red',0x744322],6);
    k.pipe(p(.88),p(.96),.004,soot,6);
    k.pipe(p(.96),p(1),.0043,rim,6);
  }
}
