import * as THREE from 'three';

// The mesh's Y axis joins the two moving endpoints; its X scale is the
// existing world-space radius. Expand only the raster footprint in pixels.
// This keeps a distant streak from disappearing between subpixel samples.
export function createTracerMaterial(player=false) {
  return new THREE.ShaderMaterial({
    name:player?'player-tracer-optical':'enemy-tracer-optical', transparent:true, depthWrite:false,
    defines:player?{PLAYER_TRACER:1}:{},
    toneMapped:false, side:THREE.DoubleSide, forceSinglePass:true,
    uniforms:{
      viewport:{value:new THREE.Vector4()}, nearPlane:{value:.1},
      electric:{value:0},intensity:{value:1},phase:{value:new THREE.Vector2(0,1)},
    },
    vertexShader:`
      uniform vec4 viewport;
      uniform float nearPlane;
      uniform vec2 phase;
      varying vec4 pixelEnds;
      varying vec4 profile; // world radius in pixels, reciprocal clip W
      varying vec4 span;    // longitudinal phase and eye depth at each end
      void main() {
        vec3 tail=(modelViewMatrix*vec4(0.,-.5,0.,1.)).xyz;
        vec3 head=(modelViewMatrix*vec4(0., .5,0.,1.)).xyz;
        float clipZ=-nearPlane*1.001;
        if(min(tail.z,head.z)>=clipZ){
          gl_Position=vec4(0.,0.,2.,1.);
          return;
        }
        // Clip in view space first. Projecting an endpoint behind the eye
        // otherwise flips the quad and draws a stripe across the screen.
        vec3 axis=head-tail;
        vec2 interval=vec2(0.,1.);
        if(tail.z>clipZ)interval.x=(clipZ-tail.z)/axis.z;
        if(head.z>clipZ)interval.y=(clipZ-tail.z)/axis.z;
        head=tail+axis*interval.y;
        tail+=axis*interval.x;
        vec4 a=projectionMatrix*vec4(tail,1.), b=projectionMatrix*vec4(head,1.);
        pixelEnds.xy=viewport.xy+(.5*a.xy/a.w+.5)*viewport.zw;
        pixelEnds.zw=viewport.xy+(.5*b.xy/b.w+.5)*viewport.zw;
        vec2 delta=pixelEnds.zw-pixelEnds.xy;
        float extent=length(delta);
        vec2 along=extent>1e-5?delta/extent:vec2(1.,0.);
        vec2 across=vec2(-along.y,along.x);
        float radius=length(modelViewMatrix[0].xyz)*projectionMatrix[1][1]*viewport.w*.5;
        profile=vec4(min(radius/vec2(a.w,b.w),vec2(2.45)),1./a.w,1./b.w);
        span=vec4(mix(phase.xx,phase.yy,interval),-tail.z,-head.z);
        float pad=7.+2.*mix(profile.x,profile.y,uv.x);
        vec4 pos=mix(a,b,uv.x);
        pos.xy+=pos.w*2.*pad*(along*(2.*uv.x-1.)+across*(2.*uv.y-1.))/viewport.zw;
        gl_Position=pos;
      }`,
    fragmentShader:`
      uniform float intensity,electric;
      #ifdef PLAYER_TRACER
      float fork(float x){
        vec2 n=floor(x)+vec2(0.,1.);
        vec2 h=fract(sin(n*12.61+electric*7.14)*4375.15);
        return mix(h.x,h.y,fract(x))*2.-1.;
      }
      #endif
      uniform vec4 viewport;
      varying vec4 pixelEnds;
      varying vec4 profile;
      varying vec4 span;
      void main() {
        vec2 axis=pixelEnds.zw-pixelEnds.xy;
        float len2=dot(axis,axis);
        vec2 pixel=gl_FragCoord.xy-pixelEnds.xy;
        // When looking straight down the segment its tip stays a compact dot.
        float s=len2>.0001?clamp(dot(pixel,axis)/len2,0.,1.):1.;
        vec2 offset=pixel-axis*s;
        float d2=dot(offset,offset);
        float along=s*profile.w/mix(profile.z,profile.w,s);
        #ifdef PLAYER_TRACER
          float t=mix(span.x,span.y,s);
        #else
          float t=mix(span.x,span.y,along);
        #endif
        float tip=smoothstep(.34,1.,t);
        float focus=1.-smoothstep(1.,11.,sqrt(len2));
        float eye=mix(span.z,span.w,along);
        float radius=mix(profile.x,profile.y,s);
        // Keep a filtered filament even when 4 mm covers a fraction of
        // one sample. Head-on rounds get a small glint, not a fake offset.
        float footprint=clamp(viewport.w/800.,.88,1.55);
        #ifdef PLAYER_TRACER
          // Narrow, antialiased core with a faint halo. Suppress the stationary
          // glint when a distant outgoing shot projects to less than a pixel.
          float sigma=max(.43,footprint*(.34+.15*tip)+radius*.075);
          float energy=smoothstep(0.,.24,t)*(.64+.52*t);
          float coverage=1.-.96*focus;
          float halo=.22;
        #else
          float sigma=footprint*(.52+.24*tip+.33*focus)+radius*(.17+.17*tip);
          float energy=smoothstep(.0,.32,t)*(.34+.66*sqrt(max(t,0.)));
          float coverage=(1.-.33*smoothstep(20.,80.,eye))*smoothstep(.12,.6,eye);
          float halo=.40;
        #endif
        #ifdef PLAYER_TRACER
          if(electric>0.){
            // The swept mesh is still the real, depth-tested shot segment.
            // Pin both ends and keep the straight white filament under the arc.
            float len=sqrt(len2);
            float lateral=dot(pixel,vec2(-axis.y,axis.x))/max(len,.001);
            float u=s*len/footprint;
            float window=smoothstep(0.,8.,min(s,1.-s)*len);
            float arc=window*(3.15*fork(u/13.)+1.38*fork(u/4.7)) * min(1.22,footprint);
            float d=abs(lateral-arc);
            float gate=smoothstep(0.,.18,s)*smoothstep(0.,.035,1.001-s);
            float twig=abs(lateral-arc-4.3*window*fract(u/32.));
            float bolt=exp(-d*d/(.64*footprint))+.37*exp(-twig*twig/.43)*gate;
            float sheath=exp(-.15*d*d)+.29*exp(-.26*d2);
            float filament=exp(-.9*d2);
            float alpha=(bolt+.54*sheath+.37*filament)*(.64+.45*t)*coverage*intensity;
            if(len2<.0001||dot(pixel,axis)<0.||dot(pixel,axis)>len2||alpha<.006)discard;
            gl_FragColor=vec4(mix(vec3(.002,.064,1.),vec3(.29,.77,1.),min(1.,bolt*.91+filament*.28)),min(alpha,.995));
            #include <colorspace_fragment>
            return;
          }
        #endif
        float core=exp(-.5*d2/(sigma*sigma));
        float falloff=sigma*2.45;
        float fringe=exp(-.5*d2/(falloff*falloff));
        float alpha=(core+halo*fringe)*energy*coverage*intensity;
        if(alpha<.004)discard;
        // Warm amber stays distinguishable on backlit skies and wet decks.
        vec3 copper=mix(vec3(.83,.16,.018),vec3(1.,.33,.038),tip);
        vec3 colour=mix(copper,vec3(1.,.93,.72),core*(.38+.62*tip));
        gl_FragColor=vec4(colour,min(.985,alpha));
        #include <colorspace_fragment>
      }`,
  });
}

export function bindTracer(renderer,camera,tracer,material) {
  const uniforms=material.uniforms;
  renderer.getCurrentViewport(uniforms.viewport.value);
  uniforms.nearPlane.value=camera.near;
  uniforms.electric.value=tracer.electric||0;
  uniforms.intensity.value=tracer.opacity;
  uniforms.phase.value.set(tracer.tailPhase,tracer.headPhase);
  material.uniformsNeedUpdate=true;
}
