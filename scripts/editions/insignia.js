// Local units: 100 = the mounting radius. The six colours below are material
// channels for the weapon atlas. Paint broad silhouettes first, then engraving.
const gold='#ff0000', edge='#0000ff', glow='#00ff00';
const bronze='#880000', gem='#008800', ink='#000000';

function fill(c,d,paint,outline=0){
  const p=new Path2D(d);
  if(outline){
    c.lineWidth=outline;
    c.strokeStyle=ink;
    c.stroke(p);
  }
  c.fillStyle=paint;
  c.fill(p);
}
function line(c,d,paint,w){
  c.lineWidth=w;
  c.strokeStyle=paint;
  c.stroke(new Path2D(d));
}
function pair(c,draw){
  draw();
  c.save();c.scale(-1,1);draw();c.restore();
}
function star(c,x,y,r,paint){
  c.save();c.translate(x,y);c.scale(r,r);
  fill(c,'M0 -1 Q.1 -.12 .84 0 Q.1 .12 0 1 Q-.1 .12 -.84 0 Q-.1 -.12 0 -1Z',paint);
  c.restore();
}

function imperial(c,extended){
  if(extended)pair(c,()=>{
    // Each scroll grows from the crown band and turns back into a palmette.
    fill(c,'M49 14 C113 3 99 -63 164 -51 C215 -41 211 0 294 -21 Q246 16 204 -2 C183 56 112 70 53 31Z',ink);
    fill(c,'M67 18 C110 8 109 -51 158 -44 C191 -40 196 -11 225 -10 C179 -7 181 -35 154 -31 C117 -26 123 1 95 11 Q122 11 137 -13 C120 24 94 28 67 18Z',gold);
    fill(c,'M99 24 Q128 19 148 -7 Q145 17 116 32 Q150 30 167 2 Q155 54 99 24Z',bronze);
    line(c,'M61 26 C127 71 191 32 181 -7 C177 -25 149 -27 150 -9 Q152 4 164 -4',gold,5);
    line(c,'M77 12 C109 -6 117 -43 150 -42 M144 42 Q188 26 181 -8',edge,2.6);
    fill(c,'M181 29 Q196 15 198 2 Q233 16 266 -7 Q234 26 209 16 Q195 38 158 45Z',gold);
    fill(c,'M216 -8 Q252 -5 295 -21 Q264 -1 218 -2Z',gold);
    fill(c,'M216 -20 L243 -30 L250 -23 L225 -16Z',bronze);
    star(c,113,-42,13,glow);
    star(c,213,31,10,edge);
  });
  fill(c,'M0 -94 L23 -56 L14 -32 Q33 3 43 -25 L35 -44 L51 -62 L60 -35 L52 -21 Q56 -6 67 -21 L67 -38 L92 -54 L64 34 L0 94 L-64 34 L-92 -54 L-67 -38 L-67 -21 Q-56 -6 -52 -21 L-60 -35 L-51 -62 L-35 -44 L-43 -25 Q-33 3 -14 -32 L-23 -56Z',gold,10);
  pair(c,()=>{
    fill(c,'M0 -89 L20 -56 L0 -34Z M0 -32 Q25 18 52 -18 Q38 24 0 9Z M56 14 L86 -45 L64 23Z',bronze);
    fill(c,'M0 85 L58 32 L32 32 L23 45 L12 32 L0 32Z',ink);
    fill(c,'M4 67 L14 39 L22 50 L38 34 L47 34Z',gold);
    line(c,'M6 -25 Q32 9 44 -14 M49 -53 L43 -43 M73 -36 L85 -45',edge,3.6);
    fill(c,'M40 8 L58 -2 L61 8 L44 13Z',ink);
  });
  fill(c,'M-60 18 Q0 1 60 18 L63 33 Q0 21 -63 33Z',bronze,6);
  line(c,'M-58 19 Q0 4 58 19 M-60 31 Q0 20 60 31',gold,4);
  fill(c,'M0 -22 L24 15 L0 54 L-24 15Z',gold,7);
  fill(c,'M0 -12 L15 15 L0 43 L-15 15Z',gem);
  fill(c,'M0 -11 L15 15 L0 11 L-15 15Z',glow);
  fill(c,'M0 -77 L9 -56 L0 -43 L-9 -56Z',glow,3);
  line(c,'M-19 14 L0 -15 M-56 20 L-33 16 M32 16 L53 19',edge,3);
}

