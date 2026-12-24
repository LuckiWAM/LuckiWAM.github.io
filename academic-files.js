'use strict'
;(()=>{
const {tool,answer,grid,lines,required}=campus
const xml=bytes=>{
 const doc=new DOMParser().parseFromString(new TextDecoder().decode(bytes),'application/xml')
 check(!doc.querySelector('parsererror'),'Unable to read this Office document.')
 return doc
}
const tags=(node,name)=>[...node.getElementsByTagNameNS('*',name)]
function targets(files,path){
 const slash=path.lastIndexOf('/')+1
 const rel=files[path.slice(0,slash)+'_rels/'+path.slice(slash)+'.rels']
 if(!rel)return {}
 return Object.fromEntries(tags(xml(rel),'Relationship').filter(r=>r.getAttribute('TargetMode')!=='External').map(r=>[r.getAttribute('Id'),new URL(r.getAttribute('Target'),'https://office.invalid/'+path).pathname.slice(1)]))
}
function paragraphs(data){
 return tags(xml(data),'p').filter(p=>{
  const ph=p.closest('sp')?.getElementsByTagNameNS('*','ph')?.[0]
  return !['sldNum','dt','ftr','hdr'].includes(ph?.getAttribute('type'))
 }).map(p=>tags(p,'t').map(t=>t.textContent).join('').trim()).filter(Boolean).join('\n')
}
tool('slides','Build lecture notes','Extract selectable text in presentation order. Diagrams and text inside images need separate review.',select('notes','Include',['Slides and speaker notes','Slides only']),null,async(ctx,v)=>{
 const files=unpack(await bytes(ctx.files[0])),path='ppt/presentation.xml',to=targets(files,path)
 const ids=files[path]?tags(xml(files[path]),'sldId'):[]
 const slides=ids.length?ids.map(el=>to[el.getAttribute('r:id')||[...el.attributes].find(a=>a.localName==='id'&&a.prefix)?.value]):Object.keys(files).filter(s=>/^ppt\/slides\/slide\d+\.xml$/.test(s)).sort((a,b)=>a.localeCompare(b,'en',{numeric:true}))
 check(slides.length&&slides.every(s=>files[s]),'No readable slides found. Choose a PPTX file.')
 let notes=0
 const output=slides.map((s,i)=>{
  const key=Object.values(targets(files,s)).find(k=>k.startsWith('ppt/notesSlides/'))
  const text=v.notes!=='Slides only'&&key&&files[key]?paragraphs(files[key]):''
  if(text)notes++
  return '## Slide '+(i+1)+'\n\n'+(paragraphs(files[s])||'[No selectable text]')+(text?'\n\n### Speaker notes\n\n'+text:'')
 }).join('\n\n')
 ctx.text(output,'slides.md')
 return slides.length+' slides • '+notes+' with notes included'
},{accept:'.pptx'})
tool('mediafiles','Extract images','Extract stored images, including shared logos and backgrounds. Artwork drawn as Office shapes is excluded. Open only documents you trust.','',null,async ctx=>{
 const parts=unpack(await bytes(ctx.files[0])),out={},rows=[['Image','Size']]
 for(const [path,data] of Object.entries(parts)){
  if(!/^(word|ppt|xl)\/media\/[^/\\]+\.(png|jpe?g|gif|bmp|webp|tiff?|emf|wmf|svg|ico|heic|avif)$/i.test(path))continue
  const name=unique(out,path.split('/').at(-1))
  out[name]=data;rows.push([name,sizeOf(data.length)])
 }
 check(rows.length>1,'No supported images found in the Office media folder.')
 grid(ctx,rows);ctx.result(await pack(out),'originals.zip','application/zip')
 return (rows.length-1)+(rows.length===2?' image':' images')
},{accept:'.docx,.pptx,.xlsx'})
tool('word','Create Word file','Prefix headings with #, ## or ### and bullets with - or *. Each line becomes a paragraph. Other Markdown stays literal.',required('subject','Document title')+area('draft','Draft','# Background\n- First observation',8,'required maxlength="200000"'),{subject:'Field notes',draft:'# Overview\nThis week we studied urban habitats.\n## Observations\n- Two nesting pairs\n- Fresh leaves on the west bank\n# Next steps\nRepeat the count next week.'},async(ctx,v)=>{
 await library('wordengine')
 const {Document,Paragraph,HeadingLevel,Packer}=wordTools
 const items=v.draft.split(/\r?\n/).map(line=>{
  const h=line.match(/^(#{1,3})\s+(.*)/),b=line.match(/^\s*[-*]\s+(.*)/)
  if(h)return new Paragraph({text:h[2],heading:HeadingLevel['HEADING_'+h[1].length],keepNext:true})
  return new Paragraph({text:b?b[1]:line,...(b?{bullet:{level:0}}:{}),spacing:{after:125,line:300}})
 })
 const doc=new Document({title:v.subject,creator:'Utility Station',sections:[{children:[new Paragraph({text:v.subject,heading:HeadingLevel.TITLE}),...items]}]})
 ctx.result(await Packer.toBlob(doc),'draft.docx')
 return items.length+' paragraphs plus title'
})
tool('stack','Combine CSV files','Select files with headers. Column names are case-sensitive and matched after trimming. Empty fields fill missing cells.',select('keep','Keep',['All columns','Common columns only']),null,async(ctx,v)=>{
 check(ctx.files.length>=2&&ctx.files.reduce((s,f)=>s+f.size,0)<15000000,'Choose at least two CSVs totaling under 15 MB.')
 const tables=await Promise.all(ctx.files.map(async f=>({...table(await f.text()),file:f.name})))
 const keys=[...new Set(tables.flatMap(t=>t.names))]
 const names=v.keep==='All columns'?keys:keys.filter(k=>tables.every(t=>t.names.includes(k)))
 check(names.length,'No columns are shared by all files.')
 check(names.length*tables.reduce((s,t)=>s+t.rows.length,0)<2000000,'Choose tables with fewer than two million combined cells.')
 let src='Source file';while(keys.includes(src))src+='_'
 const out=[[src,...names]]
 for(const t of tables){
  const order=names.map(n=>t.names.indexOf(n))
  for(const row of t.rows)out.push([t.file,...order.map(i=>row[i]??'')])
 }
 grid(ctx,out,'combined')
 return (out.length-1)+' rows • '+tables.length+' files'
},{accept:'.csv,.tsv',multiple:true})
async function readPDF(file,fn){
 await library('reader')
 const task=engine.getDocument({data:await bytes(file),useSystemFonts:true,isEvalSupported:false,useWasm:false})
 try{
  const pdf=await task.promise
  check(pdf.numPages<=400,'Process up to 400 pages at a time.')
  for(let i=1;i<=pdf.numPages;i++){
   const page=await pdf.getPage(i)
   await fn(page,i,pdf.numPages)
   page.cleanup()
  }
 }finally{await task.destroy()}
}
async function textPages(file){
 const pages=[]
 let length=0
 await readPDF(file,async page=>{
  const text=(await page.getTextContent()).items.map(t=>t.str||'').join(' ').replace(/\s+/g,' ').trim()
  check((length+=text.length)<=3000000,'Split this document into smaller sections first.')
  pages.push(text)
 })
 return pages
}
campus.pdfPages=textPages
tool('pdfcompare','Compare PDFs','Add the original first and its revision second. Compares selectable text by page, including additions and deletions. Layout, images and scans are excluded.','',null,async ctx=>{
 check(ctx.files.length===2,'Choose exactly two PDFs.')
 const a=await textPages(ctx.files[0]),b=await textPages(ctx.files[1]),report=[]
 let changes=0,blank=0
 const started=Date.now()
 for(let i=0;i<Math.max(a.length,b.length);i++){
  const x=a[i]||'',y=b[i]||''
  if(!x||!y)blank++
  if(a[i]===b[i])continue
  changes++
  const section=create('details'),label='Page '+(i+1)+(a[i]===undefined?' added':b[i]===undefined?' removed':' revised')
  section.append(create('summary',label));section.open=changes===1
  const parts=Date.now()-started<4000&&x.length+y.length<60000?diff.diffWordsWithSpace(x,y,{timeout:350}):null
  const diffParts=parts&&parts.length<3000?parts:[{removed:true,value:x},{added:true,value:y}]
  for(const p of diffParts)section.append(create(p.added?'ins':p.removed?'del':'span',p.value))
  ctx.results.append(section)
  report.push(label+'\n'+diffParts.map(p=>p.added?'[+ '+p.value+' +]':p.removed?'[- '+p.value+' -]':p.value).join(''))
 }
 const info=changes+(changes===1?' changed page':' changed pages')+' • '+blank+(blank===1?' page pair':' page pairs')+' with missing or empty text'
 ctx.result(info+'\n\n'+report.join('\n\n'),'differences.txt','text/plain')
 return info
},{accept:pdfType,multiple:true})
tool('pdfsearch','Search PDFs','Enter up to 30 phrases, one per line. Matches ignore case and repeated whitespace. Scans need OCR first.',area('terms','Search phrases','research question\nmethodology',3),null,async(ctx,v)=>{
 const terms=[...new Set(lines(v.terms).map(t=>t.replace(/\s+/g,' ').toLowerCase()))],rows=[['Document','Page','Phrase','Count','First match in context']]
 check(terms.length>0&&terms.length<=30,'Use 1 to 30 search phrases.')
 let count=0,empty=0
 for(const file of ctx.files){
  const pages=await textPages(file)
  pages.forEach((page,i)=>{
   if(!page)empty++
   const lower=page.toLowerCase()
   for(const t of terms){
    const pos=lower.indexOf(t)
    if(pos<0)continue
    let n=0
    for(let j=pos;j>=0;j=lower.indexOf(t,j+t.length))n++
    count+=n;rows.push([file.name,i+1,t,n,page.slice(Math.max(0,pos-55),pos+t.length+55)])
    check(rows.length<=50001,'Narrow your query to fewer than 50,000 result rows.')
   }
  })
 }
 grid(ctx,rows,'index')
 return count+' matches • '+empty+' pages without text'
},{accept:pdfType,multiple:true})
tool('handouts','Create handouts','Each sheet contains several flattened page images with page numbers. Choose lined space for written notes alongside each page.',pair(select('layout','Pages per sheet',['2','3','4','6']),select('paper','Paper',['A4','US Letter']))+select('notes','Notes',['Lined space','None']),null,async(ctx,v)=>{
 const doc=await newDoc(),[w,h]=v.paper==='A4'?[595,842]:[612,792],n=+v.layout,cols=n>3?2:1,cw=(w-48)/cols,ch=(h-48)/(n/cols),lined=v.notes==='Lined space'
 let sheet
 await readPDF(ctx.files[0],async(page,i,total)=>{
  ctx.status('Rendering '+i+' of '+total)
  const index=(i-1)%n
  if(!index)sheet=doc.addPage([w,h])
  const x=28+index%cols*cw,y=h-24-(1+Math.floor(index/cols))*ch+19
  const view=page.getViewport({scale:1}),avail=(cw-8)*(lined ? .59 : 1),scale=Math.min(avail/view.width,(ch-26)/view.height)
  const cv=await pdfCanvas(page,scale*2.5),img=await doc.embedJpg(await bytes(await encode(cv,'jpeg',.91)))
  sheet.drawImage(img,{x:x+(avail-view.width*scale)/2,y:y+(ch-26-view.height*scale)/2,width:view.width*scale,height:view.height*scale})
  sheet.drawText(String(i),{x,y:y-12,size:9})
  if(lined)for(let p=y;p<y+ch-32;p+=20)sheet.drawLine({start:{x:x+avail+10,y:p},end:{x:x+cw-10,y:p},thickness:.5,color:PDFLib.rgb(.66,.71,.78)})
 })
 await writePDF(ctx,doc,'handouts')
 return doc.getPageCount()+' printable sheets'
},{accept:pdfType})
})()
