'use strict'
const pdfType='application/pdf'
const rangeField=field('pages','Pages (blank for all)','','text','placeholder="1, 4-7, 3"')
function pageNumbers(value,count){
  if(!value.trim())return Array.from({length:count},(_,i)=>i+1)
  const nums=[]
  for(const s of value.split(',')){
    const m=s.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/)
    check(m,'Enter page numbers like 1, 3-5, 2.')
    const a=+m[1],b=+(m[2]||a)
    check(a>=1&&b<=count&&a<=b,'Use ascending ranges within pages 1–'+count+'.')
    check(nums.length+b-a<2000,'Select at most 2,000 pages.')
    for(let i=a;i<=b;i++)nums.push(i)
  }
  return nums
}
async function newDoc(){
  await library('pdf')
  return PDFLib.PDFDocument.create()
}
async function copyPages(target,src,numbers,degrees=0){
  const pages=await target.copyPages(src,numbers.map(n=>n-1))
  for(const page of pages){
    if(degrees)page.setRotation(PDFLib.degrees((page.getRotation().angle+degrees)%360))
    target.addPage(page)
  }
}
async function writePDF(ctx,doc,name){
  const data=await doc.save()
  ctx.result(data,name+'.pdf',pdfType)
  return data.length
}
studios.merge={accept:pdfType,multiple:true,action:'Merge PDFs',
  hint:'Add two or more unlocked PDFs. Select pages per document, reorder with the arrows, or leave ranges empty for all pages. Interactive fields and signatures may not transfer.',
  init(ctx){ctx.ranges=new WeakMap();ctx.pageCounts=new WeakMap()},
  fileRow(ctx,f,line){
    const input=create('input'),label=create('label','Pages')
    input.type='text';input.placeholder='All or 1, 3–5';input.value=ctx.ranges.get(f)||''
    input.setAttribute('aria-label','Pages from '+f.name)
    input.oninput=()=>ctx.ranges.set(f,input.value)
    label.append(input);line.append(label)
    if(f.size<=20e6&&ctx.files.length<=15){
      let count=ctx.pageCounts.get(f)
      if(!count){
        count=library('pdf').then(async()=>{const doc=await PDFLib.PDFDocument.load(await bytes(f));return doc.getPageCount()}).catch(()=>null)
        ctx.pageCounts.set(f,count)
      }
      count.then(n=>{if(n&&line.isConnected)label.firstChild.textContent=n+' pg'})
    }
  },
  async run(ctx){
    check(ctx.files.length>=2,'Select at least two PDFs.')
    const doc=await newDoc(),rows=[['Source','Input pages','Output pages']]
    for(const f of ctx.files){
      ctx.status('Reading '+f.name)
      try{
        const src=await PDFLib.PDFDocument.load(await bytes(f))
        const range=(ctx.ranges.get(f)||'').replace(/[–—]/g,'-'),nums=pageNumbers(range,src.getPageCount())
        const first=doc.getPageCount()+1
        await copyPages(doc,src,nums)
        rows.push([f.name,range.trim()||'All '+nums.length,nums.length===1?first:first+'–'+doc.getPageCount()])
      }catch(e){throw Error(f.name+' • '+e.message)}
    }
    await writePDF(ctx,doc,'merged')
    resultTable(ctx,rows)
    return doc.getPageCount()+' pages combined'
  }}
async function loadPDF(ctx,file){
  ctx.stage.replaceChildren()
  await library('pdf')
  ctx.source=await PDFLib.PDFDocument.load(await bytes(file))
  ctx.stage.textContent=ctx.source.getPageCount()+' pages in this document'
}
studios.organize={accept:pdfType,action:'Build PDF',load:loadPDF,
  hint:'List pages in the order you want. Skip a page to delete it, or repeat a number to duplicate it. Rotation applies to the whole selection.',
  fields:rangeField+select('angle','Rotate clockwise',['0°','90°','180°','270°']),
  async run(ctx,v){
    const doc=await newDoc()
    await copyPages(doc,ctx.source,pageNumbers(v.pages,ctx.source.getPageCount()),parseInt(v.angle))
    await writePDF(ctx,doc,'organized')
    return doc.getPageCount()+' pages'
  }}
studios.split={accept:pdfType,action:'Split document',fields:rangeField,load:loadPDF,
  hint:'Leave blank for one file per page. Each comma-separated range creates a separate PDF.',
  async run(ctx,v){
    const count=ctx.source.getPageCount()
    const parts=v.pages.trim()?v.pages.split(','):pageNumbers('',count).map(String)
    check(parts.length<=300,'Choose up to 300 parts at once.')
    const files={}
    for(const [i,p] of parts.entries()){
      check(p.trim(),'Remove any empty ranges.')
      ctx.status('Part '+(i+1)+' of '+parts.length)
      const doc=await newDoc()
      await copyPages(doc,ctx.source,pageNumbers(p,count))
      files['part-'+String(i+1).padStart(3,'0')+'.pdf']=await doc.save()
    }
    await ctx.batch(files)
  }}
