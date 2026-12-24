'use strict'
const customTools={}
let netPromise
async function foregroundNet(){
  await library('cutout')
  if(!netPromise){
    netPromise=(async()=>{
      const decode=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
      const [weights,wasm,loader]=foregroundData
      // A blob module has no relative URL base. The WASM bytes are provided below.
      const moduleCode=loader.replace('new URL("ort-wasm-simd-threaded.wasm",import.meta.url)','new URL("ort-wasm-simd-threaded.wasm",location.href)')
      const url=URL.createObjectURL(new Blob([moduleCode],{type:'text/javascript'}))
      ort.env.wasm.numThreads=1
      ort.env.wasm.wasmPaths={mjs:url}
      ort.env.wasm.wasmBinary=decode(wasm)
      try{return await ort.InferenceSession.create(decode(weights),{executionProviders:['wasm']})}
      finally{URL.revokeObjectURL(url)}
    })().catch(err=>{netPromise=null;throw err})
  }
  return netPromise
}
studios.cutout={accept:photoTypes,action:'Remove background',load:previewImage,
  hint:'Best for a single, distinct subject. The local U²-Net model loads on first use (about 21 MB). Adjust the edge if fine details disappear.',
  fields:pair(select('back','Background',['Transparent','White','Custom color']),field('tint','Custom color','#88bbff','color'))+
    field('bias','Edge adjustment • trim to expand',0,'range','min="-40" max="40" step="1"'),
  async run(ctx,v){
    const img=ctx.photo,w=img.width,h=img.height
    if(ctx.maskSource!==img){
      ctx.status('Loading the local AI model…')
      const net=await foregroundNet()
      ctx.status('Separating the foreground…')
      const input=scaled(img,320,320,'white').getContext('2d').getImageData(0,0,320,320).data
      const n=320*320,x=new Float32Array(n*3)
      let max=1
      for(let i=0;i<n;i++)max=Math.max(max,input[4*i],input[4*i+1],input[4*i+2])
      for(let i=0;i<n;i++)for(let c=0;c<3;c++)x[c*n+i]=(input[i*4+c]/max-[.485,.456,.406][c])/[.229,.224,.225][c]
      const results=await net.run({[net.inputNames[0]]:new ort.Tensor('float32',x,[1,3,320,320])})
      const raw=results[net.outputNames[0]].data
      let lo=Infinity,hi=-Infinity
      for(const p of raw){lo=Math.min(lo,p);hi=Math.max(hi,p)}
      check(hi-lo>.05,'No clear subject detected. Try a closer crop.')
      ctx.mask=raw.map(p=>(p-lo)/(hi-lo))
      ctx.maskSource=img
    }
    const mask=surface(320,320),g=mask.getContext('2d'),data=g.createImageData(320,320)
    for(let i=0;i<ctx.mask.length;i++){
      const a=ctx.mask[i]
      data.data[i*4+3]=255*(a+(+v.bias/100)*4*a*(1-a))
    }
    g.putImageData(data,0,0)
    const out=scaled(img,w,h),p=out.getContext('2d')
    p.globalCompositeOperation='destination-in';p.imageSmoothingQuality='high';p.drawImage(mask,0,0,w,h)
    if(v.back!=='Transparent'){
      p.globalCompositeOperation='destination-over';p.fillStyle=v.back==='White'?'white':v.tint;p.fillRect(0,0,w,h)
    }
    out.className='checker'
    return imageResult(ctx,out,stem(ctx.files[0])+'-cutout')
  }}
studios.enlarge={accept:photoTypes,load:previewImage,action:'Upscale image',
  hint:'Use Lanczos for photos or sharp square pixels for pixel art. Enlargement resamples existing detail. Output is limited to 32 megapixels.',
  fields:pair(select('scale','Scale',['2×','3×','4×']),select('method','Method',['Lanczos','Pixel art']))+number('sharpness','Photo sharpening (%)',55,0,150),
  async run(ctx,v){
    const src=ctx.photo,s=parseInt(v.scale),out=surface(src.width*s,src.height*s)
    ctx.status('Resampling '+out.width+' × '+out.height+' pixels…')
    if(v.method==='Pixel art'){
      const g=out.getContext('2d');g.imageSmoothingEnabled=false;g.drawImage(src,0,0,out.width,out.height)
    }else{
      await library('scale')
      await pica({features:['js','wasm']}).resize(src,out,{filter:'lanczos3',unsharpAmount:+v.sharpness,unsharpRadius:1,unsharpThreshold:3})
    }
    return imageResult(ctx,out,stem(ctx.files[0])+'-'+s+'x')
  }}
