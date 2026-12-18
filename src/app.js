import {installFly} from './fly.js'
import rover from '../assets/demos/mars/Perseverance.glb'
import mars from '../assets/demos/mars/mars.jpg'
import castle from '../assets/demos/zavelstein/Zavelstein.jpg'
import mask from '../assets/demos/nile/547257.ply'
import jar from '../assets/demos/nile/552191.ply'
import falcon from '../assets/demos/nile/547556.ply'
import {splats} from './splats.js'
import rasterShader from './shaders/raster.glsl'
import demo from '../assets/demos/meridian/meridian.mp4'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {EXRExporter} from 'three/addons/exporters/EXRExporter.js'
import atlasBytes from '../assets/room/atlas.png'
import stoneBytes from '../assets/room/stone.jpg'
import twin from '../assets/room/twin.glb'
import {cast,ensemble,maxTrail} from './dance/ensemble.js'
import optics from './shaders/optics.glsl'
import output from './shaders/output.glsl'
import surface from './shaders/surface.glsl'
const $=s=>document.getElementById(s),V=T.Vector3, val=value=>({value})
let alarm
function tell(msg){$('toast').textContent=msg;clearTimeout(alarm);alarm=setTimeout(()=>$('toast').textContent='',4200)}
function selectPanel(id,focus=false){
 for(const tab of $('tabs').children){
  const active=tab.id===id
  tab.setAttribute('aria-selected',String(active))
  tab.tabIndex=active?0:-1
  $(tab.getAttribute('aria-controls')).hidden=!active
  if(active&&focus)tab.focus()
 }
}
for(const tab of $('tabs').children){
 tab.onclick=()=>selectPanel(tab.id)
 tab.onkeydown=e=>{
  const list=[...$('tabs').children],i=list.indexOf(tab)
  const index={ArrowLeft:i-1,ArrowRight:i+1,Home:0,End:list.length-1}[e.key]
  if(index===undefined)return
  e.preventDefault();e.stopPropagation()
  selectPanel(list[(index+list.length)%list.length].id,true)
 }
}
if(innerHeight<660)$('feed').open=false
async function start(){
const renderer=new T.WebGLRenderer({canvas:$('stage'),antialias:true,preserveDrawingBuffer:true})
const monitor=$('monitor').getContext('2d')
const root=(await new GLTFLoader().parseAsync(twin.buffer,'')).scene
const meshes=root.children.filter(o=>o.isMesh&&!o.name.startsWith('Skirting'))
const part=n=>meshes.find(o=>o.name.startsWith(n)),bounds=o=>new T.Box3().setFromObject(o,true)
if(meshes.length!==6)throw Error('Unexpected twin surface layout')
const floor=bounds(part('Floor')),H=bounds(part('Ceiling')).max.y-floor.min.y
const D=floor.max.x-floor.min.x,W=(floor.max.z-floor.min.z)/2
root.rotation.y=Math.PI/2
root.position.set(-(floor.min.z+W),-floor.min.y,floor.min.x)
root.updateMatrixWorld(true)
const lens=root.children.flatMap(x=>x.children).find(o=>o.name.includes('convex'))
const glass=bounds(lens),tip=glass.getCenter(new V());tip.z=glass.min.z
const geom={width:2*W,height:H,depth:D,lensTip:tip.toArray()}
console.log('ARC F9',geom)
$('size').textContent=[W*2,D,H].map(v=>v.toFixed(3)).join(' × ')+' m   /   White twin'
const assembly=lens.parent,body=assembly.getWorldPosition(new V()),body0={bx:+body.x.toFixed(4),bh:+body.y.toFixed(4),bd:+(-body.z).toFixed(4)}
const opticsParts=assembly.children.filter(o=>o.name.startsWith('Lens')).map(o=>[o,o.position.clone()])
function positionRig(p){
 const pos=new V(p.bx,p.bh,-p.bd)
 assembly.position.copy(root.worldToLocal(pos))
 assembly.updateMatrixWorld(true)
 const delta=new V(p.x-tip.x-(p.bx-body.x),p.height-tip.y-(p.bh-body.y),-p.depth-tip.z-(-p.bd-body.z)).applyQuaternion(root.quaternion.clone().invert())
 for(const [o,start] of opticsParts)o.position.copy(start).add(delta)
}
const presets=[{fov:212,diameter:110,pitch:13},{fov:180,diameter:110,pitch:13},{fov:180,diameter:145,pitch:15},{fov:191.9,diameter:104.2,pitch:13}]
const defaults={...body0,...presets[0],yaw:0,roll:0,x:+tip.x.toFixed(4),height:+tip.y.toFixed(4),depth:+(-tip.z).toFixed(4),cx:0,cy:0,law:0,b1:0,b2:0,b3:0}
const settings={...defaults},mount={...defaults},eye={lateral:0,level:1.55,forward:3.15},obj={scale:1,turn:0,distance:5}
const scene=new T.Scene(),actorScene=new T.Scene(),cam=new T.PerspectiveCamera(42,1,.025,150)
actorScene.background=null;scene.add(root,new T.HemisphereLight(0xffffff,0xabb8d9,2.2))
const key=new T.DirectionalLight(0xffffff,2);key.position.set(3,6,-4);scene.add(key)
const controls=new OrbitControls(cam,$('drag'))
let monitorEdges=false,sendEdges=false
let current='orbit',out=false,plain=false,paused=false,architecture=false,art=true,guide=false,led=false,dirty=true,source=0,elapsed=0,last=0,media=null,mixer=null,model=null,url='',movie=null
const room=val(new V(W,H,D)),viewer=val(new V())
const rig=()=>({room,curve:val(new V()),spill:val(true),origin:val(new V()),basis:val(new T.Matrix3()),center:val(new T.Vector2()),diameter:val(0),halfFov:val(0),law:val(0)})
function sync(u,p){
 u.curve.value.set(p.b1,p.b2,p.b3)
 u.origin.value.set(p.x,p.height,-p.depth)
 u.center.value.set(.5+p.cx/100,.5+p.cy/100)
 u.halfFov.value=p.fov*Math.PI/360
 u.diameter.value=p.diameter/100;u.law.value=p.law
 const rad=Math.PI/180
 u.basis.value.setFromMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(-p.pitch*rad,-p.yaw*rad,-p.roll*rad,'YXZ')))
}
const cubeTarget=new T.WebGLCubeRenderTarget(1024,{minFilter:T.LinearFilter}),cube=new T.CubeCamera(.02,100,cubeTarget)
// Store the dark architectural strokes in alpha. Mip levels supply broader halos.
for(const name of ['Door','Side','Front','Rear','Ceiling']){
 const mat=part(name).material,src=mat.map,im=src.image
 const c=document.createElement('canvas');c.width=im.width;c.height=im.height
 const g=c.getContext('2d');g.drawImage(im,0,0)
 const bytes=g.getImageData(0,0,c.width,c.height).data
 const threshold=name==='Ceiling'?214:224
 for(let i=0;i<bytes.length;i+=4)bytes[i+3]=Math.max(0,threshold-bytes[i])*(name==='Ceiling'?6:11)
 const t=new T.DataTexture(new Uint8Array(bytes.buffer),c.width,c.height)
 t.colorSpace=src.colorSpace;t.flipY=false;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.needsUpdate=true
 mat.map=t;src.dispose()
}
const tex=n=>val(part(n).material.map)
async function loadFinish(bytes,type){
 const url=URL.createObjectURL(new Blob([bytes],{type}))
 try{
  const t=await new T.TextureLoader().loadAsync(url)
  t.flipY=false;t.colorSpace=T.SRGBColorSpace;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy())
  return t
 }finally{URL.revokeObjectURL(url)}
}
const [atlas,stone]=await Promise.all([loadFinish(atlasBytes,'image/png'),loadFinish(stoneBytes,'image/jpeg')])
const U={roomFit:val(false),staged:val(false),exhibit:val(0),subject:val(new V()),...rig(),edgeLook:val(1),glowPower:val(.85),sendEdges:val(false),twinStyle:val(0),atlasTex:val(atlas),stoneTex:val(stone),floorTex:tex('Floor'),pinCount:val(0),pins:val(Array.from({length:32},()=>new T.Vector4())),falloff:val(1),targetPin:val(new T.Vector2(-1,-1)),wallMode:val(0),wrapShift:val(0),boxes:val(Array.from({length:4},()=>new T.Vector4())),film0:val(null),film1:val(null),film2:val(null),film3:val(null),pitchGrid:val(new V()),originGrid:val(new V()),pen:val(new T.Vector4()),gridColor:val(0),gridLevel:val(1),resolution:val(new T.Vector2(1920,1080)),samples:val(1),eye:viewer,wallL:tex('Door'),wallR:tex('Side'),wallF:tex('Front'),wallB:tex('Rear'),architecture:val(false),content:val(true),ceilingTex:tex('Ceiling'),sceneCube:val(cubeTarget.texture),xyz:val(false),led:val(false),guides:val(true),clock:val(0),panBasis:val(new T.Matrix3()),isMovie:val(false),flatMedia:val(false),mediaRatio:val(2),pano:val(null),source:val(0)}
const rt=new T.WebGLRenderTarget(1920,1080),rear=new T.WebGLRenderTarget(1536,Math.round(1536*H/(2*W)))
const setupRT=new T.WebGLRenderTarget(1920,1080)
let mt=false,mg=true,mc=true,monitorEdited=false,projectorEdited=false
const M={...U,sendEdges:val(false),monitorEdges:val(false),studioLight:val(true),finishMode:val(0),ambientLevel:val(.2),...rig(),preview:val(1),architecture:val(false),guides:val(true),content:val(true),eye:viewer,feed:val(rt.texture),rear:val(rear.texture),projectedTwin:val(false),plain:val(false),showLED:val(false)}
for(const o of meshes){
 const paint=o.material.map;if(paint)paint.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy())
 o.material=new T.ShaderMaterial({uniforms:{...M,paint:val(paint),hasPaint:val(!!paint),isRear:val(o.name.startsWith('Rear'))},
 vertexShader:'varying vec3 world;varying vec2 tex;void main(){tex=uv;world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}',fragmentShader:optics+output+surface})
}
for(const o of root.children)if(o.name.startsWith('Skirting'))o.visible=false
const quadScene=new T.Scene(),quadCam=new T.OrthographicCamera(-1,1,1,-1,0,1)
const vertexShader='varying vec2 st; void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}'
const project=new T.ShaderMaterial({vertexShader,fragmentShader:optics+output+rasterShader,uniforms:U})
const copy=new T.ShaderMaterial({vertexShader,fragmentShader:'varying vec2 st; uniform sampler2D img;void main(){gl_FragColor=texture2D(img,st);\n#include <colorspace_fragment>\n}',uniforms:{img:val(rt.texture)}})
const quad=new T.Mesh(new T.PlaneGeometry(2,2),project);quad.frustumCulled=false;quadScene.add(quad)
actorScene.add(new T.HemisphereLight(0xfff8ed,0xa0c6f5,2.1),key.clone())
const dance=ensemble(2*W,D,H)
const stageTarget=new T.WebGLRenderTarget(3072,Math.round(3072*2*H/(2*W+D)))
const objectTarget=new T.WebGLRenderTarget(2048,Math.round(2048*H/(2*W)))
const front=new T.OrthographicCamera(-W,W,H,0,.01,100)
front.position.z=20
const music={tempo:1,trail:5}
let scoreTime=0,actors,seed
function remix(number){
 seed=number??Math.floor(Math.random()*10000)
 actors=cast(2*W,D,H,+$('cast').value,seed)
 $('take').textContent='#'+String(seed).padStart(4,'0')
 scoreTime=0;dirty=true
}
$('shuffle').onclick=()=>remix()
$('cast').onchange=()=>remix(seed)
$('safe').onchange=()=>update()
remix()
const moveCamera=installFly({
 camera:cam,controls,viewport:$('drag'),button:$('fly'),status:$('flyStatus'),
 canStart:()=>!editing&&!out&&controls.state===-1,
 accept(){
  current='custom';controls.enablePan=controls.enableZoom=true;controls.rotateSpeed=.64
  for(const id of ['orbit','inside','under','back'])$(id).classList.remove('on')
  $('hint').textContent='Custom view · Drag to orbit · Backtick to fly'
 },
 refresh(){dirty=true;if(pinned)measure()}
})
function setView(id){
 current=id;controls.enabled=true;controls.reset();controls.enablePan=id!=='inside';controls.enableZoom=id!=='inside'
 cam.fov=id==='inside'?77:24
 if(id==='inside'){
  const v=viewer.value;controls.target.copy(v).add(new V(0,0,-.001));cam.position.copy(v)
  controls.rotateSpeed=-.45
 }else{
  controls.rotateSpeed=.64;controls.target.set(0,H/2,-D/2)
  cam.position.copy(controls.target).add(new V(id==='back'?-.53:.61,id==='under'?-.75:.52,id==='back'?-.85:.85).normalize().multiplyScalar(18.5/Math.min(1,cam.aspect/1.57)))
 }
 controls.update();cam.updateProjectionMatrix()
 for(const n of ['orbit','inside','under','back'])$(n).classList.toggle('on',n===id)
 $('hint').textContent=id==='inside'?'Drag to look around · T / G / C projector · Shift for monitor':'Drag to orbit · Scroll to zoom · T / G / C projector · Shift for monitor'
 dirty=true
}
for(const n of ['orbit','inside','under','back'])$(n).onclick=()=>setView(n)
controls.addEventListener('change',()=>dirty=true)
const cinema={azimuth:0,elevation:0}
const sliders=[]
const tips={
 spacing:'Physical spacing in centimeters, shared by the floor, ceiling and walls.',
 nx:'Number of cells across the room width.',ny:'Number of cells between the floor and ceiling.',nz:'Number of cells from the rear to the front wall.',
 weight:'Grid line width in millimeters on each room surface.',dotSize:'Diameter of the dots in millimeters.',
 ox:'Move the grid to the right in centimeters.',oy:'Move the grid up from floor level in centimeters.',oz:'Move the grid forward from the rear wall in centimeters.',
 levelGrid:'Intensity of the grid overlay in linear light.', 
 azimuth:'Move the panorama around the audience without moving the lens. Positive turns the center of the movie to the right.',
 elevation:'Tilt the panorama up or down independently of the projector.',
pitch:'Aim down for positive angles. Negative values tilt the optical axis toward the ceiling.',
yaw:'Aim right for positive angles, measured from the front wall direction.',
roll:'Rotate the raster clockwise around the optical axis.',
fov:'Full angular diameter of the image circle. Above 180° rays can reach behind the lens. The rectangular raster still crops this circle.',
diameter:'Image circle diameter as a percentage of raster height. Reducing it uncrops more of the vertical field but uses fewer pixels.',
x:'Absolute optical center, in meters right of the room midline. Negative moves left.',
height:'Lens height above the floor in meters.',
depth:'Lens distance forward from the rear wall in meters.',
bx:'Absolute housing center right of the room midline. Moving the projector carries the lens with it.',
bh:'Projector center height above the floor. The lens moves with the housing.',
bd:'Projector center distance from the rear wall. The lens moves with the housing.',
cx:'Horizontal offset of the image circle, in percent of frame width. Positive moves right.',
cy:'Vertical offset of the image circle, in percent of frame height. Positive moves up.',
lateral:'Audience eye displacement from the centerline in meters. Positive moves right.',
level:'Audience eye height above the floor in meters.',
forward:'Audience eye distance from the rear wall in meters.',
scale:'Scale the loaded model relative to its initial two-meter fit.',
turn:'Rotate the imported scene about the vertical axis.',
distance:'Distance of the GLB pivot from the rear wall.'
}
const carry={bx:'x',bh:'height',bd:'depth'}
function slider(parent,p,key,label,min,max,step,unit){
 const line=document.createElement('label'),range=document.createElement('input'),num=document.createElement('input'),v=document.createElement('span')
 range.type='range';range.defaultValue=p[key];num.type='number';line.dataset.tip=tips[key];line.dataset.key=key;v.className='value'
 for(const input of [range,num]){input.min=min;input.max=max;input.step=step;input.setAttribute('aria-label',label+' '+key+' '+unit)}
 const caption=document.createElement('span');caption.textContent=label;caption.dataset.reset=key
 v.append(num,unit);line.append(caption,range,v);$(parent).append(line)
 const refresh=()=>{range.value=p[key];num.value=p[key].toFixed(String(step).split('.')[1]?.length||0)}
 sliders.push({refresh,p,key,min,max,range})
 function change(value){
  if(!Number.isFinite(value)){refresh();return}
  value=T.MathUtils.clamp(step===1?Math.round(value):value,min,max)
  if(carry[key]){
   const link=sliders.find(s=>s.key===carry[key])
   let delta=T.MathUtils.clamp(value-p[key],link.min-p[link.key],link.max-p[link.key])
   p[link.key]=+(p[link.key]+delta).toFixed(4);value=p[key]+delta
  }
  p[key]=+value.toFixed(4);update();if(p===eye&&current==='inside')setView('inside')
 }
 range.oninput=()=>change(range.valueAsNumber)
 num.onchange=()=>change(num.valueAsNumber)
 num.onkeydown=e=>{if(e.key==='Enter')num.blur()}

}
for(const k of ['pitch','yaw','roll'])slider('lens',settings,k,k[0].toUpperCase()+k.slice(1),k==='pitch'?-90:-180,k==='pitch'?90:180,.1,'°')
for(const k of ['b1','b2','b3']){tips[k]='Normalized polynomial shape. Zero gives equidistant when all three are zero.';slider('poly',settings,k,'Curve '+k,-.3,.3,.001,'')}
slider('lens',settings,'fov','Field',120,250,.1,'°')
slider('lens',settings,'diameter','Ø / height',65,230,.1,'%')
for(const [parent,keys] of [['bodyPos',['bx','bh','bd']],['placement',['x','height','depth']]]){
 slider(parent,settings,keys[0],'Right',-4.06,4.06,.0001,'m')
 slider(parent,settings,keys[1],'Height',.001,2.629,.0001,'m')
 slider(parent,settings,keys[2],'Forward',.001,6.712,.0001,'m')
}
for(let [k,l] of [['cx','Shift X'],['cy','Shift Y']])slider('shift',settings,k,l,-48,48,.1,'%')
for(let [k,l,a,b] of [['lateral','Right',-3.8,3.8],['level','Height',.1,2.55],['forward','Forward',.1,6.6]])slider('eyes',eye,k,l,a,b,.01,' m')
tips.tempo='Playback rate of the ensemble.';tips.trail='Length of wrist and ankle trails in seconds of choreography. Zero hides all traces.'
slider('danceSettings',music,'tempo','Tempo',.3,2,.05,'×')
slider('danceSettings',music,'trail','Trails',0,maxTrail,.5,'s')
slider('asset',obj,'scale','3D scale',.1,4,.01,'×');slider('asset',obj,'turn','Rotate',-180,180,1,'°');slider('asset',obj,'distance','Forward',.2,6.6,.01,' m')
slider('panControls',cinema,'azimuth','Pan',-180,180,.1,'°')
slider('panControls',cinema,'elevation','Tilt',-90,90,.1,'°')
function setPan(){
 $('panControls').hidden=source!==4||U.flatMedia.value||U.roomFit.value
 U.panBasis.value.setFromMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(-cinema.elevation*Math.PI/180,cinema.azimuth*Math.PI/180,0,'XYZ')))
}
const gridDefaults={mode:0,ink:0,spacing:50,nx:16,ny:5,nz:13,weight:15,dotSize:60,ox:0,oy:0,oz:0,levelGrid:100,lines:true,dots:true,edges:true,tint:true}
const grid={...gridDefaults},parts=['lines','dots','edges','tint']
slider('metric',grid,'spacing','Spacing',10,200,.5,'cm')
for(const [key,label] of [['nx','Width'],['ny','Height'],['nz','Depth']])slider('counts',grid,key,label,1,32,1,'')
slider('styleGrid',grid,'weight','Line width',1,50,1,'mm')
slider('styleGrid',grid,'dotSize','Dot size',2,80,1,'mm')
for(const [k,l] of [['ox','Right'],['oy','Up'],['oz','Forward']])slider('offsets',grid,k,l,-200,200,.5,'cm')
slider('offsets',grid,'levelGrid','Intensity',1,150,1,'%')
for(const key of parts)$(key).onchange=()=>{grid[key]=$(key).checked;update()}
$('gridReset').onclick=()=>{Object.assign(grid,gridDefaults);update()}
$('gridMode').onchange=()=>{grid.mode=$('gridMode').selectedIndex;update()}
$('gridInk').onchange=()=>{grid.ink=$('gridInk').selectedIndex;update()}
function applyGrid(){
 $('metric').hidden=!!grid.mode;$('counts').hidden=!grid.mode
 $('gridMode').selectedIndex=grid.mode;$('gridInk').selectedIndex=grid.ink
 for(const k of parts)$(k).checked=grid[k]
 const pitch=U.pitchGrid.value
 if(grid.mode)pitch.set(2*W/grid.nx,H/grid.ny,D/grid.nz)
 else pitch.setScalar(grid.spacing/100)
 U.originGrid.value.set(grid.ox/100-(grid.mode?W:0),grid.oy/100,grid.oz/100)
 U.pen.value.set(grid.lines?grid.weight/1000:0,grid.dots?grid.dotSize/2000:0,+grid.edges,+grid.tint)
 U.gridColor.value=grid.ink;U.gridLevel.value=grid.levelGrid/100
 $('gridLabel').textContent=grid.mode?[grid.nx,grid.ny,grid.nz].join(' × ')+' cells':grid.spacing+' cm'
}
function update(){
 if(settings.law===3)settings.fov=Math.min(180,settings.fov)
 $('poly').hidden=settings.law!==4
 applyGrid()
 M.finishMode.value=$('finish').selectedIndex
 M.ambientLevel.value=+$('ambient').value/100
 $('ambient').disabled=plain;$('ambientVal').textContent=$('ambient').value+'%'
 M.monitorEdges.value=monitorEdges;M.studioLight.value=$('lightStyle').selectedIndex===0
 U.sendEdges.value=sendEdges
 U.edgeLook.value=$('edgeLook').selectedIndex;U.glowPower.value=+$('bloom').value/100
 $('glowValue').textContent=$('bloom').value+'%';$('glowRow').hidden=!U.edgeLook.value
 $('inspectFull').classList.toggle('on',plain||(mt&&!mc&&!mg&&M.ambientLevel.value===1))
 U.twinStyle.value=1+$('sendFinish').selectedIndex
 assembly.visible=$('hardware').checked
 $('size').textContent=[W*2,D,H].map(v=>v.toFixed(3)).join(' × ')+' m   /   '+$('finish').selectedOptions[0].textContent
 setPan()
 if($('linked').checked)Object.assign(mount,settings)
 positionRig(mount);U.spill.value=$('spill').checked
 const idx=presets.findIndex(p=>Object.keys(p).every(k=>settings[k]===p[k])&&settings.law===0)
 $('preset').selectedIndex=idx<0?4:idx
 $('status').textContent=$('linked').checked?'SETUP':'FIXED MOUNT'

 sliders.forEach(s=>s.refresh());$('law').selectedIndex=settings.law
 sync(U,settings);sync(M,mount);viewer.value.set(eye.lateral,eye.level,-eye.forward)
 refreshPins();cube.position.copy(viewer.value)
 if(model){model.scale.setScalar(obj.scale);model.position.z=-obj.distance;model.rotation.y=obj.turn*Math.PI/180;model.visible=source===3}
 $('scorePanel').hidden=source!==1
 U.staged.value=source===3&&$('safe').checked
 $('asset').querySelector('[data-key=distance]').hidden=U.staged.value
 $('asset').hidden=source!==3
 $('align').textContent=Object.keys(settings).every(k=>settings[k]===mount[k])?'Matched':'Offset'
 M.spill.value=U.spill.value;M.architecture.value=false;M.guides.value=mg;M.content.value=mc;U.architecture.value=architecture;M.projectedTwin.value=mt;U.content.value=art;U.guides.value=guide;U.source.value=source;M.plain.value=plain;M.showLED.value=led
 for(const [id,on,label] of [['mEdges',monitorEdges,'Edges'],['pEdges',sendEdges,'Edges'],['previs',mc&&!plain,'Content'],['mTwin',mt||plain,'Twin'],['mGrid',mg&&!plain,'Grid'],['mContent',mc&&!plain,'Content'],['architecture',architecture,'Twin'],['guide',guide,'Grid'],['art',art,'Content'],['led',led,led?'LED on':'LED off'],['plain',plain,'Inspect']]){
 $(id).textContent=label;$(id).classList.toggle('on',on);$(id).setAttribute('aria-pressed',String(on))}
 const active=[architecture&&'Twin',sendEdges&&'Edges',guide&&'Grid',art&&(source!==2||U.wallMode.value===2)&&'Content'].filter(Boolean).join(' + ')||'Black'
 $('feedmode').textContent=active
 const setupLabel=[mt&&'Twin',monitorEdges&&'Edges',mg&&'Grid',mc&&(source!==2||U.wallMode.value===2)&&'Content'].filter(Boolean).join(' + ')||'Black'
 if(typeof refreshMode==='function')refreshMode()
 $('state').textContent=plain?'Inspecting twin · feed unchanged':'Monitor · '+setupLabel
 for(const button of $('setup').querySelectorAll('button'))button.style.opacity='1'
 dirty=true
}
$('edgeLook').onchange=$('bloom').oninput=()=>{if(!monitorEdges&&!sendEdges)monitorEdges=true;update()}
$('mEdges').onclick=()=>{monitorEdges=!monitorEdges;update()}
$('pEdges').onclick=()=>{sendEdges=!sendEdges;size();update()}
$('lightStyle').onchange=()=>{mt=true;monitorEdited=true;update()}
$('guide').onclick=()=>{guide=!guide;projectorEdited=true;update()}
$('architecture').onclick=()=>{architecture=!architecture;projectorEdited=true;update()}
$('art').onclick=()=>{art=!art;projectorEdited=true;update()}
$('mTwin').onclick=()=>{mt=!mt;monitorEdited=true;plain=false;update()}
$('mGrid').onclick=()=>{mg=!mg;monitorEdited=true;plain=false;update()}
$('mContent').onclick=()=>{if(plain){mt=true;mg=false;mc=false;$('ambient').value=100}mc=!mc;monitorEdited=true;plain=false;update()}
function layerKey(e){
 if(e.altKey||e.metaKey||e.ctrlKey||e.repeat)return
 const id=(e.shiftKey?{e:'mEdges',t:'mTwin',g:'mGrid',c:'mContent'}:{e:'pEdges',t:'architecture',g:'guide',c:'art'})[e.key.toLowerCase()];if(id)$(id).click()
}
$('led').onclick=()=>{led=!led;update()}
$('plain').onclick=()=>{plain=!plain;update()}
$('pause').onclick=()=>{paused=!paused;$('pause').textContent=paused?'Play':'Pause';playMovie();showWalls()}
$('mount').onclick=()=>{Object.assign(mount,settings);update()}
$('preset').onchange=()=>{Object.assign(settings,presets[$('preset').selectedIndex],{law:0});update()}
$('linked').onchange=$('spill').onchange=update
$('restore').onclick=()=>{$('linked').checked=false;Object.assign(mount,defaults);update()}
$('reset').onclick=()=>{Object.assign(settings,defaults);update()}
$('law').onchange=()=>{settings.law=$('law').selectedIndex;update()}
$('res').onchange=()=>{const n=$('res').selectedIndex?3840:1920;U.resolution.value.set(n,n*9/16);rt.setSize(n,n*9/16);setupRT.setSize(n,n*9/16);buffers();refreshMode();refreshPins();dirty=true}
$('layout').onchange=()=>{U.roomFit.value=$('layout').selectedIndex===2;U.flatMedia.value=$('layout').selectedIndex===1;setPan();dirty=true}
$('mute').onclick=()=>{if(movie){movie.muted=!movie.muted;$('mute').textContent=movie.muted?'Muted':'Sound on'}}
function playMovie(){$('movieOptions').hidden=source!==4;$('mute').hidden=!movie;$('playhead').hidden=!movie||source!==4;if(movie){if(paused||source!==4)movie.pause();else movie.play().catch(()=>tell('Cannot play this movie. Try H.264 MP4.'))}}
$('source').onchange=()=>{++serial;source=$('source').selectedIndex<3?$('source').selectedIndex:media;if(source===1){plain=false;if(!monitorEdited){mg=mt=false;mc=true}if(!projectorEdited){guide=architecture=false;art=true}
 $('placementMode').selectedIndex=0;showWalls()}
 $('name').hidden=source<3;playMovie();update()}
