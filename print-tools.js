'use strict'
;(()=>{
const {tool,rows,grid,val,answer}=campus
const pdfFile={accept:pdfType}
async function load(f){
 await library('pdf')
 const doc=await PDFLib.PDFDocument.load(await bytes(f))
 check(doc.getPageCount(),'This PDF has no pages.')
 return doc
}
async function reader(file,fn){
 await library('reader')
 const task=engine.getDocument({data:await bytes(file),isEvalSupported:false,useSystemFonts:true,useWasm:false})
 try{return await fn(await task.promise)}finally{await task.destroy()}
}
const paper=select('paper','Paper',['A4','US Letter'])
tool('booklet','Impose pages','Places two rendered pages per landscape side. Print in order, duplex, short-edge flip. Blank pages pad to a multiple of four.',paper,null,async(ctx,v)=>{
 const doc=await newDoc(),[w,h]=v.paper==='A4'?[842,595]:[792,612],pairs=[]
 await reader(ctx.files[0],async pdf=>{
  const n=4*Math.ceil(pdf.numPages/4)
  check(n<=200,'Choose up to 200 pages.')
  for(let s=0;s<n/4;s++)for(const [l,r] of [[n-2*s,1+2*s],[2+2*s,n-1-2*s]]){
   const dest=doc.addPage([w,h])
   pairs.push([pairs.length+1,l<=pdf.numPages?l:'Blank',r<=pdf.numPages?r:'Blank'])
   for(const [i,p] of [l,r].entries()){
    if(p>pdf.numPages)continue
    const page=await pdf.getPage(p),box=page.getViewport({scale:1}),scale=Math.min((w/2-22)/box.width,(h-22)/box.height)
    const c=await pdfCanvas(page,scale*2.5),img=await doc.embedJpg(await bytes(await encode(c,'jpeg',.93)))
    const width=box.width*scale,height=box.height*scale
    dest.drawImage(img,{x:i*w/2+(w/2-width)/2,y:(h-height)/2,width,height});page.cleanup()
   }
  }
 })
 await writePDF(ctx,doc,'booklet');grid(ctx,[['Side','Left','Right'],...pairs])
 return pairs.length/2+' physical sheets'
},pdfFile)
function formFields(doc){
 const form=doc.getForm()
 check(!form.hasXFA(),'XFA forms are not supported.')
 return form.getFields().filter(f=>!f.isReadOnly()&&(f instanceof PDFLib.PDFTextField||f instanceof PDFLib.PDFCheckBox||f instanceof PDFLib.PDFDropdown||f instanceof PDFLib.PDFRadioGroup))
}
tool('formfill','Save completed copy','Supports editable AcroForm text, checkboxes, radio buttons and dropdowns. Standard Latin text only. Editing can invalidate existing signatures.',select('mode','Save as',['Editable form','Flatten all fields']),null,async(ctx,v)=>{
 const doc=await load(ctx.files[0]),fields=formFields(doc)
 fields.forEach((f,i)=>{
  const input=ctx.control('form'+i)
  if(f instanceof PDFLib.PDFCheckBox)input.checked?f.check():f.uncheck()
  else if(f instanceof PDFLib.PDFTextField)f.setText(input.value)
  else if(input.value)f.select(input.value)
  else f.clear()
 })
 doc.getForm().updateFieldAppearances()
 if(v.mode!=='Editable form')doc.getForm().flatten()
 await writePDF(ctx,doc,'completed')
 return fields.length+' editable fields processed'
},{...pdfFile,async load(ctx,file){
 ctx.stage.replaceChildren()
 const doc=await load(file),fields=formFields(doc)
 check(fields.length&&fields.length<=400,'Choose an interactive PDF with 1–400 supported editable fields.')
 fields.forEach((f,i)=>{
  const label=create('label',f.getName())
  let input
  if(f instanceof PDFLib.PDFTextField){
   input=create(f.isMultiline()?'textarea':'input');input.value=f.getText()||''
   if(f.getMaxLength())input.maxLength=f.getMaxLength()
  }else if(f instanceof PDFLib.PDFCheckBox){
   input=create('input');input.type='checkbox';input.checked=f.isChecked();input.style.width='22px'
  }else{
   input=create('select');input.add(new Option('Choose…',''));f.getOptions().forEach(s=>input.add(new Option(s,s)))
   input.value=[f.getSelected()].flat()[0]||''
  }
  input.name='form'+i;label.append(input);ctx.stage.append(label)
 })
}})
tool('tocpdf','Add linked contents','Use original page numbers and short titles in Latin characters. The inserted contents pages adjust the printed destinations automatically.',area('sections','Page | title','1 | Introduction\n8 | Findings',6),null,async(ctx,v)=>{
 const doc=await load(ctx.files[0]),original=doc.getPages(),list=rows(v.sections,2),amount=Math.ceil(list.length/24)
 const font=await doc.embedFont(PDFLib.StandardFonts.Helvetica),ink=PDFLib.rgb(.08,.21,.51)
 let page
 list.forEach(([value,title],i)=>{
  const n=val(value,1,original.length)
  check(Number.isInteger(n)&&title.length<100,'Use whole page numbers and headings under 100 characters.')
  if(i%24===0){page=doc.insertPage(i/24,[595,842]);page.drawText('Contents',{x:48,y:770,size:34,color:ink,font})}
  const y=717-27*(i%24),size=Math.min(14,425/font.widthOfTextAtSize(title,1))
  page.drawText(title,{x:48,y,size,font,color:ink})
  page.drawText(String(n+amount),{x:508,y,size:13,font,color:ink})
  const link=doc.context.obj({Type:'Annot',Subtype:'Link',Rect:[45,y-4,550,y+17],Border:[0,0,0],Dest:[original[n-1].ref,'Fit']})
  page.node.addAnnot(doc.context.register(link))
 })
 await writePDF(ctx,doc,'indexed')
 return list.length+' links across '+amount+' contents pages'
},pdfFile)
const side=s=>number(s,s+' (%)',5,0,45,.1)
tool('trimpage','Crop margins','Sets a reversible PDF crop box on all pages. Percentages apply before rotation. Hidden areas remain recoverable. Use Redact PDF to remove content.',pair(side('Left'),side('Right'))+pair(side('Top'),side('Bottom')),null,async(ctx,v)=>{
 const doc=await load(ctx.files[0])
 doc.getPages().forEach(p=>{
  const {x,y,width:w,height:h}=p.getCropBox()
  p.setCropBox(x+w*v.Left/100,y+h*v.Bottom/100,w*(1-(+v.Left + +v.Right)/100),h*(1-(+v.Top + +v.Bottom)/100))
 })
 const output=await doc.save()
 await reader(blobOf(output,pdfType),async pdf=>{
  const p=await pdf.getPage(1),scale=850/Math.max(...p.view.map(Math.abs),1),c=await pdfCanvas(p,scale)
  c.className='wideResult';ctx.results.append(c)
 })
 ctx.result(output,'cropped.pdf',pdfType)
 return 'Page one preview • '+doc.getPageCount()+' pages cropped'
},pdfFile)
tool('overlaypdf','Apply template','Add the document first, then a one-page template. Both inputs are flattened to images. Underlays may be hidden by opaque artwork.',pair(select('order','Template position',['On top','Underneath']),number('alpha','Opacity (%)',35,1,100)),null,async(ctx,v)=>{
 check(ctx.files.length===2,'Select the base document and a one-page template.')
 const doc=await newDoc()
 const tpl=await reader(ctx.files[1],async pdf=>{
  check(pdf.numPages===1,'The second PDF must contain exactly one page.')
  const p=await pdf.getPage(1),view=p.getViewport({scale:1}),scale=2000/Math.max(view.width,view.height),r=p.getViewport({scale}),c=surface(Math.ceil(r.width),Math.ceil(r.height))
  await p.render({canvasContext:c.getContext('2d'),viewport:r,background:'rgba(0,0,0,0)'}).promise
  return c
 })
 await reader(ctx.files[0],async pdf=>{
  check(pdf.numPages<=120,'Use a base document with up to 120 pages.')
  for(let i=1;i<=pdf.numPages;i++){
   const p=await pdf.getPage(i),view=p.getViewport({scale:1}),scale=2000/Math.max(view.width,view.height),r=p.getViewport({scale}),c=surface(Math.ceil(r.width),Math.ceil(r.height),'white'),g=c.getContext('2d')
   const layer=()=>{g.save();g.globalAlpha=v.alpha/100;g.drawImage(tpl,0,0,c.width,c.height);g.restore()}
   if(v.order==='Underneath')layer()
   await p.render({canvasContext:g,viewport:r,background:'rgba(0,0,0,0)'}).promise
   if(v.order==='On top')layer()
   const img=await doc.embedJpg(await bytes(await encode(c,'jpeg',.94)))
   doc.addPage([view.width,view.height]).drawImage(img,{x:0,y:0,width:view.width,height:view.height})
   if(i===1){c.className='wideResult';ctx.results.append(c)}
   p.cleanup()
  }
 })
 await writePDF(ctx,doc,'letterhead')
 return doc.getPageCount()+' pages • Template stretched to fit'
},{...pdfFile,multiple:true})
tool('sizeparts','Split by file size','Keeps complete pages. A single oversized page must be compressed first. Interactive fields and bookmarks may be lost.',number('mb','Maximum MB per PDF',5,.001,100,.000001),null,async(ctx,v)=>{
 const src=await load(ctx.files[0]),max=Math.round(v.mb*1e6),n=src.getPageCount(),out={},index=[]
 check(n<=400,'Choose a PDF with at most 400 pages.')
 for(let i=0;i<n;){
  let low=1,high=n-i,best=0,bytes
  while(low<=high){
   const count=Math.floor((low+high)/2),doc=await newDoc()
   await copyPages(doc,src,Array.from({length:count},(_,k)=>i+k+1))
   const data=await doc.save()
   if(data.length<=max){bytes=data;best=count;low=count+1}else high=count-1
  }
  check(best,'Page '+(i+1)+' alone exceeds the limit. Compress the file or raise the limit.')
  const name='part-'+String(index.length+1).padStart(3,'0')+'.pdf'
  out[name]=bytes;index.push([name,i+1,i+best,bytes.length]);i+=best
  ctx.status(i+' of '+n+' pages packed')
 }
 grid(ctx,[['File','First','Last','Bytes'],...index])
 await ctx.batch(out)
 return index.length+' parts under the limit'
},pdfFile)
})()
