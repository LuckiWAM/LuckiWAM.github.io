'use strict'
const imageFormat=select('format','Export format',['JPEG','WebP','PNG'])
async function photoCanvas(file){
  const image=await createImageBitmap(file)
  try{
    const canvas=surface(image.width,image.height)
    canvas.getContext('2d').drawImage(image,0,0)
    return canvas
  }finally{image.close()}
}
function scaled(src,w,h,bg){
  const canvas=surface(w,h,bg),g=canvas.getContext('2d')
  g.imageSmoothingQuality='high'
  g.drawImage(src,0,0,w,h)
  return canvas
}
for(const id of ['mark','resize','scrub']){
  studios[id]={accept:photoTypes,multiple:true,
    action:{mark:'Apply watermark',resize:'Resize images',scrub:'Re-encode images'}[id],
    hint:{mark:'Select one or more photos. Set the text, placement and opacity. The preview shows the first result.',resize:'Fit inside a box without enlarging or fill an exact size by cropping the center. JPEG uses white for transparent pixels.',scrub:'Rebuild the pixels as PNG files without copying EXIF tags. This leaves visible details untouched.'}[id],
    fields:{
      mark:field('label','Watermark text','','text','required maxlength="100"')+pair(select('position','Position',['Bottom right','Center','Top left']),number('opacity','Opacity (%)',70,1,100))+pair(field('ink','Text color','#ffffff','color'),number('scale','Size (% of width)',5,1,25)),
      resize:select('fit','Sizing',['Fit inside','Fill and crop'])+pair(number('w','Width (px)',1920),number('h','Height (px)',1080))+imageFormat,scrub:''}[id],
    async run(ctx,v){
      const files={},summary=[['Image','Before','After','Size']]
      let total=0,original=0
      for(const [i,file] of ctx.files.entries()){
        ctx.status('Image '+(i+1)+' of '+ctx.files.length)
        const src=await photoCanvas(file)
        const ratio=id==='resize'?Math.min(1,v.w/src.width,v.h/src.height):1
        const fill=id==='resize'&&v.fit==='Fill and crop'
        const w=fill?+v.w:Math.max(1,Math.round(src.width*ratio)),h=fill?+v.h:Math.max(1,Math.round(src.height*ratio))
        const format=(v.format||'PNG').toLowerCase()
        const canvas=(fill?surface:scaled)(...(fill?[w,h]:[src,w,h]),format==='jpeg'?'white':null)
        if(fill)drawFit(canvas,src,0,0,w,h,'Fill')
        const before=src.width+' × '+src.height
        src.width=1
        if(id==='mark'){
          const g=canvas.getContext('2d'),pos=v.position
          const font=Math.min(w*v.scale/100,h*.45)
          g.font='bold '+font+'px Arial';g.globalAlpha=v.opacity/100
          g.fillStyle=v.ink;g.textBaseline='middle';g.shadowColor='black';g.shadowBlur=font*.08
          g.textAlign=pos==='Center'?'center':pos==='Top left'?'left':'right'
          g.fillText(v.label,pos==='Center'?w/2:pos==='Top left'?w*.04:w*.96,pos==='Center'?h/2:pos==='Top left'?h*.06+font/2:h*.94-font/2,w*.92)
        }
        const blob=await encode(canvas,format,(+v.quality||92)/100)
        files[unique(files,stem(file)+'-'+id+'.'+format)]=await bytes(blob)
        total+=blob.size;original+=file.size
        summary.push([file.name,before,w+' × '+h,sizeOf(blob.size)])
        if(!i){
          const preview=create('img');preview.src=ctx.url(blob);preview.alt='First result'
          ctx.results.append(preview,create('small',w+' × '+h+' px • First image'))
        }
        canvas.width=1
      }
      await ctx.batch(files)
      if(summary.length>2)resultTable(ctx,summary)
      return sizeOf(original)+' → '+sizeOf(total)+(total>=original?' • Size did not decrease.':'')
    }}
}
for(const id of ['crop','remove','censor']){
  studios[id]={accept:photoTypes,
    hint:{crop:'Drag across the image to select a crop. Export retains the selected pixels at their original resolution.',remove:'Tap a background pixel. Erase matching pixels across the image or only the connected region. Tap the preview to pick a color.',censor:'Drag boxes over private details. Export creates a flattened PNG. Check the result before sharing.'}[id],
    fields:id==='remove'?select('scope','Erase',['All matching pixels','Connected region'])+number('tol','Color tolerance',34,0,255):'',
    action:'Export PNG',
    async load(ctx,f){
      ctx.stage.replaceChildren()
      const src=await photoCanvas(f),w=src.width,h=src.height
      const ratio=Math.min(1,1050/w,840/h)
      const preview=scaled(src,Math.max(1,Math.round(w*ratio)),Math.max(1,Math.round(h*ratio)))
      preview.className='touch'
      const g=preview.getContext('2d'),status=create('small')
      ctx.stage.append(preview,status)
      const boxes=[]
      let start=null,sample=null,seed=null,cropInputs
      function coords(e){
        const rect=preview.getBoundingClientRect()
        return [Math.min(w-1,Math.max(0,Math.floor((e.clientX-rect.left)*w/rect.width))),Math.min(h-1,Math.max(0,Math.floor((e.clientY-rect.top)*h/rect.height)))]
      }
      function erase(canvas){
        const painter=canvas.getContext('2d'),data=painter.getImageData(0,0,canvas.width,canvas.height),pixels=data.data
        const tolerance=Number(ctx.control('tol').value)
        const match=i=>Math.max(Math.abs(sample[0]-pixels[i]),Math.abs(sample[1]-pixels[i+1]),Math.abs(sample[2]-pixels[i+2]))<=tolerance
        if(ctx.control('scope').value==='Connected region'){
          const W=canvas.width,H=canvas.height,stack=new Uint32Array(W*H)
          let n=0
          function push(j){const i=j*4;if(pixels[i+3]&&match(i)){pixels[i+3]=0;stack[n++]=j}}
          push(Math.floor(seed[1]*H/h)*W+Math.floor(seed[0]*W/w))
          while(n){
            const j=stack[--n]
            if(j>=W)push(j-W)
            if(j<W*(H-1))push(j+W)
            if(j%W)push(j-1)
            if(j%W<W-1)push(j+1)
          }
        }else for(let i=0;i<pixels.length;i+=4)if(match(i))pixels[i+3]=0
        painter.putImageData(data,0,0)
      }
      function render(){
        ctx.results.replaceChildren();ctx.status('')
        g.clearRect(0,0,preview.width,preview.height)
        g.drawImage(src,0,0,preview.width,preview.height)
        if(sample)erase(preview)
        g.save();g.scale(preview.width/w,preview.height/h)
        for(const box of boxes){
          if(id==='crop'){
            g.fillStyle='#04183699'
            g.beginPath();g.rect(0,0,w,h);g.rect(...box);g.fill('evenodd')
            g.strokeStyle='white';g.lineWidth=2/ratio;g.strokeRect(...box)
          }else{g.fillStyle='black';g.fillRect(...box)}
        }
        g.restore()
        if(cropInputs&&start&&boxes.length)cropInputs.forEach((input,i)=>input.value=boxes[0][i])
        status.textContent=w+' × '+h+' px'+(id==='crop'&&boxes.length?' • Crop '+boxes[0][2]+' × '+boxes[0][3]:'')
      }
      if(id==='remove'){
        ctx.control('tol').oninput=render
        ctx.control('scope').onchange=render
        preview.onpointerdown=e=>{
          seed=coords(e);sample=src.getContext('2d').getImageData(...seed,1,1).data
          render()
        }
      }else{
        const undo=create('button','Undo selection','action');undo.type='button'
        undo.onclick=()=>{boxes.pop();render()}
        ctx.stage.append(undo)
        if(id==='crop'){
          const presets=create('div',null,'row'),dims=create('div',null,'pair')
          ctx.stage.append(presets,dims)
          cropInputs=['Left','Top','Width','Height'].map((s,i)=>{
            const label=create('label',s+' (px)'),input=create('input')
            input.type='number';input.min=i<2?0:1;input.max=(i%2?h:w)-(i<2?1:0);input.value=[0,0,w,h][i];input.required=true
            input.oninput=()=>{
              const b=cropInputs.map(x=>x.valueAsNumber)
              boxes.length=0
              if(b.every(Number.isInteger)&&b[0]>=0&&b[1]>=0&&b[2]>0&&b[3]>0&&b[0]+b[2]<=w&&b[1]+b[3]<=h)boxes.push(b)
              render()
              if(!boxes.length)status.textContent='Selection must stay within '+w+' × '+h+' pixels.'
            }
            label.append(input);dims.append(label);return input
          })
          function setBox(b){
            boxes.length=0;boxes.push(b)
            cropInputs.forEach((input,i)=>input.value=b[i]);render()
          }
          for(const [title,a,b] of [['Full',w,h],['1:1',1,1],['4:5',4,5],['16:9',16,9],['9:16',9,16]]){
            presets.append(actionButton(title,()=>{
              const k=Math.min(w/a,h/b),W=Math.max(1,Math.round(a*k)),H=Math.max(1,Math.round(b*k))
              setBox([Math.floor((w-W)/2),Math.floor((h-H)/2),W,H])
            }))
          }
          undo.remove();setBox([0,0,w,h])
        }
        preview.onpointerdown=e=>{
          if(start)return
          preview.setPointerCapture(e.pointerId)
          start=coords(e)
          if(id==='crop')boxes.length=0
          boxes.push([...start,1,1]);render()
        }
        preview.onpointermove=e=>{
          if(!start||!preview.hasPointerCapture(e.pointerId))return
          const [x,y]=coords(e),[a,b]=start
          boxes[boxes.length-1]=[Math.min(x,a),Math.min(y,b),Math.abs(x-a)+1,Math.abs(y-b)+1]
          render()
        }
        preview.onlostpointercapture=()=>{start=null}
      }
      render()
      ctx.export=()=>{
        check(sample||boxes.length,id==='crop'?'Set a crop that fits inside the image.':'Select an area or color on the image first.')
        if(id==='crop'){
          const [x,y,width,height]=boxes[0],out=surface(width,height)
          out.getContext('2d').drawImage(src,-x,-y)
          return out
        }
        const out=scaled(src,w,h)
        if(id==='remove')erase(out)
        else for(const box of boxes)out.getContext('2d').fillRect(...box)
        return out
      }
    },
    async run(ctx){
      const out=ctx.export()
      ctx.result(await encode(out),stem(ctx.files[0])+'-'+id+'.png')
      return out.width+' × '+out.height+' pixels'
    }}
}
studios.favicon={accept:photoTypes,action:'Build icon kit',hint:'Make six transparent square PNG sizes and a 32 px ICO. Artwork is centered without stretching.',
 async run(ctx){
   const src=await photoCanvas(ctx.files[0]),files={}
   for(const n of [16,32,48,180,192,512]){
     const c=surface(n,n),scale=n/Math.max(src.width,src.height),w=src.width*scale,h=src.height*scale
     c.getContext('2d').drawImage(src,(n-w)/2,(n-h)/2,w,h)
     const data=await bytes(await encode(c))
     files['icon-'+n+'.png']=data
     if(n===32){
       const ico=new Uint8Array(22+data.length)
       ico.set([0,0,1,0,1,0,32,32,0,0,1,0,32,0])
       const view=new DataView(ico.buffer)
       view.setUint32(14,data.length,true);view.setUint32(18,22,true);ico.set(data,22)
       files['favicon.ico']=ico
     }
     if(n===180)ctx.results.append(c)
   }
   await ctx.batch(files)
 }}