$('open').onclick=()=>$('media').click()
$('media').onchange=e=>{loadMedia(e.target.files[0]);e.target.value=''}
const demoLibrary={
 mars:[rover,'Perseverance.glb','model/gltf-binary',1],
 ruin:[castle,'Zavelstein.jpg','image/jpeg',2],
 met:[mask,'Nile · The Met · 3 studies.ply','application/octet-stream',3],
 sky:[demo,'Meridian · 360°.mp4','video/mp4',4]
}
// The offline bundle imports byte arrays. Pages fetches only the selected demo.
async function demoBytes(asset){
 if(typeof asset!=='string')return asset
 const response=await fetch(asset)
 if(!response.ok)throw Error('Demo download failed ('+response.status+')')
 return new Uint8Array(await response.arrayBuffer())
}
$('sample').onchange=async()=>{
 const key=$('sample').value
 if(!key)return
 $('sample').value=''
 if(key==='dance'){
  remix()
  ++serial;paused=false;$('pause').textContent='Pause'
  $('source').selectedIndex=1;$('source').onchange()
 }else{
  const [data,name,type,id]=demoLibrary[key]
  const request=++serial
  if(typeof data==='string')tell('Loading '+name+'…')
  try{
   const parts=await Promise.all([data,...(id===3?[jar,falcon]:id===1?[mars]:[])].map(demoBytes))
   if(request===serial)await loadMedia(new File([parts[0]],name,{type}),id,parts)
  }catch(error){if(request===serial)tell(error.message)}
 }
}
let serial=0
wireDrop(window)
function wireDrop(win){
 win.addEventListener('dragover',e=>{e.preventDefault();if(win===window)document.body.classList.add('drag')})
 win.addEventListener('dragleave',e=>{if(!e.relatedTarget)document.body.classList.remove('drag')})
 win.addEventListener('drop',e=>{e.preventDefault();document.body.classList.remove('drag');loadMedia(e.dataTransfer.files[0])})
}
$('jump').oninput=()=>{if(movie)movie.currentTime=+$('jump').value}
async function loadMedia(f,id=0,parts=[]){
 if(!f)return
 const item=++serial
 let nextURL=URL.createObjectURL(f)
 try{
 let group=null,newMixer=null,mov=null,texture=null
 if(/\.ply$/i.test(f.name)){group=splats(await f.arrayBuffer())
 if(id===3){
  const hero=group;group=new T.Group()
  for(const [piece,angle,yaw,size] of [[hero,0,90,.88],[splats(parts[1].buffer),-43,70,.74],[splats(parts[2].buffer),43,90,.83]]){
   const a=angle*Math.PI/180
   piece.position.set(2.22*Math.sin(a),1.53-1.48*size,-2.22*Math.cos(a))
   piece.scale.setScalar(size);piece.rotation.y=yaw*Math.PI/180-a
   group.add(piece)
  }
 }
 }
 else if(/\.glb$/i.test(f.name)){
 const loader=new GLTFLoader(new T.LoadingManager().setURLModifier(x=>{if(!/^(blob:|data:)/.test(x))throw Error('Use an embedded GLB');return x}))
 const asset=await loader.parseAsync(await f.arrayBuffer(),'')
 group=new T.Group();const holder=new T.Group();holder.add(asset.scene);group.add(holder)
 const b=bounds(asset.scene),s=2/Math.max(...b.getSize(new V()).toArray())
 if(!Number.isFinite(s))throw Error('Empty GLB')
 holder.scale.setScalar(s);holder.position.copy(b.getCenter(new V())).multiplyScalar(-s);holder.position.y=-b.min.y*s
 if(id===1){texture=await loadFinish(parts[1],'image/jpeg');texture.flipY=true;texture.needsUpdate=true}
 else if(asset.animations.length){newMixer=new T.AnimationMixer(asset.scene);newMixer.clipAction(asset.animations[0]).play()}
 }else if(f.type.startsWith('video')||/\.(mp4|m4v|mov|webm)$/i.test(f.name)){
 mov=document.createElement('video');mov.loop=true;mov.muted=true;mov.playsInline=true
 await new Promise((res,rej)=>{mov.onloadeddata=res;mov.onerror=()=>rej(Error('Unsupported movie'));mov.src=nextURL})
 mov.onseeked=()=>{dirty=true;if(U.pano.value)U.pano.value.needsUpdate=true}
 texture=new T.VideoTexture(mov)
 }else texture=await new T.TextureLoader().loadAsync(nextURL)
 if(item!==serial){URL.revokeObjectURL(nextURL);texture?.dispose();return}
 if(texture){texture.colorSpace=T.SRGBColorSpace;texture.wrapS=T.RepeatWrapping}
 if(model){actorScene.remove(model);model.traverse(o=>{o.geometry?.dispose();for(let m of [o.material].flat())if(m){for(let v of Object.values(m))if(v?.isTexture)v.dispose();m.dispose()}})}
 movie?.pause();U.pano.value?.dispose();if(url)URL.revokeObjectURL(url)
 url=nextURL;model=group;movie=mov;mixer=newMixer;U.pano.value=texture
 U.exhibit.value=id
 if(model){
  model.userData.gaussian=/\.ply$/i.test(f.name);actorScene.add(model);$('safe').checked=true
  if(!model.userData.gaussian)model.userData.rest=bounds(model)
  Object.assign(obj,{scale:1,turn:id===1?32:0,distance:id===1?5.98:id===3?3.15:5})
  for(const s of sliders)if(s.p===obj)s.range.defaultValue=obj[s.key]
 }
 if(id||model){$('placementMode').selectedIndex=0;showWalls()}
 paused=false;plain=false
 if(!projectorEdited){architecture=false;guide=false;art=true}
 if(!monitorEdited){mg=false;mt=false;mc=true}
 $('pause').textContent='Pause'
 if(mov){$('jump').max=mov.duration;$('mute').textContent='Muted'}
 U.isMovie.value=!!mov;cinema.azimuth=0;cinema.elevation=0
 if(texture&&!model){
 const ratio=mov?mov.videoWidth/mov.videoHeight:texture.image.width/texture.image.height
 U.mediaRatio.value=ratio;$('layout').selectedIndex=id===4?2:Math.abs(ratio-2)<.08?0:1;$('layout').onchange()
 }
 $('toast').textContent=''
 media=model?3:4
 $('source').options[3]=new Option(id?['','Perseverance','Zavelstein','Nile · 3DGS','Meridian'][id]:group?.children[0]?.sortFrom?'Gaussian splats':model?'GLB scene':mov?'Movie':'Image');$('source').selectedIndex=3;$('name').textContent=f.name;$('source').onchange()
 if(model)$('eyePanel').open=true
 }catch(err){URL.revokeObjectURL(nextURL);tell('Media error · '+err.message)}
}
let pop
const gamma=new Uint8ClampedArray(256)
for(let i=0;i<256;i++)gamma[i]=255*(i/255<=.0031308?12.92*i/255:1.055*(i/255)**(1/2.4)-.055)
function buffers(){size()}
$('pop').onclick=()=>{
 if(pop&&!pop.closed){pop.focus();return}
 pop=window.open('', '_blank','popup,width=960,height=540')
 if(!pop)return tell('Allow pop-ups to open the projector output')
 const output=pop
 output.addEventListener('pagehide',()=>{
   if(pop!==output)return
   overlays.delete(output);pop=null
   chooseClock()
   setTimeout(size,80)
 })
 output.document.addEventListener('visibilitychange',chooseClock)
 output.document.addEventListener('fullscreenchange',chooseClock)
 chooseClock()
 wireDrop(pop);pop.document.title='ARC F9 · Output'
 pop.document.body.style='background:black;margin:0;display:grid;place-items:center;height:100vh;overflow:hidden;cursor:none'
 let c=pop.document.createElement('canvas');c.style='width:min(100vw,177.7777778vh);height:auto';pop.document.body.append(c)
 addOverlay(pop)
 pop.ondblclick=e=>{if(editing&&nearPin(e,pop.document.getElementById('projectPins')))return;pop.document.fullscreenElement?pop.document.exitFullscreen():pop.document.documentElement.requestFullscreen()}
 pop.onkeydown=e=>{if(e.target.closest?.('input,select,textarea'))return;outputKey(e);nudge(e);layerKey(e);if(e.code==='Space')$('pause').click()}
 buffers();dirty=true
}
addEventListener('pagehide',()=>pop?.close())
function size(){
 const rect=$('view').getBoundingClientRect()
 const dpi=Math.min(1.7,devicePixelRatio)
 const w=Math.max(innerWidth,Math.ceil(((pop&&!pop.closed||editing||sendEdges)?rt.width:640)/dpi)),h=Math.max(innerHeight,Math.ceil(((pop&&!pop.closed||editing||sendEdges)?rt.height:360)/dpi))
 renderer.setPixelRatio(dpi);renderer.setSize(w,h)
 $('stage').style.top='auto';$('stage').style.bottom='0'
 if(!out){cam.aspect=rect.width/rect.height;cam.updateProjectionMatrix()}
 dirty=true
}
addEventListener('resize',size)
function fullscreen(b){
 out=b;syncOutput();document.body.classList.toggle('out',out)
 if(out)document.documentElement.requestFullscreen?.().catch(()=>{})
 else if(document.fullscreenElement)document.exitFullscreen()
 size()
}
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement&&out)fullscreen(false)})
$('screen').onclick=$('monitor').onclick=()=>fullscreen(true)
addEventListener('keydown',e=>{
 if(e.key==='Escape'&&out)fullscreen(false)
 if(e.ctrlKey||e.metaKey||e.altKey||e.repeat||e.target.closest?.('input,select,textarea'))return
 layerKey(e)
 if(e.code==='Space'&&!['SELECT','INPUT'].includes(e.target.tagName)){e.preventDefault();$('pause').click()}
})
function makeFeed(){
 // Reuse the first wall sampler only when individual wall playback is inactive.
 U.film0.value=films[0]?.tex??null
 if(source===1&&U.wallMode.value===0){
  dance.render(actors,scoreTime,music.trail)
  renderer.setClearColor(0,0);renderer.setRenderTarget(stageTarget)
  renderer.render(dance.scene,dance.camera)
  U.film0.value=stageTarget.texture
 }
 if(source===3&&U.wallMode.value===0){
  renderer.setClearColor(0,0)
  model.position.set(0,0,-obj.distance);model.scale.setScalar(obj.scale)
  const museum=U.exhibit.value===3
  if(museum)model.children.forEach((o,i)=>{
   const a=[0,-43,43][i]*Math.PI/180
   o.position.x=U.staged.value?[0,-2.35,2.35][i]:2.22*Math.sin(a)
   o.position.z=U.staged.value?0:-2.22*Math.cos(a)
   o.rotation.y=[90,70,90][i]*Math.PI/180-(U.staged.value?0:a)
  })
  if(U.staged.value){
   if(model.userData.gaussian){
    model.scale.setScalar(Math.min(obj.scale,museum?1.02:.98))
    model.position.y=H/2-1.5*model.scale.x
   }else{
    const box=mixer?bounds(model):model.userData.rest.clone().applyMatrix4(new T.Matrix4().makeRotationY(model.rotation.y).scale(model.scale))
    const size=box.getSize(new V()),mid=box.getCenter(new V())
    const fit=Math.min(1,(H-.09)/size.y,(2*W-.14)/size.x)
    model.scale.multiplyScalar(fit)
    model.position.set(-mid.x*fit,.035-box.min.y*fit,-obj.distance)
   }
   if(model.userData.gaussian)model.traverse(o=>o.sortFrom?.(new V(0,0,10000)))
   renderer.setRenderTarget(objectTarget);renderer.render(actorScene,front)
   U.film0.value=objectTarget.texture
  }else{
   if(model.userData.gaussian)model.traverse(o=>o.sortFrom?.(viewer.value))
   cube.update(renderer,actorScene)
  }
  U.subject.value.copy(model.position);if(U.staged.value)U.subject.value.z=-D
 }
 quad.material=project;U.clock.value=elapsed
 renderer.setRenderTarget(rt);renderer.render(quadScene,quadCam)
 if(!out){
  const differs=sendEdges||architecture||art!==mc||guide!==mg
  M.feed.value=differs?setupRT.texture:rt.texture
  U.sendEdges.value=false;U.architecture.value=false;U.content.value=mc;U.guides.value=mg
  if(differs&&!plain&&M.preview.value===0){renderer.setRenderTarget(setupRT);renderer.render(quadScene,quadCam)}
  if(led){U.led.value=true;renderer.setRenderTarget(rear);renderer.render(quadScene,quadCam);U.led.value=false}
  U.sendEdges.value=sendEdges;U.architecture.value=architecture;U.content.value=art;U.guides.value=guide
 }
 renderer.setRenderTarget(null)
}
function draw(){
 renderer.setScissorTest(false);makeFeed()
 quad.material=copy
 renderer.setClearColor(0);renderer.clear()
 if(editing&&!out){
   const dpi=renderer.getPixelRatio()
   renderer.setViewport(0,0,rt.width/dpi,rt.height/dpi)
   renderer.render(quadScene,quadCam)
   paintBoard()
 }
 if(pop&&!pop.closed){
   const c=pop.document.querySelector('canvas')
   if(c){
    if(c.width!==rt.width||c.height!==rt.height){c.width=rt.width;c.height=rt.height}
    const dpi=renderer.getPixelRatio()
    renderer.setViewport(0,0,rt.width/dpi,rt.height/dpi)
    renderer.render(quadScene,quadCam)
    c.getContext('2d').drawImage($('stage'),0,$('stage').height-rt.height,rt.width,rt.height,0,0,rt.width,rt.height)
   }
 }
 if(out){
 const w=Math.min(innerWidth,innerHeight*16/9),h=w*9/16
 renderer.setViewport((innerWidth-w)/2,(innerHeight-h)/2,w,h)
 renderer.render(quadScene,quadCam)
 }else{
 renderer.setViewport(0,0,640/renderer.getPixelRatio(),360/renderer.getPixelRatio())
 renderer.render(quadScene,quadCam)
 if(sendEdges){
  const dpi=renderer.getPixelRatio()
  renderer.setViewport(0,0,rt.width/dpi,rt.height/dpi)
  renderer.render(quadScene,quadCam)
  monitor.imageSmoothingQuality='high'
  monitor.drawImage($('stage'),0,$('stage').height-rt.height,rt.width,rt.height,0,0,640,360)
 }else monitor.drawImage($('stage'),0,$('stage').height-360,640,360,0,0,640,360)

 const {width,height}= $('view').getBoundingClientRect()
 renderer.setViewport(0,0,width,height);renderer.setClearColor(0x101215)
 renderer.render(scene,cam)
 }
 dirty=false
}
// A fullscreen output can fully occlude Studio and suspend its animation callbacks.
let clockWindow=window, frameId
function chooseClock(){
 const next=pop&&!pop.closed&&!pop.document.hidden?pop:window
 dirty=true
 if(next===clockWindow)return
 if(!clockWindow.closed)clockWindow.cancelAnimationFrame(frameId)
 clockWindow=next
 frameId=clockWindow.requestAnimationFrame(tick)
}
document.addEventListener('visibilitychange',chooseClock)
function tick(){
 // Both windows use the same timeline even though their RAF time origins differ.
 const now=performance.now()

 const dt=Math.min((now-last)/1000,.08);last=now
 moveCamera(dt)
 if(!paused){elapsed+=dt;if(source===1)scoreTime+=dt*music.tempo;if(source===3)mixer?.update(dt)}
 if(movie&&source===4){
  $('jump').value=movie.currentTime
  // Video frame notifications in the covered setup document may also stall.
  if(!paused&&clockWindow!==window&&movie.readyState>=2)U.pano.value.needsUpdate=true
 }
 const movingWalls=U.wallMode.value===2&&films.some(f=>f?.video)
 if(movingWalls&&!paused)for(let f of films)if(f?.video)f.tex.needsUpdate=true
 if(dirty||(!paused&&(movingWalls||source<2||source===3&&(mixer||U.exhibit.value===3)||source===4&&movie)))draw()
 frameId=clockWindow.requestAnimationFrame(tick)
}
function download(name,blob){
 const link=document.createElement('a');link.download='ARC-F9-'+name;link.href=URL.createObjectURL(blob);link.click();setTimeout(()=>URL.revokeObjectURL(link.href),15000)
}
function profile(){
 return {format:'arc-f9-2',display:{finish:$('finish').selectedIndex,send:1+$('sendFinish').selectedIndex,monitorEdges,sendEdges,look:U.edgeLook.value,bloom:+$('bloom').value,studioLight:M.studioLight.value,ambient:+$('ambient').value,hardware:assembly.visible,mt,mc,mg,plain},calibration:{anchors,selectedIndex:anchors.findIndex(a=>same(a.p,active)),density:$('density').selectedIndex,reach:+$('reach').value,warp:$('warp').checked},walls:{boxes,mode:$('placementMode').selectedIndex,shift:+$('wrap').value,names:films.map(f=>f?.name||'')},grid:{...grid},linked:$('linked').checked,rearSpill:$('spill').checked,status:'Twin estimate, unmeasured',units:'meters',axes:'rear floor midpoint, X right, Y up, -Z toward front',room:geom,
 raster:[rt.width,rt.height],correction:{...settings},virtualMount:{...mount},audience:{...eye},lensLaws:['equidistant','equisolid','stereographic','orthographic','normalized quartic'],
 conventions:'Degrees, positive pitch down, yaw right, roll clockwise. Diameter in percent of height. Shift in percent of respective dimension, positive right and up. UV bottom left. EXR RGB = XYZ, A = valid. Rear hits follow rearSpill. LED preview is separate. Housing uses bx, bh, bd. Lens uses x, height, depth. Both use right, height, positive forward.'}
}
$('save').onclick=()=>download('profile.json',new Blob([JSON.stringify(profile(),null,2)],{type:'application/json'}))
$('load').onclick=()=>$('file').click()
$('file').onchange=async e=>{
 const f=e.target.files[0];if(!f)return;e.target.value=''
 try{
 const j=JSON.parse(await f.text())
 if(j.format==='arc-f9-calibration-1')return recall(j)
 applyProfile(j,false);tell('Loaded room profile')
 }catch{tell('Invalid ARC F9 profile · keeping current settings')}
}
function applyProfile(j,only){
 if(only){
  j.format='arc-f9-2';j.audience={...eye}
  if(![0,1,2].includes(j.calibration.density??0))throw Error()
 }
 if(!['arc-f9-1','arc-f9-2'].includes(j.format)||![1920,3840].includes(j.raster[0])||j.raster[1]!==j.raster[0]*9/16||['width','height','depth'].some(k=>j.room[k]!==geom[k]))throw Error()
 if(j.format==='arc-f9-1'){Object.assign(j.correction,body0);Object.assign(j.virtualMount,body0);j.linked=false;j.rearSpill=false}
 if(typeof j.linked!=='boolean'||typeof j.rearSpill!=='boolean')throw Error()
 for(const p of [j.correction,j.virtualMount])for(const k of ['b1','b2','b3'])p[k]??=0
 const candidate=j.grid===undefined?gridDefaults:j.grid
 if(![0,1].includes(candidate.mode)||![0,1,2].includes(candidate.ink)||parts.some(k=>typeof candidate[k]!=='boolean'))throw Error()
 for(const s of sliders){
 if(s.p===obj||s.p===cinema)continue
 for(const p of s.p===grid?[candidate]:s.p===settings?[j.correction,j.virtualMount]:[j.audience]){
 if(!Number.isFinite(p[s.key])||p[s.key]<s.min||p[s.key]>s.max)throw Error()
 }}
 for(const p of [j.correction,j.virtualMount])if(![0,1,2,3,4].includes(p.law)||p.law===3&&p.fov>180)throw Error()
 const display=only?null:j.display
 if(display&&(![0,1,2,3].includes(display.finish)||![0,1,2,3,4].includes(display.send)||!Number.isFinite(display.ambient)||display.ambient<0||display.ambient>100||['hardware','mt','mc','mg','plain'].some(k=>typeof display[k]!=='boolean')))throw Error()
 restoreExtras(j,only)
 if(display){
  $('finish').selectedIndex=display.finish;$('sendFinish').selectedIndex=Math.max(0,display.send-1)
  $('edgeLook').selectedIndex=[0,1,2,3].includes(display.look)?display.look:0
  $('bloom').value=Number.isFinite(display.bloom)?display.bloom:85
  monitorEdges=display.monitorEdges===true;sendEdges=display.sendEdges===true
  $('lightStyle').selectedIndex=display.studioLight===false?1:0
  $('ambient').value=display.ambient;$('hardware').checked=display.hardware
  ;({mt,mc,mg,plain}=display);monitorEdited=true
 }
 for(const [dst,src] of [[grid,candidate],[settings,j.correction],[mount,j.virtualMount],[eye,j.audience]])for(let k of Object.keys(dst))dst[k]=src[k]
 $('linked').checked=j.linked;$('spill').checked=j.rearSpill
 $('res').selectedIndex=+(j.raster[0]===3840);$('res').onchange();update();if(current==='inside')setView('inside')
}
$('map').onclick=async()=>{
 if(!renderer.extensions.has('EXT_color_buffer_float'))return tell('Float render targets unavailable on this device')
 const target=new T.WebGLRenderTarget(rt.width,rt.height,{type:T.FloatType,depthBuffer:false})
 $('map').disabled=true;$('map').textContent='Baking…'
 try{
 U.xyz.value=true;quad.material=project;renderer.setRenderTarget(target);renderer.render(quadScene,quadCam)
 U.xyz.value=false;renderer.setRenderTarget(null)
 const bytes=await new EXRExporter().parse(renderer,target,{type:T.FloatType,compression:3})
 download('XYZ-'+target.width+'.exr',new Blob([bytes]))
 }catch(e){tell('Export failed · '+e.message)}
 finally{U.xyz.value=false;renderer.setRenderTarget(null);target.dispose();$('map').disabled=false;$('map').textContent='XYZ map · EXR';dirty=true}
}
$('png').onclick=()=>{
 makeFeed()
 const w=rt.width,h=rt.height,bytes=new Uint8Array(w*h*4)
 renderer.readRenderTargetPixels(rt,0,0,w,h,bytes)
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h
 const ctx=canvas.getContext('2d'),img=ctx.createImageData(w,h),lut=gamma

 for(let y=0;y<h;y++)for(let x=0;x<w*4;x++)img.data[(h-1-y)*w*4+x]=lut[bytes[y*w*4+x]]
 ctx.putImageData(img,0,0);const name='projector-'+$('feedmode').textContent.replaceAll(' + ','-')+'-'+w+'.png'
 canvas.toBlob(b=>b?download(name,b):tell('Could not encode PNG'));dirty=true
}
$('finish').onchange=()=>{mt=true;monitorEdited=true;update()}
$('sendFinish').onchange=$('hardware').onchange=update
$('ambient').oninput=()=>{mt=true;plain=false;monitorEdited=true;update()}
$('inspectFull').onclick=()=>{plain=false;monitorEdited=true;mt=true;mg=mc=false;$('ambient').value=100;$('preview').selectedIndex=1;update()}
$('previs').onclick=()=>$('mContent').click()
$('still').onclick=()=>{
 if(editing)return tell('Finish calibration to render the room view')
 const w=$('stillSize').selectedIndex?3840:1920,h=Math.round(w/cam.aspect)
 if(h>renderer.capabilities.maxTextureSize||w*h>33554432)return tell('Choose a smaller width or widen the view')
 const target=new T.WebGLRenderTarget(w,h,{samples:Math.min(4,renderer.capabilities.maxSamples),colorSpace:T.SRGBColorSpace})
 try{
  renderer.setScissorTest(false);makeFeed()
  renderer.setRenderTarget(target);renderer.setClearColor(0x101215);renderer.render(scene,cam)
  const bytes=new Uint8Array(w*h*4)
  renderer.readRenderTargetPixels(target,0,0,w,h,bytes)
  const c=document.createElement('canvas');c.width=w;c.height=h
  const g=c.getContext('2d'),frame=g.createImageData(w,h)
  for(let y=0;y<h;y++)frame.data.set(bytes.subarray(y*w*4,(y+1)*w*4),(h-1-y)*w*4)
  g.putImageData(frame,0,0)
  c.toBlob(b=>b?download('scene-'+current+'-'+w+'.png',b):tell('Could not encode PNG'))
 }catch{tell('Render failed. Try a smaller width.')}
 finally{renderer.setRenderTarget(null);target.dispose();dirty=true}
}
const help={
 finish:'Choose the monitor surface finish. Original uses the room atlas baked in the Blender project.',
 ambient:'Adjust room illumination independently of projected content.',
 lightStyle:'Studio adds directional shading and soft corner shadows. Unlit preserves the source colors at 100%.',
 edgeLook:'Choose clean room seams or illuminated architectural outlines. Style is shared by both Edges layers.',
 bloom:'Adjust the halo around the bright core. Zero keeps the linework.',
 mEdges:'Highlight the room seams on the monitor with or without fill. Shift + E.',
 pEdges:'Project room seams independently of Twin, Grid and Content. E.',
 inspectFull:'Inspect the current full-color texture without projection or coverage masking.',
 previs:'Toggle monitor Content. Shift + C.',
 hardware:'Include the physical projector model in the view and still render.',
 sendFinish:'Choose what the projector Twin layer sends. Turn on Twin in the top bar to project it.',
 still:'Save the current monitor camera and layers without interface elements, using the view aspect ratio.',

 gridMode:'Use equal physical spacing or fit a chosen number of cells between opposite room boundaries.',
 gridInk:'Color by surface or use one color across the entire room.',
 gridReset:'Reset only the grid to its original half-meter setting.',
 lines:'Show the line lattice.',dots:'Mark each grid intersection.',edges:'Highlight true architectural seams independently of grid alignment.',tint:'Add a dim background in the grid color.',
 
 preview:'Sampled reconstructs the projector raster. Ideal draws directly on the covered surfaces. Pixel density measures the virtual mount with the current raster.',
 quality:'Four subpixel evaluations per projector pixel reduce aliasing at extra GPU cost. EXR exports always use the pixel center.',
 mTwin:'Show the twin’s reference details in the monitor alone. Shift + T.',
 mGrid:'Overlay the grid on the monitor without sending it to the projector. Shift + G.',
 mContent:'Show the active source on the monitor independently of projector output. Shift + C.',
 layout:'Room fit keeps Meridian’s suns and moons below the ceiling. Choose 360° panorama for free pan and tilt.',
 mute:'Movies start muted. Click to hear the soundtrack if present.',
 linked:'Link the correction and virtual optics to explore coverage. Uncheck to simulate a fixed installation and adjust the feed independently.',
 spill:'Let rays land on the rear wall. Turn off to mask that wall when using the independent LED output.',
 sample:'Choose an offline scene. Demos use the main source and retain custom layer visibility.',
 source:'Select a built-in source or your last loaded file.',open:'Open a self-contained GLB, Gaussian PLY, panoramic image or 360° movie. Dropping a file also starts playback.',
 law:'Choose how angle maps to distance from the image center. Use the same lens law as the physical projector when known.',
 saveLens:'Save law, field, circle diameter, both shifts and polynomial coefficients in this browser.',
 applyLens:'Apply only the optics. Position, aim, pins, grid and wall layout stay in place.',
 lensExport:'Download the current lens independently of the room.',
 lensImport:'Read optics from a lens file, calibration or Studio profile.',
 keepLens:'Use the current optics when restoring or importing a calibration, including from the output toolbar. Full profile loading is unchanged.',
 storeCal:'Save a new snapshot in this browser. Duplicate names get a number.',
 recall:'Restore calibration, grid and raster while keeping the current scene and wall media.',
 exportCal:'Download the current calibration for backup or another computer.',
 importCal:'Apply a calibration or the calibration portion of an earlier Studio profile.',
 editPins:'Edit directly here or press K in the output window. Done restores your projector layers.',
 density:'Reveal seam points and grid intersections inside the estimated footprint.',
 reach:'Radius of the local correction as a percentage of the image height. Increase for smoother, broader edits.',
 warp:'Toggle the local warp. Leave it off to inspect the lens fit alone.',
 nextPin:'Select the next landmark and highlight it on the projector.',
 keep:'Record a point that already lands correctly. Only confirmed points affect the fit.',
 solve:'Fit orientation and image diameter at the current position and field. Polynomial also fits three curve controls.',
 compare:'Use at least nine measured points. Each point is predicted from the others. Click a result to apply it.',
 placementMode:'Wrap the main still or movie, or give each wall a separate file and rectangle.',
 pick:'Load a local still or muted looping video on the selected wall.',
 face:'Coordinates start at the lower left as you face this wall from inside the room.',
 preset:'Compare 212° and 180° at the same circle size. Legacy recalls the earlier cropped 180° approximation. These are estimates.',
 reset:'Restore wide-angle estimates and the original twin coordinates for the correction.',
 restore:'Return the simulated installation to the wide preset and keep the correction separate.',
 mount:'Copy all current lens and housing settings to the virtual projector once.',
 architecture:'Project the selected room fill. Toggle independently with T.',
 guide:'Send the current grid to the projector. Shortcut G.',
 art:'Show or hide the source while its playback continues. Turn off all three layers for black. Shortcut C.',
 pop:'Open a separate feed for the projector. Double-click that window to fill its screen.',
 screen:'Fullscreen feed here. Press Escape to return.',monitor:'Click to see the full warped feed.',
 fly:'Backtick to fly. Mouse look, WASD move, Q down, E up, Shift faster, wheel speed. Click or Enter to keep, Esc to restore.',
 orbit:'Orbit the twin without moving the audience or projector.',back:'Inspect coverage toward the rear corners from outside the front wall.',
 inside:'Look around from the configured audience eye.',under:'Inspect the ceiling from below.',
 plain:'Hide projected light in the operator view only.',pause:'Pause or resume the current content. Shortcut Space.',
 led:'Preview a separate rear LED wall. This overrides spill in the preview only. Use the rear mask to cut projector pixels.',
 res:'Raster size for projector output, EXR and PNG.',save:'Download the current correction, mount and audience coordinates.',
 load:'Load a saved Studio JSON profile.',map:'Download a float EXR containing room XYZ in meters and a coverage mask.',
 png:'Save the projector layers as a warped PNG. Monitor layers are excluded.',jump:'Scrub through the movie. Playback loops automatically.'
}
for(const [id,text] of Object.entries(help))$(id).dataset.tip=text
// Use the input path for resets so linked transforms, readouts and both feeds stay in sync.
for(const range of document.querySelectorAll('input[type=range]')){
 const row=range.parentElement
 const label=row.querySelector('[data-reset]')
 label.dataset.reset=range.id||row.dataset.key
 const info=range.dataset.tip||row.dataset.tip||''
 const reset=()=>{
  if(range.disabled)return
  range.value=range.defaultValue
  range.dispatchEvent(new Event('input',{bubbles:true}))
 }
 label.addEventListener('dblclick',reset)
 range.addEventListener('dblclick',reset)
 label.addEventListener('pointerover',()=>{
  const unit=row.querySelector('.value')?.lastChild?.textContent||({ambient:'%',bloom:'%',wrap:'°',jump:' s',reach:'%'}[range.id]||'')
  label.dataset.tip=(info?info+' ':'')+'Double-click to reset to '+Number(Number(range.defaultValue).toFixed(4))+unit+'.'
 })
}
const hint=$('hintbox')
let tipTimer
function hideTip(){clearTimeout(tipTimer);hint.textContent=''}
document.addEventListener('pointerover',e=>{
 hideTip()
 const el=e.target.closest('[data-tip]')
 if(!el||e.buttons)return
 tipTimer=setTimeout(()=>{
  hint.textContent=el.dataset.tip
  hint.style.left=Math.max(6,Math.min(innerWidth-hint.offsetWidth-10,e.clientX+10))+'px'
  hint.style.top=(e.clientY+hint.offsetHeight+22<innerHeight?e.clientY+18:e.clientY-hint.offsetHeight-12)+'px'
 },360)
})
for(const event of ['pointerdown','pointerout','scroll','keydown','dragover'])document.addEventListener(event,hideTip,true)
const probeRay=new T.Raycaster()
let pointer,pinned,down
function measure(){
 if((!pointer&&!pinned)||M.preview.value!==2||plain)return
 const r=$('view').getBoundingClientRect()
 cam.updateMatrixWorld()
 probeRay.setFromCamera(new T.Vector2((pointer.x-r.left)/r.width*2-1,1-(pointer.y-r.top)/r.height*2),cam)
 const h=pinned||probeRay.intersectObjects(meshes,false)[0],label=$('probe')
 if(!h){label.textContent='Hover over a surface';return}
 const inv=M.basis.value.clone().transpose(),f=M.halfFov.value
 function uv(p){
  const d=p.clone().sub(M.origin.value).normalize().applyMatrix3(inv)
  const l=Math.hypot(d.x,d.y),a=Math.atan2(l,-d.z)
  const rho=radial(a,f,mount)
  return new T.Vector2(d.x,d.y).multiplyScalar(rho*rt.height*M.diameter.value*.5/Math.max(l,1e-9)).add(M.center.value.clone().multiply(U.resolution.value))
 }
 const p=h.point,q=uv(p),name=h.object.name.split(/[_ |]/)[0]
 const n=h.face.normal.clone().transformDirection(h.object.matrixWorld)
 const slope=axis=>uv(p.clone().addScaledVector(axis,.002)).sub(uv(p.clone().addScaledVector(axis,-.002)))
 const a=slope(Math.abs(n.x)>.5?new V(0,0,1):new V(1,0,0)),b=slope(Math.abs(n.y)>.5?new V(0,0,1):new V(0,1,0))
 const mx=Math.sqrt((a.lengthSq()+b.lengthSq()+Math.hypot(a.lengthSq()-b.lengthSq(),2*a.dot(b)))/2)
 const mm=4*mx/Math.max(1e-14,Math.abs(a.cross(b)))
 const covered=q.x>=0&&q.y>=0&&q.x<rt.width&&q.y<rt.height&&q.distanceTo(M.center.value.clone().multiply(U.resolution.value))<=rt.height*M.diameter.value/2&&(!name.startsWith('Rear')||M.spill.value)
 if(pinned){
  const loc=p.clone().project(cam)
  $('pin').hidden=loc.z>1||loc.z< -1||Math.abs(loc.x)>1||Math.abs(loc.y)>1
  $('pin').style.left=(loc.x+1)*50+'%';$('pin').style.top=(1-loc.y)*50+'%'
 }
 label.textContent=name+' · '+(covered?(4/mx).toFixed(1)+' × '+mm.toFixed(1)+' mm':'outside footprint')
}
$('drag').addEventListener('pointerdown',e=>{down=[e.x,e.y]})
$('drag').addEventListener('pointerup',e=>{
 if(!down||Math.hypot(e.x-down[0],e.y-down[1])>4||$('legend').hidden)return
 pointer=e
 if(pinned){pinned=null;$('pin').hidden=true}
 else{measure();pinned=probeRay.intersectObjects(meshes,false)[0]}
 $('pinHelp').textContent=pinned?'Click to release':'Click to pin'
 measure()
})
controls.addEventListener('change',()=>{if(pinned)measure()})
function refreshMode(){
 $('pin').hidden=true

 M.preview.value=$('preview').selectedIndex
 $('live').textContent=plain?'Inspect':M.preview.value===1?'Continuous':rt.width+' × '+rt.height
 $('legend').hidden=plain||M.preview.value!==2
 $('drag').classList.toggle('heat',!$('legend').hidden)
 measure()
}
$('drag').addEventListener('pointermove',e=>{pointer=e;measure()})
$('drag').addEventListener('pointerleave',()=>{if(!pinned){pointer=null;$('probe').textContent='Hover over a surface'}})
$('preview').onchange=()=>{plain=false;update()}
$('quality').onchange=()=>{U.samples.value=$('quality').selectedIndex?4:1;dirty=true}

