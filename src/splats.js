import * as T from 'three'
// Standard degree-zero colour, log scales, logits and wxyz rotations.
export function splats(buffer){
 const head=new TextDecoder().decode(new Uint8Array(buffer,0,Math.min(16384,buffer.byteLength))).split(/end_header\r?\n/)[0]
 const n=Number(head.match(/element vertex (\d+)/)?.[1])
 const props=[...head.split('element vertex').pop().split(/\nelement /)[0].matchAll(/property (\w+) (\w+)/g)]
 const offset=head.length+(head.includes('\r')?12:11)
 if(!head.includes('binary_little_endian')||!n||n>500000||props.some(p=>p[1]!=='float')||offset+n*props.length*4>buffer.byteLength)throw Error('Use a binary float Gaussian PLY up to 500k splats')
 const data=new DataView(buffer),names=props.map(p=>p[2])
 const cols='x y z f_dc_0 f_dc_1 f_dc_2 opacity scale_0 scale_1 scale_2 rot_0 rot_1 rot_2 rot_3'.split(' ').map(k=>names.indexOf(k))
 if(cols.includes(-1))throw Error('Missing Gaussian properties')
 const g=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(6,6))
 g.instanceCount=n
 const packed=new Float32Array(n*16),sorted=new T.InstancedInterleavedBuffer(new Float32Array(n*16),16)
 const box=new T.Box3(),pt=new T.Vector3(),q=new T.Quaternion(),axis=new T.Vector3()
 for(let i=0;i<n;i++){
  const v=cols.map(j=>data.getFloat32(offset+(i*props.length+j)*4,true)),k=i*16
  if(!v.every(Number.isFinite))throw Error('Invalid Gaussian data')
  pt.fromArray(v).toArray(packed,k);box.expandByPoint(pt)
  q.set(v[11],v[12],v[13],v[10]).normalize()
  for(let j=0;j<3;j++){
   axis.set(0,0,0).setComponent(j,Math.exp(v[7+j])).applyQuaternion(q).toArray(packed,k+3+j*3)
   packed[k+12+j]=new T.Color().setScalar(Math.max(0,.5+.282095*v[3+j])).convertSRGBToLinear().r
  }
  packed[k+15]=1/(1+Math.exp(-v[6]))
 }
 ;['mu','ax','ay','az','rgba'].forEach((a,i)=>g.setAttribute(a,new T.InterleavedBufferAttribute(sorted,i===4?4:3,i*3)))
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,vertexShader:`
 attribute vec3 mu,ax,ay,az; attribute vec4 rgba;
 varying vec2 xy; varying vec4 col;
 vec2 tangent(vec3 v,vec3 c){
   vec3 b=mat3(modelViewMatrix)*v;
   return isOrthographic ? b.xy : b.xy-c.xy*b.z/c.z;
 }
 void main(){
   vec3 c=(modelViewMatrix*vec4(mu,1.)).xyz;
   xy=position.xy; col=rgba;
   if(c.z>=-.02){gl_Position=vec4(2.,2.,2.,1.);return;}
   vec2 u=tangent(ax,c),v=tangent(ay,c),w=tangent(az,c);
   vec3 x=vec3(u.x,v.x,w.x),y=vec3(u.y,v.y,w.y);
   float blur=isOrthographic ? .000003 : c.z*c.z*.0000008;
   float a=dot(x,x),b=dot(x,y),d=dot(y,y);
   float l=sqrt(a+blur),h=b/l,m=sqrt(max(blur,d+blur-h*h));
   col.a*=sqrt(max(0.,a*d-b*b))/(l*m);
   c.xy+=mat2(l,h,0.,m)*xy;
   gl_Position=projectionMatrix*vec4(c,1.);
 }`,fragmentShader:`
 varying vec2 xy; varying vec4 col;
 void main(){
  float alpha=col.a*exp(-.5*dot(xy,xy));
  if(alpha<.003)discard;
  gl_FragColor=vec4(col.rgb,alpha);
 }`})
 const mesh=new T.Mesh(g,mat);mesh.frustumCulled=false
 const order=Uint32Array.from({length:n},(_,i)=>i),dist=new Float32Array(n),prev=new T.Vector3(Infinity,0,0)
 mesh.sortFrom=eye=>{
  const p=mesh.worldToLocal(eye.clone())
  if(prev.distanceToSquared(p)<1e-10)return
  prev.copy(p)
  for(let i=0;i<n;i++)dist[i]=pt.fromArray(packed,i*16).distanceToSquared(p)
  order.sort((a,b)=>dist[b]-dist[a])
  order.forEach((id,i)=>sorted.array.set(packed.subarray(id*16,id*16+16),i*16))
  sorted.needsUpdate=true
 }
 const group=new T.Group(),s=2/Math.max(...box.getSize(pt).toArray())
 mesh.scale.setScalar(s);mesh.position.copy(box.getCenter(pt)).multiplyScalar(-s);mesh.position.y+=1.48
 mesh.rotation.z=Math.PI;mesh.position.y=2.96-mesh.position.y;mesh.position.x*=-1;group.add(mesh);return group
}
