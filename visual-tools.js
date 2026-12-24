'use strict'
// Small display canvases keep editing responsive. Export from the original pixels.
function fitWithin(image,limit,upscale=false){
  const ratio=Math.min(upscale?3:1,limit/Math.max(image.width,image.height))
  return scaled(image,Math.max(1,Math.round(image.width*ratio)),Math.max(1,Math.round(image.height*ratio)),'white')
}
function actionButton(text,fn){
  const el=create('button',text,'action')
  el.type='button';el.onclick=fn
  return el
}
function invalidate(ctx){
  ctx.results.replaceChildren();ctx.status('')
}
function pointerXY(el,e){
  const r=el.getBoundingClientRect()
  return [Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),Math.max(0,Math.min(1,(e.clientY-r.top)/r.height))]
}
function drawFit(canvas,img,x,y,w,h,fit){
  const g=canvas.getContext('2d')
  const factor=(fit==='Fill'?Math.max:Math.min)(w/img.width,h/img.height)
  const width=img.width*factor,height=img.height*factor
  g.save();g.beginPath();g.rect(x,y,w,h);g.clip();g.imageSmoothingQuality='high'
  g.drawImage(img,x+(w-width)/2,y+(h-height)/2,width,height);g.restore()
}
async function imageResult(ctx,canvas,name){
  ctx.results.append(canvas)
  ctx.result(await encode(canvas),name+'.png')
  return canvas.width+' × '+canvas.height+' px'
}
async function previewImage(ctx,file){
  ctx.stage.replaceChildren()
  ctx.photo=await photoCanvas(file)
  ctx.stage.append(fitWithin(ctx.photo,760))
}
studios.decode={accept:photoTypes,action:'Read QR code',load:previewImage,
  hint:'Select a clear image with one QR code. Review the decoded text before using it. Links never open automatically.',
  async run(ctx){
    await library('pixels')
    const image=fitWithin(ctx.photo,2300)
    const pixels=image.getContext('2d').getImageData(0,0,image.width,image.height)
    const code=jsQR(pixels.data,image.width,image.height,{inversionAttempts:'attemptBoth'})
    check(code?.data,'No readable QR code. Crop closer, keep all four edges and try again.')
    ctx.text(code.data,'qr-content.txt')
    return 'Decoded • '+code.data.length+' characters'
  }}
// The OCR engine runs in a disposable worker so it can be stopped by closing the dialog.
async function readEnglish(e){
  try{
    const {lang,pixels,w,h,mode}=e.data
    const core=await TesseractCore({TesseractProgress:()=>{}})
    core.FS.writeFile('/eng.traineddata',new Uint8Array(lang))
    const api=new core.TessBaseAPI()
    if(api.Init('/','eng',1)!==0)throw Error('Could not initialize recognition.')
    api.SetPageSegMode(mode)
    const p=core._malloc(w*h)
    core.HEAPU8.set(new Uint8Array(pixels),p)
    api.SetImage(p,w,h,1,w)
    api.SetSourceResolution(300)
    const text=api.GetUTF8Text(),confidence=api.MeanTextConf()
    postMessage({text,confidence})
  }catch(error){postMessage({error:error.message||String(error)})}
}
studios.ocr={accept:photoTypes,load:previewImage,action:'Extract text',
  fields:select('mode','Text layout',['Single block','Full document','Scattered labels','Single line']),
  hint:'Use a sharp, upright photo of printed English. Choose Full document for columns. The local recognition engine loads on first use. Check names and numbers before copying.',
  async run(ctx,v){
    ctx.status('Loading local English recognition…')
    await library('recognition')
    const image=fitWithin(ctx.photo,2400,true)
    const w=image.width,h=image.height
    const rgba=image.getContext('2d').getImageData(0,0,w,h).data
    const pixels=new Uint8Array(w*h)
    for(let i=0;i<pixels.length;i++)pixels[i]=(rgba[4*i]*77+rgba[4*i+1]*150+rgba[4*i+2]*29)>>8
    const lang=zip.gunzipSync(Uint8Array.from(atob(ocrData[1]),c=>c.charCodeAt(0)))
    const mode={'Single block':6,'Full document':3,'Scattered labels':11,'Single line':7}[v.mode]
    ctx.status('Reading '+w+' × '+h+' pixels…')
    const url=URL.createObjectURL(new Blob([ocrData[0],'\nself.onmessage=',readEnglish.toString()],{type:'text/javascript'}))
    let worker
    try{
      worker=new Worker(url)
      const result=await new Promise((resolve,reject)=>{
        const cancel=()=>reject(Error('Recognition stopped. Try cropping the image.'))
        const timer=setTimeout(cancel,90000)
        ctx.cleanup(()=>{clearTimeout(timer);worker.terminate();cancel()})
        worker.onmessage=e=>{clearTimeout(timer);resolve(e.data)}
        worker.onerror=e=>{clearTimeout(timer);reject(Error(e.message||'Recognition engine unavailable in this browser.'))}
        worker.postMessage({lang,pixels,w,h,mode},[lang.buffer,pixels.buffer])
      })
      check(!result.error,result.error)
      check(result.text?.trim(),'No text found. Try a higher-resolution image or a different layout.')
      ctx.text(result.text.trim(),'recognized.txt')
      return 'Estimated confidence '+result.confidence+'% • Proofread the result'
    }finally{worker?.terminate();URL.revokeObjectURL(url)}
  }}