studios.photos={accept:photoTypes,multiple:true,action:'Create PDF',fields:select('paper','Page size',['Fit photo','A4','US Letter']),
  async run(ctx,v){
    const doc=await newDoc()
    for(const f of ctx.files){
      ctx.status(f.name)
      const img=await createImageBitmap(f)
      const c=surface(img.width,img.height,'white')
      c.getContext('2d').drawImage(img,0,0);img.close()
      const pic=await doc.embedJpg(await bytes(await encode(c,'jpeg',.95)))
      const [w,h]=v.paper==='A4'?[595,842]:v.paper==='US Letter'?[612,792]:[c.width*.75,c.height*.75]
      const s=Math.min(w/c.width,h/c.height)
      doc.addPage([w,h]).drawImage(pic,{x:(w-s*c.width)/2,y:(h-s*c.height)/2,width:s*c.width,height:s*c.height})
    }
    await writePDF(ctx,doc,'photos')
  }}
for(const key of ['render','extract','shrink']){
  studios[key]={accept:pdfType,
    action:{render:'Export pages',extract:'Extract text',shrink:'Compress PDF'}[key],
    hint:{shrink:'Best for scans. The new PDF contains flat images. Selectable text, links, forms and signatures are lost. Compare the file sizes before saving.',extract:'For PDFs with a text layer. Scanned pages need OCR. Columns and reading order can change.'}[key],
    fields:key==='shrink'?pair(number('dpi','Resolution (DPI)',96,36,240),number('quality','JPEG quality (%)',68,10,100)):rangeField+(key==='render'?pair(select('format','Image type',['PNG','JPEG']),number('dpi','Resolution (DPI)',144,36,400)):''),
    async run(ctx,v){
      await library('reader')
      const f=ctx.files[0],task=engine.getDocument({data:await bytes(f),isEvalSupported:false,useSystemFonts:true,useWasm:false})
      try{
        const source=await task.promise
        const pages=pageNumbers(v.pages||'',source.numPages)
        const out=key==='shrink'?await newDoc():null
        const files={},texts=[]
        for(const n of pages){
          ctx.status('Reading page '+n+' of '+source.numPages)
          const page=await source.getPage(n)
          if(key==='extract'){
            const data=await page.getTextContent()
            texts.push(data.items.map(x=>(x.str||'')+(x.hasEOL?'\n':' ')).join('').trim())
          }else{
            const view=page.getViewport({scale:v.dpi/72})
            const canvas=surface(Math.ceil(view.width),Math.ceil(view.height),'white')
            await page.render({canvasContext:canvas.getContext('2d'),viewport:view}).promise
            const format=(v.format||'JPEG').toLowerCase()
            const data=await bytes(await encode(canvas,format,(+v.quality||94)/100))
            if(out){
              const pic=await out.embedJpg(data)
              const width=view.width*72/v.dpi,height=view.height*72/v.dpi
              out.addPage([width,height]).drawImage(pic,{width,height,x:0,y:0})
            }else files[unique(files,'page-'+String(n).padStart(3,'0')+'.'+format)]=data
            canvas.width=1
          }
          page.cleanup()
        }
        if(out){
          const size=await writePDF(ctx,out,stem(f)+'-flat')
          return sizeOf(f.size)+' → '+sizeOf(size)+(size>=f.size?' • Original is smaller or equal.':'')
        }
        if(key==='extract'){
          check(texts.some(Boolean),'No selectable text on these pages.')
          ctx.text(texts.join('\n\n'),stem(f)+'.txt')
        }else await ctx.batch(files)
      }finally{await task.destroy()}
    }}
}

