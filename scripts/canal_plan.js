// The approved 96 × 62 m plan is measured east and south from its NW corner.
// Rectangles are [left,top,width,depth]. East bank is a half-turn, not a mirror.
export const bounds={hw:48,hl:31};
const houses=[
  [0,0,12,19],
  [12,0,14,6],
  [26,0,16,4],
  [0,19,3,24],
  [0,43,12,19],
  [12,56,15,6],
  [27,58,15,4],
  [16,12.7,8,7.3],
  [23,16,7,10],
  [16,42,8,8],
  [23,36,7,10],
  [12,27,5,8],
  [34,15,4,11],
  [34,36,4,11]
];
const walls=[
  [7,19,1,4],
  [7,39,1,4],
  [18,5,1,3],
  [17,54,1,3],
  [28,12,4,1],
  [30,48.65,4,1],
  [27,26,1,1.6],
  [27,34.4,1,1.6],
  [36.8,26,1,1.7],
  [36.8,34.3,1,1.7],
  [21.5,29,0.9,4],
  [40.8,18,1.2,3],
  [40.8,41,1.2,3],
  [34.3,9.3,1.35,3.15],
  [32,49.6,1.2,2.9]
];
const cargo=[
  [9.4,25,1.7,1.65],
  [9.7,35.6,1.4,1.5],
  [14,9,2,1.5],
  [19,20,2,1.4],
  [26,7,2,1.66],
  [24.5,8.64,2.5,2.26],
  [25,52.9,1.9,2.02],
  [26.9,52.9,1.1,1.1],
  [32.8,4.8,2.15,1.6],
  [35,5.45,1.6,1.36],
  [29.6,29,2.4,2.25],
  [31.9,29,1.2,1.15],
  [30,21,1.18,2.7],
  [21,37,1.3,2.35],
  [28,47,2.2,1.4],
  [31.4,54.55,2.6,1.45],
  [33.9,54.55,1.4,1.3],
  [38.2,49,1.7,1.6],
  [22.35,53,1.88,2],
  [12,46,1.45,2],
  [38,37,1,2]
];
const groves=[
  [4,20,1.75],
  [13,18,1.5],
  [4,41,1.55],
  [13.25,49,1.22],
  [19,7.3,1.35],
  [26,55.3,1.6],
  [39.6,4.9,1.4],
  [40.35,22.45,1.1],
  [39.9,45.5,1.34],
  [33.45,15.45,0.77],
  [33.5,44,0.82],
  [18.55,33.85,1.24]
];
export function banks(visit){
  for(const side of [1,-1]){
    for(const [kind,list] of Object.entries({houses,walls,cargo,groves})){
      list.forEach(([l,t,w,d],i)=>{
        const tree=kind==='groves';
        visit(kind,side*(l-48+(tree?0:w/2)),side*(t-31+(tree?0:d/2)),w,d,i,side);
      });
    }
  }
}
export const bridges=[{z:-21,width:4.4,span:16},{z:0,width:6.4,span:18},{z:21,width:4.4,span:16}];
export const berths=[[-4.6,-12,.16],[4.7,10,3.1],[-4,14,-.16],[4.6,-25,.085]];
export const west=[-3.2,3.2,-1.06,1.06].flatMap(z=>[-38.35,-40.65,-43].map(x=>[x,0,z]));
export const east=west.map(([x,y,z])=>[-x,y,-z]);
export function canalFoot(x,y,z){
  if(Math.abs(x)<8&&Math.abs(Math.abs(z)-21)<2.2)return 'wood';
  if(y<.12&&Math.abs(x)>7&&Math.sin(x*.95+z*.4)+Math.sin(z*1.6-x*.2)>1.07)return 'water';
  return 'stone';
}
export function canalName(x,z){
  const west=x<0;
  if(Math.abs(x)<9)return z< -10?'风雨廊桥':z>10?'码头木桥':'石拱桥';
  if(Math.abs(x)>36&&Math.abs(z)<10)return west?'西院':'东院';
  if(z< -16)return west?'北街':'灯市';
  if(z>16)return west?'西码头':'东码头';
  if(Math.abs(x)<15)return west?'西埠':'临河长廊';
  return west?(z<0?'染坊巷':'酒坊巷'):(z<0?'绸庄巷':'货栈巷');
}
