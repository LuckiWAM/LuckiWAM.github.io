'use strict'
function table(text){
  const [head,...rows]=parseRows(text.replace(/^\ufeff/,''))
  const names=head.map(s=>s.trim())
  check(names.every(Boolean)&&new Set(names).size===names.length,'Use a unique, nonempty name for every column.')
  check(rows.length&&rows.every(row=>row.length===names.length),'Include a header and at least one data row. Each row needs the same number of fields.')
  return {names,rows}
}
function tablePreview(ctx,rows){resultTable(ctx,rows)}
function tableResult(ctx,rows,name){resultTable(ctx,rows,name)}
studios.lookup={accept:'.csv,.tsv',multiple:true,action:'Match rows',
  hint:'Select two CSV files together. The first is the main table. The second supplies extra fields. Name the key column from each file. Duplicate lookup keys are flagged. Matching ignores spaces at the ends.',
  fields:pair(field('key','First file column','ID','text','required'),field('other','Second file column','ID','text','required'))+
    pair(select('match','Keep',['All main rows','Matches only','Unmatched only']),select('casing','Letter case',['Exact','Ignore case'])),
  init(ctx){
    const hint=create('small');ctx.stage.append(hint)
    let request=0
    ctx.showHeaders=async()=>{
      const current=++request
      if(ctx.files.length!==2){hint.textContent='Select exactly two files.';return}
      try{
        const headers=await Promise.all(ctx.files.map(async f=>csv.parse(await f.slice(0,65536).text(),{preview:1}).data[0].map(x=>x.trim())))
        if(current!==request)return
        const key=headers[0].find(s=>headers[1].includes(s))
        ctx.control('key').value=key||headers[0][0]
        ctx.control('other').value=key||headers[1][0]
        hint.textContent=headers.map((h,i)=>(i+1)+'. '+h.slice(0,15).join(', ')).join('  •  ')
      }catch{hint.textContent='Check both header rows.'}
    }
  },
  async run(ctx,v){
    check(ctx.files.length===2,'Select exactly two files.')
    const [main,extra]=await Promise.all(ctx.files.map(async f=>table(await f.text())))
    const a=main.names.indexOf(v.key.trim()),b=extra.names.indexOf(v.other.trim())
    check(a>=0&&b>=0,'Check both column names against the headers, including capitalization.')
    const norm=value=>v.casing==='Exact'?value.trim():value.trim().toLowerCase()
    const map=new Map()
    for(const row of extra.rows){
      const id=norm(row[b])
      if(!id)continue
      check(!map.has(id),'Duplicate lookup key “'+id+'”. Remove duplicate keys in the second file first.')
      map.set(id,row)
    }
    const columns=extra.names.map((s,i)=>i).filter(i=>i!==b)
    check(columns.length,'The second table needs at least one field besides the key.')
    const headers=[...main.names]
    for(const i of columns){
      let name=extra.names[i]
      while(headers.includes(name))name='lookup_'+name
      headers.push(name)
    }
    const result=[headers]
    let matched=0
    for(const row of main.rows){
      const add=map.get(norm(row[a]))
      if(add)matched++
      if((!add&&v.match==='Matches only')||(add&&v.match==='Unmatched only'))continue
      result.push([...row,...columns.map(i=>add?.[i]??'')])
    }
    tableResult(ctx,result,'joined')
    return matched+' matched • '+(main.rows.length-matched)+' unmatched • '+(result.length-1)+' exported'
  }}
studios.records={accept:'.csv,.tsv,.json',action:'Convert records',
  hint:'Use a header row for CSV or an array of flat objects for JSON. CSV values stay strings to preserve leading zeros. Spreadsheet formula prefixes are escaped on CSV export.',
  async run(ctx){
    const file=ctx.files[0],source=(await file.text()).replace(/^\ufeff/,'')
    if(/\.json$/i.test(file.name)){
      const items=JSON.parse(source)
      check(Array.isArray(items)&&items.length&&items.every(r=>r&&typeof r==='object'&&!Array.isArray(r)),'Choose a nonempty array of JSON objects.')
      const keys=new Set()
      for(const item of items)for(const [key,value] of Object.entries(item)){
        check(key.trim()&&(!value||typeof value!=='object'),'Use named fields with simple values. Flatten nested arrays and objects first.')
        check(typeof value!=='number'||!Number.isInteger(value)||Number.isSafeInteger(value),'Store large integers as quoted strings to preserve all digits.')
        keys.add(key)
      }
      check(keys.size&&keys.size*items.length<=2000000,'Use at least one field and no more than two million cells.')
      const headers=[...keys]
      tableResult(ctx,[headers,...items.map(r=>headers.map(k=>Object.hasOwn(r,k)?r[k]??'':''))],stem(file))
      return items.length+' records • '+keys.size+' columns'
    }
    const {names,rows}=table(source)
    const records=rows.map(row=>Object.fromEntries(names.map((name,i)=>[name,row[i]])))
    tablePreview(ctx,[names,...rows])
    ctx.result(JSON.stringify(records,null,2),stem(file)+'.json','application/json')
    return rows.length+' records • '+names.length+' columns'
  }}
