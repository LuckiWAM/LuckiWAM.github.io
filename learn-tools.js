'use strict'
;(()=>{
const {tool,rows,lines,grid,answer,val,fmt,sum,calendar,today,date,day,required}=campus
const deckFields='<label>Load a Study Center deck<select name="deck"><option value="">Paste cards below</option></select></label>'+area('cards','Question | answer','A cold season | Winter',5)
const sample={cards:'Which planet is largest? | Jupiter\nWhich planet is closest to the Sun? | Mercury\nWhich planet is known as the red planet? | Mars\nWhich planet has the most prominent rings? | Saturn\nWhich planet has liquid oceans on its surface? | Earth'}
const deckOptions={init(ctx){
 const select=ctx.control('deck'),decks=loadList('decks')
 decks.forEach((d,i)=>select.add(new Option(d.name,i)))
 select.onchange=()=>{if(select.value!=='')ctx.control('cards').value=decks[select.value].cards.map(r=>r.join(' | ')).join('\n')}
}}
const shuffle=list=>{const out=list.slice();for(let i=out.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[out[i],out[j]]=[out[j],out[i]]}return out}
function cards(v){
 const list=rows(v.cards,2)
 check(list.length<=300&&list.flat().every(x=>x.length<=500),'Use up to 300 cards and 500 characters per side.')
 return list
}
tool('practice','Build practice test','Answers from other cards become distractors. Check that each question has just one valid answer.',deckFields+number('limit','Maximum questions',20,1,100),sample,async(ctx,v)=>{
 const deck=cards(v),answers=[...new Map(deck.map(r=>[r[1].toLowerCase(),r[1]])).values()]
 check(answers.length>=4,'Include at least four distinct answers.')
 const key=[],questions=shuffle(deck).slice(0,+v.limit).map(([q,a],i)=>{
  const choices=shuffle([a,...shuffle(answers.filter(x=>x.toLowerCase()!==a.toLowerCase())).slice(0,3)])
  key.push([i+1,'ABCD'[choices.indexOf(a)],a])
  return ['Question '+(i+1),q+'\n'+choices.map((s,j)=>'ABCD'[j]+'.  '+s).join('\n')]
 })
 await report(ctx,'Practice exam','Name ________________________     Date __________',questions,'practice','#2354dc')
 const details=create('details');details.append(create('summary','Show answer key'),create('p',key.map(r=>r.join('   ')).join('\n')));ctx.results.append(details)
 ctx.result(csvOut([['Question','Choice','Answer'],...key]),'answer-key.csv','text/csv')
 return questions.length+' questions • Keep the key separate'
},deckOptions)
tool('cardprint','Make print sheets','Eight cards per sheet. Print double-sided at actual size, flip on the long edge, and cut along the grid.',deckFields+select('paper','Paper',['A4','US Letter']),sample,async(ctx,v)=>{
 const deck=cards(v),doc=await newDoc(),[w,h]=v.paper==='A4'?[595,842]:[612,792],W=w*2,H=h*2,cw=(W-80)/2,ch=(H-80)/4
 for(let start=0;start<deck.length;start+=8)for(const side of [0,1]){
  const c=surface(W,H,'white'),g=c.getContext('2d');g.textAlign='center';g.textBaseline='middle';g.strokeStyle='#94a7bc'
  deck.slice(start,start+8).forEach((r,i)=>{
   const x=40+(side?1-i%2:i%2)*cw,y=40+Math.floor(i/2)*ch
   g.strokeRect(x,y,cw,ch);g.fillStyle=side?'#125cc8':'#152747';g.font='18px monospace';g.fillText((side?'A':'Q')+(start+i+1),x+cw/2,y+23)
   let size=34,lines
   do{
    g.font='bold '+size+'px Arial';lines=['']
    for(const word of r[side].split(/\s+/)){
     let val=lines.at(-1)
     if(val&&g.measureText(val+' '+word).width>cw-48)lines.push(word)
     else lines[lines.length-1]=(val+' '+word).trim()
    }
    if(lines.length*size*1.25<=ch-74)break
    size-=2
   }while(size>=12)
   check(size>=12,'Shorten card '+(start+i+1)+' to fit on paper.')
   lines.forEach((text,j)=>g.fillText(text,x+cw/2,y+ch/2+9+(j-(lines.length-1)/2)*size*1.25,cw-40))
  })
  const img=await doc.embedPng(await bytes(await encode(c)))
  doc.addPage([w,h]).drawImage(img,{x:0,y:0,width:w,height:h})
  if(!start&&!side){c.className='wideResult';ctx.results.append(c)}
 }
 await writePDF(ctx,doc,'flashcards')
 return Math.ceil(deck.length/8)+(deck.length<=8?' double-sided sheet':' double-sided sheets')
},deckOptions)
tool('spaced','Start review','Cards are scheduled by their exact question and answer in this browser. Rate your recall after revealing the answer.',deckFields+select('filter','Review',['Due now','All cards']),sample,(ctx,v)=>{
 const saved=new Map(loadList('intervals')),list=cards(v).map(r=>[JSON.stringify(r),r])
 const due=shuffle(list.filter(([key])=>v.filter==='All cards'||!saved.has(key)||saved.get(key).date<=today()))
 const panel=create('div',null,'savedItems');ctx.results.append(panel)
 let i=0
 function next(){
  panel.replaceChildren()
  if(i>=due.length){
   panel.append(create('b',i?'Review complete':'Nothing due today'))
   grid(ctx,[['Prompt','Due','Interval (days)'],...list.map(([k,r])=>[r[0],saved.get(k)?.date||today(),saved.get(k)?.days||0])],'schedule')
   return
  }
  const [k,[q,a]]=due[i],interval=saved.get(k)?.days||0
  const row=create('div',null,'row')
  panel.append(create('b',(i+1)+' of '+due.length),create('div',q,'flashcard'),row)
  row.append(actionButton('Reveal answer',()=>{
   row.before(create('p',a,'flashcard'));row.replaceChildren()
   for(const [label,n] of [['Again',0],['Hard',Math.max(1,Math.ceil(interval*1.2))],['Good',Math.max(3,interval*2)],['Easy',Math.max(7,interval*3)]]){
    const days=Math.min(n,365)
    row.append(actionButton(label+' · '+(days?days+'d':'today'),()=>{
     saved.set(k,{days,date:today(days)})
     const json=JSON.stringify([...saved]);save('intervals',json)
     if(read('intervals')!==json)ctx.status('Local storage unavailable. Export the schedule at the end.')
     i++;next()
    }))
   }
  }))
 }
 next()
 return due.length+' cards in this session'
},deckOptions)
const dateField=(key,label,n)=>field(key,label,today(n),'date','required')
const weekday=d=>![0,6].includes(new Date(d).getUTCDay()),ms=86400000
tool('readingplan','Plan reading','Enter one book or article per line with inclusive first and last pages. Calendar events are all-day reminders.',
 area('books','Title | first page | last page')+pair(dateField('start','Start',0),dateField('end','Finish',13))+select('days','Available days',['Weekdays','Every day']),
 {books:'Methods | 1 | 64\nField guide | 21 | 84'},(ctx,v)=>{
 const books=rows(v.books,3).map(([title,x,y])=>{const a=val(x,1,1e6),b=val(y,a,1e6);check(Number.isInteger(a)&&Number.isInteger(b),'Page numbers must be whole numbers.');return {title,a,b}})
 const dates=[],from=date(v.start),until=date(v.end)
 check(until>=from&&until-from<ms*366,'Select up to a year of reading dates.')
 for(let d=from;d<=until;d+=ms)if(v.days==='Every day'||weekday(d))dates.push(day(d))
 check(dates.length,'No available dates in this range.')
 let left=sum(books.map(b=>b.b-b.a+1)),idx=0
 const events=[],out=[['Day','Reading','Pages']]
 for(const [i,d] of dates.entries()){
  const n=Math.ceil(left/(dates.length-i)),titles=[]
  let count=n
  while(count){
   const b=books[idx],take=Math.min(count,b.b-b.a+1)
   titles.push(b.title+' pp. '+b.a+'–'+(b.a+take-1));count-=take;b.a+=take;if(b.a>b.b)idx++
  }
  if(n){events.push({day:d,title:titles.join(', ')});out.push([d,titles.join(', '),n])}
  left-=n
 }
 calendar(ctx,events,'reading');grid(ctx,out,'pages')
 return events.length+' reading days'
})
tool('rubric','Generate feedback','Points determine the relative weight. Use an optional fourth field for feedback.',required('title','Assessment')+area('criteria','Criterion | possible | earned | notes', '',5),
 {title:'Research report',criteria:'Argument | 30 | 27 | Strong thesis\nEvidence | 50 | 40 | Cite the primary source\nClarity | 20 | 18'},async(ctx,v)=>{
 const data=rows(v.criteria,3,4).map(([label,m,n,s])=>[label,val(m,.001),val(n,0,+m),s||''])
 const total=sum(data.map(r=>r[1])),score=sum(data.map(r=>r[2])),headline=fmt(score)+' of '+fmt(total)+' points • '+fmt(score/total*100)+'%'
 answer(ctx,'Assessment',headline)
 await report(ctx,v.title,headline,data.map(([l,m,n,s])=>[l,fmt(n)+' / '+fmt(m)+'   '+s]),'rubric','#1557de')
 grid(ctx,[['Criterion','Possible','Earned','Feedback'],...data],'rubric')
})
tool('milestones','Work backward','Enter stages in order. Each stage gets full working days before submission. Holidays are included unless they fall on excluded weekends.',dateField('due','Due date',30)+select('mode','Working days',['Weekdays','Every day'])+area('phases','Stage | days','',5),{phases:'Find sources | 3\nOutline | 2\nFirst draft | 5\nRevise | 3\nProofread | 1'},(ctx,v)=>{
 const list=rows(v.phases,2),events=[],out=[]
 let d=date(v.due)
 check(list.length<=80,'Use at most 80 stages.')
 for(const [title,value] of list.reverse()){
  const n=val(value,1,365);check(Number.isInteger(n),'Use whole working days.')
  let end
  for(let j=0;j<n;j++){do{d-=ms}while(v.mode==='Weekdays'&&!weekday(d));end??=d}
  out.unshift([title,day(d),day(end),n]);events.unshift({day:day(d),title:'Start '+title},{day:day(end),title:'Finish '+title})
 }
 events.push({day:v.due,title:'Submit paper'})
 answer(ctx,'Latest start',day(d));grid(ctx,[['Stage','Start','Finish','Days'],...out],'paper');calendar(ctx,events,'milestones')
})
tool('syllabus','Find dates','Looks for ISO dates, month/day and English month names. Review each match. Dates are local all-day events. Importing a file replaces the text.',
 campus.sourceField+number('year','Default year',new Date().getFullYear(),1900,2200)+area('notes','Syllabus or course calendar','',6,'required maxlength="80000"'),
 {notes:'September 9 — Intro seminar\n10/12 Quiz due\n2027-11-15 Final project',year:2027},(ctx,v)=>{
 const events=[],seen=new Set(),months='jan feb mar apr may jun jul aug sep oct nov dec'.split(' ')
 for(const s of lines(v.notes)){
  const matches=[...s.matchAll(/\b(?:(\d{4})-(\d{1,2})-(\d{1,2})|(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?|(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(\d{4}))?)\b/gi)]
  matches.forEach((m,i)=>{
   const year=+(m[1]||m[6]||m[9]||v.year),month=+(m[2]||m[4]||months.indexOf(m[7]?.toLowerCase())+1),d=+(m[3]||m[5]||m[8])
   const iso=year+'-'+String(month).padStart(2,'0')+'-'+String(d).padStart(2,'0')
   try{date(iso)}catch{return}
   const title=(s.slice(m.index+m[0].length,matches[i+1]?.index).replace(/^[\s:–—-]+/,'')||s.slice(0,m.index)||'Course event').slice(0,180)
   if(!seen.has(iso+title)){events.push({day:iso,title});seen.add(iso+title)}
  })
 }
 check(events.length&&events.length<=500,'Use text containing 1–500 recognizable dates.')
 events.sort((a,b)=>a.day.localeCompare(b.day))
 grid(ctx,[['Date','Detected event'],...events.map(e=>[e.day,e.title])],'course-events',500);calendar(ctx,events,'course-events')
 return events.length+' possible events • Verify titles and dates before importing'
},{init:ctx=>campus.importNotes(ctx)})
campus.chapters=text=>{
 const list=[]
 for(const s of lines(text)){
  if(/^#\s+/.test(s))list.push({title:s.slice(1).trim(),body:[]})
  else{check(list.length,'Start with # followed by a space and the first heading.');list.at(-1).body.push(s)}
 }
 check(list.length&&list.length<=100&&list.every(r=>r.body.length),'Add text after every heading. Use up to 100 headings.')
 return list
}
tool('deckslides','Build PowerPoint','Use # for a slide heading, one bullet per line and > for speaker notes. Limit each slide to six short points.',field('title','Presentation title','', 'text','required maxlength="90"')+select('style','Theme',['Cobalt','Pine','Plum'])+area('outline','Outline','# Heading\nFirst point\nSecond point\n> Speaker note',8),
 {title:'Campus garden proposal',outline:'# Why a garden?\nHands-on classes in ecology\nFresh produce for the food pantry\n> Ask for volunteer stories.\n# Pilot program\nBuild two raised beds\nCollect rainwater\nTrack weekly harvests\n# What we need\nA sunny site\nA student coordinator\nTools and seeds'},async(ctx,v)=>{
 const slides=campus.chapters(v.outline)
 await library('powerpoint')
 const ppt=new SlideBook(),accent={Cobalt:'184CD7',Pine:'006054',Plum:'75277C'}[v.style]
 ppt.layout='LAYOUT_WIDE';ppt.title=v.title;ppt.author='Utility Station'
 for(const [i,{title,body}] of [{title:v.title,body:[]},...slides].entries()){
  const page=ppt.addSlide(),points=body.filter(s=>!s.startsWith('>')),notes=body.filter(s=>s.startsWith('>')).map(s=>s.slice(1).trim())
  check(points.length<=6&&points.every(p=>p.length<=110)&&title.length<=90,'Shorten slide '+(i+1)+' to six points under 111 characters and a title under 91.')
  page.background={color:i?'F5F8FF':accent}
  const add=(s,x,y,w,h,size,color,bold=false)=>page.addText(s,{x,y,w,h,fontFace:'Aptos',fontSize:size,bold,color,margin:0,fit:'shrink',breakLine:false})
  add(i?v.title:'01   /   '+(slides.length+1),.8,.48,10,.44,14,i?accent:'DCEAFF',true)
  add(title,.8,i?1:2,11.7,i?1.1:3, i?32:50,i?'132744':'FFFFFF',true)
  if(i)add(String(i+1).padStart(2,'0'),11.85,.48,.8,.44,17,accent,true)
  points.forEach((p,j)=>{add('•',.84,2.25+j*.77,.4,.7,24,accent,true);add(p.replace(/^[-*]\s+/,''),1.28,2.25+j*.77,11,.7,21,'182F50')})
  if(notes.length)page.addNotes(notes)
 }
 ctx.result(await ppt.write({outputType:'blob'}),'presentation.pptx')
 grid(ctx,[['Slide','Heading'],[1,v.title],...slides.map((s,i)=>[i+2,s.title])])
 return (slides.length+1)+' editable slides'
})
})()
