'use strict'
studios.scanner={accept:photoTypes,action:'Straighten and export',
  hint:'Drag the four handles onto the paper corners, starting at the top left. The scan exports as both PNG and a single-page PDF.',
  fields:pair(select('filter','Treatment',['Original','Grayscale','Black & white']),select('aspect','Paper',['Automatic','A4 portrait','US Letter','A4 landscape'])),
  async load(ctx,file){
    const img=await photoCanvas(file)
    ctx.photo=img
    const base=fitWithin(img,1000),w=base.width,h=base.height,c=surface(w,h)
    const g=c.getContext('2d')
    c.className='touch'
    let selected=-1
    const reset=()=>{ctx.points=[[0,0],[1,0],[1,1],[0,1]];paint()}
    function paint(){
      invalidate(ctx);g.drawImage(base,0,0)
      const r=Math.max(4,w/34)
      g.beginPath()
      for(const [x,y] of ctx.points)g.lineTo(w*x,h*y)
      g.closePath();g.strokeStyle='#1256ff';g.lineWidth=r/4;g.stroke()
      g.rect(0,0,w,h);g.fillStyle='#07174866';g.fill('evenodd')
      for(const [x,y] of ctx.points){
        g.beginPath();g.arc(w*x,h*y,r,0,Math.PI*2);g.fillStyle='#ffda42';g.fill();g.stroke()
      }
    }
    function move(e){if(selected>=0){ctx.points[selected]=pointerXY(c,e);paint()}}
    c.onpointerdown=e=>{
      const [x,y]=pointerXY(c,e)
      const dist=ctx.points.map(([a,b])=>Math.hypot((a-x)*w,(b-y)*h))
      selected=dist.indexOf(Math.min(...dist));c.setPointerCapture(e.pointerId);move(e)
    }
    c.onpointermove=move
    c.onlostpointercapture=()=>{selected=-1}
    ctx.stage.replaceChildren(c,actionButton('Reset corners',reset))
    reset()
  },
  async run(ctx,v){
    const src=ctx.photo,W=src.width,H=src.height
    const pts=ctx.points.map(([x,y])=>[x*(W-1),y*(H-1)])
    const edges=pts.map(([x,y],i)=>[pts[(i+1)%4][0]-x,pts[(i+1)%4][1]-y])
    check(edges.every(([x,y],i)=>x*edges[(i+1)%4][1]-y*edges[(i+1)%4][0]>20),'Keep the four corners in clockwise order and spread them apart.')
    const lengths=edges.map(v=>Math.hypot(...v))
    let w=Math.max(lengths[0],lengths[2])+1,h=Math.max(lengths[1],lengths[3])+1
    const ratio={'A4 portrait':210/297,'US Letter':8.5/11,'A4 landscape':297/210}[v.aspect]
    if(ratio){w=Math.max(w,h*ratio);h=w/ratio}
    const scale=Math.min(1,4000/Math.max(w,h))
    w=Math.round(w*scale);h=Math.round(h*scale)
    check(w>3&&h>3,'Select a wider area.')
    // Map a unit square onto the four chosen source corners.
    const [[x0,y0],[x1,y1],[x2,y2],[x3,y3]]=pts
    const a=x1-x2,b=x3-x2,c=y1-y2,d=y3-y2
    const dx=x0-x1+x2-x3,dy=y0-y1+y2-y3
    const p=(dx*d-dy*b)/(a*d-b*c),q=(a*dy-c*dx)/(a*d-b*c)
    const input=src.getContext('2d').getImageData(0,0,W,H).data
    const out=surface(w,h),g=out.getContext('2d'),pixels=g.createImageData(w,h)
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const u=i/(w-1),t=j/(h-1),denom=1+p*u+q*t
      const x=Math.max(0,Math.min(W-1,((x1-x0+p*x1)*u+(x3-x0+q*x3)*t+x0)/denom))
      const y=Math.max(0,Math.min(H-1,((y1-y0+p*y1)*u+(y3-y0+q*y3)*t+y0)/denom))
      const l=Math.min(W-2,Math.floor(x)),top=Math.min(H-2,Math.floor(y))
      const ix=4*(top*W+l),o=4*(j*w+i),fx=x-l,fy=y-top
      for(let k=0;k<3;k++){
        const r=ix+k,s=r+W*4
        pixels.data[o+k]=(1-fy)*((1-fx)*input[r]+fx*input[r+4])+fy*((1-fx)*input[s]+fx*input[s+4])
      }
      if(v.filter!=='Original'){
        const lum=.299*pixels.data[o]+.587*pixels.data[o+1]+.114*pixels.data[o+2]
        pixels.data[o]=pixels.data[o+1]=pixels.data[o+2]=v.filter==='Grayscale'?lum:lum>=153?255:0
      }
      pixels.data[o+3]=255
    }
    g.putImageData(pixels,0,0)
    const pdf=await newDoc(),img=await pdf.embedJpg(await bytes(await encode(out,'jpeg',.96)))
    const width=v.aspect==='US Letter'?612:v.aspect==='A4 landscape'?842:595,height=width*h/w
    pdf.addPage([width,height]).drawImage(img,{x:0,y:0,width,height})
    await writePDF(ctx,pdf,'scan')
    const size=await imageResult(ctx,out,'scan')
    const extract=actionButton('Read printed English from this scan',async()=>{
      ctx.form.inert=true
      try{
        const status=await studios.ocr.run({...ctx,photo:out},{mode:'Full document'})
        ctx.status(status)
        extract.remove()
        ctx.results.querySelector('textarea').scrollIntoView({block:'center'})
      }catch(error){
        if(ctx.form.isConnected)ctx.status(error.message)
      }finally{ctx.form.inert=false}
    })
    ctx.results.append(extract)
    return size
  }}
