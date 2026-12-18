import {cast,ensemble,maxTrail} from '../src/dance/ensemble.js'
import assert from 'node:assert/strict'
const W=8.129,D=6.713,H=2.63,stage=ensemble(W,D,H)
const {geometry}=stage.scene.children[0],points=geometry.attributes.position
let lowest=Infinity,highest=0,margin=Infinity,poses=0
for(let n=2;n<=4;n++)for(let seed=1;seed<=8;seed++){
 const actors=cast(W,D,H,n,seed)
 stage.render(actors,0,maxTrail)
 assert(geometry.drawRange.count<=points.count)
 for(let t=-1;t<100;t+=.53)for(const a of actors){
  stage.render([a],t, t<1?maxTrail:0)
  assert(geometry.drawRange.count>0)
  for(let i=0;i<geometry.drawRange.count;i++){
   const x=points.getX(i)-a.x,y=points.getY(i)-a.y
   lowest=Math.min(lowest,y);highest=Math.max(highest,y)
   margin=Math.min(margin,a.slot/2-Math.abs(x))
  }
  poses++
 }
}
console.log({lowest,highest,margin,poses})
assert(lowest>.012&&highest<H-.012&&margin>.012)

// The history cache must reproduce the same strokes after wrapping or seeking.
const actors=cast(W,D,H,4,42)
function capture(t,seconds){
 stage.render(actors,t,seconds)
 assert(geometry.drawRange.count<=points.count)
 return points.array.slice(0,geometry.drawRange.count*3)
}
const full=capture(1.23,maxTrail)
assert(full.length>capture(1.23,5).length)
capture(33,maxTrail)
assert.deepEqual(capture(1.23,maxTrail),full)
