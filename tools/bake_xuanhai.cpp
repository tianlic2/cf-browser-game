// Offline visibility for the Xuanhai interior. Input is the actual kit geometry,
// in chamber coordinates. Directional visibility is independent of lamp colour,
// material response, the player's eye position and the ship's external light.
#include <algorithm>
#include <array>
#include <atomic>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <thread>
#include <vector>
using namespace std;
struct V {
  float x,y,z;
  float at(int i) const {return i==0?x:i==1?y:z;}
  V operator+(V b)const{return {x+b.x,y+b.y,z+b.z};}
  V operator-(V b)const{return {x-b.x,y-b.y,z-b.z};}
  V operator*(float f)const{return {x*f,y*f,z*f};}
  float dot(V b)const{return x*b.x+y*b.y+z*b.z;}
  V cross(V b)const{return {y*b.z-z*b.y,z*b.x-x*b.z,x*b.y-y*b.x};}
  V unit()const{return *this*(1.f/sqrtf(max(1e-15f,dot(*this))));}
  V inverse()const{return {1/(x+1e-15f),1/(y+1e-15f),1/(z+1e-15f)};}
};
V lower(V a,V b){return {min(a.x,b.x),min(a.y,b.y),min(a.z,b.z)};}
V upper(V a,V b){return {max(a.x,b.x),max(a.y,b.y),max(a.z,b.z)};}
struct Tri{V a,e,f,c;};
vector<Tri> tris;
struct Vertex{V p,n; float kind;};
vector<Vertex> samples;
struct Node{
  V lo={1e6,1e6,1e6},hi={-1e6,-1e6,-1e6};
  int begin,end,left=0,right=0,axis=0;
};
vector<Node> tree;
int split(int i,int j){
  Node b;
  b.begin=i;b.end=j;
  V lo=b.lo,hi=b.hi;
  for(int k=i;k<j;k++){
    auto t=tris[k];
    b.lo=lower(b.lo,t.a+lower({0,0,0},lower(t.e,t.f)));
    b.hi=upper(b.hi,t.a+upper({0,0,0},upper(t.e,t.f)));
    lo=lower(lo,t.c);hi=upper(hi,t.c);
  }
  int id=tree.size();
  tree.push_back(b);
  if(j-i>6){
    V d=hi-lo;
    int a=d.x>d.y&&d.x>d.z?0:d.y>d.z?1:2;
    int m=(i+j)/2;
    nth_element(tris.begin()+i,tris.begin()+m,tris.begin()+j,[=](const Tri& p,const Tri& q){return p.c.at(a)<q.c.at(a);});
    b.left=split(i,m);b.right=split(m,j);b.axis=a;
    tree[id]=b;
  }
  return id;
}
float cast(V p,V d,float limit,bool nearest=false){
  V inv=d.inverse(); int stack[64],top=1;stack[0]=0;
  while(top){
    const Node& b=tree[stack[--top]];
    float near=0,far=limit;
    for(int a=0;a<3;a++){
      float u=(b.lo.at(a)-p.at(a))*inv.at(a),v=(b.hi.at(a)-p.at(a))*inv.at(a);
      near=max(near,min(u,v));far=min(far,max(u,v));
    }
    if(far<near)continue;
    if(b.left){
      bool rev=d.at(b.axis)<0;
      stack[top++]=rev?b.left:b.right;stack[top++]=rev?b.right:b.left;
      continue;
    }
    for(int i=b.begin;i<b.end;i++){
      const Tri& t=tris[i];
      V s=d.cross(t.f),rel=p-t.a;
      float det=t.e.dot(s); if(fabsf(det)<1.e-10f)continue;
      float u=rel.dot(s)/det;if(u<0||u>1)continue;
      V a=rel.cross(t.e);
      float v=a.dot(d)/det;if(v<0||v+u>1)continue;
      float z=t.f.dot(a)/det;
      if(z>.0015f&&z<limit){limit=z;if(!nearest)return z;}
    }
  }
  return limit;
}
constexpr float tau=6.28318530718f;
float fract(float x){return x-floorf(x);}
unsigned hashInt(unsigned x){
  x^=x>>16;x*=0x7feb352dU;x^=x>>15;x*=0x846ca68bU;x^=x>>16;
  return x;
}
struct Pixel { unsigned char ambient,portal,sun; };
unsigned char encode(float v){return (unsigned char)roundf(255*clamp(v,.0f,1.f));}
constexpr int width=1536,base=2496;
int quality=1;
// Three independent transport terms. Short cosine rays measure contact occlusion.
// Wider rays sample the actual aperture, including the glass roof's ribs and
// mullions. The last channel is visibility across a small finite sun disc.
Pixel trace(V p,V n,int index,bool plane,bool suite){
  int count=quality*(plane?16:12);
  float occ=0,vis=0,sun=0;
  float phase=float(hashInt(index)&65535)/65536.f;
  V t=abs(n.y)>.98f?V{1,0,0}:n.cross({0,1,0}).unit(),b=n.cross(t);
  V origin=p+n*.003f;
  for(int i=0;i<count;i++){
    float h=(i+.5f)/count,r=sqrtf(h),a=tau*(.61803398875f*i+phase);
    V u=t*cosf(a)+b*sinf(a);
    V d=u*r+n*sqrtf(1-h);
    float dist=cast(origin,d,1.6,true);
    occ+=1.f-expf(-dist*3.4f);
  }
  // The theatre borrows daylight from its tall side windows. The library
  // and east stair are internal rooms; they receive only practical lights.
  const bool theatre=p.z>=12.12f;
  if(!theatre&&!suite&&(p.x< -12.1||p.x>12.1))return {encode(occ/count),0,0};
  count=quality*(plane?12:6);
  for(int i=0;i<count;i++){
    float u=(i+.5f)/count,v=fract(phase+.61803398875f*i);
    float rad=sqrtf(u)*6.15f;
    V target=theatre?V{p.x<0?-21.77f:21.77f,.32f+8.19f*v,12.5f+u*15.1f}:suite?V{22.269f,.28f+v*3.5f,(u-.5f)*14.5f}:
        V{rad*cosf(tau*v),11.28f,rad*sinf(tau*v)};
    V l=target-origin;
    if(l.dot(n)>0&&cast(origin,l,1.f)>=1.f)vis+=1;
  }
  vis/=count;
  count=quality*(plane?5:2);
  for(int i=0;i<count;i++){
    float a=tau*(i*.61803398875f+phase),r=sqrtf((i+.5f)/count)*(suite?.0085f:.006f);
    V l=(suite||theatre)?V{1,.368f+cosf(a)*r,.412f+sinf(a)*r}:V{-.345f+cosf(a)*r,1,.197f+sinf(a)*r};
    float dist=theatre?21.78f-origin.x:suite?22.272f-origin.x:11.34f-origin.y;
    V hit=origin+l*dist;
    if(dist>0&&l.dot(n)>0&&(theatre?(hit.y<8.73f&&hit.z<27.7f):suite?(hit.y<3.92f&&abs(hit.z)<7.76f):hit.x*hit.x+hit.z*hit.z<40.6f)
       &&cast(origin,l,dist)>=dist)sun++;
  }
  return {encode(occ/(quality*(plane?16:12))),encode(vis),encode(sun/count)};
}

