'use strict'
;(()=>{
const {tool,rows,lines,answer,grid,required,clock,date,val,sum,fmt}=campus
const passage=(name,label)=>area(name,label,'',5,'required maxlength="80000"')
const tokens=s=>s.toLowerCase().match(/[\p{L}\p{N}]+(?:[+#]+|\.[\p{L}\p{N}]+)?/gu)||[]
tool('jobfit','Check term coverage','Tracks literal terms and phrases. This measures wording only. Include skills you can demonstrate.',
 passage('job','Job description')+passage('cv','Résumé text')+area('custom','Key phrases, one per line (optional)','Leave blank to extract terms.',3,''),
 {job:'The analyst uses SQL and Python for data analysis. Create reports in Excel.',cv:'Built SQL reports and automated Excel dashboards.',custom:'SQL\nData analysis\nPython\nExcel'},(ctx,v)=>{
 const stop=new Set('your ours they their with while have using uses from must role will work team about that this into other years experience required ability skills should including knowledge strong company working ideal candidate would such also well'.split(' '))
 const job=tokens(v.job),cv=tokens(v.cv)
 const count=(words,t)=>{const p=tokens(t);return words.reduce((n,x,i)=>n+(x===p[0]&&p.every((k,j)=>words[i+j]===k)?1:0),0)}
 const counts=new Map()
 job.forEach(w=>{if(w.length>=3&&!stop.has(w))counts.set(w,(counts.get(w)||0)+1)})
 const phrases=v.custom.trim()?[...new Set(lines(v.custom))]:[...counts.keys()].sort((a,b)=>counts.get(b)-counts.get(a)).slice(0,30)
 check(phrases.length&&phrases.length<=100&&phrases.every(s=>tokens(s).length&&s.length<100),'Provide 1–100 short terms or phrases.')
 const out=phrases.map(t=>[t,count(job,t),count(cv,t)]),missing=out.filter(r=>!r[2])
 answer(ctx,'Term coverage',(out.length-missing.length)+' of '+out.length,missing.length?'Missing from résumé • '+missing.map(r=>r[0]).join(', '):'All selected terms appear.')
 grid(ctx,[['Term','Job count','Résumé count'],...out],'term-coverage')
})
tool('mailmerge','Merge documents','Use {{Column name}} for a field. Creates one plain-text file per row. Review the first result before sharing.',area('template','Document template','Hello {{Name}},',5)+area('csv','CSV with headers','Name,Date',4)+field('source','Import CSV instead of pasting','','file','accept=".csv,.tsv"'),
 {template:'Dear {{Name}},\nYour seminar begins {{Date}} in room {{Room}}.\nThank you for registering.',csv:'Name,Room,Date\nAlex,14,Monday\nSam,18,Tuesday'},async(ctx,v)=>{
 const {rows,names}=table(v.csv),keys=new Map(names.map((s,i)=>[s,i])),files={}
 check(rows.length<=500&&v.template.length<=12000&&v.csv.length<=2e6,'Limit the merge to 500 records, 12,000 template characters and 2 MB of text.')
 const pattern=/{{([^{}]+)}}/g
 check(v.template.match(pattern),'Include a placeholder like {{Name}}.')
 let size=0
 rows.forEach((r,i)=>{
  const text=v.template.replace(pattern,(_,k)=>{check(keys.has(k.trim()),'Unknown column '+k);size+=r[keys.get(k.trim())].length;check(size<12e6,'Merge is too large.');return r[keys.get(k.trim())]})
  if(!i)ctx.text(text,'preview.txt')
  files['letter-'+String(i+1).padStart(3,'0')+'.txt']=new TextEncoder().encode(text)
 })
 ctx.result(await pack(files),'letters.zip','application/zip')
 return rows.length+' files • First result shown'
},{init(ctx){campus.csvInput(ctx)}})
campus.csvInput=ctx=>{
 const input=ctx.control('source')
 input.onchange=async()=>{
  const f=input.files[0];if(!f)return
  if(f.size>2e6){ctx.status('Choose a file below 2 MB.');input.value='';return}
  ctx.control('csv').value=await f.text();input.value='';ctx.status('Loaded '+f.name)
 }
}
tool('overlap','Find shared passages','Exact sequences after ignoring case and punctuation. Checks only the two texts you provide. Common phrases may also match.',passage('doc','Your draft')+passage('src','Reference text')+number('size','Minimum matching words',6,3,40),
 {doc:'We found that adding more trees to a city block can lower pavement temperatures in summer.',src:'Our study suggests adding more trees to a city block can reduce heat.',size:5},(ctx,v)=>{
 const a=tokens(v.doc),b=tokens(v.src),n=+v.size,index=new Map(),out=[]
 check(a.length>=n&&b.length>=n,'Both texts need at least '+n+' words.')
 for(let i=0;i<=b.length-n;i++){
  const key=b.slice(i,i+n).join(' ');if(!index.has(key))index.set(key,[])
  const hits=index.get(key);if(hits.length<100)hits.push(i)
 }
 for(let i=0;i<=a.length-n;){
  const hits=index.get(a.slice(i,i+n).join(' '))
  if(!hits){i++;continue}
  let pos=0,len=0
  for(const j of hits){let k=n;while(i+k<a.length&&a[i+k]===b[j+k])k++;if(k>len){pos=j;len=k}}
  out.push([i+1,pos+1,len,a.slice(i,i+len).join(' ')]);i+=len
 }
 answer(ctx,'Shared word runs',out.length+' passages',sum(out.map(r=>r[2]))+' of '+a.length+' draft words matched. Locations count words from 1.')
 grid(ctx,[['Draft word','Source word','Length','Matched text'],...out],'overlap')
})
tool('masktext','Mask contact details','Replaces likely email addresses and phone numbers plus exact custom phrases. Review the result for missed names, numbers or addresses.',passage('text','Transcript or document')+area('names','Custom phrases, one per line','Names or identifiers',3,''),
 {text:'Alex Kim • alex@example.org • (212) 555-0100\nFollow up with Alex Kim at alex@example.org.',names:'Alex Kim'},(ctx,v)=>{
 const id=new Map(),labels=new Map()
 const replace=type=>s=>{
  const key=type+s.toLowerCase()
  if(!id.has(key)){const count=(labels.get(type)||0)+1;labels.set(type,count);id.set(key,'['+type+' '+count+']')}
  return id.get(key)
 }
 let text=v.text.replace(/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/g,replace('Email')).replace(/(?<!\w)\+?\(?\d(?:[ .()\-]*\d){8,14}(?!\w)/g,replace('Phone'))
 const names=lines(v.names).sort((a,b)=>b.length-a.length)
 check(names.length<=200&&v.names.length<=5000,'Enter up to 200 short phrases.')
 if(names.length)text=text.replace(new RegExp(names.map(s=>s.replace(/[.*+?^$(){}|[\]\\]/g,'\\$&')).join('|'),'gi'),replace('Name'))
 ctx.text(text,'masked.txt')
 return id.size+' distinct items replaced'
})
tool('concordance','Build concordance','Find a word or phrase ignoring case. Context width is measured in characters.',passage('text','Reading')+pair(required('term','Search phrase'),number('width','Characters each side',45,10,250))+select('match','Match',['Whole phrase','Substring']),
 {term:'light',text:'Light travels through space. A prism refracts light into a spectrum. Plants also use sunlight.',width:30},(ctx,v)=>{
 const key=v.term.trim().replace(/[.*+?^$(){}|[\]\\]/g,'\\$&').replace(/\s+/g,'\\s+')
 check(key,'Enter a search term.')
 const regex=new RegExp(v.match==='Substring'?key:'(?<![\\p{L}\\p{N}])'+key+'(?![\\p{L}\\p{N}])','giu')
 const out=[]
 v.text.split('\n').forEach((s,i)=>{for(const m of s.matchAll(regex)){
  const j=m.index+m[0].length
  out.push([i+1,s.slice(Math.max(0,m.index-v.width),m.index),m[0],s.slice(j,j+Number(v.width))])
 }})
 grid(ctx,[['Line','Before','Match','After'],...out],'concordance')
 return out.length+' occurrences'
})
tool('timesheet','Total hours','Use YYYY-MM-DD and 24-hour times. Earlier finish times mean the next day. Breaks are in minutes. Uses wall-clock hours.',area('shifts','Date | project | start | end | break minutes','',5),
 {shifts:'2027-01-10 | Lab | 09:00 | 15:30 | 30\n2027-01-11 | Library | 22:00 | 02:00 | 15\n2027-01-12 | Lab | 10:00 | 12:00 | 0'},(ctx,v)=>{
 const totals=new Map()
 const shifts=rows(v.shifts,5).map(([d,p,a,b,br])=>{
  const start=date(d)/60000+clock(a),span=(clock(b)-clock(a)+1440)%1440,worked=span-val(br,0,1440)
  check(worked>0&&Number.isInteger(worked),'Check shift length and break minutes.')
  totals.set(p,(totals.get(p)||0)+worked)
  return {start,end:start+span,out:[d,p,a,b,+br,worked,+(worked/60).toFixed(4)]}
 }).sort((a,b)=>a.start-b.start)
 const overlap=shifts.some((s,i)=>i&&s.start<shifts[i-1].end)
 answer(ctx,'Hours worked',fmt(sum([...totals.values()])/60),overlap?'Overlapping shifts detected. Totals count both.':'No overlaps detected.')
 grid(ctx,[['Project','Hours'],...[...totals].map(([p,n])=>[p,n/60])],'project-hours')
 grid(ctx,[['Date','Project','From','To','Break','Minutes','Hours'],...shifts.map(s=>s.out)],'shifts')
})
tool('critical','Calculate critical path','Each task starts when all listed predecessors finish. Use unique names and comma-separated dependencies. Times start at zero.',area('tasks','Task | duration | optional predecessors','Design | 2\nBuild | 4 | Design',7),
 {tasks:'Research | 2\nDesign | 4 | Research\nCopy | 2 | Research\nBuild | 5 | Design, Copy\nTest | 2 | Build'},(ctx,v)=>{
 const map=new Map(),order=[]
 for(const [name,t,prev=''] of rows(v.tasks,2,3)){
  check(!map.has(name)&&!name.includes(','),'Use unique task names without commas.')
  map.set(name,{name,n:val(t,.0001,1e7),deps:prev?prev.split(',').map(s=>s.trim()):[],next:[]})
 }
 check(map.size<=400,'Use up to 400 tasks.')
 function walk(item){
  if(item.done)return
  check(!item.busy,'Circular dependency involving '+item.name+'.')
  item.busy=true;item.start=0
  for(const k of item.deps){
   const dep=map.get(k);check(dep,'Missing task '+k)
   walk(dep);dep.next.push(item);item.start=Math.max(item.start,dep.end)
  }
  item.end=item.start+item.n;item.done=true;order.push(item)
 }
 map.forEach(walk)
 const finish=Math.max(...order.map(r=>r.end))
 for(const t of [...order].reverse()){t.latest=Math.min(finish,...t.next.map(r=>r.latest))-t.n;t.slack=Math.max(0,t.latest-t.start)}
 answer(ctx,'Minimum project duration',fmt(finish),'Critical tasks • '+order.filter(t=>t.slack<1e-8).map(t=>t.name).join(', '))
 grid(ctx,[['Task','Earliest start','Finish','Latest start','Slack','Critical'],...order.map(t=>[t.name,t.start,t.end,t.latest,+fmt(t.slack),t.slack<1e-8?'Yes':'No'])],'critical-path')
})
})()