const fitChoice=select('fit','Photo framing',['Fit','Fill'])
studios.collage={accept:photoTypes,multiple:true,action:'Build collage',
  hint:'Select 2–36 images. Arrows change their order. Fit keeps the whole photo. Fill crops to the cell.',
  fields:pair(number('columns','Columns',2,1,8),select('aspect','Cell shape',['Square','Landscape 4:3','Portrait 4:5']))+
    pair(number('width','Total width (px)',1800,320,5000),number('gap','Border (px)',16,0,100))+pair(fitChoice,field('paper','Background','#ffffff','color')),
  async run(ctx,v){
    const n=ctx.files.length
    check(n>=2&&n<=36,'Select 2 to 36 photos.')
    const cols=Math.min(n,+v.columns),rows=Math.ceil(n/cols),gap=+v.gap
    const w=(+v.width-gap*(cols+1))/cols,h=w*({'Square':1,'Landscape 4:3':.75,'Portrait 4:5':1.25}[v.aspect])
    check(w>=30,'Reduce the border size or increase the output width.')
    const canvas=surface(+v.width,Math.round(rows*h+gap*(rows+1)),v.paper)
    for(const [i,f] of ctx.files.entries()){
      ctx.status('Placing photo '+(i+1)+' of '+n)
      const row=Math.floor(i/cols),offset=(cols-Math.min(cols,n-row*cols))*(w+gap)/2
      const img=await createImageBitmap(f)
      drawFit(canvas,img,gap+offset+i%cols*(w+gap),gap+row*(h+gap),w,h,v.fit)
      img.close()
    }
    return imageResult(ctx,canvas,'collage')
  }}
studios.animate={accept:photoTypes,multiple:true,action:'Create GIF',
  hint:'Select 2–50 still images and arrange them with the arrows. Every frame uses the first photo’s aspect ratio. GIF colors are limited to 256 per frame.',
  fields:pair(number('width','Width (px)',480,64,1200),number('delay','Frame duration (ms)',350,40,10000,10))+
    pair(fitChoice,select('loop','Playback',['Loop forever','Play once']))+field('paper','Background','#ffffff','color'),
  async run(ctx,v){
    const n=ctx.files.length
    check(n>=2&&n<=50,'Select 2–50 still images.')
    await library('pixels')
    const encoder=gif.GIFEncoder()
    let frame
    for(const [i,f] of ctx.files.entries()){
      ctx.status('Encoding frame '+(i+1)+' of '+n)
      const img=await createImageBitmap(f)
      try{
        if(!frame){
          const h=Math.max(1,Math.round(img.height*v.width/img.width))
          check(h<=2000&&n*h*v.width<=30000000,'Choose a smaller width or fewer images.')
          frame=surface(+v.width,h)
        }
        const {width:w,height:h}=frame,g=frame.getContext('2d',{willReadFrequently:true})
        g.fillStyle=v.paper;g.fillRect(0,0,w,h)
        drawFit(frame,img,0,0,w,h,v.fit)
        const {data}=g.getImageData(0,0,w,h)
        const palette=gif.quantize(data,256)
        if(palette.length===1)palette.push([0,0,0])
        encoder.writeFrame(gif.applyPalette(data,palette),w,h,{palette,delay:+v.delay,repeat:v.loop==='Play once'?-1:0})
      }finally{img.close()}
      await new Promise(resolve=>setTimeout(resolve,0))
    }
    encoder.finish()
    const blob=blobOf(encoder.bytes(),'image/gif'),img=create('img')
    img.src=ctx.url(blob);img.alt='Animation preview';ctx.results.append(img)
    ctx.result(blob,'animation.gif')
    return n+' frames • '+n*v.delay/1000+' seconds per pass'
  }}
