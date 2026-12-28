'use strict';
// Encode shelf-size versions of the existing prints. The full-size case,
// screenshot viewer, logo sources and game assets remain unchanged.
const fs=require('node:fs'),path=require('node:path'),sharp=require('sharp');
const {createHash}=require('node:crypto');
const sha=b=>createHash('sha256').update(b).digest('hex');
const source=path.resolve(__dirname,'../../original-case-assets');
const widths={
  'manager-spine-ivory.png':1088,'morogue-spine-wide.png':1088,
  'moratales-spine-cafe.png':1088,'velmora-tales-spine-wide.png':1088,
  'velmora-tales-artwork.png':800,'morogue-cover-art.png':768,
  'moratales-cover-source.png':960,'manager-menu.png':1024,
  'velmora-tales-logo.png':1024,'comp-run/comp-run-logo.png':1024,
  'velmora-tales-spine-logo.png':1088,'manager-logo-clean.png':1088,
  'comp-run/cover-art.webp':768,'comp9/cover.webp':768,
  'comp-run/comp-run-spine-logo.png':960,'moratales-logo.png':1024,'morogue-logo.png':1024
};
async function encode(){
  const result={};
  for(const [file,width] of Object.entries(widths)){
    const input=fs.readFileSync(path.join(source,file));
    const original=await sharp(input).metadata();
    const {data,info}=await sharp(input).resize({width,withoutEnlargement:true})
      .webp({quality:original.hasAlpha?92:85,alphaQuality:100,effort:5}).toBuffer({resolveWithObject:true});
    if(data.length>=input.length)continue;
    const name='/rc041-'+sha(data).slice(0,16)+'-shelf-'+file.replaceAll('/','-').replace(/\.\w+$/,'.webp');
    result[file]={name,data,sourceSha:sha(input),sourceBytes:input.length,outputBytes:data.length,
      sourcePixels:original.width*original.height,outputPixels:info.width*info.height};
  }
  return result;
}
module.exports=encode;
if(require.main===module)encode().then(items=>{
  console.table(Object.values(items).map(({name,sourceBytes,outputBytes})=>({name,sourceBytes,outputBytes})));
  for(const key of ['sourceBytes','outputBytes','sourcePixels','outputPixels'])console.log(key,Object.values(items).reduce((sum,a)=>sum+a[key],0));
});
