'use strict'
;(()=>{
const {tool,rows,lines,val,fmt,answer,grid,sum,required,clock,time}=campus
const files={accept:'',multiple:true}
tool('duplicates','Find exact duplicates','Compare files byte for byte, even across different names. This only reports matches. Select up to 300 files totaling 150 MB.',
 '',null,async ctx=>{
 check(ctx.files.length>=2&&ctx.files.length<=300&&sum(ctx.files.map(f=>f.size))<=150e6,'Choose 2–300 files totaling at most 150 MB.')
 const bySize=new Map(),matches=[]
 for(const f of ctx.files){
 if(!bySize.has(f.size))bySize.set(f.size,[])
 bySize.get(f.size).push(f)
 }
 let extra=0
 for(const group of bySize.values())if(group.length>1){
 const collections=[]
 for(const f of group){
 const d=await bytes(f)
 const match=collections.find(g=>g.data.every((x,i)=>d[i]===x))
 if(match){match.files.push(f);extra+=f.size}else collections.push({data:d,files:[f]})
 }
 matches.push(...collections.filter(g=>g.files.length>1).map(g=>g.files))
 }
 answer(ctx,'Redundant bytes',sizeOf(extra),matches.length+' groups with identical contents. No files changed.')
 if(matches.length)grid(ctx,[['Group','Name','Bytes','Last modified'],...matches.flatMap((group,i)=>group.map(f=>[i+1,f.name,f.size,new Date(f.lastModified).toISOString()]))],'duplicates')
},files)
tool('inventory','Build file manifest','Select a group of files. Get an inventory sorted by size and a breakdown of space by extension. File contents stay unread.',
 select('sort','Sort inventory',['Largest first','Most recent first','Name']),null,ctx=>{
 const all=ctx.files.slice().sort((a,b)=>vsort(a,b)),ext=new Map()
 function vsort(a,b){return [b.size-a.size,b.lastModified-a.lastModified,a.name.localeCompare(b.name,undefined,{numeric:true})][ctx.control('sort').selectedIndex]}
 const data=all.map(f=>{
 const suffix=/^.+\.([^.]+)$/.exec(f.name)?.[1].toLowerCase()||'No extension',group=ext.get(suffix)||[0,0]
 group[0]++;group[1]+=f.size;ext.set(suffix,group)
 return [f.name,suffix,f.size,f.type||'Unknown',new Date(f.lastModified).toISOString()]
 })
 grid(ctx,[['Type','Files','Bytes'],...[...ext].sort((a,b)=>b[1][1]-a[1][1]).map(([s,a])=>[s,...a])],'storage')
 grid(ctx,[['Name','Extension','Bytes','MIME type','Modified UTC'],...data],'inventory')
 return all.length+' files • '+sizeOf(sum(all.map(f=>f.size)))
},files)
tool('readbook','Extract chapters','Read an unencrypted EPUB in spine order. Extract plain text from XHTML chapters. Images and formatting are skipped.',
 pair(number('first','First spine item',1,1,500),number('last','Last (0 for end)',0,0,500)),null,async(ctx,v)=>{
 const data=unpack(await bytes(ctx.files[0])),parser=new DOMParser()
 function parse(path){
 check(Object.hasOwn(data,path),'Missing book entry '+path)
 const text=new TextDecoder().decode(data[path])
 check(!/<!ENTITY/i.test(text),'Entity declarations are unsupported.')
 const doc=parser.parseFromString(text.replaceAll('&nbsp;','&#160;'),'application/xml')
 check(!doc.querySelector('parsererror'),'Could not read XML in '+path);return doc
 }
 const path=parse('META-INF/container.xml').querySelector('rootfile')?.getAttribute('full-path')
 check(path,'No EPUB package found.')
 const doc=parse(path),items=new Map([...doc.querySelectorAll('manifest item')].map(i=>[i.id,i])),spine=[...doc.querySelectorAll('spine itemref')],last=+v.last||spine.length
 check(last<=spine.length&&last>=+v.first,'The book has '+spine.length+' spine items. Adjust the range.')
 const chapters=[]
 for(const ref of spine.slice(v.first-1,last)){
 const item=items.get(ref.getAttribute('idref'));if(item?.getAttribute('media-type')!=='application/xhtml+xml')continue
 const key=decodeURIComponent(new URL(item.getAttribute('href'),'https://book.invalid/'+path).pathname.slice(1))
 const page=parse(key),body=page.querySelector('body')
 if(!body)continue
 body.querySelectorAll('script,style,svg').forEach(x=>x.remove())
 body.querySelectorAll('p,h1,h2,h3,h4,h5,h6,li,br,div,tr').forEach(x=>x.append('\n'))
 const text=body.textContent.trim().replace(/[ \t]+/g,' ').replace(/\n\s*\n/g,'\n')
 if(text)chapters.push(text)
 }
 check(chapters.length,'No readable XHTML in this range.')
 ctx.text(chapters.join('\n\n'),'chapters.txt');return chapters.length+' sections • '+spine.length+' spine items in book'
},{accept:'.epub'})
tool('subauthor','Create subtitles','Start each line with the cue time in seconds. Cues run until the next line or your maximum duration. Use a slash surrounded by spaces for a line break.',
 area('items','Start seconds | caption','')+pair(number('end','Video length (s)',30,.001,350000,.001),number('max','Max cue duration (s)',5,.001,100,.001)),
 {items:'0 | Welcome\n3.5 | Today we visit / the print studio\n10.25 | Here is the press.'},(ctx,v)=>{
 const list=rows(v.items,2).map(([t,s])=>[Math.round(val(t,0,+v.end)*1000),s.replaceAll(' / ','\n')])
 const stamp=t=>time(Math.floor(t/60000))+':'+String(Math.floor(t/1000)%60).padStart(2,'0')+','+String(t%1000).padStart(3,'0')
 const cues=list.map(([start,s],i)=>{
 const stop=Math.min(start+Math.round(v.max*1000),list[i+1]?.[0]??Math.round(v.end*1000))
 check(stop>start,'Enter increasing cue times before the end of the video.')
 return (i+1)+'\n'+stamp(start)+' --> '+stamp(stop)+'\n'+s
 })
 ctx.text(cues.join('\n\n')+'\n','captions.srt')
 ctx.result('WEBVTT\n\n'+cues.map(s=>s.replace(/(\d\d:\d\d:\d\d),(\d{3})/g,'$1.$2')).join('\n\n')+'\n','captions.vtt','text/vtt')
 return list.length+' timed cues'
})
const source=area('data','CSV or TSV including headings','Group,Name\nA,Bea\nB,Cal')+required('group','Grouping column')
const sample={data:'Group,Name\nA,Maya\nB,Bea\nA,Cal\nA,Ari\nB,Kim',group:'Group'}
function grouped(v){
 const {names,rows}=table(v.data),idx=names.indexOf(v.group.trim()),map=new Map()
 check(idx>=0,'Use the exact grouping column heading.')
 for(const r of rows){const key=r[idx];if(!map.has(key))map.set(key,[]);map.get(key).push(r)}
 return {names,map}
}
tool('strata','Draw sample','Shuffle each group separately and take up to the requested count without replacement. Reuse a seed to reproduce the sample from unchanged data.',
 source+pair(number('count','Rows per group',1,1,5000),number('seed','Random seed',72,1,1e9)),sample,(ctx,v)=>{
 const {names,map}=grouped(v),out=[names],audit=[['Group','Available','Selected']]
 let seed=+v.seed
 for(const [s,r] of map){
 for(let i=r.length-1;i>0;i--){seed=seed*16807%2147483647;const j=Math.floor((i+1)*seed/2147483647);[r[i],r[j]]=[r[j],r[i]]}
 const chosen=r.slice(0,+v.count);out.push(...chosen);audit.push([s,r.length,chosen.length])
 }
 grid(ctx,out,'sample');grid(ctx,audit,'sample-counts');return out.length-1+' sampled rows'
})
tool('splitcsv','Split spreadsheet','Create one CSV per distinct column value, with headers preserved. Blank keys get their own group. Supports up to 300 groups.',
 source,sample,async(ctx,v)=>{
 const {names,map}=grouped(v),files={},list=[['CSV file','Group','Rows']]
 check(map.size<=300,'Choose a column with 300 or fewer distinct values.')
 for(const [s,r] of map){
 const name=unique(files,list.length+'-'+(s.trim()||'blank').slice(0,60).replace(/[\u0000-\u001f]/g,'_')+'.csv')
 files[name]=new TextEncoder().encode(csvOut([names,...r]));list.push([name,s,r.length])
 }
 await ctx.batch(files);grid(ctx,list,'groups');return map.size+' groups'
})
const parts=a=>pair(number(a+'r',a+' real',0,-1e12,1e12,'any'),number(a+'i',a+' imaginary',0,-1e12,1e12,'any'))
tool('complex','Calculate operations','Enter two numbers as real and imaginary components. Compare rectangular and polar forms. Angles are shown in degrees.',
 parts('A')+parts('B'),{Ar:3,Ai:4,Br:1,Bi:-2},(ctx,v)=>{
 const [a,b,c,d]=[v.Ar,v.Ai,v.Br,v.Bi].map(Number),n=c*c+d*d
 const results=[['A',a,b],['B',c,d],['A + B',a+c,b+d],['A − B',a-c,b-d],['A × B',a*c-b*d,a*d+b*c],['Conjugate A',a,-b],['A²',a*a-b*b,2*a*b]]
 if(n)results.push(['A / B',(a*c+b*d)/n,(b*c-a*d)/n])
 grid(ctx,[['Expression','Real','Imaginary','Magnitude','Angle (°)'],...results.map(([s,x,y])=>[s,fmt(x),fmt(y),fmt(Math.hypot(x,y)),x||y?fmt(Math.atan2(y,x)*180/Math.PI):'undefined'])],'complex')
 return n?'Rectangular and polar forms':'Division omitted because B is zero.'
})
tool('radix','Convert integers','Paste up to 250 signed whole numbers, one per line. Use digits 0–9 and A–Z without prefixes. Exact conversion uses BigInt.',
 pair(number('base','Source base',10,2,36),number('dest','Target base',16,2,36))+area('items','Integers',''),{items:'255\n-127\n9007199254740993'},(ctx,v)=>{
 const data=lines(v.items),bases=[...new Set([+v.dest,10,2,8,16])]
 check(data.length&&data.length<=250,'Enter 1–250 numbers.')
 grid(ctx,[['Input',...bases.map(b=>'Base '+b)],...data.map(s=>{
 check(/^[+-]?[0-9a-z]{1,512}$/i.test(s),'Use 1–512 digits per integer.')
 let n=0n
 for(const char of s.replace(/^[+-]/,'')){const d=parseInt(char,36);check(d<v.base,'Digit '+char+' does not belong in base '+v.base+'.');n=n*BigInt(v.base)+BigInt(d)}
 if(s.startsWith('-'))n=-n
 return [s,...bases.map(b=>n.toString(b).toUpperCase())]
 })],'converted')
})
tool('bubble','Draw bubble chart','Use positive sizes. Circle area represents size. Use short labels or hide them when points overlap.',
 pair(required('x','X axis'),required('y','Y axis'))+area('items','Label | x | y | size','')+select('labels','Labels',['Show','Hide']),
 {x:'Distance (km)',y:'Time (min)',items:'A | 1 | 5 | 45\nB | 2 | 13 | 20\nC | 4 | 22 | 48\nD | 3 | 12 | 100'},async(ctx,v)=>{
 const pts=rows(v.items,4).map(([s,x,y,r])=>[s,val(x,-1e12,1e12),val(y,-1e12,1e12),val(r,1e-12,1e12)]).sort((a,b)=>b[3]-a[3])
 const c=surface(1600,1000,'white'),g=c.getContext('2d'),max=pts[0][3]
 function axis(i){
 const values=pts.map(p=>p[i]),a=Math.min(...values),b=Math.max(...values),span=b-a||Math.max(1,Math.abs(a)/4),lo=a-span*.12,range=b-a+.24*span
 for(let j=0;j<=5;j++){
 const x=180+270*j,y=875-155*j
 g.fillStyle='#e2e7ef';if(i===1)g.fillRect(x,100,2,775);else g.fillRect(180,y,1350,2)
 g.fillStyle='#172b46';g.font='25px Arial';g.textAlign=i===1?'center':'right';g.fillText(fmt(lo+range*j/5),i===1?x:161,i===1?920:y+8,145)
 }
 return n=>(n-lo)/range
 }
 const x=axis(1),y=axis(2);g.textAlign='center';g.font='bold 31px Arial';g.fillText(v.x,850,975,1400);g.fillText(v.y,850,58,1450)
 for(const [s,a,b,r] of pts){
 const h=180+1350*x(a),k=875-775*y(b)
 g.beginPath();g.arc(h,k,65*Math.sqrt(r/max),0,Math.PI*2);g.fillStyle='#3666e86e';g.fill();g.strokeStyle='#14349a';g.lineWidth=2;g.stroke()
 if(v.labels==='Show'){g.font='bold 22px Arial';g.fillStyle='#152745';g.fillText(s,h,k+7,185)}
 }
 await imageResult(ctx,c,'bubble-chart');grid(ctx,[['Point',v.x,v.y,'Size'],...pts],'points')
})
tool('sections','Find class schedules','Use one row per section with one time range repeated on the listed days. Use M T W R F S U for Monday through Sunday. Finds up to 100 schedules with one section per course.',
 area('items','Course | section | days | start | end','',6)+number('gap','Passing time (minutes)',10,0,180),
 {items:'Math | A | MWF | 09:00 | 09:50\nMath | B | TR | 13:00 | 14:15\nHistory | 1 | MW | 09:30 | 10:45\nHistory | 2 | TR | 15:00 | 16:15'},(ctx,v)=>{
 const map=new Map()
 for(const [subject,id,d,s,e] of rows(v.items,5)){
 const a=clock(s),b=clock(e),days=d.toUpperCase().replace(/\s/g,'')
 check(a<b&&/^[MTWRFSU]+$/.test(days),'Check the days and time range for '+subject)
 if(!map.has(subject))map.set(subject,[])
 check(!map.get(subject).some(r=>r.id===id),'Use unique sections within a course.')
 map.get(subject).push({subject,id,days,a,b})
 }
 const groups=[...map.values()].sort((a,b)=>a.length-b.length),out=[];let steps=0
 check(groups.length<=20,'Use up to 20 courses.')
 function search(plan){
 if(plan.length===groups.length){out.push(plan);return}
 for(const x of groups[plan.length]){
 if(out.length>=100||++steps>100000)return
 if(!plan.some(y=>x.a<y.b+Number(v.gap)&&y.a<x.b+Number(v.gap)&&[...x.days].some(d=>y.days.includes(d))))search(plan.concat(x))
 }
 }
 search([])
 const summary=out.length+' schedules found'+(steps>100000||out.length>=100?' • search limit reached':'')
 answer(ctx,'Conflict-free combinations',summary)
 if(out.length)grid(ctx,[['Option',...groups.map(g=>g[0].subject)],...out.map((p,i)=>[i+1,...p.map(x=>x.id+' • '+x.days+' '+time(x.a)+'–'+time(x.b))])],'schedules')
})
// Accept both pasted tables and files passed by another tool.
for(const id of ['mdtable','strata','splitcsv']){
 const def=studios[id],setup=def.init
 def.fields=field('upload','Optional CSV or TSV file','','file','accept=".csv,.tsv"')+def.fields
 def.init=ctx=>{
  setup(ctx)
  const file=ctx.control('upload'),area=ctx.control('data')
  file.onchange=async()=>{
   const input=file.files[0]
   if(!input)return
   try{
    check(input.size<=2e6,'Choose a table smaller than 2 MB.')
    const text=await input.text()
    if(!file.isConnected||file.files[0]!==input)return
    area.value=text
    area.dispatchEvent(new Event('input',{bubbles:true}))
    const {names}=table(text)
    if(id!=='mdtable')ctx.control('group').value=names[0]
    ctx.status('Loaded '+input.name+' • '+names.length+' columns')
   }catch(error){if(file.isConnected){area.value='';ctx.status(error.message)}}
   finally{if(file.files[0]===input)file.value=''}
  }
 }
}
})()