// Draw printable pages with browser fonts, including non-Latin characters.
async function report(ctx,title,subtitle,sections,filename,accent){
  const doc=await newDoc()
  const regular=await doc.embedFont(PDFLib.StandardFonts.Helvetica)
  const heavy=await doc.embedFont(PDFLib.StandardFonts.HelveticaBold)
  const plain=[title,subtitle,...sections.flat()].join('\n').replace(/\t/g,'    ')
  let searchable=true
  try{regular.encodeText(plain.replace(/[\r\n]/g,''))}catch{searchable=false}
  const rgb=hex=>PDFLib.rgb(...hex.slice(1).match(/../g).map(n=>parseInt(n,16)/255))
  let canvas,g,y,page
  const start=()=>{
    canvas=surface(1240,1754,'white');g=canvas.getContext('2d')
    g.fillStyle=accent;g.fillRect(0,0,1240,24);y=120
    page=doc.addPage([595,842])
    if(searchable)page.drawRectangle({x:0,y:830,width:595,height:12,color:rgb(accent)})
  }
  const finish=async()=>{
    if(!searchable){
      const img=await doc.embedPng(await bytes(await encode(canvas)))
      page.drawImage(img,{x:0,y:0,width:595,height:842})
    }
    if(!ctx.results.children.length){canvas.style.border='1px solid #aaa';ctx.results.append(canvas)}
  }
  async function block(text,size,bold,color){
    g.font=(bold?'bold ':'')+size+'px Arial'
    for(const line of text.replace(/\t/g,'    ').split(/\r?\n/)){
      let row=''
      const paint=async()=>{
        if(y>1640){await finish();start();g.font=(bold?'bold ':'')+size+'px Arial'}
        const value=row.trimEnd()
        if(searchable&&value){
          const font=bold?heavy:regular
          const fit=Math.min(size*.48,502/font.widthOfTextAtSize(value,1))
          page.drawText(value,{x:45,y:842-y*.48,font,size:fit,color:rgb(color)})
        }
        g.fillStyle=color;g.fillText(value,94,y,1050);y+=size*1.45;row=''
      }
      for(const word of line.split(/(\s+)/)){
        if(row&&g.measureText(row+word).width>1050)await paint()
        row+=word
      }
      await paint()
    }
  }
  start()
  await block(title,62,true,'#152745')
  await block(subtitle,28,false,accent)
  for(const [name,value] of sections){
    if(!value.trim())continue
    if(y>1520){await finish();start()}
    y+=44
    await block(name.toUpperCase(),26,true,accent)
    await block(value,30,false,'#162440')
  }
  await finish()
  await writePDF(ctx,doc,filename)
  ctx.result(plain,filename+'.txt','text/plain;charset=utf-8')
  return doc.getPageCount()+' page'+(doc.getPageCount()===1?'':'s')+' • '+(searchable?'Selectable text':'Image PDF for extended characters')+' • First page preview'
}
const accent=field('accent','Accent color','#1758ed','color')
studios.invoice={action:'Create invoice PDF',hint:'One item per line. Separate description, quantity and unit price with a vertical bar. Includes a plain text version.',
 fields:pair(field('ref','Invoice number','001','text','required'),field('date','Issue date',new Date().toLocaleDateString('sv-SE'),'date','required'))+
 pair(area('from','From','Business and contact',3),area('to','Bill to','Client and address',3))+
 area('lines','Items','Design | 2 | 150.00\nHosting | 1 | 24.99')+
 pair(field('currency','Currency','USD','text','required maxlength="8"'),number('tax','Tax (%)',0,0,100,.01))+
 area('notes','Payment terms','Due date and payment instructions',2,'')+accent,
 async run(ctx,v){
   let sum=0
   const money=c=>v.currency+' '+(c/100).toFixed(2)
   const lines=v.lines.trim().split('\n').filter(s=>s.trim()).map(line=>{
     const parts=line.split('|').map(s=>s.trim()),[name,q,price]=parts
     check(parts.length===3&&name&&+q>0&&price&&/^\d+(\.\d{1,2})?$/.test(price),'Use Description | Quantity | Price for every item.')
     const amount=Math.round(Math.round(price*100)*q)
     sum+=amount
     check(Number.isSafeInteger(sum),'Enter smaller amounts.')
     return name+'  ·  '+q+' × '+money(Math.round(price*100))+'  =  '+money(amount)
   })
   const tax=Math.round(sum*v.tax/100)
   return report(ctx,'Invoice #'+v.ref,v.date,[['From',v.from],['Bill to',v.to],['Items',lines.join('\n')],['Summary','Subtotal   '+money(sum)+'\nTax ('+v.tax+'%)   '+money(tax)],['Amount due',money(sum+tax)],['Terms',v.notes]],'invoice',v.accent)
 }}
studios.resume={action:'Create résumé PDF',hint:'Enter each role on a new line. Download a printable PDF and a plain text copy for application forms.',
 fields:field('person','Full name','','text','required')+field('role','Professional title','','text','required')+
 field('contact','Contact and links','','text','required')+area('profile','Summary','',3,'')+area('jobs','Experience','Role, company, dates and achievements',6)+area('education','Education','',2,'')+area('skills','Skills','',2,'')+accent,
 run:(ctx,v)=>report(ctx,v.person,v.role+'\n'+v.contact,[['Profile',v.profile],['Experience',v.jobs],['Education',v.education],['Skills',v.skills]],'resume',v.accent)}
