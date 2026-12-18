import * as T from 'three'
import stock from './steps.json' with {type:'json'}
import {improvise,sampleBeat,ease} from './score.js'
const V=T.Vector3, up=new V(0,1,0)
const clips=Object.values(stock),colors=[0x65ffdf,0xff895c,0xa99aff,0xf8d575,0x49caff]
const mod=(a,n)=>((a%n)+n)%n
function frame(index,time){
 const clip=clips[index],f=mod(time*30,clip.length),i=Math.floor(f)
 return clip[i].map((v,k)=>T.MathUtils.lerp(v,clip[(i+1)%clip.length][k],f-i))
}
// Stationary slots, one set of independent phrases per performer.
export function cast(width,depth,height,count,seed){
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const dancers=[],palette=Math.floor(random()*colors.length)
 for(let wall=0;wall<4;wall++){
  const length=wall%2?depth:width,n=wall%2?Math.max(1,count-1):count
  for(let i=0;i<n;i++){
   const beats=improvise(Math.floor(random()*4294967296),14)
   let duration=0
   for(const b of beats){
    b.start=duration;duration+=b.duration
    b.clip=[0,0,1,2,4,0,3][Math.floor(random()*7)]
   }
   const slot=length/n
   dancers.push({beats,duration,slot,x:(wall%2?width:0)+(i+.5)*slot,y:wall>=2?height:0,
    offset:random()*duration,speed:.87+.28*random(),size:Math.min(slot/2.16,1.04+random()*.19),
    side:random()>.5?1:-1,color:colors[(i+wall+palette)%colors.length],shape:.86+.29*random()})
  }
 }
 return dancers
}
export function pose(actor,t){
 const time=mod(actor.offset+t*actor.speed,actor.duration)
 const beats=actor.beats,i=beats.findLastIndex(b=>time>=b.start),b=beats[i],dt=time-b.start
 const prev=beats[mod(i-1,beats.length)],w=ease(dt/.72)
 const cycle=t*actor.speed*.8,from=frame(prev.clip,cycle),to=frame(b.clip,cycle)
 const p=Array.from({length:18},(_,j)=>new V().fromArray(from,j*3).lerp(new V().fromArray(to,j*3),w))
 const score=sampleBeat(b,dt),a=actor.side*(.5*Math.sin(cycle*1.42)+.26*Math.sin(cycle*.81))
 // The score drives the wrists. Solve two equal arm segments in a bent plane.
 for(const j of [4,7]){
  const hand=new V(...(j===4?score.left:score.right)).sub(new V(...score.root))
  hand.y+=p[1].y-1.28
  const shoulder=p[j],elbow=p[j+1],wrist=p[j+2]
  wrist.lerp(hand,.87)
  const axis=wrist.clone().sub(shoulder),len=T.MathUtils.clamp(axis.length(),.09,.553)
  axis.normalize()
  const bend=new V(j===4?.56:-.56,-1,-.42)
  bend.addScaledVector(axis,-axis.dot(bend)).normalize()
  wrist.copy(shoulder).addScaledVector(axis,len)
  elbow.lerpVectors(shoulder,wrist,.5).addScaledVector(bend,Math.sqrt(.28**2-len**2/4))
 }
 // Let the shoulders yield into the reach about the pelvis.
 const lean=new T.Euler(.48*score.body[0],.55*score.body[1],.66*score.body[2])
 for(let i=1;i<10;i++)p[i].sub(p[0]).applyEuler(lean).add(p[0])
 for(const v of p)v.applyAxisAngle(up,a)
 // Measure the entire pose before placing it. Keep all echo instances inside the same slot.
 // Vertical radius of the rotated foot and shin ellipsoids, in local metres.
 function bottom(i,r,end){
  const v=p[i+1].clone().sub(p[i]),h=v.length()/2+end,k=v.normalize().y
  return (p[i].y+p[i+1].y)/2-Math.hypot(k*h,r*actor.shape*Math.sqrt(Math.max(0,1-k*k)))
 }
 const low=Math.min(bottom(11,.057,.038),bottom(12,.041,.034),bottom(15,.057,.038),bottom(16,.041,.034))
 const top=Math.max(...p.map(v=>v.y))+.24
 const radius=Math.max(...p.map(v=>Math.abs(v.x)))+.22
 const s=Math.min(actor.size,(actor.slot/2-.08)/radius,2.46/(top-low+.06))
 const dx=(actor.slot/2-radius*s-.06)*.81*Math.sin(cycle*.95+actor.offset)
 for(const v of p)v.set(actor.x+dx+v.x*s,actor.y+.022+(v.y-low)*s,v.z*s)
 return {p,s}
}
export function ensemble(width,depth,height){
 const scene=new T.Scene(),camera=new T.OrthographicCamera(0,width+depth,2*height,0,.1,40)
 camera.position.z=10
 const geometry=new T.SphereGeometry(1,12,9)
 const material=new T.ShaderMaterial({
 vertexShader:`varying vec3 tone; varying vec3 N;
 void main(){
  mat3 m=mat3(instanceMatrix);
  N=normalize(transpose(inverse(m))*normal);
  tone=instanceColor;
  gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
 }`,fragmentShader:`varying vec3 tone; varying vec3 N;
 void main(){
  vec3 n=normalize(N);
  float rim=pow(1.-abs(n.z),2.);
  float key=max(0.,dot(n,normalize(vec3(-.5,.8,.6))));
  vec3 lit=tone*(.21+.87*key+1.45*rim);
  lit+=vec3(.4)*max(max(tone.r,tone.g),tone.b)*pow(key,9.);
  gl_FragColor=vec4(lit,1.);
 }`})
 const mesh=new T.InstancedMesh(geometry,material,4096)
 mesh.frustumCulled=false;scene.add(mesh)
 const o=new T.Object3D(),c=new T.Color(),dir=new V()
 function render(actors,time,echoes){
  mesh.count=0
  for(const actor of actors)for(let e=0;e<=echoes;e++){
   const {p,s}=pose(actor,time-e*.145)
   c.set(actor.color).offsetHSL(e*.025,0,0).multiplyScalar(e===0?1:.32*Math.exp(-.46*e))
   const breadth=s*actor.shape
   function part(a,b,r,extra=.022){
    dir.subVectors(b,a)
    o.position.lerpVectors(a,b,.5);o.position.z-=e*2
    o.scale.set(r*breadth,.5*dir.length()+s*extra,r*breadth*.88)
    o.quaternion.setFromUnitVectors(up,dir.normalize());o.updateMatrix()
    mesh.setMatrixAt(mesh.count,o.matrix);mesh.setColorAt(mesh.count++,c)
   }
   const high=(a,y)=>a.clone().addScaledVector(up,y*s)
   part(p[0],p[1],.146,.06);part(p[4],p[7],.095,.026)
   part(p[10],p[14],.113,.036);part(p[1],p[3],.064)
   part(p[3],high(p[3],.11),.095,.068)
   for(const j of [4,7]){
    part(p[j],p[j+1],.056,.038);part(p[j+1],p[j+2],.043,.028)
    part(p[j+2],p[j+2].clone().lerp(p[j+1],-.29),.036,.025)
   }
   for(const j of [10,14]){
    part(p[j],p[j+1],.083,.051);part(p[j+1],p[j+2],.057,.038)
    part(p[j+2],p[j+3],.041,.034)
   }
  }
  mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true
 }
 return {scene,camera,render}
}