;(()=>{
// Use actual encoded file sizes. Keep the highest tested quality inside the cap.
async function compress(src,format,quality,cap,resize){
 let w=src.width,h=src.height
 for(let pass=0;pass<10;pass++){
  const c=scaled(src,w,h,format==='jpeg'?'white':null)
  const at=q=>encode(c,format,q/100)
  let blob=await at(quality)
  if(!cap||blob.size<=cap)return {blob,w,h,q:quality}
  const min=Math.min(quality,resize?35:1)
  let low=min,high=quality-1
  blob=await at(min)
  if(blob.size<=cap){
   let q=min
   while(low<=high){
    const mid=Math.floor((low+high)/2),candidate=await at(mid)
    if(candidate.size<=cap){q=mid;blob=candidate;low=mid+1}else high=mid-1
   }
   return {blob,w,h,q}
  }
  if(!resize||w===1&&h===1)break
  const ratio=Math.min(.85,.94*Math.sqrt(cap/blob.size))
  w=Math.max(1,Math.floor(w*ratio));h=Math.max(1,Math.floor(h*ratio));c.width=1
 }
 throw Error(resize?'Cannot fit this image. Raise the size target.':'The size target needs smaller dimensions. Allow resizing or raise the target.')
}
function compare(ctx,before,after){
 const box=create('div',null,'wipeCompare'),base=create('img'),top=create('img')
 base.src=ctx.url(after);base.alt='Compressed image';top.src=ctx.url(before);top.alt='Original'
 const divider=create('i'),input=create('input')
 input.type='range';input.min=0;input.max=100;input.value=50
 input.setAttribute('aria-label','Original image percentage')
 input.oninput=()=>box.style.setProperty('--wipe',input.value+'%')
 const legend=create('div',null,'wipeLegend')
 legend.append(create('small','Original · '+sizeOf(before.size)),create('small','Result · '+sizeOf(after.size)))
 box.append(base,top,divider)
 ctx.results.append(legend,box,input)
}
studios.compress={accept:photoTypes,multiple:true,action:'Compress images',
 hint:'Use a fixed quality or set a maximum size for each image. JPEG fills transparent areas with white. Animated images use the first frame.',
 fields:pair(select('format','Output',['JPEG','WebP']),number('quality','Maximum quality (%)',82,1,100))+
 field('limitKB','Maximum size per file in KB (optional)','','number','min="1" max="100000" step="any" placeholder="For example, 200"')+
 select('downscale','If quality alone cannot meet the limit',['Allow smaller dimensions','Keep original dimensions']),
 init(ctx){
  const max=ctx.control('limitKB'),label=ctx.control('downscale').parentElement
  const refresh=()=>label.hidden=!max.value
  max.oninput=refresh;refresh()
 },
 async run(ctx,v){
  const files={},summary=[['Name','Dimensions','Quality','Before','After','Saved']],format=v.format.toLowerCase(),cap=Math.floor(+v.limitKB*1000)
  let original=0,total=0
  for(const [i,file] of ctx.files.entries()){
   ctx.status('Compressing '+(i+1)+' of '+ctx.files.length)
   const src=await photoCanvas(file)
   try{
    const {blob,w,h,q}=await compress(src,format,+v.quality,cap,v.downscale==='Allow smaller dimensions')
    if(i===0)compare(ctx,file,blob)
    original+=file.size;total+=blob.size
    const saving=100*(1-blob.size/file.size)
    summary.push([file.name,w+' × '+h,q+'%',file.size+' B',blob.size+' B',saving.toFixed(1)+'%'])
    const name=unique(files,stem(file)+'-compressed.'+format)
    if(ctx.files.length===1)ctx.result(blob,name)
    else files[name]=await bytes(blob)
   }catch(e){throw Error(file.name+' • '+e.message)}
   finally{src.width=1}
  }
  if(ctx.files.length>1)await ctx.batch(files)
  resultTable(ctx,summary)
  return sizeOf(original)+' → '+sizeOf(total)+(total>=original?' • Original is smaller or equal.':' • Saved '+(100*(1-total/original)).toFixed(1)+'%')+(cap?' • Each file fits '+v.limitKB+' KB.':'')
 }}
})()

