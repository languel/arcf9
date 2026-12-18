globalThis.ProgressEvent ??= class {}
import fs from 'node:fs'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
const b=fs.readFileSync(process.argv[2]),n=b.readUInt32LE(12)
const json=JSON.parse(b.toString('utf8',20,20+n))
delete json.images;delete json.textures;delete json.materials;delete json.meshes
json.nodes.forEach(o=>{delete o.mesh;delete o.skin})
json.buffers[0].uri='data:application/octet-stream;base64,'+b.subarray(28+n).toString('base64')
const {scene,animations}=await new GLTFLoader().parseAsync(JSON.stringify(json),'')
const keys='pelvis spine_03 neck_01 Head upperarm_l lowerarm_l hand_l upperarm_r lowerarm_r hand_r thigh_l calf_l foot_l ball_l thigh_r calf_r foot_r ball_r'.split(' ').map(k=>scene.getObjectByName(k))
const mix=new T.AnimationMixer(scene),data={}
for(const key of ['Walk_Loop','Push_Loop','Swim_Idle_Loop','Idle_Talking_Loop','Spell_Simple_Idle_Loop','Sprint_Loop']){
 const clip=animations.find(a=>a.name===key)
 mix.stopAllAction();mix.clipAction(clip).play()
 const count=Math.round(clip.duration*30)
 data[key]=Array.from({length:count},(_,i)=>{
  mix.setTime(i*clip.duration/count);scene.updateMatrixWorld()
  return keys.flatMap(o=>o.getWorldPosition(new T.Vector3()).toArray().map(v=>Math.round(v*1000)/1000))
 })
 console.log(key,count,data[key][0].join(' '))
}
fs.writeFileSync(new URL('../assets/demos/unstill/steps.json', import.meta.url),JSON.stringify(data))