studios.chart={action:'Build chart',
  hint:'Paste two columns from a spreadsheet or enter label, value on each line. The first row can be a header. Up to 40 values.',
  fields:field('heading','Chart title','Monthly visitors','text','required maxlength="85"')+
    area('series','Labels and numbers','Jan,120\nFeb,180\nMar,150',5)+select('header','First row',['Detect header','Column titles','Data'])+
    pair(select('kind','Style',['Bar','Line']),field('accent','Series color','#1758ed','color')),
  init(ctx){
    ctx.stage.append(actionButton('Try sample data',()=>{
      ctx.control('series').value='Month,Visitors\nJan,120\nFeb,180\nMar,150\nApr,220\nMay,315\nJun,280'
      invalidate(ctx)
    }))
  },
  async run(ctx,v){
    const rows=parseRows(v.series.trim())
    const valid=s=>s?.trim()&&Number.isFinite(Number(s))&&Math.abs(+s)<=1e13
    if(v.header==='Column titles'||(v.header==='Detect header'&&rows.length>=3&&rows[0].length===2&&!valid(rows[0][1])&&valid(rows[1][1])))rows.shift()
    check(rows.length>=2&&rows.length<=40&&rows.every(r=>r.length===2&&r[0].trim()&&valid(r[1])),'Enter 2–40 rows with one label and one number each. Remove any text header.')
    const nums=rows.map(r=>Number(r[1]))
    const low=Math.min(0,...nums),high=Math.max(0,...nums)||Number(low===0)
    const width=Math.max(1400,rows.length*125+240),height=900
    const canvas=surface(width,height,'#ffffff'),g=canvas.getContext('2d')
    const span=(width-230)/rows.length,x=i=>165+(i+.5)*span,y=n=>700-(n-low)/(high-low)*530
    g.fillStyle='#12254c';g.font='bold 48px Arial';g.fillText(v.heading,65,85,width-130)
    g.font='24px Arial';g.textAlign='right'
    for(let i=0;i<=5;i++){
      const value=low+(high-low)*i/5
      g.fillStyle='#dee6f3';g.fillRect(165,y(value),width-230,2)
      g.fillStyle='#465771';g.fillText(Number(value.toPrecision(5)).toString(),145,y(value)+8,130)
    }
    g.fillStyle='#94a4be';g.fillRect(165,y(0),width-230,3)
    g.strokeStyle=v.accent;g.fillStyle=v.accent;g.lineWidth=6
    if(v.kind==='Line'){
      g.beginPath();nums.forEach((n,i)=>g.lineTo(x(i),y(n)));g.stroke()
    }
    nums.forEach((n,i)=>{
      g.fillStyle=v.accent
      if(v.kind==='Bar')g.fillRect(x(i)-span*.31,y(0),span*.62,y(n)-y(0))
      else{g.beginPath();g.arc(x(i),y(n),11,0,2*Math.PI);g.fill()}
      g.font='bold 23px Arial';g.textAlign='center';g.fillStyle='#152849'
      g.fillText(rows[i][1],x(i),y(n)+(n<0?36:-21),span-8)
      g.save();g.translate(x(i),784);g.font='24px Arial'
      if(rows.length>10)g.rotate(-.57)
      g.fillText(rows[i][0],0,0,rows.length>10?165:span-8);g.restore()
    })
    await imageResult(ctx,canvas,'chart')
    ctx.result(csvOut(rows.map(([label,n])=>[label,Number(n)])),'chart-data.csv','text/csv')
    return rows.length+' plotted values • '+width+' × '+height+' px'
  }}
