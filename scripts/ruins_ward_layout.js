// World metres. Each ellipsoid includes the outermost points across all
// three LODs, including the fixed medium-detail ray proxy. These are not
// movement colliders. The reclining figure runs along the world Z axis.
const wards=[];
function add(id,zone,center,radii){
  wards.push({id,zone,center,radii,yaw:0});
}

// Keep the back of the clay image's ward in front of the reverse mural
// at z = -17.114, with its lowest point above the raised hall floor.
add('sanctum','grounds',[0,4.33,-16.24],[2.75,3.03,.84]);
add('grotto','grounds',[-20.37,-1.91,-11.93],[1.42,1.90,6.76]);
add('palace','palace',[2,-10.55,22.89],[4.90,6.20,2.71]);

// The shoulders of the great mandorla carry two small, fully cast images.
// The backing plate is at z = 24.094 + the 1.47 m setback.
for(const side of [-1,1]){
  add('arch-'+side,'palace',[2+side*4.39513,-8.952,25.54],[.55,.56,.27]);
}

// The bronze votives are part of the batched walls. Their depth is fixed
// in metres even for the large figures. Only the reliquary compresses it.
const span=(32.6+8.6)/7;
for(const side of [-1,1]){
  for(let i=0;i<7;i++){
    const z=-8.6+(i+.5)*span,id='wall-'+side+'-'+i;
    if(i%2){
      add(id,'palace',[2+side*(18-.116),-11.52+.598+2.31,z],[.23,2.79,2.55]);
    }else{
      for(let row=0;row<3;row++)for(let col=-1;col<=1;col++){
        add(id+'-'+row+'-'+col,'palace',
          [2+side*(18-.101),-11.52+.614+row*1.883+.08+.712,z+side*col*1.635],
          [.19,.87,.79]);
      }
    }
  }
}

const reliquary=[[-21.776,16,0,-1],[-18.405,4,0,1],[-16.34,5.984,-1,0],[-16.34,14.016,-1,0]];
for(const [i,[x,z,nx,nz]] of reliquary.entries()){
  const depth=.059+.069;
  add('relic-'+i,'palace',[x+nx*depth,-16.2+1.592+.984,z+nz*depth],
    nx?[.145,1.19,1.1]:[1.1,1.19,.145]);
}

export const RUINS_WARDS=wards;
