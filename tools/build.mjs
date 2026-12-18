import fs from 'node:fs'
import {build} from 'esbuild'

const pages = process.argv.includes('--pages')
const template = fs.readFileSync('src/template.html','utf8')
const dest = pages ? 'dist' : '.'
const result = await build({
  entryPoints:['src/app.js'], bundle:true, minify:true, write:false,
  outdir:dest, assetNames:'assets/[name]-[hash]', legalComments:'inline',
  loader:{'.jpg':'binary','.png':'binary','.ply':'binary','.glb':'binary','.mp4':'binary','.glsl':'text'},
  plugins: pages ? [{
    name:'external-demos',
    setup(builder){
      builder.onLoad({filter:/\/assets\/demos\/.*\.(jpg|glb|mp4|ply)$/}, ({path}) =>
        ({contents:fs.readFileSync(path),loader:'file'}))
    }
  }] : []
})
for (const file of result.outputFiles) {
  if (file.path.endsWith('.js')) {
    const html=template.replace('/*BUNDLE*/',()=>file.text.replaceAll('</script','<\\/script'))
    fs.mkdirSync(dest,{recursive:true})
    fs.writeFileSync(pages?'dist/index.html':`ARC F9 Studio.html`,html)
  } else {
    fs.mkdirSync('dist/assets',{recursive:true})
    fs.writeFileSync(file.path,file.contents)
  }
}