template<class F>void parallel(int count,F work){
  atomic<int> next(0);
  vector<thread> pool;
  for(unsigned i=0;i<min(8u,max(1u,thread::hardware_concurrency()));i++)pool.emplace_back([&](){
    while(true){int x=next.fetch_add(1);if(x>=count)break;work(x);}
  });
  for(auto& t:pool)t.join();
}
int main(int argc,char** argv){
  if(argc!=4)return 1;
  quality=max(1,atoi(argv[3]));
  FILE* f=fopen(argv[1],"rb");if(!f)return 2;
  unsigned sizes[3];
  while(fread(sizes,4,3,f)==3){
    unsigned nv=sizes[0],ni=sizes[1];
    vector<Vertex> verts(nv);
    vector<unsigned> indices(ni);
    if(fread(verts.data(),sizeof(Vertex),nv,f)!=nv||fread(indices.data(),4,ni,f)!=ni)return 3;
    if(sizes[2])samples.insert(samples.end(),verts.begin(),verts.end());
    for(unsigned i=0;i<ni;i+=3){
      const auto& p=verts[indices[i]];
      const V a=p.p,b=verts[indices[i+1]].p,c=verts[indices[i+2]].p;
      // Transparent panes and the apertures transmit light. Skip structural
      // backing behind the display glass and surfaces coincident with the floor.
      if(p.kind>=7.9f||min({a.x,b.x,c.x})>22.274f||max({a.y,b.y,c.y})<.031f)continue;
      tris.push_back({a,b-a,c-a,(a+b+c)*(1.f/3.f)});
    }
  }
  fclose(f);
  if(tris.empty())return 4;
  split(0,tris.size());
  int height=base+(samples.size()+width-1)/width;
  vector<Pixel> pixels(width*height,Pixel{255,0,0});
  fprintf(stderr,"%zu triangles, %zu vertices, %dx%d atlas\n",tris.size(),samples.size(),width,height);
  auto sheet=[&](int x,int y,int w,int h,V corner,float sx,float sz,bool suite){
    parallel(h,[&](int j){
      for(int i=0;i<w;i++){
        int id=(y+j)*width+x+i;
        V p=corner+V{sx*(i+.5f)/w,0,sz*(j+.5f)/h};
        if(p.y>4.f&&fabsf(p.x)<7.7f&&fabsf(p.z)<8.65f)continue;
        if(p.z>16.05f&&p.y>4.f&&fabsf(p.x)<17.25f)continue;
        pixels[id]=trace(p,{0,1,0},id,true,suite);
      }
    });
    // Denoise only within a chart. Keep the direct key crisp at mullions.
    vector<Pixel> copy=pixels;
    parallel(h,[&](int j){
      for(int i=0;i<w;i++){
        int id=(y+j)*width+x+i;
        float a=0,b=0,c=0,wa=0,wb=0,wc=0;
        for(int u=-3;u<=3;u++)for(int v=-3;v<=3;v++){
          int at=(y+clamp(j+u,0,h-1))*width+x+clamp(i+v,0,w-1);
          int dist=u*u+v*v;
          float k=expf(-dist*.24f);
          float w0=k*expf(-abs(int(copy[at].ambient)-int(copy[id].ambient))*.012f);
          a+=w0*copy[at].ambient;wa+=w0;b+=k*copy[at].portal;wb+=k;
          c+=k*k*k*copy[at].sun;wc+=k*k*k;
        }
        pixels[id]={encode(a/(255*wa)),encode(b/(255*wb)),encode(c/(255*wc))};
      }
    });
    fprintf(stderr,"finished chart at %d,%d\n",x,y);
  };
  sheet(0,0,1024,1024,{-12,.029,-12},24,24,false);
  sheet(1024,0,512,800,{12,.029,-8},10.4f,16,true);
  sheet(1024,800,512,512,{-12,4.519,-12},24,24,false);
  sheet(0,1344,1024,444,{-22,.034f,12},44,19,false);
  sheet(0,1788,768,332,{-22,4.529f,12},44,19,false);
  for(int floor=0;floor<2;floor++)
    sheet(1024+floor*256,1344,256,614,{-22,4.5f*floor+.034f,-12},10,24,false);
  sheet(768,1960,512,512,{-12,7.98f,-12},24,24,false);
  // Store a directional depth chart for the suite in the unused band below
  // the atrium floor. 16 bits keep the shadow attached to folds and bevels.
  parallel(320,[&](int j){
    for(int i=0;i<1024;i++){
      V p{22.272f,(j+.5f)/80,(i+.5f)/64-8};
      float depth=cast(p,{-1,-.368f,-.412f},12,true);
      unsigned q=lroundf(depth/12*65535);
      pixels[(1024+j)*width+i]={(unsigned char)(q>>8),(unsigned char)q,0};
    }
  });
  parallel(int((samples.size()+127)/128),[&](int block){
    for(int i=block*128;i<min<int>(block*128+128,samples.size());i++){
      auto v=samples[i];
      if(v.kind>=7.9||v.p.y<.035||v.p.y>10.5)continue;
      pixels[width*base+i]=trace(v.p,v.n.unit(),i,false,v.p.x>12.04f&&v.p.y<4.36f&&fabsf(v.p.z)<8.1f);
    }
  });
  f=fopen(argv[2],"wb");if(!f)return 5;
  fwrite(pixels.data(),sizeof(Pixel),pixels.size(),f);fclose(f);
}
