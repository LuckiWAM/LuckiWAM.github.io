'use strict'
for(const id of ['zipper','rename']){
  studios[id]={accept:'',multiple:true,action:'Build ZIP',
    fields:id==='rename'?field('prefix','File prefix','photo-','text','required')+
      pair(number('start','Start number',1,0,999999),number('digits','Minimum digits',3,1,8))+select('keep','Original filename',['Replace name','Keep after number']):field('archive','Archive name','bundle','text','required'),
    hint:'Select files together and use arrows to reorder. Originals stay untouched. Limit 200 MB per batch.',
    async run(ctx,v){
      check(ctx.files.reduce((sum,f)=>sum+f.size,0)<=200e6,'Choose under 200 MB of files.')
      const files=Object.create(null)
      for(const [i,f] of ctx.files.entries()){
        const extension=f.name.match(/\.[^.]+$/)?.[0]||''
        const name=id==='rename'?v.prefix+String(i+Number(v.start)).padStart(+v.digits,'0')+(v.keep==='Replace name'?extension:'-'+f.name):f.name
        const safe=unique(files,name)
        files[safe]=await bytes(f)
        if(i<12)ctx.results.append(create('small',safe))
      }
      ctx.result(await pack(files),(v.archive||'renamed')+'.zip','application/zip')
    }}
}
function unpack(data,only){
  let count=0,size=0
  check(data[0]===80&&data[1]===75,'Choose a valid ZIP-based file.')
  return zip.unzipSync(data,{filter:entry=>{
    if(entry.name.endsWith('/')||only&&entry.name!==only)return false
    size+=entry.originalSize
    check(++count<=500&&size<=100e6,'Archive exceeds 500 files or 100 MB uncompressed.')
    return true
  }})
}
studios.unpack={accept:'.zip',action:'List files',hint:'Open a ZIP up to 100 MB uncompressed. Choose individual files to download. Encrypted archives are unsupported.',
 async run(ctx){
   const entries=Object.entries(unpack(await bytes(ctx.files[0])))
   check(entries.length,'No files found.')
   for(const [name,data] of entries){
     ctx.result(data,name.split(/[\\/]/).pop())
     ctx.results.lastChild.textContent='↓ '+name+' · '+sizeOf(data.length)
   }
   return entries.length+' files'
 }}
studios.docx={accept:'.docx',action:'Extract text',
 async run(ctx){
   const file=ctx.files[0],data=unpack(await bytes(file),'word/document.xml')['word/document.xml']
   check(data,'Choose a Word DOCX document.')
   const xml=new DOMParser().parseFromString(new TextDecoder().decode(data),'application/xml')
   const paragraphs=[...xml.getElementsByTagNameNS('*','p')].map(p=>[...p.getElementsByTagNameNS('*','*')].map(e=>e.localName==='t'?e.textContent:e.localName==='tab'?'\t':e.localName==='br'?'\n':'').join(''))
   check(paragraphs.length,'No paragraphs found.')
   ctx.text(paragraphs.join('\n'),stem(file)+'.txt')
 }}
function parseRows(value){
  const rows=csv.parse(value,{skipEmptyLines:true})
  check(!rows.errors.some(e=>e.type==='Quotes'),'Check the quotation marks in your CSV.')
  check(rows.data.length,'No rows found.')
  return rows.data
}
const csvOut=rows=>'\ufeff'+csv.unparse(rows,{escapeFormulae:true})
studios.sheet={accept:'.csv,.xlsx',action:'Convert spreadsheet',
 hint:'CSV becomes a workbook with text cells. XLSX exports one CSV per sheet. Styling, formulas and charts are omitted. Formula-like CSV values are escaped.',
 async run(ctx){
   await library('sheet')
   const f=ctx.files[0]
   if(/\.csv$/i.test(f.name)){
     const rows=parseRows(await f.text())
     const book=await toBook(rows.map((r,i)=>r.map(value=>({value,type:String,fontWeight:i?'normal':'bold'})))).toBlob()
     ctx.result(book,stem(f)+'.xlsx')
     return rows.length+' rows'
   }
   const sheets=await fromBook(f)
   const files={}
   for(const s of sheets)files[unique(files,s.sheet+'.csv')]=new TextEncoder().encode(csvOut(s.data))
   await ctx.batch(files)
 }}