studios.paginate={accept:pdfType,load:loadPDF,action:'Add page numbers',
  hint:'Choose the first physical page to number. The footer overlays the existing page. Check that the margin is clear.',
  fields:pair(number('first','First page to label',1),number('start','Start counting at',1,0,99999))+
    pair(select('format','Format',['Page 1 of 4','1 / 4','1']),select('position','Placement',['Bottom center','Bottom right','Top right','Top center']))+
    pair(field('prefix','Optional label','','text','maxlength="48"'),number('size','Text size (pt)',11,6,48)),
  async run(ctx,v){
    const doc=await PDFLib.PDFDocument.load(await bytes(ctx.files[0]))
    const font=await doc.embedFont(PDFLib.StandardFonts.Helvetica)
    const n=doc.getPageCount()
    check(+v.first<=n,'This PDF contains '+n+' pages.')
    const last=+v.start+n-v.first
    for(let i=v.first-1;i<n;i++){
      const page=doc.getPage(i),k=+v.start+i+1-v.first
      const label=(v.prefix.trim()?v.prefix.trim()+'   ':'')+(v.format==='1'?k:v.format==='1 / 4'?k+' / '+last:'Page '+k+' of '+last)
      const size=+v.size,width=font.widthOfTextAtSize(label,size)
      const {x,y,width:w,height:h}=page.getCropBox(),r=(page.getRotation().angle+360)%360
      const W=r%180?h:w,H=r%180?w:h
      check(width+40<=W&&size+40<=H,'Use a smaller font or shorter label.')
      const u=v.position.endsWith('right')?W-width-20:(W-width)/2,t=v.position.startsWith('Top')?H-16-size:16
      const [px,py]=({0:[u,t],90:[w-t,u],180:[w-u,h-t],270:[t,h-u]})[r]
      page.drawText(label,{x:px+x,y:py+y,font,size,rotate:PDFLib.degrees(r)})
    }
    await writePDF(ctx,doc,'numbered')
    return (n-v.first+1)+' pages numbered'
  }}