function eclipse(c,extended){
  c.rotate(-.23);
  // An off-centre lens and an almost edge-on disk. Keep the central void
  // solid even on a light receiver or under the moving specular pass.
  if(extended){
    line(c,'M-291 4 C-250 -26 43 -52 265 -22 M-215 30 C-114 51 180 18 281 1',bronze,3);
    line(c,'M-228 -29 L-141 -23 M128 29 L256 15',gold,2.5);
    fill(c,'M-294 2 Q-254 -13 -68 -15 L74 -20 Q195 -24 287 -7 Q157 1 83 16 L-80 18 Q-214 15 -294 2Z',ink);
    fill(c,'M-285 2 Q-193 -6 -54 -8 L76 -14 Q233 -14 283 -7 Q191 -6 88 8 L-83 10Z',gem);
    fill(c,'M-275 2 L-74 -2 L80 -7 L266 -7 L102 -1 L-88 7Z',glow);
    line(c,'M-255 9 Q-197 22 -135 15 M128 -17 Q168 -23 219 -17',edge,2.2);
    for(const [x,y,r] of [[-187,35,12],[-139,-34,8],[125,-37,15],[195,18,7],[-248,-20,6]])star(c,x,y,r,glow);
  }
  fill(c,'M-96 -3 Q-86 -15 -72 -17 C-67 -101 55 -109 73 -19 Q88 -17 96 -9 L94 6 L74 11 C62 95 -54 97 -72 18 Q-91 14 -96 7Z',ink,5);
  fill(c,'M-79 8 C-67 -96 45 -96 73 -12 C38 -71 -42 -80 -55 -2 C-54 51 33 76 70 9 C38 94 -67 82 -79 8Z',gem);
  fill(c,'M-96 3 Q-75 -4 -66 -30 C-38 -103 46 -72 69 -16 C29 -79 -42 -68 -53 -4 Q-59 16 -96 3Z',glow);
  fill(c,'M-69 15 C-48 69 27 90 67 7 C46 79 -35 85 -69 15Z',gold);
  line(c,'M-79 -28 C-47 -100 37 -95 70 -33 M-55 50 Q-18 83 26 69',bronze,3);
  line(c,'M-45 -50 Q-22 -71 8 -61 M-25 53 Q1 63 31 48',edge,3.2);
  fill(c,'M-95 1 Q-69 -1 -59 5 Q-11 34 56 -2 Q82 -12 96 -7 L96 4 C5 52 -73 23 -95 9Z',ink);
  fill(c,'M-96 3 C-57 -4 -42 38 55 2 Q72 -8 96 -6 Q36 32 -32 21 Q-76 7 -96 6Z',glow);
  line(c,'M-60 17 Q-8 43 61 11',gem,3);
  star(c,66,-48,16,edge);star(c,-60,44,12,glow);
}

function aurora(c,extended){
  pair(c,()=>{
    if(extended){
      fill(c,'M48 45 L69 -10 L135 -72 L124 -26 L189 -51 L173 -19 L293 -24 L206 12 L235 32 L160 24 L179 58 L103 37Z',ink,4);
      fill(c,'M63 28 L130 -62 L111 -6 L183 -45 L143 9 L279 -21 L198 10 L219 27 L136 17 L172 53 L95 29Z',gem);
      fill(c,'M62 29 L126 -55 L102 13Z M134 8 L181 -43 L159 2Z M159 7 L282 -22 L196 7Z M103 24 L166 48 L127 18Z',edge);
      fill(c,'M112 8 L171 -36 L129 13Z M154 13 L192 11 L215 24Z M83 35 L130 55 L119 39Z',gold);
      line(c,'M77 12 L117 -48 M154 1 L256 -18 M111 18 L154 40',glow,3);
      star(c,157,-68,12,glow);star(c,219,-37,8,edge);star(c,248,19,13,glow);
    }
    fill(c,'M3 -25 L71 -73 L58 -31 L94 -26 L64 5 L88 48 L45 36 L41 78 L6 52Z',ink,6);
    fill(c,'M21 -23 L65 -64 L51 -26 L89 -24 L56 1 L81 42 L40 26 L38 69 L12 32Z',gold);
    fill(c,'M31 -21 L64 -61 L45 -17Z M56 -5 L84 -23 L63 -21Z M46 20 L80 40 L57 10Z M21 33 L38 61 L34 38Z',glow);
  });
  fill(c,'M0 -95 L40 -40 L74 -4 L0 95 L-74 -4 L-40 -40Z',ink,7);
  fill(c,'M0 -88 L23 -50 L0 -61 L-23 -50Z',glow);
  fill(c,'M-66 -5 L-33 -43 L0 -53 L33 -43 L66 -5 L0 86Z',edge);
  fill(c,'M-62 -7 L-32 -40 L-19 -9Z M-58 1 L-26 2 L0 80Z M24 2 L59 1 L0 79Z M0 -49 L31 -40 L0 -14Z',gold);
  fill(c,'M-30 -39 L1 -47 L-17 -11Z M33 -38 L57 -9 L19 -9Z M-20 1 L20 1 L0 76Z',gem);
  fill(c,'M-12 -10 L8 -36 L13 -10Z M-17 1 L-2 62 L-1 2Z M27 3 L47 2 L9 56Z',glow);
  line(c,'M-61 -4 L62 -4 M-33 -39 L-22 -4 L0 80 L22 -4 L33 -39',ink,3.6);
  star(c,-31,-39,18,edge);
}