const A=16/9,board=$('board'),ctx=board.getContext('2d'),historyPins=[]
let anchors=[],editing=false,active=null,dragging=null,points=[],weights=[],oldLayers
const same=(a,b)=>a&&b&&a.every((x,i)=>Math.abs(x-b[i])<1e-5)
const lookup=p=>anchors.find(a=>same(a.p,p))
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
function radial(a,f,s){
 if(s.law===1)return Math.sin(a/2)/Math.sin(f/2)
 if(s.law===2)return Math.tan(a/2)/Math.tan(f/2)
 if(s.law===3)return Math.sin(a)/Math.sin(f)
 if(s.law===4){
  let l=0,h=1
  for(let i=0;i<25;i++){let r=(l+h)/2;if(r+r*(1-r)*(s.b1+r*(s.b2+r*s.b3))<a/f)l=r;else h=r}
  return a>f?1+(a/f-1)/(1-s.b1-s.b2-s.b3):(l+h)/2
 }
 return a/f
}
function projector(s){
 const u=rig();sync(u,s)
 const inv=u.basis.value.clone().transpose(),f=u.halfFov.value
 return p=>{
  let d=new V(...p).sub(u.origin.value).normalize().applyMatrix3(inv)
  let len=Math.hypot(d.x,d.y),angle=Math.atan2(len,-d.z)
  let scale=radial(angle,f,s)*s.diameter/200/Math.max(len,1e-10)
  let q=[A*u.center.value.x+d.x*scale,u.center.value.y+d.y*scale]
  q.visible=angle<=f&&q[0]>=0&&q[0]<=A&&q[1]>=0&&q[1]<=1
  return q
 }
}
function linear(rows){
 let n=rows.length
 for(let i=0;i<n;i++){
  let m=i
  for(let j=i+1;j<n;j++)if(Math.abs(rows[j][i])>Math.abs(rows[m][i]))m=j
  ;[rows[i],rows[m]]=[rows[m],rows[i]]
  const div=rows[i][i]
  for(let k=i;k<rows[i].length;k++)rows[i][k]/=div
  for(let j=0;j<n;j++)if(j!==i){
   let t=rows[j][i]
   for(let k=i;k<rows[i].length;k++)rows[j][k]-=t*rows[i][k]
  }
 }
 return rows.map(r=>r.slice(n))
}
const kernel=(a,b)=>Math.max(0,1-dist(a,b)*U.falloff.value)**4*(1+4*dist(a,b)*U.falloff.value)
function mapped(base){
 let q=base
 for(let j=0;j<12&&weights.length;j++){
  let x=base[0],y=base[1]
  weights.forEach(([dx,dy],i)=>{let w=kernel(anchors[i].q,q);x-=dx*w;y-=dy*w})
  if(dist(q,[x,y])<1e-6)break
  q=[x,y]
 }
 return q
}
function refreshPins(){
 $('scores').replaceChildren()
 const projectPoint=projector(settings)
 U.falloff.value=(100/+$('reach').value)
 const bases=anchors.map(a=>projectPoint(a.p))
 weights=$('warp').checked?linear(anchors.map(({q},i)=>[...anchors.map((a,j)=>kernel(q,a.q)+(i===j?.00001:0)),bases[i][0]-q[0],bases[i][1]-q[1]])):[]
 U.pinCount.value=weights.length
 weights.forEach((v,i)=>U.pins.value[i].set(...anchors[i].q,...v))
 U.targetPin.value.set(-1,-1)
 $('countPins').textContent=anchors.length+' / 32 pins'
 $('spread').textContent=$('reach').value+'%'
 dirty=true
 if(!editing){syncOutput();return}
 points=[]
 const mode=$('density').selectedIndex
 function axis(lo,hi,step,org){
  let arr=[lo,hi]
  if(mode)for(let v=org+Math.ceil((lo-org)/step)*step;v<hi-.0001;v+=step)if(v>lo+.0001)arr.push(v)
  return arr
 }
 const pitch=U.pitchGrid.value,o=U.originGrid.value
 const xs=axis(-W,W,pitch.x,o.x),ys=axis(0,H,pitch.y,o.y),zs=axis(0,D,pitch.z,o.z)
 function add(p,n){
  const b=projectPoint(p),a=lookup(p)
  if((!b.visible||(!$('spill').checked&&p[2]===0&&n===1))&&!a)return
  const q=a&&weights.length?a.q:mapped(b)
  points.push({p,q,n,a})
 }
 for(let i=0;i<xs.length;i++)for(let j=0;j<ys.length;j++)for(let k=0;k<zs.length;k++){
  let n=+(i<2)+(j<2)+(k<2)
  if(n>=3-mode)add([xs[i],ys[j],-zs[k]],n)
 }
 for(let a of anchors)if(!points.some(r=>same(r.p,a.p)))add(a.p,0)
 let r=points.find(r=>same(r.p,active))||points[0]
 active=r?.p
 if(r)U.targetPin.value.set(...r.q)
 let risk=false
 for(let a of anchors){
  for(const [dx,dy] of [[0,0],[.02,0],[-.02,0],[0,.02],[0,-.02]]){
   let xx=1,xy=0,yx=0,yy=1
   weights.forEach(([wx,wy],i)=>{
    let x=a.q[0]+dx-anchors[i].q[0],y=a.q[1]+dy-anchors[i].q[1],k=U.falloff.value
    let m=-20*k*k*Math.max(0,1-k*Math.hypot(x,y))**3
    xx+=wx*m*x;xy+=wx*m*y;yx+=wy*m*x;yy+=wy*m*y
   })
   if(xx*yy-xy*yx<=0)risk=true
  }
 }
 syncOutput()
 $('fold').hidden=!risk
 let rms=Math.sqrt(bases.reduce((v,b,i)=>v+dist(b,anchors[i].q)**2,0)/Math.max(1,bases.length))*rt.height
 $('readout').textContent=(r?'XYZ m  '+[active[0],active[1],-active[2]].map(x=>x.toFixed(2)).join(' · '):'No visible points')+'  /  Lens RMS '+rms.toFixed(1)+' px'+(bases.some(b=>!b.visible)?' · Outside lens':'')
}
function paintBoard(){
 const h=Math.min(board.clientWidth/A,board.clientHeight)
 if(!h)return
 if(board.height!==Math.round(board.clientHeight*2)||board.width!==Math.round(board.clientWidth*2)){board.width=board.clientWidth*2;board.height=board.clientHeight*2}
 ctx.resetTransform();ctx.clearRect(0,0,board.width,board.height);ctx.setTransform(2,0,0,2,board.clientWidth-h*A,board.clientHeight-h)
 ctx.drawImage($('stage'),0,$('stage').height-rt.height,rt.width,rt.height,0,0,A*h,h)
 handles(ctx,h)
}
function handles(ctx,h){
 for(const {p,q,n,a} of points){
  const x=q[0]*h,y=(1-q[1])*h,sel=same(p,active),r=sel?8:n===3?6:a?5:n===2?3.5:2
  ctx.beginPath()
  if(n===3)ctx.rect(x-r,y-r,r*2,r*2);else ctx.arc(x,y,r,0,Math.PI*2)
  ctx.fillStyle=sel?'#ff9144':a?'#48ffca':'#f2f6fa';ctx.fill();ctx.strokeStyle='#13191d';ctx.lineWidth=1.4;ctx.stroke()
 }
}
function snapshot(){
 historyPins.push(structuredClone({anchors,settings,mount,active}))
 if(historyPins.length>80)historyPins.shift()
}
$('editPins').onclick=()=>{
 dragging=null;hideBar=false;editing=!editing;$('fly').disabled=editing;board.hidden=$('panelPins').hidden=!editing
 $('tabPins').classList.toggle('active',editing)
 if(editing){selectPanel('tabPins');$('panePins').scrollTop=0}
 $('editPins').textContent=editing?'Done':'Calibrate'
 if(editing){
  oldLayers=[architecture,guide,art,sendEdges];sendEdges=false;architecture=false;guide=true;art=false
  if(document.hasFocus())board.focus()
 }else [architecture,guide,art,sendEdges]=oldLayers
 size();update()
}
$('density').onchange=$('reach').oninput=$('warp').onchange=refreshPins
$('nextPin').onclick=()=>{active=points[(points.findIndex(r=>same(active,r.p))+1)%points.length]?.p;refreshPins();if(document.hasFocus())board.focus()}
function movePin(q,save=true){
 if(!active)return
 if(!$('warp').checked)return notice('Enable Warp to edit points')
 let a=lookup(active)
 if(!a&&anchors.length>=32)return notice('32 pins reached')
 q=[T.MathUtils.clamp(q[0],0,A),T.MathUtils.clamp(q[1],0,1)]
 if(anchors.some(b=>b!==a&&dist(q,b.q)<.012))return notice('Too close to another pin')
 if(save)snapshot()
 if(a)a.q=q;else anchors.push({p:active,q})
 refreshPins()
}
const selected=()=>points.find(r=>same(active,r.p))
$('keep').onclick=()=>{if(selected())movePin(selected().q);if(document.hasFocus())board.focus()}
$('removePin').onclick=()=>{snapshot();anchors=anchors.filter(a=>!same(active,a.p));refreshPins()}
$('clearPin').onclick=()=>{snapshot();anchors=[];refreshPins()}
$('undoPin').onclick=()=>{const s=historyPins.pop();if(s){anchors=s.anchors;active=s.active;Object.assign(settings,s.settings);Object.assign(mount,s.mount);update()}}
function nearPin(e,element){
 const b=element.getBoundingClientRect(),h=Math.min(b.width/A,b.height)
 const q=[A/2+(e.clientX-b.left-b.width/2)/h,.5-(e.clientY-b.top-b.height/2)/h]
 let r=points.reduce((best,r)=>!best||dist(q,r.q)<dist(q,best.q)?r:best,null)
 if(!r||dist(q,r.q)*h>14)return
 return {r,h}
}
function bindPins(element){
element.onpointerdown=e=>{
 if(!editing||e.button!==0)return
 const hit=nearPin(e,element);if(!hit)return
 const {r,h}=hit
 active=r.p;dragging={x:e.x,y:e.y,q:r.q,h,start:true,element};element.setPointerCapture(e.pointerId);refreshPins()
}
element.onpointermove=e=>{
 const d=dragging;if(!d||d.element!==element||!editing)return
 movePin([d.q[0]+(e.x-d.x)/d.h,d.q[1]-(e.y-d.y)/d.h],d.start);d.start=false
}
element.onlostpointercapture=()=>{if(dragging?.element===element)dragging=null}
}
bindPins(board)
function nudge(e){
 if(!editing||!selected()||['INPUT','SELECT'].includes(e.target.tagName))return
 let v={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowDown:[0,-1],ArrowUp:[0,1]}[e.key]
 if(v){e.preventDefault();movePin(selected().q.map((x,i)=>x+v[i]*(e.shiftKey?10:1)/rt.height),!e.repeat)}
}
addEventListener('keydown',nudge)
function fitLens(seed,training){
 const poly=seed.law===4
 const keys=['pitch','yaw','roll','diameter',...(poly?['b1','b2','b3']:[])]
 const residual=s=>{let fn=projector(s);return training.flatMap(a=>fn(a.p).map((x,i)=>(x-a.q[i])*rt.height))}
 const sum=v=>v.reduce((a,x)=>a+x*x,0)
 let s={...seed},v=residual(s),lambda=.01
 for(let iter=0;iter<40;iter++){
  let cols=keys.map(k=>residual({...s,[k]:s[k]+.0001}).map((x,i)=>(x-v[i])*10000))
  let dot=(a,b)=>a.reduce((t,x,i)=>t+x*b[i],0)
  let delta=linear(cols.map((a,i)=>[...cols.map((b,j)=>dot(a,b)+(i===j?lambda*(1+dot(a,a)):0)),-dot(a,v)]))
  let trial={...s}
  keys.forEach((k,i)=>{let {min,max}=sliders.find(x=>x.key===k);trial[k]=T.MathUtils.clamp(s[k]+delta[i][0],min,max)})
  let w=residual(trial)
  if(sum(w)<sum(v)){v=w;s=trial;lambda*=.5}else lambda*=4
 }
 return {s,error:Math.sqrt(sum(v)/training.length)}
}
function applyFit({s,error}){
 const predict=projector(s)
 if(anchors.some(a=>!predict(a.p).visible))return tell('Fit loses a target. Check the field or lens center.')
 snapshot();Object.assign(settings,s);update();tell('Lens fit · '+error.toFixed(2)+' px RMS before local warp')
}
$('solve').onclick=()=>{
 const poly=settings.law===4
 if(anchors.length<(poly?8:4))return tell(poly?'Pin at least 8 points at varied radii':'Pin at least 4 distributed points')
 applyFit(fitLens(settings,anchors))
}
$('compare').onclick=()=>{
 if(anchors.length<9)return tell('Pin 9 or more landmarks across the image, including the rim and center')
 const span=k=>Math.max(...anchors.map(a=>a.q[k]))-Math.min(...anchors.map(a=>a.q[k]))
 if(span(0)<.3||span(1)<.15)return tell('Distribute pins across both sides and at different heights')
 const results=[]
 for(let law=0;law<=4;law++){
  if(law===3&&settings.fov>180)continue
  const seed={...settings,law,b1:0,b2:0,b3:0}
  let total=0
  for(let i=0;i<anchors.length;i++){
   const fit=fitLens(seed,anchors.filter((_,j)=>i!==j))
   const q=projector(fit.s)(anchors[i].p)
   if(!q.visible){total=Infinity;break}
   total+=dist(q,anchors[i].q)**2
  }
  results.push({law,score:Math.sqrt(total/anchors.length)*rt.height,fit:fitLens(seed,anchors)})
 }
 $('scores').replaceChildren()
 for(const {law,score,fit} of results.sort((a,b)=>a.score-b.score)){
  const b=document.createElement('button'),label=document.createElement('span')
  b.textContent=$('law').options[law].textContent
  label.textContent=isFinite(score)?score.toFixed(2):'Clipped'
  b.disabled=!isFinite(score);b.append(label);b.onclick=()=>applyFit(fit)
  $('scores').append(b)
 }
}
const films=[null,null,null,null],wallWidth=i=>i%2?D:2*W,fullBox=i=>[0,0,wallWidth(i),H]
let boxes=films.map((_,i)=>fullBox(i)),names=['','','','']
const face=()=>$('face').selectedIndex
const inputs=['Left m','Base m','Width m','Height m'].map((name,j)=>{
 const label=document.createElement('label'),input=document.createElement('input')
 label.append(name,input);$('coords').append(label);input.type='number';input.step=.01
 input.onchange=()=>{
  const b=boxes[face()],v=input.valueAsNumber
  if(Number.isFinite(v))b[j]=v
  for(let i=0;i<2;i++){
   let max=i?H:wallWidth(face())
   b[i+2]=T.MathUtils.clamp(b[i+2],.01,max)
   b[i]=T.MathUtils.clamp(b[i],0,max-b[i+2])
  }
  showWalls()
 }
 return input
})
function showWalls(){
 let i=face(),mode=$('placementMode').selectedIndex
 $('screens').hidden=mode!==2;$('belt').hidden=mode!==1
 $('angle').textContent=$('wrap').value+'°';U.wrapShift.value=+$('wrap').value/360
 U.wallMode.value=mode
 $('fileLabel').textContent=films[i]?.name||(names[i]?'Relink · '+names[i]:'Empty')
 inputs.forEach((el,j)=>el.value=+boxes[i][j].toFixed(4))
 boxes.forEach((b,j)=>{
  U.boxes.value[j].set(...b)
  const v=films[j]?.video
  if(v){if(mode===2&&!paused)v.play().catch(()=>tell('Press Play to start wall video'));else v.pause()}
 })
 dirty=true
}
$('face').onchange=$('wrap').oninput=showWalls
$('placementMode').onchange=()=>{
 if($('placementMode').selectedIndex===1&&source!==4)tell('Open an image or movie to wrap around the walls')
 showWalls();update()
}
$('pick').onclick=()=>$('wallFile').click()
function release(i){
 let f=films[i];if(f){f.video?.pause();f.tex.dispose();URL.revokeObjectURL(f.url)}
 films[i]=null;U['film'+i].value=null;names[i]=''
}
$('erase').onclick=()=>{release(face());showWalls()}
$('wallFile').onchange=async e=>{
 let f=e.target.files[0],i=face();if(!f)return;e.target.value=''
 let url=URL.createObjectURL(f),tex,video,ratio
 try{
  if(f.type.startsWith('video')){
   video=document.createElement('video');video.muted=video.loop=video.playsInline=true
   await new Promise((ok,bad)=>{video.onloadeddata=ok;video.onerror=bad;video.src=url})
   tex=new T.VideoTexture(video);ratio=video.videoWidth/video.videoHeight
  }else{tex=await new T.TextureLoader().loadAsync(url);ratio=tex.image.width/tex.image.height}
  tex.colorSpace=T.SRGBColorSpace
  release(i);names[i]=f.name;films[i]={url,tex,video,ratio,name:f.name};U['film'+i].value=tex
  showWalls();update()
 }catch{URL.revokeObjectURL(url);tell('Unable to open wall media')}
}
$('fill').onclick=()=>{boxes[face()]=fullBox(face());showWalls()}
$('centerWall').onclick=()=>{let b=boxes[face()];b[0]=(wallWidth(face())-b[2])/2;b[1]=(H-b[3])/2;showWalls()}
$('fitWall').onclick=()=>{
 let i=face(),r=films[i]?.ratio||16/9,h=Math.min(H,wallWidth(i)/r)
 boxes[i]=[0,0,h*r,h];$('centerWall').click()
}
function restoreExtras(j,only){
 const c=j.calibration??{anchors:[],reach:16,warp:true},w=j.walls??{boxes:films.map((_,i)=>fullBox(i)),shift:0,mode:0,names:['','','','']}
 const valid=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(Number.isFinite)
 if(!Array.isArray(c.anchors)||c.anchors.length>32||typeof c.warp!=='boolean'||!Number.isFinite(c.reach)||c.reach<3||c.reach>45)throw Error()
 for(const {p,q} of c.anchors)if(!valid(p,3)||!valid(q,2)||Math.abs(p[0])>W+.001||p[1]<0||p[1]>H+.001||p[2]>0||p[2]<-D-.001||q[0]<0||q[0]>A||q[1]<0||q[1]>1)throw Error()
 if(![0,1,2].includes(w.mode)||!Number.isFinite(w.shift)||!Array.isArray(w.boxes)||w.boxes.length!==4||w.boxes.some((b,i)=>!valid(b,4)||b[0]<0||b[1]<0||b[2]<=0||b[3]<=0||b[0]+b[2]>wallWidth(i)+.001||b[1]+b[3]>H+.001)||!Array.isArray(w.names)||w.names.length!==4||w.names.some(n=>typeof n!=='string'))throw Error()
 anchors=c.anchors;active=Number.isInteger(c.selectedIndex)?anchors[c.selectedIndex]?.p:null;historyPins.length=0;$('reach').value=c.reach;$('warp').checked=c.warp
 dragging=null;$('density').selectedIndex=c.density??0
 if(only)return
 boxes=w.boxes;films.forEach((f,i)=>{if(f&&f.name!==w.names[i])release(i)});names=w.names
 $('placementMode').selectedIndex=w.mode;$('wrap').value=w.shift;showWalls()
}
showWalls()
const overlays=new Map(),storageKey='arc-f9.calibrations.v1'
let library=[],chosen='',hideBar=false
try{const saved=JSON.parse(localStorage.getItem(storageKey)||'[]');if(Array.isArray(saved))library=saved.filter(x=>x&&typeof x.id==='string'&&typeof x.name==='string')}catch{}
function libraryMenus(){
 for(const menu of [$('library'),...[...overlays.values()].map(x=>x.menu)]){
  menu.replaceChildren()
  for(const entry of library){
   const o=menu.ownerDocument.createElement('option');o.value=entry.id;o.textContent=entry.name;menu.append(o)
  }
  if(!library.length)menu.add(new Option('No saved calibrations',''))
  menu.disabled=!library.length
  menu.value=chosen||library[0]?.id||''
  menu.onchange=()=>{chosen=menu.value;libraryMenus()}
 }
 $('recall').disabled=!library.length
}
function notice(text){
 tell(text)
 for(const {note} of overlays.values()){
  note.textContent=text
  clearTimeout(note.timer);note.timer=setTimeout(()=>note.textContent='',3500)
 }
}
function calibration(){
 const j=profile()
 delete j.walls;delete j.audience;delete j.display
 j.format='arc-f9-calibration-1';j.calibration.density=$('density').selectedIndex
 return j
}
function saveLocal(name){
 const id=Date.now().toString(),base=name.trim()||new Date().toLocaleString()
 let label=base,n=2
 while(library.some(x=>x.name===label))label=base+' ('+(n++)+')'
 const list=[{id,name:label,data:structuredClone(calibration())},...library]
 try{localStorage.setItem(storageKey,JSON.stringify(list))}
 catch{return notice('Storage unavailable. Use Export JSON in Studio.')}
 library=list;chosen=id;libraryMenus();notice('Saved · '+label)
}
function recall(data){
 try{
  if(!data?.calibration||!['arc-f9-calibration-1','arc-f9-2'].includes(data.format))throw Error()
  const j=structuredClone(data)
  if($('keepLens').checked){
   Object.assign(j.correction,opticsOnly(settings))
   Object.assign(j.virtualMount,opticsOnly(mount))
  }
  applyProfile(j,true)
  notice('Calibration restored · '+anchors.length+(anchors.length===1?' pin':' pins')+($('keepLens').checked?' · Lens retained':''))
 }catch{notice('Invalid calibration file')}
}
$('storeCal').onclick=()=>{saveLocal($('calName').value);$('calName').value=''}
$('recall').onclick=()=>{const entry=library.find(x=>x.id===$('library').value);if(entry)recall(entry.data)}
$('exportCal').onclick=()=>download('calibration.json',new Blob([JSON.stringify(calibration(),null,2)],{type:'application/json'}))
$('importCal').onclick=()=>$('calFile').click()
$('calFile').onchange=async e=>{
 const f=e.target.files[0];if(!f)return;e.target.value=''
 try{recall(JSON.parse(await f.text()))}catch{notice('Invalid calibration file')}
}
function outputKey(e){
 if(e.target.closest?.('input,select,textarea')||e.metaKey||e.altKey||e.ctrlKey)return
 if(e.code==='KeyK'&&!e.repeat){$('editPins').click();return}
 if(!editing)return
 if(!e.repeat){
  const command={KeyN:'nextPin',KeyP:'keep',KeyZ:'undoPin',Delete:'removePin',Backspace:'removePin',KeyS:'storeCal'}[e.code]
  if(command){e.preventDefault();$(command).click()}
  if(e.code==='KeyH'){hideBar=!hideBar;syncOutput()}
  if(['Digit1','Digit2','Digit3'].includes(e.code)){$('density').selectedIndex=Number(e.key)-1;refreshPins()}
 }
}
function addOverlay(win){
 const doc=win.document,canvas=doc.createElement('canvas'),bar=doc.createElement('div')
 canvas.id='projectPins'
 canvas.style.cssText='position:fixed;inset:0;z-index:20;width:100vw;height:100vh;touch-action:none;pointer-events:auto;cursor:crosshair'
 bar.style.cssText='position:fixed;top:8px;left:8px;z-index:21;max-width:calc(100vw - 16px);color:white;font:13px system-ui;cursor:auto'
 bar.innerHTML='<div style="display:flex;flex-wrap:wrap;gap:4px;padding:6px;background:#12171fee;border-radius:7px;align-items:center"><select aria-label="Handles"><option>Corners</option><option>Seams</option><option>Grid</option></select><button data-act="nextPin">Next</button><button data-act="keep">Pin</button><button data-act="removePin">Unpin</button><button data-act="undoPin">Undo</button><button data-act="warp">Warp</button><input placeholder="Name" maxlength="48" aria-label="Calibration name" style="width:90px"><button data-store>Save</button><select aria-label="Saved calibrations" style="max-width:146px"></select><button data-act="recall">Restore</button><button data-hide>Hide · H</button><button data-act="editPins" style="background:#adedd8;color:black">Done · K</button></div><span style="background:#151a1f"></span>'
 const [density,menu]=bar.querySelectorAll('select'),note=bar.querySelector('span'),name=bar.querySelector('input')
 for(const el of bar.querySelectorAll('button,select,input')){
  el.style.cssText+=';font:13px system-ui;padding:5px;border:1px solid #50555c;border-radius:4px;box-sizing:border-box;height:30px'
  if(el.dataset.act!=='editPins'){el.style.background='#24292f';el.style.color='white'}
  if(el.dataset.act)el.onclick=()=>{el.blur();$(el.dataset.act).click()}
 }
 bar.querySelector('[data-store]').onclick=()=>{saveLocal(name.value);name.value=''}
 bar.querySelector('[data-hide]').onclick=()=>{hideBar=true;syncOutput()}
 bar.ondblclick=e=>e.stopPropagation()
 density.onchange=()=>{$('density').selectedIndex=density.selectedIndex;density.blur();refreshPins()}
 doc.body.append(canvas,bar)
 bindPins(canvas)
 overlays.set(win,{canvas,bar,menu,density,note})
 libraryMenus();syncOutput()
 win.addEventListener('resize',syncOutput)
}
function syncOutput(){
 for(const [win,{canvas,bar,density}] of overlays){
  if(win.closed)continue
  const show=editing&&(win!==window||out)
  canvas.style.display=show?'block':'none';bar.style.display=show&&!hideBar?'block':'none'
  if(!show)continue
  const toggle=bar.querySelector('[data-act=warp]')
  toggle.textContent=$('warp').checked?'Warp on':'Warp off'
  toggle.style.color=$('warp').checked?'#adedd8':'#ffa975'
  density.selectedIndex=$('density').selectedIndex
  const w=win.innerWidth,h=win.innerHeight,ratio=Math.min(win.devicePixelRatio||1,2)
  canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio)
  const context=canvas.getContext('2d'),height=Math.min(h,w/A)
  context.setTransform(ratio,0,0,ratio,(w-height*A)*ratio/2,(h-height)*ratio/2)
  handles(context,height)
 }
}
// Intrinsics use normalized raster units and are independent of the installation pose.
const lensKeys=['law','fov','diameter','cx','cy','b1','b2','b3']
const opticsOnly=s=>Object.fromEntries(lensKeys.map(k=>[k,s[k]]))
const lensData=()=>({format:'arc-f9-lens-1',correction:opticsOnly(settings)})
const lensStorage='arc-f9.lenses.v1'
let lenses=[]
try{
 const records=JSON.parse(localStorage.getItem(lensStorage)||'[]')
 if(Array.isArray(records))lenses=records.filter(r=>typeof r?.name==='string'&&r.data)
}catch{}
function listLenses(){
 const menu=$('lensLibrary')
 menu.replaceChildren(...lenses.map((r,i)=>new Option(r.name,String(i))))
 if(!lenses.length)menu.add(new Option('No saved lenses',''))
 menu.disabled=$('applyLens').disabled=!lenses.length
}
function restoreLens(data){
 if(!['arc-f9-lens-1','arc-f9-calibration-1','arc-f9-2','arc-f9-1'].includes(data?.format)||!data.correction)throw Error()
 const next=opticsOnly(data.correction)
 if(data.format!=='arc-f9-lens-1'&&next.law!==4)for(const k of ['b1','b2','b3'])next[k]??=0
 if(![0,1,2,3,4].includes(next.law)||next.law===3&&next.fov>180)throw Error()
 for(const k of lensKeys.slice(1)){
  const {min,max}=sliders.find(s=>s.p===settings&&s.key===k)
  if(!Number.isFinite(next[k])||next[k]<min||next[k]>max)throw Error()
 }
 snapshot();Object.assign(settings,next);update()
 notice('Lens applied · '+$('law').selectedOptions[0].textContent+(anchors.length?' · Check pin alignment':''))
}
$('saveLens').onclick=()=>{
 const base=$('lensName').value.trim()||$('law').selectedOptions[0].textContent+' · '+settings.fov+'°'
 let name=base,n=2
 while(lenses.some(r=>r.name===name))name=base+' ('+(n++)+')'
 const records=[{name,data:lensData()},...lenses]
 try{localStorage.setItem(lensStorage,JSON.stringify(records))}catch{return notice('Storage unavailable. Use Export lens JSON.')}
 lenses=records;listLenses();$('lensName').value='';notice('Saved lens · '+name)
}
$('applyLens').onclick=()=>{try{restoreLens(lenses[$('lensLibrary').selectedIndex].data)}catch{notice('Invalid lens preset')}}
$('lensExport').onclick=()=>download('lens.json',new Blob([JSON.stringify(lensData(),null,2)],{type:'application/json'}))
$('lensImport').onclick=()=>$('lensFile').click()
$('lensFile').onchange=async e=>{
 const f=e.target.files[0];if(!f)return;e.target.value=''
 try{restoreLens(JSON.parse(await f.text()))}catch{notice('Invalid lens file · settings unchanged')}
}
listLenses()

addOverlay(window)
addEventListener('keydown',outputKey)

refreshMode();size();update();setView('orbit');tick()
}
start().catch(e=>{console.error(e);$('size').textContent='Unable to start · '+e.message})