function contactQR(text){
  qrcode.stringToBytes=qrcode.stringToBytesFuncs['UTF-8']
  const qr=qrcode(0,'M');qr.addData(text);qr.make()
  const n=qr.getModuleCount(),unit=Math.ceil(900/(n+8))
  const canvas=surface((n+8)*unit,(n+8)*unit,'white'),g=canvas.getContext('2d')
  g.fillStyle='black'
  for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(qr.isDark(y,x))g.fillRect((x+4)*unit,(y+4)*unit,unit,unit)
  return canvas
}
studios.contact={action:'Create contact card',
  fields:pair(field('given','First name','','text','required maxlength="45"'),field('family','Last name','','text','maxlength="45"'))+
    field('company','Company or organization','','text','maxlength="80"')+pair(field('email','Email','','email','maxlength="100"'),field('phone','Phone','','tel','maxlength="35"'))+
    field('website','Website','','url','placeholder="https://example.com" maxlength="200"'),
  hint:'Include a phone number or email. Anyone who scans the QR can see the contact details you enter.',
  async run(ctx,v){
    check(v.given.trim()&&(v.email||v.phone.trim()),'Enter a name and at least one contact method.')
    check(!v.website||/^https?:\/\//i.test(v.website),'Include https:// or http:// in the website address.')
    check(!v.phone||/^[+() .\d-]+$/.test(v.phone)&&/\d/.test(v.phone),'Use digits and standard phone punctuation.')
    const esc=s=>s.trim().replace(/[\\,;]/g,'\\$&')
    const name=(v.given.trim()+' '+v.family.trim()).trim()
    const lines=['BEGIN:VCARD','VERSION:3.0','N:'+esc(v.family)+';'+esc(v.given)+';;;','FN:'+esc(name)]
    if(v.company.trim())lines.push('ORG:'+esc(v.company))
    if(v.email)lines.push('EMAIL;TYPE=INTERNET:'+v.email)
    if(v.phone)lines.push('TEL;TYPE=CELL:'+v.phone)
    if(v.website)lines.push('URL:'+v.website)
    const card=lines.concat('END:VCARD','').join('\r\n')
    const canvas=contactQR(card)
    ctx.results.append(canvas)
    ctx.result(card,'contact.vcf','text/vcard;charset=utf-8')
    ctx.result(await encode(canvas),'contact-qr.png')
    return name
  }}
function captionTime(token){
  const m=token.match(/^(?:(\d+):)?([0-5]\d):([0-5]\d)[,.](\d{3})$/)
  check(m,'Invalid timestamp “'+token+'”.')
  return ((Number(m[1]||0)*60+Number(m[2]))*60+Number(m[3]))*1000+Number(m[4])
}
function showTime(ms,vtt){
  const pad=n=>String(Math.floor(n)).padStart(2,'0')
  return pad(ms/3600000)+':'+pad(ms/60000%60)+':'+pad(ms/1000%60)+(vtt?'.':',')+String(ms%1000).padStart(3,'0')
}
studios.captions={accept:'.srt,.vtt',action:'Export subtitles',
  hint:'Positive seconds delay captions. Negative seconds move them earlier. Cues ending before zero are dropped. Export keeps cue text and omits positioning and style settings.',
  fields:pair(number('shift','Offset (seconds)',0,-86400,86400,.001),select('format','Output',['SRT','WebVTT'])),
  async run(ctx,v){
    const f=ctx.files[0],blocks=(await f.text()).replace(/^\ufeff/,'').replace(/\r\n?/g,'\n').trim().split(/\n[ \t]*\n+/)
    const cues=[],offset=Math.round(v.shift*1000),vtt=v.format==='WebVTT'
    let dropped=0
    for(const block of blocks){
      const lines=block.trim().split('\n')
      if(/^(WEBVTT|NOTE|STYLE|REGION)(\s|$)/.test(lines[0])&&!block.includes('-->'))continue
      if(!lines[0].includes('-->'))lines.shift()
      const m=lines.shift()?.match(/^(\S+)\s+-->\s+(\S+)(?:\s+.*)?$/)
      check(m&&lines.length,'Invalid subtitle block near “'+block.slice(0,35)+'”.')
      const start=captionTime(m[1])+offset,end=captionTime(m[2])+offset
      check(end>start,'Each cue must end after it starts.')
      if(end<=0){dropped++;continue}
      cues.push((vtt?'':(cues.length+1)+'\n')+showTime(Math.max(0,start),vtt)+' --> '+showTime(end,vtt)+'\n'+lines.join('\n'))
    }
    check(cues.length,'No captions remain. Check the file or reduce the offset.')
    ctx.text((vtt?'WEBVTT\n\n':'')+cues.join('\n\n')+'\n',stem(f)+'-shifted.'+(vtt?'vtt':'srt'))
    return cues.length+' cues • '+dropped+' skipped before zero'
  }}
