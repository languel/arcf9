import fs from 'node:fs'
import {build} from 'esbuild'
const js=(await build({entryPoints:['app.js'],bundle:true,minify:true,write:false,loader:{'.ply':'binary','.jpg':'binary','.png':'binary','.mp4':'binary','.glb':'binary','.glsl':'text'},legalComments:'inline'})).outputFiles[0].text
const html=fs.readFileSync('template.html','utf8').replace('/*BUNDLE*/',()=>js.replaceAll('</script','<\\/script'))
fs.writeFileSync('ARC F9 Studio 16.html',html)