function formats(file){
  const ext=file.name.split('.').pop().toLowerCase()
  if(photoTypes.split(',').includes(file.type)||['jpg','jpeg','gif','png','bmp','webp'].includes(ext))return ['PNG','JPEG','WebP','PDF']
  if(file.type.startsWith('audio/')||['mp3','wav','flac','m4a','ogg','aac'].includes(ext))return ['WAV']
  return ({pdf:['PNG','JPEG','TXT'],csv:['XLSX','JSON'],tsv:['JSON'],xlsx:['CSV'],json:['CSV'],docx:['TXT','PDF'],txt:['PDF'],md:['PDF','HTML'],srt:['WebVTT'],vtt:['SRT']})[ext]||[]
}
async function plainPDF(ctx,text,name){
  check(text.trim(),'No text to convert.')
  const doc=await newDoc()
  const blocks=text.replace(/\r/g,'').split('\n')
  const font=await doc.embedFont(PDFLib.StandardFonts.Helvetica)
  const clean=text.replace(/[\r\n\t]/g,' ')
  try{font.encodeText(clean)}catch{return report(ctx,name,'',[['',text]],name,'#1758ed')}
  let page=doc.addPage([595,842]),y=785
  function line(row){
    if(y<48){page=doc.addPage([595,842]);y=785}
    page.drawText(row,{x:48,y,size:11,font});y-=16
  }
  for(const block of blocks){
    let row=''
    for(const word of block.replace(/\t/g,'    ').split(/( +)/)){
      if(row&&font.widthOfTextAtSize(row+word,11)>499){line(row);row=''}
      for(const ch of word){
        if(font.widthOfTextAtSize(row+ch,11)>499){line(row);row=''}
        row+=ch
      }
    }
    line(row)
  }
  await writePDF(ctx,doc,name)
}
studios.convert={accept:'',action:'Convert file',fields:select('target','Convert to',['Choose a file first']),
 hint:'Choose an image, PDF, DOCX, plain text, Markdown, spreadsheet, JSON, subtitle or browser-readable audio file. Only compatible outputs appear. Word and Markdown to PDF preserve plain text.',
 load(ctx,file){
    const opts=formats(file)
    ctx.control('target').replaceChildren(...opts.map(s=>new Option(s,s)))
    check(opts.length,'This format has no converter yet. Try ZIP Creator to package it.')
    ctx.stage.textContent=file.name+' • '+sizeOf(file.size)
 },
 async run(ctx,v){
   const f=ctx.files[0],ext=f.name.split('.').pop().toLowerCase(),target=v.target
   check(formats(f).includes(target),'Select an available output.')
   if(target==='PDF'){
     if(ext==='docx'){
       let text=''
       await studios.docx.run({...ctx,text:t=>{text=t}})
       return plainPDF(ctx,text,stem(f))
     }
     if(['txt','md'].includes(ext))return plainPDF(ctx,await f.text(),stem(f))
     return studios.photos.run(ctx,{paper:'Fit photo'})
   }
   if(target==='HTML')return studios.markdown.run(ctx,{source:await f.text()})
   if(ext==='pdf')return target==='TXT'?studios.extract.run(ctx,{}):studios.render.run(ctx,{format:target,dpi:144})
   if(ext==='docx')return studios.docx.run(ctx,{})
   if(['srt','vtt'].includes(ext))return studios.captions.run(ctx,{shift:0,format:target})
   if(target==='WAV')return studios.trim.run(ctx,{start:0})
   if(target==='XLSX'||ext==='xlsx')return studios.sheet.run(ctx,{})
   if(['CSV','JSON'].includes(target))return studios.records.run(ctx,{})
   const src=await photoCanvas(f),format=target.toLowerCase()
   const out=format==='jpeg'?scaled(src,src.width,src.height,'white'):src
   ctx.results.append(out)
   ctx.result(await encode(out,format,.94),stem(f)+'.'+format)
 }}
function loadList(key,fallback=[]){
  try{const value=JSON.parse(read(key));return Array.isArray(value)?value:fallback}catch{return fallback}
}
