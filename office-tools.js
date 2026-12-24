'use strict'
;(()=>{
const {tool,lines,grid,required}=campus
function parseBlocks(text,kind){
 const out=[];let item
 check(text.length<=5000000,'Use a file smaller than 5 MB.')
 for(const line of text.replace(/^\ufeff/,'').replace(/\r?\n[ \t]/g,'').split(/\r?\n/)){
  if(line.toUpperCase()==='BEGIN:'+kind){item=new Map();continue}
  if(line.toUpperCase()==='END:'+kind&&item){out.push(item);item=null;continue}
  if(!item)continue
  const i=line.indexOf(':');if(i<0)continue
  const meta=line.slice(0,i),key=meta.split(';')[0].split('.').at(-1).toUpperCase()
  if(!item.has(key))item.set(key,[])
  item.get(key).push({value:line.slice(i+1).replace(/\\([nN,;\\])/g,(_,m)=>/n/i.test(m)?'\n':m),meta})
 }
 check(out.length,'No '+kind+' records found.')
 return out
}
const get=(item,k)=>item.get(k)?.map(x=>x.value).join(' / ')||''
tool('contacts','Export contact table','Reads unfolded UTF-8 text vCards. Repeated phone and email values are kept together. Photos and encoded fields are excluded.','',null,async ctx=>{
 const results=[['Name','Organization','Title','Email','Telephone','Addresses','Web']]
 for(const file of ctx.files)for(const c of parseBlocks(await file.text(),'VCARD')){
  for(const [k,vals] of c)c.set(k,vals.filter(o=>!/ENCODING=/i.test(o.meta)))
  results.push([get(c,'FN')||get(c,'N').split(';').reverse().join(' ').trim(),get(c,'ORG').replaceAll(';',' '),get(c,'TITLE'),get(c,'EMAIL'),get(c,'TEL'),get(c,'ADR').replaceAll(';',' '),get(c,'URL')])
 }
 grid(ctx,results,'contacts')
 return results.length-1+' contacts'
},{accept:'.vcf,.vcard',multiple:true})
tool('agenda','Inspect calendar','Lists base events only. Recurrence rules are shown without expansion. Overlap checks compare explicit times within the same zone and omit canceled events. All-day end dates are exclusive.','',null,async ctx=>{
 function when(field){
  const match=field?.value.match(/^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)?(Z)?)?$/)
  if(!match)return {time:'',zone:''}
  const [,y,m,d,h,min,s,z]=match
  return {time:y+'-'+m+'-'+d+(h?' '+h+':'+min+':'+(s||'00'):''),zone:!h?'All day':z?'UTC':field.meta.match(/TZID=([^;]+)/i)?.[1]||'Local'}
 }
 const events=[]
 for(const f of ctx.files)for(const event of parseBlocks(await f.text(),'VEVENT')){
  const start=when(event.get('DTSTART')?.[0]),end=when(event.get('DTEND')?.[0])
  if(!start.time||get(event,'STATUS')==='CANCELLED')continue
  events.push([get(event,'SUMMARY'),start.time,end.time,start.zone,end.zone,get(event,'LOCATION'),get(event,'RRULE'),f.name,''])
 }
 check(events.length,'No active events with start dates.')
 events.sort((a,b)=>a[1].localeCompare(b[1]))
 const active=new Map()
 for(const e of events){
  if(!e[2]||e[3]!==e[4])continue
  const prior=active.get(e[3])
  if(prior&&prior[2]>e[1])prior[8]=e[8]='Overlap'
  if(!prior||prior[2]<e[2])active.set(e[3],e)
 }
 grid(ctx,[['Event','Start','End','Start zone','End zone','Location','Repeat','Calendar','Check'],...events],'agenda')
 return events.length+' events • '+events.filter(e=>e[8]).length+' with overlaps'
},{accept:'.ics',multiple:true})
tool('transcript','Extract transcript','Use SRT or WebVTT with time codes. Removes caption tags and consecutive duplicate lines. Splits at long pauses or paragraph length.',pair(number('pause','Pause in seconds',2,0,60,.1),select('time','Timestamps',['Keep','Remove'])),null,async(ctx,v)=>{
 const source=(await ctx.files[0].text()).replace(/\r/g,'')
 const secs=s=>s.replace(',','.').split(':').reduce((n,t)=>n*60+Number(t),0)
 const out=[];let end=-1,last=''
 for(const block of source.split(/\n[ \t]*\n/)){
  const a=block.split('\n'),i=a.findIndex(s=>s.includes('-->')),m=a[i]?.match(/([\d:]+[.,]\d+)\s+-->\s+([\d:]+[.,]\d+)/)
  if(!m)continue
  const text=a.slice(i+1).join(' ').replace(/<[^>]*>/g,'').replaceAll('&amp;','&').replaceAll('&gt;','>').replaceAll('&lt;','<').replace(/\s+/g,' ').trim()
  if(!text)continue
  if(last!==text||secs(m[1])-end>+v.pause){
   if(!out.length||secs(m[1])-end>=+v.pause||out.at(-1).length>600)out.push((v.time==='Keep'?'['+m[1]+'] ':'')+text)
   else out[out.length-1]+=' '+text
  }
  end=secs(m[2]);last=text
 }
 check(out.length,'No timed captions found.')
 ctx.text(out.join('\n\n'),'transcript.txt')
 return out.length+' paragraphs'
},{accept:'.srt,.vtt'})
tool('epub','Build ebook','Start each chapter with # and a space. Each following line is a paragraph. The EPUB contains editable text and a linked navigation page.',pair(required('title','Book title'),required('author','Author'))+area('book','Chapters','# Introduction\nFirst paragraph',7),
 {title:'Field notebook',author:'Student Ecology Club',book:'# The garden\nWe marked the beds in early March.\n# Week one\nThe seedlings have two leaves.'},async(ctx,v)=>{
 const chapters=campus.chapters(v.book),str=s=>new TextEncoder().encode(s),esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replace(/[\x00-\x08\x0b-\x0c\x0e-\x1f]/g,'')
 const files={mimetype:[str('application/epub+zip'),{level:0}],'META-INF/container.xml':str('<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="book.opf" media-type="application/oebps-package+xml"/></rootfiles></container>')}
 const page=(title,body)=>str('<?xml version="1.0" encoding="UTF-8"?><html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="en"><head><title>'+esc(title)+'</title><style>body{line-height:1.55;margin:5%}h1{font-family:sans-serif}p{margin:.8em 0}</style></head><body><h1>'+esc(title)+'</h1>'+body+'</body></html>')
 const manifest=[],spine=[],nav=[]
 chapters.forEach(({title,body},i)=>{
  const id='ch'+(i+1),href=id+'.xhtml'
  files[href]=page(title,body.map(s=>'<p>'+esc(s)+'</p>').join(''))
  nav.push('<li><a href="'+href+'">'+esc(title)+'</a></li>')
  manifest.push('<item id="'+id+'" href="'+href+'" media-type="application/xhtml+xml"/>')
  spine.push('<itemref idref="'+id+'"/>')
 })
 files['nav.xhtml']=page(v.title,'<p>'+esc(v.author)+'</p><nav epub:type="toc"><h2>Contents</h2><ol>'+nav.join('')+'</ol></nav>')
 files['book.opf']=str('<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="uid"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="uid">urn:uuid:'+crypto.randomUUID()+'</dc:identifier><dc:title>'+esc(v.title)+'</dc:title><dc:creator>'+esc(v.author)+'</dc:creator><dc:language>en</dc:language><meta property="dcterms:modified">'+new Date().toISOString().slice(0,19)+'Z</meta></metadata><manifest><item id="nav" properties="nav" href="nav.xhtml" media-type="application/xhtml+xml"/>'+manifest.join('')+'</manifest><spine><itemref idref="nav"/>'+spine.join('')+'</spine></package>')
 ctx.result(await pack(files),'book.epub','application/epub+zip')
 grid(ctx,[['Chapter','Heading'],...chapters.map((s,i)=>[i+1,s.title])])
 return chapters.length+' chapters'
})
tool('workbook','Build Excel workbook','One tab per CSV or TSV. A header row is required. Numeric mode preserves IDs with leading zeros and long digit strings as text.',select('mode','Cell types',['Preserve text','Detect numbers']),null,async(ctx,v)=>{
 await library('sheet')
 check(ctx.files.length<=50&&campus.sum(ctx.files.map(f=>f.size))<8e6,'Use up to 50 tables and less than 8 MB.')
 const sheets=[],names=new Set(),index=[['File','Sheet','Rows','Columns']]
 let cells=0
 for(const file of ctx.files){
  const t=table(await file.text()),base=stem(file).replace(/[:\\/?*[\]']/g,'_').trim().slice(0,27)||'Sheet'
  let sheet=base,i=1
  while(names.has(sheet.toLowerCase()))sheet=base+'-'+(++i)
  names.add(sheet.toLowerCase())
  cells+=t.names.length*t.rows.length;check(cells<=300000,'Use fewer than 300,000 data cells.')
  const data=[t.names,...t.rows].map((row,y)=>row.map(x=>{
   const numeric=y&&v.mode==='Detect numbers'&&x.length<=15&&/^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(x)
   return {type:numeric?Number:String,value:numeric?Number(x):x,fontWeight:y?'normal':'bold'}
  }))
  sheets.push({sheet,data});index.push([file.name,sheet,t.rows.length,t.names.length])
 }
 const book=await toBook(sheets).toBlob()
 ctx.result(book,'tables.xlsx');grid(ctx,index)
 return sheets.length+' worksheets'
},{accept:'.csv,.tsv',multiple:true})
})()
