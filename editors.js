'use strict'
// Keep drawings as normalized coordinates so export can render at full resolution.
function paintLayer(target,marks,background){
  const g=target.getContext('2d'),w=target.width,h=target.height
  for(const mark of marks){
    const {points,mode,color,size,label}=mark
    const [x,y]=points[0].map((a,i)=>a*(i?h:w))
    const [u,v]=points.at(-1).map((a,i)=>a*(i?h:w))
    const left=Math.min(x,u),top=Math.min(y,v),width=Math.abs(x-u),height=Math.abs(y-v),s=size*w/720
    g.save()
    g.strokeStyle=g.fillStyle=color;g.lineWidth=Math.max(.5,s);g.lineCap=g.lineJoin='round'
    if(mode==='Text'){
      const height=Math.max(8,s*4+10*w/720)
      g.font='600 '+height+'px Arial';g.textBaseline='top'
      g.fillText(label,x,y,Math.max(1,w-x))
    }else if(mode==='Highlight'){
      g.globalAlpha=.38;g.fillRect(left,top,width,height)
    }else if(mode==='Box')g.strokeRect(left,top,width,height)
    else if(mode==='Blur'){
      g.beginPath();g.rect(left,top,width,height);g.clip()
      g.filter='blur('+Math.max(3,s*2)+'px)';g.drawImage(background,0,0,w,h)
    }else{
      g.beginPath();g.moveTo(x,y)
      if(mode==='Pen')for(const [px,py] of points)g.lineTo(px*w,py*h)
      else{
        const angle=Math.atan2(v-y,u-x)
        g.lineTo(u,v)
        for(const delta of [-.5,.5]){g.moveTo(u,v);g.lineTo(u-5*s*Math.cos(angle+delta),v-5*s*Math.sin(angle+delta))}
      }
      g.stroke()
    }
    g.restore()
  }
}
for(const key of ['pdfedit','annotate']){
  const pdf=key==='pdfedit'
  studios[key]={accept:pdf?pdfType:photoTypes,
    hint:pdf?'Add text or drawings over an unlocked PDF. Select Text and tap to place a label. Drag for other tools. Existing text remains underneath. Use PDF Redactor for private details.':'Paste a screenshot or select an image. Drag to annotate or tap to place text. Blur is decorative. Use Photo Redactor to hide private details.',
    fields:pair(select('brush','Tool',pdf?['Text','Pen','Highlight','Arrow','Box']:['Arrow','Text','Box','Highlight','Pen','Blur']),field('ink','Ink',pdf?'#102354':'#ed334c','color'))+
      field('caption','Label text','','text','maxlength="160" placeholder="Tap the page to place this text"')+
      field('weight','Stroke and text size',4,'range','min="1" max="15"'),
    action:pdf?'Export edited PDF':'Export marked screenshot',
    init(ctx){
      const tool=ctx.control('brush')
      const update=()=>{ctx.control('caption').parentElement.hidden=tool.value!=='Text'}
      tool.onchange=()=>{update();ctx.control('ink').value=tool.value==='Highlight'?'#ffcf00':pdf?'#102354':'#ed334c'}
      update()
    },
    async load(ctx,file){
      ctx.task?.destroy()
      ctx.stage.replaceChildren()
      const marks=ctx.marks=new Map(),redo=[]
      let current=1,total=1,back,drag=null
      if(pdf){
        await Promise.all([library('pdf'),library('reader')])
        const task=ctx.task=engine.getDocument({data:await bytes(file),useSystemFonts:true,useWasm:false,isEvalSupported:false})
        ctx.cleanup(()=>{if(ctx.task===task)task.destroy()})
        ctx.source=await task.promise;total=ctx.source.numPages
      }else ctx.full=await photoCanvas(file)
      const canvas=create('canvas',null,'touch'),actions=create('div',null,'row')
      const pageLabel=create('span',null,'center')
      const goBack=actionButton('←',()=>go(current-1)),goNext=actionButton('→',()=>go(current+1))
      goBack.setAttribute('aria-label','Previous page');goNext.setAttribute('aria-label','Next page')
      const refresh=()=>{
        invalidate(ctx)
        const g=canvas.getContext('2d');g.clearRect(0,0,canvas.width,canvas.height);g.drawImage(back,0,0)
        paintLayer(canvas,marks.get(current),back)
      }
      async function go(index){
        const run=ctx.form.querySelector('.run')
        goBack.disabled=goNext.disabled=run.disabled=true
        canvas.style.pointerEvents='none'
        try{
          if(pdf){
            const page=await ctx.source.getPage(index),view=page.getViewport({scale:1})
            back=await pdfCanvas(page,Math.min(1350/view.width,2000/view.height))
          }else back=fitWithin(ctx.full,1350)
          current=index;redo.length=0
          if(!marks.has(index))marks.set(index,[])
          pageLabel.textContent=index+' / '+total
          canvas.width=back.width;canvas.height=back.height;refresh()
        }catch(err){if(!back)throw err;ctx.status(err.message)}
        finally{
          goBack.disabled=current===1;goNext.disabled=current===total;run.disabled=false
          canvas.style.pointerEvents='auto'
        }
      }
      if(total>1){const row=create('div',null,'row');row.append(goBack,pageLabel,goNext);ctx.stage.append(row)}
      actions.append(actionButton('Undo',()=>{const m=marks.get(current).pop();if(m)redo.push(m);refresh()}),
        actionButton('Redo',()=>{if(redo.length)marks.get(current).push(redo.pop());refresh()}))
      ctx.stage.append(actions,canvas)
      await go(1)
      canvas.onpointerdown=e=>{
        if(drag)return
        const v=ctx.values()
        if(v.brush==='Text'&&!v.caption.trim()){ctx.status('Enter label text first.');ctx.control('caption').focus();return}
        const mark={mode:v.brush,color:v.ink,size:+v.weight,label:v.caption,points:[pointerXY(canvas,e)]}
        marks.get(current).push(mark);redo.length=0
        if(mark.mode!=='Text'){drag=mark;canvas.setPointerCapture(e.pointerId)}
        refresh()
      }
      canvas.onpointermove=e=>{
        if(!drag||!canvas.hasPointerCapture(e.pointerId))return
        if(drag.mode!=='Pen')drag.points.length=1
        drag.points.push(pointerXY(canvas,e));refresh()
      }
      canvas.onlostpointercapture=()=>{if(drag?.points.length===1)marks.get(current).pop();drag=null;refresh()}
    },
    async run(ctx){
      check([...ctx.marks.values()].some(a=>a.length),'Place an annotation before exporting.')
      if(!pdf){
        const out=scaled(ctx.full,ctx.full.width,ctx.full.height)
        paintLayer(out,ctx.marks.get(1),ctx.full)
        return imageResult(ctx,out,stem(ctx.files[0])+'-marked')
      }
      const doc=await PDFLib.PDFDocument.load(await bytes(ctx.files[0]))
      for(const [n,marks] of ctx.marks){
        if(!marks.length)continue
        const view=(await ctx.source.getPage(n)).getViewport({scale:1})
        const scale=Math.min(3,3600/Math.max(view.width,view.height))
        const layer=surface(Math.ceil(view.width*scale),Math.ceil(view.height*scale))
        paintLayer(layer,marks)
        const pic=await doc.embedPng(await bytes(await encode(layer)))
        const [x,y]=view.convertToPdfPoint(0,view.height)
        doc.getPage(n-1).drawImage(pic,{x,y,width:view.width/view.scale,height:view.height/view.scale,rotate:PDFLib.degrees(view.rotation)})
      }
      await writePDF(ctx,doc,stem(ctx.files[0])+'-edited')
      return 'Annotations embedded • Original pages preserved'
    }}
}