async function pdfCanvas(page,scale){
  const view=page.getViewport({scale})
  const c=surface(Math.ceil(view.width),Math.ceil(view.height),'white')
  await page.render({canvasContext:c.getContext('2d'),viewport:view}).promise
  return c
}
function penPad(ctx,refresh){
  const pad=surface(1000,260),g=pad.getContext('2d')
  pad.className='signaturePad'
  const strokes=[]
  let stroke
  function paint(){
    g.clearRect(0,0,pad.width,pad.height)
    g.lineWidth=5;g.lineCap='round';g.lineJoin='round';g.strokeStyle=ctx.control('ink').value
    for(const points of strokes){
      g.beginPath()
      for(const [x,y] of points)g.lineTo(x*1000,y*260)
      g.stroke()
    }
    ctx.signature=null
    const all=strokes.flat()
    if(all.length>1){
      const xs=all.map(p=>p[0]*1000),ys=all.map(p=>p[1]*260)
      const x=Math.floor(Math.min(...xs))-4,y=Math.floor(Math.min(...ys))-4
      const w=Math.ceil(Math.max(...xs)-x)+4,h=Math.ceil(Math.max(...ys)-y)+4
      if(w>15&&h>8){
        ctx.signature=surface(w,h)
        ctx.signature.getContext('2d').drawImage(pad,-x,-y)
      }
    }
    refresh()
  }
  pad.onpointerdown=e=>{
    stroke=[pointerXY(pad,e)];strokes.push(stroke);pad.setPointerCapture(e.pointerId)
  }
  pad.onpointermove=e=>{if(stroke){stroke.push(pointerXY(pad,e));paint()}}
  pad.onlostpointercapture=()=>{stroke=null;paint()}
  ctx.control('ink').onchange=paint
  const buttons=create('div',null,'row')
  buttons.append(actionButton('Undo stroke',()=>{strokes.pop();paint()}),actionButton('Clear signature',()=>{strokes.length=0;paint()}))
  ctx.stage.append(create('b','1. Draw your signature'),pad,buttons,create('b','2. Tap the page to place it'))
}
function signatureBounds(ctx){
  const [x,y]=ctx.point,{width,height}=ctx.preview
  const ratio=ctx.signature.height/ctx.signature.width*width/height
  const w=Math.min(ctx.control('percent').value/100,.9/ratio),h=w*ratio
  return [Math.min(1-w,Math.max(0,x-w/2)),Math.min(1-h,Math.max(0,y-h/2)),w,h]
}
for(const id of ['sign','redact']){
  const signing=id==='sign'
  studios[id]={accept:pdfType,action:signing?'Export signed copy':'Export flattened copy',
    hint:signing?'Add one visible handwritten mark to an unlocked PDF. This is a visual signature without certificate verification.':'Draw solid black boxes. All pages export as flat images with no original text layer, links or form fields. Inspect every page before sharing.',
    fields:signing?pair(number('percent','Width (% of page)',28,4,90),select('ink','Pen color',['navy','black','blue'])):'',
    async load(ctx,file){
      ctx.stage.replaceChildren();ctx.signature=null;ctx.point=null
      ctx.reader?.destroy()
      await Promise.all([library('pdf'),library('reader')])
      const task=engine.getDocument({data:await bytes(file),useSystemFonts:true,isEvalSupported:false,useWasm:false})
      ctx.reader=task
      ctx.cleanup(()=>{if(ctx.reader===task)task.destroy()})
      const pdf=ctx.pdf=await task.promise
      const boxes=ctx.boxes=Array.from({length:pdf.numPages},()=>[])
      let start=null
      const nav=create('div',null,'row'),label=create('span',null,'center')
      const prev=actionButton('←',()=>go(ctx.current-1)),next=actionButton('→',()=>go(ctx.current+1))
      prev.setAttribute('aria-label','Previous page');next.setAttribute('aria-label','Next page')
      nav.append(prev,label,next)
      const c=create('canvas'),g=c.getContext('2d')
      c.className='touch sheetPreview'
      const position=create('small')
      function render(){
        if(!ctx.preview)return
        invalidate(ctx)
        const w=c.width,h=c.height
        g.drawImage(ctx.preview,0,0)
        if(signing){
          if(ctx.signature&&ctx.point){
            const [x,y,a,b]=signatureBounds(ctx)
            g.drawImage(ctx.signature,x*w,y*h,a*w,b*h)
          }
          position.textContent=ctx.point?'Placement on page '+ctx.current:'Select a position on this page.'
        }else{
          for(const [x,y,a,b] of boxes[ctx.current-1])g.fillRect(x*w,y*h,a*w,b*h)
          position.textContent=boxes.flat().length+' boxes across '+boxes.filter(o=>o.length).length+' pages'
        }
      }
      async function go(n){
        prev.disabled=next.disabled=ctx.form.querySelector('.run').disabled=true
        c.style.pointerEvents='none'
        try{
          const page=await pdf.getPage(n),view=page.getViewport({scale:1})
          const preview=await pdfCanvas(page,Math.min(1200/view.width,1900/view.height))
          if(ctx.reader!==task)return
          ctx.current=n;ctx.preview=preview;ctx.point=null
          label.textContent=n+' / '+pdf.numPages
          c.width=preview.width;c.height=preview.height;render()
        }catch(e){if(ctx.form.isConnected)ctx.status('Page could not be displayed. '+e.message)}
        finally{
          prev.disabled=ctx.current<=1;next.disabled=ctx.current>=pdf.numPages
          c.style.pointerEvents='auto';ctx.form.querySelector('.run').disabled=!ctx.preview
        }
      }
      ctx.preview=null
      if(signing){
        penPad(ctx,render)
        ctx.control('percent').oninput=render
      }
      ctx.stage.append(nav,c,position)
      if(!signing)ctx.stage.append(actionButton('Undo last box on this page',()=>{boxes[ctx.current-1].pop();render()}))
      c.onpointerdown=e=>{
        if(signing){ctx.point=pointerXY(c,e);render();return}
        if(start)return
        start=pointerXY(c,e);boxes[ctx.current-1].push([...start,0,0]);c.setPointerCapture(e.pointerId)
      }
      c.onpointermove=e=>{
        if(!start)return
        const [a,b]=start,[x,y]=pointerXY(c,e),list=boxes[ctx.current-1]
        list[list.length-1]=[Math.min(a,x),Math.min(b,y),Math.abs(a-x),Math.abs(b-y)]
        render()
      }
      c.onlostpointercapture=()=>{
        if(!start)return
        const list=boxes[ctx.current-1]
        if(list.at(-1).slice(2).some(t=>t<.001))list.pop()
        start=null;render()
      }
      await go(1)
      check(ctx.preview,'Cannot display the first page.')
    },
    async run(ctx){
      if(signing){
        check(ctx.signature&&ctx.point,'Draw your signature, then tap the page to place it.')
        const doc=await PDFLib.PDFDocument.load(await bytes(ctx.files[0]))
        const page=doc.getPage(ctx.current-1)
        const view=(await ctx.pdf.getPage(ctx.current)).getViewport({scale:1})
        const [x,y,w,h]=signatureBounds(ctx)
        const [px,py]=view.convertToPdfPoint(x*view.width,(y+h)*view.height)
        const img=await doc.embedPng(await bytes(await encode(ctx.signature)))
        page.drawImage(img,{x:px,y:py,width:w*view.width/view.scale,height:h*view.height/view.scale,rotate:PDFLib.degrees(view.rotation)})
        await writePDF(ctx,doc,'signed')
        return 'Signature added to page '+ctx.current
      }
      check(ctx.boxes.some(list=>list.length),'Draw at least one box over a detail to remove.')
      const doc=await newDoc()
      for(let n=1;n<=ctx.pdf.numPages;n++){
        ctx.status('Flattening page '+n+' of '+ctx.pdf.numPages)
        const page=await ctx.pdf.getPage(n)
        const {width,height}=page.getViewport({scale:1})
        const canvas=await pdfCanvas(page,Math.min(2,3600/Math.max(width,height)))
        const g=canvas.getContext('2d')
        g.fillStyle='#000'
        for(const [x,y,w,h] of ctx.boxes[n-1])g.fillRect(Math.floor(x*canvas.width)-1,Math.floor(y*canvas.height)-1,Math.ceil(w*canvas.width)+3,Math.ceil(h*canvas.height)+3)
        const image=await doc.embedPng(await bytes(await encode(canvas)))
        doc.addPage([width,height]).drawImage(image,{x:0,y:0,width,height})
        canvas.width=1;page.cleanup()
      }
      await writePDF(ctx,doc,'redacted')
      return 'Flattened '+ctx.pdf.numPages+' pages • Verify the output before sharing'
    }}
}
