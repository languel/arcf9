import {cast,ensemble} from './ensemble.js'
import {Matrix4} from 'three'
import assert from 'node:assert/strict'
const W=8.129,D=6.713,H=2.63,stage=ensemble(W,D,H),mesh=stage.scene.children[0],m=new Matrix4()
let lowest=Infinity,highest=0,margin=Infinity,poses=0
for(let n=2;n<=4;n++)for(let seed=1;seed<=8;seed++){
 const actors=cast(W,D,H,n,seed)
 for(let t=-1;t<100;t+=.23){
  stage.render(actors,t,0)
  assert.equal(mesh.count,actors.length*17)
  for(let i=0;i<mesh.count;i++){
   const a=actors[Math.floor(i/17)]
   mesh.getMatrixAt(i,m)
   const b=m.elements,x=b[12]-a.x,y=b[13]-a.y
   const rx=Math.hypot(b[0],b[4],b[8]),ry=Math.hypot(b[1],b[5],b[9])
   lowest=Math.min(lowest,y-ry);highest=Math.max(highest,y+ry)
   margin=Math.min(margin,a.slot/2-Math.abs(x)-rx)
  }
  poses+=actors.length
 }
}
console.log({lowest,highest,margin,poses})
assert(lowest>.012&&highest<H-.012&&margin>.012)