studios.clean={accept:'.csv,.tsv',action:'Clean CSV',
 fields:pair(select('dedup','Duplicate rows',['Remove duplicates','Keep duplicates']),select('sort','Sort by first column',['Leave in order','Ascending','Descending']))+select('header','First row',['Column titles','Data']),
 hint:'Trim whitespace, remove empty rows and export CSV. Formula-like text is escaped for spreadsheets.',
 async run(ctx,v){
   const f=ctx.files[0],raw=parseRows(await f.text())
   let rows=raw.map(r=>r.map(cell=>cell.trim())).filter(r=>r.some(Boolean))
   check(rows.length,'No data found.')
   const head=v.header==='Column titles'?[rows.shift()]:[]
   if(v.dedup==='Remove duplicates')rows=[...new Map(rows.map(r=>[JSON.stringify(r),r])).values()]
   if(v.sort!=='Leave in order')rows.sort((a,b)=>a[0].localeCompare(b[0],undefined,{numeric:true})*(v.sort==='Ascending'?1:-1))
   if(head.length)resultTable(ctx,[...head,...rows])
   ctx.result(csvOut([...head,...rows]),stem(f)+'-clean.csv','text/csv')
   return raw.length+' → '+(rows.length+head.length)+' rows'
 }}
studios.json={action:'Validate & convert',fields:'<label>Optional JSON file<input type="file" accept=".json"></label>'+area('source','JSON','{"city":"Oslo"}',7)+select('space','Indentation',['2 spaces','4 spaces','Minify']),
 hint:'Use for standard JSON. Large integers can lose precision and repeated object keys keep their last value.',
 init(ctx){ctx.form.querySelector('input').onchange=async e=>{const file=e.target.files[0];if(file)ctx.control('source').value=await file.text()}},
 run(ctx,v){
   const value=JSON.parse(v.source)
   ctx.text(JSON.stringify(value,null,parseInt(v.space)||0),'result.json')
   return 'Valid JSON'
 }}
studios.barcode={action:'Generate labels',fields:area('codes','One code per line','SKU-1024')+select('mode','Format',['CODE128','EAN13','UPC','CODE39']),
 async run(ctx,v){
   const lines=v.codes.trim().split('\n').map(x=>x.trim()).filter(Boolean)
   check(lines.length>0&&lines.length<=100,'Enter between 1 and 100 codes.')
   const files={}
   for(const [i,line] of lines.entries()){
     check(line.length<=100,'Limit each code to 100 characters.')
     const canvas=surface(1,1)
     barcode(canvas,line,{format:v.mode,width:3,height:130,margin:30,fontSize:26})
     if(!i)ctx.results.append(canvas)
     files['label-'+(i+1)+'.png']=await bytes(await encode(canvas))
   }
   await ctx.batch(files)
 }}
studios.compare={action:'Compare drafts',fields:area('before','Original','Paste the first version',4,'maxlength="30000" required')+area('after','Revision','Paste the updated version',4,'maxlength="30000" required'),
 run(ctx,v){
   const parts=diff.diffWordsWithSpace(v.before,v.after,{timeout:1500})
   check(parts,'Differences too large. Compare shorter passages.')
   const box=create('div',null,'previewBox')
   box.style.whiteSpace='pre-wrap'
   for(const p of parts)box.append(create(p.added?'ins':p.removed?'del':'span',p.value))
   ctx.results.append(box)
   ctx.result('<!doctype html><meta charset=utf-8><title>Changes</title><style>body{white-space:pre-wrap;font:18px/1.5 Arial}ins{background:#bfb}del{background:#fcc}</style>'+box.innerHTML,'changes.html','text/html')
   return parts.every(x=>!x.added&&!x.removed)?'Identical drafts':'Green additions • red deletions'
 }}
