// Static mountains, built in metres around the valley. No camera anchoring,
// shadow pass, gameplay collision or per-frame mesh updates. See bake_ruins_ridges.py.
import * as T from 'three';

export function ridgeGeometry(data){
  // Uint16 LE. Each contour stores its sample count, atlas row, then
  // (radius, elevation + 64 m) at 1/64 m. Only the crest needs dense samples.
  const [width,height,bands,rows]=data;
  if(!width||!height||bands!==3||rows!==7)throw Error('Invalid mountain header');
  const xyz=[],uv=[],indices=[],rgb=[];
  // Crown silhouettes share the ridge batch and read the colour directly
  // below their roots. Their trunks dip into the slope, including on turns.
  let seed=17219;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  function treeline(start,n,band){
    for(let i=0;i<n;i++){
      const p=(start+i)*3,x=xyz[p],y=xyz[p+1],z=xyz[p+2],d=Math.hypot(x,z);
      const canopy=.45+.21*Math.sin(55*i/n)+.23*Math.sin(370*i/n+band)+.14*Math.sin(824*i/n);
      if(rand()>canopy*(band===0?1.02:.67)||y/d>.39)continue;
      const h=(.004+.010*rand()+.004*canopy)*Math.min(d,148);
      const lean=(rand()-.5)*h*.32,span=h*(.13+.17*rand());
      const u=uv[(start+i)*2],v=uv[(start+i)*2+1];
      function point(offset,rise,light){
        xyz.push(x-offset*z/d,y+rise*h,z+offset*x/d);
        uv.push(u+offset/(d*2*Math.PI),v-.004+.004*rise);
        rgb.push(light*.76,light,light*.81);
      }
      for(let j=0;j<3;j++){
        const a=xyz.length/3,base=-.26+j*.33,tip=.55+.23*j;
        const w=span*(1-.21*j),mid=lean*base,L=86+78*rand();
        point(mid-w*(.7+.6*rand()),base+.09*rand(),L);
        point(mid+w*(.7+.6*rand()),base+.08*rand(),L);
        point(lean*tip,tip,L+82);
        indices.push(a,a+1,a+2);
      }
    }
  }

  let cursor=4;
  for(let band=0;band<bands;band++){
    let last=0,previous=0;
    for(let row=0;row<rows;row++){
      const count=data[cursor++],line=data[cursor++];
      const base=xyz.length/3;
      if(!count||count>width||line>=height||cursor+count*2>data.length||
         (row&&count%previous!==0))throw Error('Invalid mountain contour');
      for(let i=0;i<=count;i++){
        // Share the exact endpoint in space, but unwrap U for mip derivatives.
        const k=i%count,a=2*Math.PI*k/count;
        const radius=data[cursor+2*k]/64;
        const y=data[cursor+2*k+1]/64-64;
        if(!radius)throw Error('Invalid mountain radius');
        rgb.push(255,255,255);
        xyz.push(radius*Math.cos(a),y,radius*Math.sin(a));
        uv.push(i/count+.5/width,(line+.5+512*y/radius)/height);
      }
      cursor+=2*count;
      // Fan out to the finer upper contour. All edges match, no T junctions.
      const ratio=row?count/previous:1;
      for(let i=0;i<previous;i++){
        const a=last+i,b=base+i*ratio;
        const middle=Math.floor(ratio/2);
        indices.push(a,a+1,b+middle);
        for(let j=0;j<ratio;j++)indices.push(a+(j>=middle?1:0),b+j+1,b+j);
      }
      if(row===rows-1&&band<2)treeline(base,count,band);
      previous=count;last=base;
    }
  }
  if(!xyz.length||cursor!==data.length)throw Error('Invalid mountain data');
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setAttribute('color',new T.Uint8BufferAttribute(rgb,3,true));
  geo.setIndex(indices);
  geo.computeBoundingSphere();
  return geo;
}

export async function mountainRanges(sunPosition,compact){
  const base=new URL('../assets/lingyin/',import.meta.url);
  const file=compact?'ruins-ridges-small.webp':'ruins-ridges.webp';
  const [bytes,map,crowns]=await Promise.all([
    new T.FileLoader().setResponseType('arraybuffer').loadAsync(new URL('ruins-ridges.u8',base).href),
    new T.TextureLoader().loadAsync(new URL(file,base).href),
    new T.TextureLoader().loadAsync(new URL('ruins-crowns.webp',base).href)
  ]);
  const geometry=ridgeGeometry(new Uint16Array(bytes));
  map.name='ruins-ridge-light';
  map.wrapS=T.RepeatWrapping;
  map.flipY=false;
  map.colorSpace=T.SRGBColorSpace;
  const material=new T.MeshBasicMaterial({map,vertexColors:true,fog:false,toneMapped:false});
  crowns.wrapS=crowns.wrapT=T.RepeatWrapping;
  crowns.flipY=false;
  // Register with the shared map warmup so the first turn has no upload.
  material.crowns=crowns;
  const axis=new T.Vector3(...sunPosition).normalize();
  material.onBeforeCompile=shader=>{
    // The atlas contains local light and ground mist. Only air between the
    // camera and the actual surface, and glare towards the sun, vary in play.
    shader.uniforms.crowns={value:crowns};
    shader.uniforms.morningAxis={value:axis};
    shader.vertexShader='uniform vec3 morningAxis;\nvarying vec2 mountainAir;\n'+shader.vertexShader
      .replace('#include <begin_vertex>',`
        #include <begin_vertex>
        vec3 viewRay=position-cameraPosition;
        float d=length(viewRay);
        float alignment=max(0.,dot(viewRay/d,morningAxis));
        mountainAir=vec2(1.-exp(-.00153*max(0.,d-72.)),pow(alignment,40.));
      `);
    shader.fragmentShader='uniform sampler2D crowns; varying vec2 mountainAir;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        float detail=texture2D(crowns,vMapUv*vec2(34.,10.3)).r-.5;
        float cover=smoothstep(-.023,.018,diffuseColor.g-diffuseColor.b);
        diffuseColor.rgb*=1.+detail*(.49+1.10*cover);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.395,.515,.65),mountainAir.x);
        diffuseColor.rgb+=vec3(.29,.228,.156)*mountainAir.y;
      `);
  };
  const mesh=new T.Mesh(geometry,material);
  mesh.name='ruins-mountain-ridges';
  mesh.renderOrder=4; // Draw behind all depth-writing foliage and before the sky.
  return mesh;
}
