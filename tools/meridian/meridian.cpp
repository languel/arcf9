// Meridian / one solar day. Fixed spherical camera, 864 frames at 24 fps.
// Dawn over the relay station, hard turquoise noon, twin sunset, phosphor night.
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <algorithm>
#include <vector>
#include <dispatch/dispatch.h>
using namespace std;
typedef float V __attribute__((ext_vector_type(3)));
const float pi=M_PI,tau=2*pi;
float sat(float a){return min(1.f,max(0.f,a));}
float sq(float a){return a*a;}
float fract(float a){return a-floorf(a);}
float sm(float a,float b,float x){x=sat((x-a)/(b-a));return x*x*(3-2*x);}
float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}
V unit(V v){return v/sqrtf(dot(v,v));}
V mix(V a,V b,float x){return a+(b-a)*x;}
V col(int x){return V{float(x>>16),float(x>>8&255),float(x&255)};}
float rand2(int x,int y){unsigned h=unsigned(x)*1597334677u+unsigned(y)*3812015801u;h=(h^(h>>16))*2246822519u;h=(h^(h>>13))*3266489917u;return (h^(h>>16))*2.3283064e-10f;}
float noise(float x,float y){
 int a=floorf(x),b=floorf(y);float u=sm(0,1,x-a),v=sm(0,1,y-b);
 return (1-v)*((1-u)*rand2(a,b)+u*rand2(a+1,b))+v*((1-u)*rand2(a,b+1)+u*rand2(a+1,b+1));
}
float fb(float x,float y){
 float f=0,k=.54;
 for(int i=0;i<6;i++){f+=k*noise(x,y);k*=.49;float q=x;x=1.67*x+1.19*y+13;y=1.67*y-1.19*q;}
 return f;
}
struct Pixel{
 V d,N,base;
 float tone,light,ink,glow;
 int type;
};
int W,H;
vector<Pixel> pixels;
vector<unsigned char> rgb;
V giant=unit(V{.40,.268,1}),axis=unit(V{-.145,1,-.054});
void setup(int idx){
 auto &p=pixels[idx];
 float a=((idx%W+.5f)/W-.5f)*tau,h=(.5f-(idx/W+.5f)/H)*pi;
 float x=sinf(a),z=cosf(a),c=cosf(h);
 V d=p.d={x*c,sinf(h),z*c};
 p.tone=1;p.ink=1;p.N={0,1,0};
 float grain=(rand2(idx%W,idx/W)-.5f)*.07;
 if(h>-.018){
  // Nebular dust and stars, continuous on the sphere.
  float u=d.x*3+d.y*1.6,v=d.z*3-d.y*2;
  p.tone=fb(u,v)*sm(.46,0,fabsf(d.y-.67f*d.x+.3f*d.z-.23f)+.4f*(fb(u*3,v*3)-.5f));
  float sx=a*92,sy=h*92,st=rand2(floorf(sx),floorf(sy));
  float dist=sq(fract(sx)-.5f)+sq(fract(sy)-.5f);
  p.glow=sm(.89,.999,st)*(.008f/(dist+.002f))*sm(1.55,1.2,fabsf(h))*sm(pi,pi-.03f,fabsf(a));
  float t=dot(d,giant),r=.122,delta=t*t-1+r*r;
  float tr=dot(giant,axis)/dot(d,axis);
  V ring=d*tr-giant;float rad=sqrtf(dot(ring,ring))/r;
  if(t>0&&delta>0){
   p.type=1;p.N=(d*(t-sqrtf(delta))-giant)/r;
   float y=dot(p.N,axis);float band=y+.13f*(fb(4*p.N.x+2*p.N.z,y*9)-.5f);
   float b=fb(band*18,2)+.08f*sinf(band*175);
   p.base=mix(col(0xb04c53),col(0xffdb90),sm(.26,.74,b));
   if(y>.32&&y<.45)p.base*=.78;
   p.light=1-sqrtf(delta)/r;
  }
  if(tr>0&&rad>1.19&&rad<2.42&&(delta<0||tr<t-sqrtf(delta))){
   float band=.55+.34*noise(rad*130,5)+.08*sin(rad*420);
   if((rad<1.88||rad>1.98)&&(rad<2.26||rad>2.29)){
    p.type=2;p.base=mix(col(0xee875c),col(0xffedba),sm(1.35,2.3,rad))*band;
    p.light=sm(1.19,1.4,rad);p.N=ring/r;
   }
  }
  V m=unit(V{-.78,.356,1});float mt=dot(d,m);
  if(mt>0&&mt*mt>1-.044*.044){
   p.type=1;p.N=(d*(mt-sqrtf(mt*mt-1+.044f*.044f))-m)/.044f;
   p.base=col(0x8ef5e6)*(.75f+.4f*fb(p.N.x*6,p.N.y*6));p.light=0;
  }
 }
 if(h<0){
  p.type=3;
  float k=-1.55f/d.y,X=d.x*k,Z=d.z*k;
  float n=fb(X*.64,Z*.64),q=fb(X*3,Z*3),s=.84f*X+.55f*Z;
  float wave=s*15+n*17+q*2;
  float sand=sinf(wave)*sm(-.04,-.36,h);
  float grit=noise(X*85,Z*85);
  p.tone=.71+.39*n+.09*q+.055*sand+.095*(grit-.5)+grain;
  p.ink=1-.19*sm(.93,1,-sand)*sm(.3,.58,n)-.27*sm(.74,.82,q);
  p.N=unit(V{.19f*sand,1,.14f*sand});
  p.light=sm(-.35,0,h);
 }
 if(h<.48&&h>-.155){
  // Eroded ridgelines and layered sandstone fluting.
  for(int j=0;j<4;j++){
   float foot=-.009f-.013*j*j+.025f*(fb(x*13+j,z*13)-.5f);
   if(h<foot)continue;
   float b=13*j+21,u=x*(4+j)+b,v=z*(4+j)-b;
   float n=fb(u,v),f=fb(u*4,v*4);
   float high=.024f+.075f*n+.08f*f-.036f*j;
   high+=(.08f+.054f*j)*sm(.49f+j*.036f,.615f+j*.032f,n+.085f*f);
   if(j>0)high-=.139f*sm(.95,.3,fabsf(a));
   if(j==3)high-=.035;
   float rib=fb(u*12+h*2,v*12-h*2);
   high+=.023f*(rib-.5f);
   high-=.084f*sm(.34,0,fabsf(a-.41f))+.068f*sm(.21,0,fabsf(a+.53f));
   if(h>high)continue;
   p.type=4;p.glow=0;p.light=(3-j)*.28f;
   float layer=h*104+3*n+1.8f*f;
   float shelf=fract(layer);
   float slope=.6f*(f-.5f)+1.95f*(rib-.5f)+1.15f*(noise(u*28,v*28)-.5f);
   p.N=unit(V{-x+slope*z,.12f+sm(.82,1,shelf)*.46f,-z-slope*x});
   p.tone=.69+.32*rib+.11*noise(layer*2,b)+grain;
   p.ink=1-.31*sm(.78,1,shelf)-.35*sm(.0026,0,high-h)-.12*sm(.76,.96,sinf(870*a+130*h))*sm(.6,.25,rib);
   if(j==0)p.ink=.94;
  }
  // Relay station on the near shelf. Brass domes, horizontal louvers, lit ports.
  for(int i=0;i<5;i++){
   float dx=a-(-.27f+.116f*i),r=(i==1?.087f:i==2?.054f:.032f);
   float y=h+.057f,ax=fabsf(dx),stem=i==1?.092f:.04f;
   if(y<0)continue;
   if(a>-.32&&a<.22&&y<.008f+.003f*cosf(a*56)){
    p.type=5;p.tone=.5;p.ink=.48;p.glow=0;p.N={0,1,0};
   }
   if(ax>r+.01)continue;
   float cap=stem+sqrtf(max(0.f,r*r-dx*dx))*.77f;
   bool mast=(i==1||i==3)&&ax<.0023&&y<cap+.106f;
   bool dish=i==1&&ax<.043&&y>cap+.053f+dx*.45f+ax*ax*6&&y<cap+.057f+dx*.45f+ax*ax*9;
   if(i==1&&dx<-.025&&dx>-.061&&y<.22+dx*1.1&&fabsf(fract(dx*88)-.5f)<.08)mast=true;
   if(!mast&&!dish&&(ax>r||y>cap))continue;
   p.type=5;p.glow=0;p.light=0;
   p.N=unit(V{dx/r,max(0.f,(y-stem)/r),-sqrtf(max(.01f,1-sq(dx/r)))});
   p.tone=y>stem?1:.79;
   if(y<stem-.022f&&fract(dx*91)<.1)p.tone=.49;
   p.ink=(ax>r-.002||fabsf(y-cap)<.002||mast||dish)?.21:1;
   if(y>stem-.018f&&y<stem+.002f){p.ink=.13;p.glow=fract(dx*95)>.32&&y<stem-.003f&&y>stem-.014f;}
   if(y>stem&&fract(atan2f(dx,-p.N.z*r)*4)<.06)p.ink=.48;
   if(mast&&y>cap+.099f)p.glow=2;
  }
 }
}
V sun,other;
float day,warm,theta;
void paint(int i){
 auto &p=pixels[i];V d=p.d,out;
 float l=dot(p.N,sun),gl=sat(dot(d,sun));
 float twilight=warm*(.4f+.6f*gl);
 V horizon=mix(col(0x574379),col(0xffefb0),day);
 horizon=mix(horizon,col(0xff8b56),twilight);
 if(p.type<3){
  V top=mix(col(0x090c2c),col(0x126295),day);
  V mid=mix(col(0x22204f),col(0x4fcaca),day);
  mid=mix(mid,col(0x925589),twilight*.83f);
  out=mix(horizon,mid,sm(.00,.38,d.y));
  out=mix(out,top,sm(.16,.93,d.y));
  float night=1-day;
  float flick=.78f+.22f*cosf(theta*8+d.x*490+d.y*357);
  out+=night*(col(0x6684ac)*p.tone+col(0xfff7dc)*p.glow*flick);
  float r=2*(1-dot(d,sun)),r2=2*(1-dot(d,other));
  out+=day*(V{130,80,27}*(.014f/(.014f+r)) + V{205,145,65}*(.002f/(.002f+r)));
  out=mix(out,V{255,255,219},sm(.0045,.0040,r));
  out=mix(out,V{255,236,181},sm(.00055,.00038,r2));
  if(p.type==1){
   l=dot(p.N,unit(sun+V{-.55f,.28f,-.65f}));
   V dark=mix(col(0x281743),col(0x5d597b),day);
   float lam=sm(-.12,.12,l)*(.49f+.51f*sat(l));
   out=mix(dark,p.base,lam)+V{74,64,72}*sq(p.light)+V{65,67,60}*sm(.77,1,p.light);
   out=mix(out,horizon,.065f+.08f*day);
  }else if(p.type==2){
   float shade=dot(p.N,sun);
   float k=shade<0?sm(.92,1.1,dot(p.N,p.N)-shade*shade):1;
   out=mix(out,p.base*(.31f+.68f*k),.39f+.60f*p.light);
  }
 }else{
  float lit=.56f*sm(-.05,.07,l)+.44f*sat(l*1.8f);
  V shadow=mix(col(0x201c42),col(0x994a50),day);
  V sand=mix(col(0x484479),col(0xffcc7b),day);
  sand=mix(sand,col(0xff8445),warm*.68);
  if(p.type==3){
   out=mix(shadow,sand,.44+.47*lit)*p.tone*p.ink;
   out=mix(out,horizon,.26*p.light);
  }else{
   if(p.type==5){
    lit=.28+.72*sat(dot(p.N,unit(sun+V{-.34f,.55f,-.86f})));
    out=mix(mix(col(0x19233b),col(0x36445b),day),mix(col(0x8396b0),col(0xfff0c3),day),lit)*p.tone*p.ink;
    out+=V{255,152,50}*(p.glow*(1-.63f*day));
   }else{
    out=mix(shadow,sand,lit)*p.tone*p.ink;
    out=mix(out,horizon,p.light*.79f);
   }
  }
 }
 for(int j=0;j<3;j++)rgb[i*3+j]=(unsigned char)clamp(out[j]+.5f,0.f,255.f);
}
void mote(float a,float h,float size,float b){
 float x=fract(a/tau+.5f)*W,y=(.5f-h/pi)*H;
 int r=ceilf(size*2);
 for(int j=max(0,int(y)-r);j<min(H,int(y)+r+1);j++)
 for(int k=int(x)-r;k<=int(x)+r;k++){
  float w=b*expf(-(sq((k-x)*cosf(h))+sq(j-y))/sq(size));
  auto t=&rgb[3*(j*W+(k+W)%W)];
  for(int l=0;l<3;l++)t[l]=min(255.f,t[l]+w*(l==2?127:226));
 }
}
int main(int argc,char**argv){
 W=atoi(argv[1]);H=W/2;int count=W*H;
 pixels.resize(count);rgb.resize(count*3);
 dispatch_apply(H,dispatch_get_global_queue(0,0),^(size_t y){
  for(int i=y*W;i<(y+1)*W;i++)setup(i);
 });
 for(int f=atoi(argv[2]);f<atoi(argv[3]);f+=atoi(argv[4])){
  theta=tau*(f%864)/864+.49f;
  float s=sinf(theta),a=-.61f*cosf(theta),h=.294f*s;
  day=sm(-.39,.65,s);warm=sm(.93,.22,fabsf(s));
  sun={sinf(a)*cosf(h),sinf(h),cosf(a)*cosf(h)};
  other=unit(sun+V{-.085f,.055f,0});
  dispatch_apply(H,dispatch_get_global_queue(0,0),^(size_t y){
   for(int i=y*W;i<(y+1)*W;i++)paint(i);
  });
  for(int i=0;i<1600;i++){
   float seed=tau*rand2(i,13),h=.07f+1.32f*sq(rand2(i,9))+.047f*sinf(theta*3+seed);
   float a=seed+theta+.1f*cosf(2*theta+i);
   mote(a,h,W*.00044f*(.4f+rand2(i,3)),(.35+.24*cosf(i+4*theta))*(1-.48*day));
  }
  fwrite(rgb.data(),1,rgb.size(),stdout);
  if(f%48==0)fprintf(stderr,"%d\n",f);
 }
}