studios.markdown={fields:area('source','Markdown','# Heading\n\nYour **draft** goes here.',7),action:'Preview & export',
 hint:'Preview headings, lists, tables and code. Remote images and embedded content are excluded. Print the preview to save a PDF.',
 run(ctx,v){
   const box=create('div',null,'previewBox')
   const html=sanitize.sanitize(marked.parse(v.source),{ALLOWED_TAGS:['p','strong','em','ul','ol','li','del','h1','h2','h3','h4','h5','h6','br','code','pre','blockquote','hr','table','tr','td','th','thead','tbody','a'],ALLOWED_ATTR:['href']})
   box.innerHTML=html
   box.querySelectorAll('a').forEach(a=>{a.target='_blank';a.rel='noreferrer noopener'})
   const style='body{max-width:780px;margin:36px auto;font:17px/1.6 system-ui;color:#14254a}td,th{border:1px solid #789;padding:6px}table{border-collapse:collapse}pre{white-space:pre-wrap;background:#eef3ff;padding:8px}'
   const documentText='<!doctype html><meta charset=utf-8><title>Document</title><style>'+style+'</style>'+html
   const print=create('button','Print / Save PDF','action')
   print.type='button'
   print.onclick=()=>{
     const frame=create('iframe')
     frame.style.cssText='position:fixed;width:1px;height:1px;border:0'
     frame.onload=()=>frame.contentWindow.print()
     frame.srcdoc=documentText;ctx.results.append(frame)
   }
   ctx.results.append(box,print)
   ctx.result(documentText,'document.html','text/html')
   ctx.result(v.source,'document.md','text/markdown')
 }}
studios.morse={action:'Translate',fields:select('mode','Direction',['Encode','Decode'])+area('message','A–Z, digits or Morse','Separate words with / in Morse'),
 run(ctx,v){
   const chars='ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'.split('')
   const signals='.- -... -.-. -.. . ..-. --. .... .. .--- -.- .-.. -- -. --- .--. --.- .-. ... - ..- ...- .-- -..- -.-- --.. ----- .---- ..--- ...-- ....- ..... -.... --... ---.. ----.'.split(' ')
   const message=v.message.trim().toUpperCase()
   const result=v.mode==='Encode'?message.split(/\s+/).map(word=>[...word].map(letter=>signals[chars.indexOf(letter)]||'?').join(' ')).join(' / '):message.split('/').map(word=>word.trim().split(/\s+/).map(code=>chars[signals.indexOf(code)]||'?').join('')).join(' ')
   ctx.text(result,'transmission.txt')
 }}