studios.swatches={accept:photoTypes,load:previewImage,action:'Extract palette',
  hint:'Find the most common colors in an image. Select a swatch to copy its HEX value. Transparent areas are ignored.',
  fields:number('count','Maximum colors',6,2,12),
  async run(ctx,v){
    await library('pixels')
    const src=ctx.photo,s=Math.min(1,400/Math.max(src.width,src.height))
    const c=scaled(src,Math.max(1,Math.round(src.width*s)),Math.max(1,Math.round(src.height*s)))
    const data=c.getContext('2d').getImageData(0,0,c.width,c.height).data
    let length=0
    for(let i=0;i<data.length;i+=4)if(data[i+3]>=128){data.copyWithin(length,i,i+4);length+=4}
    check(length,'Choose an image with visible pixels.')
    const subset=data.slice(0,length),palette=gif.quantize(subset,+v.count)
    const counts=palette.map(()=>0)
    for(const n of gif.applyPalette(subset,palette))counts[n]++
    const colors=palette.map((rgb,i)=>({rgb,n:counts[i]})).sort((a,b)=>b.n-a.n).filter(o=>o.n)
    const card=surface(1000,colors.length*110,'white'),g=card.getContext('2d')
    const css=[]
    colors.forEach(({rgb,n},i)=>{
      const hex='#'+rgb.map(x=>x.toString(16).padStart(2,'0')).join('').toUpperCase()
      const label=hex+'   '+(400*n/length).toFixed(1)+'%'
      const btn=actionButton(label,()=>copy(btn,hex))
      const text=rgb[0]*.299+rgb[1]*.587+rgb[2]*.114>145?'#101730':'white'
      btn.style.background=hex;btn.style.color=text;ctx.results.append(btn)
      g.fillStyle=hex;g.fillRect(0,i*110,1000,110);g.fillStyle=text;g.font='bold 40px monospace';g.fillText(label,44,i*110+70)
      css.push('  --color-'+(i+1)+': '+hex+';')
    })
    ctx.result(':root {\n'+css.join('\n')+'\n}','palette.css','text/css')
    ctx.result(await encode(card),'palette.png')
    return colors.length===1?'1 swatch':colors.length+' swatches'
  }}
studios.mockup={accept:photoTypes,action:'Export screenshot',
  fields:pair(field('left','Gradient start','#183dea','color'),field('right','Gradient end','#9b82ff','color'))+
    pair(number('pad','Padding (%)',10,2,40),number('round','Corner radius (px)',20,0,200))+
    pair(select('shadow','Shadow',['Soft','None']),select('aspect','Canvas',['Natural','Square','16:9','4:5'])),
  hint:'Adjust the live preview. Export preserves the screenshot resolution and adds a border.',
  async load(ctx,f){
    ctx.photo=await photoCanvas(f)
    ctx.updateMock=()=>{
      try{ctx.stage.replaceChildren(frameShot(ctx.photo,ctx.values(),true))}
      catch{ctx.stage.textContent='Adjust padding or reduce the image size.'}
    }
    ctx.form.oninput=e=>{if(e.target.type!=='file')ctx.updateMock()}
    ctx.updateMock()
  },
  async run(ctx,v){return imageResult(ctx,frameShot(ctx.photo,v,false),'screenshot')}
}
function frameShot(img,v,preview){
  const border=Math.max(img.width,img.height)*v.pad/100
  let w=img.width+2*border,h=img.height+2*border
  const aspect={'Square':1,'16:9':16/9,'4:5':.8}[v.aspect]
  if(aspect){w=Math.max(w,h*aspect);h=w/aspect}
  const s=preview?Math.min(1,850/Math.max(w,h)):1
  const c=surface(Math.ceil(w*s),Math.ceil(h*s)),g=c.getContext('2d')
  g.scale(s,s)
  const grad=g.createLinearGradient(0,0,w,h)
  grad.addColorStop(0,v.left);grad.addColorStop(1,v.right)
  g.fillStyle=grad;g.fillRect(0,0,w+2,h+2)
  const x=Math.floor((w-img.width)/2),y=Math.floor((h-img.height)/2)
  g.beginPath();g.roundRect(x,y,img.width,img.height,+v.round)
  if(v.shadow==='Soft'){
    g.shadowColor='#0b103f77';g.shadowOffsetY=border*s*.18;g.shadowBlur=border*s*.55
  }
  g.fillStyle='white';g.fill();g.shadowColor='transparent';g.clip();g.drawImage(img,x,y)
  return c
}