function thunder(c,extended){
  // Opposed conductor banks with a gap cut through the centre for the bolt.
  c.save();
  for(let side=0;side<2;side++){
    if(extended){
      fill(c,'M46 -40 L102 -40 L133 -61 L187 -61 L165 -37 L286 -40 L237 -10 L183 -10 L158 13 L294 10 L231 46 L144 46 L129 64 L76 64 L96 29 L54 30Z',ink,5);
      fill(c,'M84 -32 L109 -32 L137 -54 L172 -54 L145 -30 L271 -36 L231 -17 L172 -17 L127 26 L268 16 L221 39 L141 39 L124 56 L90 56 L111 19 L65 22Z',bronze);
      fill(c,'M100 -10 L140 -49 L158 -49 L130 -22 L210 -24 L176 -15 L141 -15 L111 12 L79 14Z M144 35 L177 26 L249 20 L211 35Z',gold);
      fill(c,'M87 2 L115 -10 L108 1 L163 -16 L144 0 L150 -7 L97 16 L102 6Z M193 3 L239 -4 L225 2Z',glow);
      line(c,'M167 -24 L228 -27 L255 -35 M97 53 L125 44 L135 32',edge,3);
    }
    fill(c,'M5 -74 L56 -74 L93 -23 L73 13 L90 13 L68 42 L31 42 L39 11 L54 -16 L35 -41 L-17 -41Z',ink,8);
    fill(c,'M6 -66 L53 -66 L84 -24 L62 18 L78 18 L62 35 L39 35 L63 -15 L39 -49 L-6 -49Z',gold);
    fill(c,'M9 -65 L52 -65 L73 -36 L42 -55 L2 -55Z M64 -14 L53 25 L40 34Z',edge);
    fill(c,'M45 -39 L59 -7 L75 -23Z',bronze);
    fill(c,'M68 -9 L77 -21 L66 8 L63 6 L52 21Z',glow);
    c.rotate(Math.PI);
  }
  c.restore();
  fill(c,'M51 -93 L13 -21 L52 -24 L-51 93 L-16 22 L-51 27 L3 -81Z',edge,13);
  fill(c,'M45 -88 L-2 2 L41 -18 L-40 78 L-2 11 L-43 21 L6 -77Z',gem);
  fill(c,'M35 -85 L-15 4 L35 -14 L-35 71 L5 3 L-32 13 L11 -78Z',glow);
  fill(c,'M-39 21 L0 -60 L-3 -33Z M12 21 L44 -19 L23 -2Z',gold);
}

const motifs={imperial,eclipse,aurora,thunder};
export function drawInsignia(ctx,skin,x,y,r,extended=false){
  if(!(r>0)||!Object.hasOwn(motifs,skin))return;
  ctx.save();
  ctx.translate(x,y);ctx.scale(r/100,r/100);
  ctx.lineCap='round';ctx.lineJoin='round';
  motifs[skin](ctx,extended);
  ctx.restore();
}