function wav(buffers,first,last){
  const channels=Math.max(...buffers.map(x=>Math.min(2,x.numberOfChannels)))
  const count=last-first,rate=buffers[0].sampleRate
  check(count>0&&count*channels<70000000,'Choose a shorter, nonempty selection.')
  const output=new ArrayBuffer(44+count*channels*2),view=new DataView(output)
  const text=(i,str)=>[...str].forEach((letter,j)=>view.setUint8(i+j,letter.charCodeAt(0)))
  const int=(i,value)=>view.setUint32(i,value,true)
  text(0,'RIFF');int(4,output.byteLength-8);text(8,'WAVEfmt ');int(16,16)
  view.setUint16(20,1,true);view.setUint16(22,channels,true);int(24,rate);int(28,rate*channels*2)
  view.setUint16(32,channels*2,true);view.setUint16(34,16,true);text(36,'data');int(40,output.byteLength-44)
  let pos=44,t=0
  for(const b of buffers){
    const tracks=Array.from({length:channels},(_,i)=>b.getChannelData(Math.min(i,b.numberOfChannels-1)))
    for(let i=Math.max(first-t,0);i<Math.min(last-t,b.length);i++){
      for(const track of tracks){
        const sample=Math.min(1,Math.max(-1,track[i]))
        view.setInt16(pos,Math.round(sample*(sample<0?32768:32767)),true)
        pos+=2
      }
    }
    t+=b.length
  }
  return new Blob([output],{type:'audio/wav'})
}
for(const id of ['join','trim','signal']){
  studios[id]={accept:'audio/*',multiple:id==='join',action:id==='signal'?'Create waveform':'Create WAV',
    hint:id==='join'?'Select audio clips together and reorder them. Export is 44.1 kHz WAV. Use short recordings (under 10 minutes total).':id==='trim'?'Use a browser-supported audio file. Set start and end times in seconds. Blank end means the whole remainder.':'Make a waveform PNG from the first channel of your file.',
    fields:id==='trim'?pair(number('start','Start (seconds)',0,0,100000,'any'),field('end','End (optional)','','number','min="0" step="any"')):id==='signal'?field('tint','Waveform color','#80ffcc','color'):'',
    load:id==='join'?null:(ctx,f)=>{
      const player=create('audio')
      player.controls=true;player.src=ctx.url(f);ctx.stage.replaceChildren(player)
    },
    async run(ctx,v){
      if(id==='join')check(ctx.files.length>=2,'Choose at least two files.')
      const decoder=new OfflineAudioContext(2,1,44100),buffers=[]
      let count=0
      for(const f of ctx.files){
        ctx.status('Reading '+f.name)
        const b=await decoder.decodeAudioData(await f.arrayBuffer())
        check(b.numberOfChannels<=2,'Use mono or stereo clips.')
        count+=b.length
        check(count<=44100*600,'Keep recordings under 10 minutes total.')
        buffers.push(b)
      }
      if(id==='signal'){
        const canvas=surface(1800,600,'#0d1a37'),g=canvas.getContext('2d'),track=buffers[0].getChannelData(0)
        g.fillStyle=v.tint
        for(let j=0;j<450;j++){
          let peak=0
          for(let i=Math.floor(j*count/450);i<(j+1)*count/450;i++)peak=Math.max(peak,Math.abs(track[i]))
          const h=Math.max(2,Math.round(peak*550))
          g.fillRect(j*4,300-h/2,3,h)
        }
        ctx.results.append(canvas);ctx.result(await encode(canvas),'waveform.png');return
      }
      const start=Math.round((+v.start||0)*44100),end=v.end?Math.round(v.end*44100):count
      check(start<end&&end<=count,'Choose a range inside the recording ('+(count/44100).toFixed(3)+' s).')
      const blob=wav(buffers,start,end)
      const player=create('audio');player.controls=true;player.src=ctx.url(blob)
      ctx.results.append(player);ctx.result(blob,id+'.wav')
      return ((end-start)/44100).toFixed(2)+' seconds'
    }}
}
function videoEvent(video,type){
  return new Promise((resolve,reject)=>{
    const abort=new AbortController()
    const finish=ok=>{
      clearTimeout(timer);abort.abort()
      if(ok)resolve()
      else reject(Error('Cannot read this video. Try an MP4 or WebM supported by your browser.'))
    }
    const timer=setTimeout(()=>finish(false),15000)
    video.addEventListener(type,()=>finish(true),{signal:abort.signal})
    video.addEventListener('error',()=>finish(false),{signal:abort.signal})
  })
}
studios.frames={accept:'video/*',action:'Capture frames',
 fields:pair(select('mode','Output',['Contact sheet','Full-size PNGs','Current frame']),number('count','Frame count',6,1,24)),
 hint:'Use a playable MP4 or WebM. Capture equally spaced frames, or pause on a specific moment and choose Current frame.',
 async load(ctx,f){
   const video=create('video')
   video.controls=true;video.muted=true;video.playsInline=true;video.preload='auto'
   ctx.stage.replaceChildren(video);ctx.video=video
   const loaded=videoEvent(video,'loadeddata')
   video.src=ctx.url(f)
   await loaded
   if(video.duration===Infinity){
     const seek=videoEvent(video,'seeked')
     video.currentTime=1e9
     await seek
     video.currentTime=0
   }
 },
 async run(ctx,v){
   const source=ctx.video;source.pause()
   check(v.mode==='Current frame'||isFinite(source.duration)&&source.duration>0,'No readable duration. Try Current frame.')
   const count=v.mode==='Current frame'?1:+v.count,cols=Math.min(count,3),w=480,h=Math.max(1,Math.round(w*source.videoHeight/source.videoWidth))
   const sheet=v.mode==='Contact sheet'?surface(cols*w,Math.ceil(count/cols)*h,'#152749'):null
   const files={}
   for(let i=0;i<count;i++){
     ctx.status('Capturing '+(i+1)+' of '+count)
     if(v.mode!=='Current frame'){
       const ready=videoEvent(source,'seeked')
       source.currentTime=source.duration*(i+.5)/count
       await ready
     }
     if(sheet)sheet.getContext('2d').drawImage(source,i%cols*w,Math.floor(i/cols)*h,w,h)
     else{
       const frame=surface(source.videoWidth,source.videoHeight)
       frame.getContext('2d').drawImage(source,0,0)
       files['frame-'+String(i+1).padStart(2,'0')+'.png']=await bytes(await encode(frame))
       if(!i)ctx.results.append(frame)
     }
   }
   if(sheet){ctx.results.append(sheet);ctx.result(await encode(sheet),'contact-sheet.png')}
   else await ctx.batch(files)
 }}

