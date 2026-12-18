// Perspective navigation adapted from Threeditor editor/js/FlyControls.js.
import {Euler,Vector3,MathUtils} from 'three'
export function installFly({camera,controls,viewport,button,status,canStart,accept,refresh}){
 const angles=new Euler(0,0,0,'YXZ'),axis=new Vector3(),held=new Set()
 let start=null,speed=4,locked=false
 function notice(){
  status.textContent='Fly · '+Number(speed.toFixed(2))+' m/s'+(locked?'':' · pointer unlocked')+
   '  ·  WASD move, Q down, E up, Shift faster, wheel speed. Enter or click to keep, Esc to cancel.'
 }
 function enter(){
  if(start||!canStart())return
  start={position:camera.position.clone(),rotation:camera.quaternion.clone(),target:controls.target.clone()}
  angles.setFromQuaternion(camera.quaternion,'YXZ')
  controls.enabled=false
  button.classList.add('on');button.setAttribute('aria-pressed','true')
  status.hidden=false;notice()
  try{viewport.requestPointerLock?.()?.catch(()=>{if(start)notice()})}catch{notice()}
 }
 function finish(keep){
  if(!start)return
  if(keep){
   controls.target.copy(camera.position).addScaledVector(camera.getWorldDirection(axis),4)
   accept()
  }else{
   camera.position.copy(start.position);camera.quaternion.copy(start.rotation)
   controls.target.copy(start.target)
  }
  start=null;locked=false;held.clear()
  button.classList.remove('on');button.setAttribute('aria-pressed','false')
  status.hidden=true
  if(document.pointerLockElement===viewport)document.exitPointerLock()
  controls.enabled=true
  camera.updateMatrixWorld();refresh()
 }
 button.onclick=enter
 window.addEventListener('keydown',e=>{
  if(!start){
   if(e.code!=='Backquote'||e.ctrlKey||e.altKey||e.metaKey||e.repeat||e.isComposing||
      e.target.closest?.('input,select,textarea,[contenteditable]')||!canStart())return
   e.preventDefault();e.stopImmediatePropagation();enter();return
  }
  if(e.metaKey||e.ctrlKey||e.altKey)return
  e.preventDefault();e.stopImmediatePropagation()
  if(e.code==='Escape')finish(false)
  else if(e.code==='Enter'||e.code==='NumpadEnter')finish(true)
  else held.add(e.code)
 },true)
 window.addEventListener('keyup',e=>held.delete(e.code),true)
 window.addEventListener('blur',()=>finish(false))
 document.addEventListener('pointerlockchange',()=>{
  if(document.pointerLockElement===viewport){
   if(!start){document.exitPointerLock();return}
   locked=true;notice()
  }else if(locked)finish(false)
 })
 document.addEventListener('mousemove',e=>{
  if(!start)return
  angles.y-=e.movementX*.002
  angles.x=MathUtils.clamp(angles.x-e.movementY*.002,-Math.PI/2+.01,Math.PI/2-.01)
  camera.quaternion.setFromEuler(angles);refresh()
 })
 document.addEventListener('wheel',e=>{
  if(!start)return
  e.preventDefault();e.stopImmediatePropagation()
  speed=MathUtils.clamp(speed*Math.exp(-e.deltaY*.001),.05,100);notice()
 },{capture:true,passive:false})
 document.addEventListener('pointerdown',e=>{
  if(!start||e.button!==0)return
  if(!locked&&!viewport.contains(e.target)){finish(true);return}
  e.preventDefault();e.stopImmediatePropagation();finish(true)
 },true)
 return function step(dt){
  if(!start)return
  const forward=held.has('KeyW')-held.has('KeyS'),side=held.has('KeyD')-held.has('KeyA'),up=held.has('KeyE')-held.has('KeyQ')
  if(!forward&&!side&&!up)return
  const distance=Math.min(dt,.05)*speed*(held.has('ShiftLeft')||held.has('ShiftRight')?3:1)
  camera.translateZ(-distance*forward);camera.translateX(distance*side);camera.position.y+=distance*up
  refresh()
 }
}
