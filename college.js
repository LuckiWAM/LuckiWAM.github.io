'use strict'
;(()=>{
const {tool,rows,val,sum,fmt,answer,grid,today,date,day,clock,time,calendar}=campus
const dayMs=86400000
const dateInput=(name,label,n)=>field(name,label,today(n),'date','required')
tool('gpa','Calculate GPA','One row per course. Separate course, credits and letter grade with | or tabs. A+ and A = 4.0, A− = 3.7, B+ = 3.3 through D− = 0.7, F = 0. Omit pass/fail and withdrawn courses.',
 area('courses','Course | credits | grade','History | 3 | A')+pair(number('previous','Prior credits',0,0,9999,'any'),number('prior','Prior GPA',0,0,4,'any')),
 {courses:'Biology | 3 | A\nHistory | 1 | B'},(ctx,v)=>{
  const scale={'A+':4,A:4,'A-':3.7,'B+':3.3,B:3,'B-':2.7,'C+':2.3,C:2,'C-':1.7,'D+':1.3,D:1,'D-':.7,F:0}
  const list=rows(v.courses,3).map(([title,c,g])=>{
    g=g.toUpperCase().replace('−','-')
    check(Object.hasOwn(scale,g),'Unknown grade '+g+'. Use A+ through D− or F.')
    return [title,val(c,.01,100),g,scale[g]*Number(c)]
  })
  const credits=sum(list.map(r=>r[1])),points=sum(list.map(r=>r[3]))
  answer(ctx,'Term GPA',(points/credits).toFixed(3),fmt(credits)+' credits • '+fmt(points)+' quality points')
  if(+v.previous)answer(ctx,'Cumulative GPA',((points+v.previous*v.prior)/(credits+Number(v.previous))).toFixed(3))
  grid(ctx,[['Course','Credits','Grade','Points'],...list.map(r=>[...r.slice(0,3),+fmt(r[3])])],'grade-points')
})
tool('weighted','Calculate grade','Include only completed categories. Enter the weight as a percent of the entire course. Weights may total less than 100%.',
 area('items','Category | weight % | score %','Quizzes | 30 | 84'),{items:'Tests | 40 | 80\nQuizzes | 20 | 95\nProjects | 15 | 90'},(ctx,v)=>{
  const list=rows(v.items,3).map(([label,w,s])=>[label,val(w,.0001,100),val(s,0,100),w*s/100])
  const total=sum(list.map(r=>r[1])),earned=sum(list.map(r=>r[3]))
  check(total<=100.0000001,'Weights total '+fmt(total)+'%. Bring them down to 100% or less.')
  answer(ctx,'Average on graded work',fmt(earned*100/total)+'%',fmt(earned)+' of 100 course points earned • '+fmt(Math.max(0,100-total))+'% still ungraded')
  grid(ctx,[['Category','Weight %','Score %','Points'],...list.map(r=>[...r.slice(0,3),+fmt(r[3])])],'course-grade')
})
tool('target','Find required score','Assumes the exam is the only outstanding work and scores are capped at 100%.',
 pair(number('current','Current average (%)',85,0,100,'any'),number('weight','Exam weight (%)',20,.01,100,'any'))+number('goal','Desired course grade (%)',80,0,100,'any'),
 {current:85,weight:20,goal:80},(ctx,v)=>{
  const w=v.weight/100,base=v.current*(1-w),need=(v.goal-base)/w
  answer(ctx,'Minimum exam score',need<=1e-9?'Goal already met':need>100+1e-9?'Above 100% required':Math.ceil(need*100-1e-8)/100+'%','Best possible course grade • '+fmt(base+w*100)+'%')
  grid(ctx,[['Exam %','Course %'],...Array.from({length:11},(_,i)=>[i*10,+fmt(base+i*10*w)])],'exam-scenarios')
})
tool('classes','Check & export schedule','Use Mon through Sun, 24-hour local times and one row per meeting. Each meeting repeats weekly through the last day, including holidays.',
 pair(dateInput('start','First day',0),dateInput('last','Last day',100))+area('list','Day | start | end | class | room (optional)','Mon | 09:00 | 10:15 | Physics | 201'),
 {list:'Mon | 09:00 | 10:15 | Physics | Room 201\nWed | 09:00 | 10:15 | Physics | Room 201\nThu | 14:00 | 15:30 | Writing'},(ctx,v)=>{
  const start=date(v.start),end=date(v.last)
  check(end>=start&&end-start<dayMs*740,'Choose an ordered date range under two years.')
  const events=rows(v.list,4,5).map(([weekday,a,b,title,location])=>{
    const k=['sun','mon','tue','wed','thu','fri','sat'].indexOf(weekday.slice(0,3).toLowerCase())
    const from=clock(a),to=clock(b)
    check(k>=0&&from<to,'Check weekday and time for '+title+'.')
    const first=start+(k-new Date(start).getUTCDay()+7)%7*dayMs
    check(first<=end,'No '+weekday+' in this range.')
    return {weekday,title,location,day:day(first),from,to,count:1+Math.floor((end-first)/dayMs/7)}
  }).sort((a,b)=>a.day.localeCompare(b.day)||a.from-b.from)
  const overlaps=[]
  events.forEach((a,i)=>events.slice(i+1).forEach(b=>{if(a.day===b.day&&a.to>b.from&&overlaps.length<10)overlaps.push(a.title+' and '+b.title+' on '+a.weekday)}))
  answer(ctx,'Schedule check',overlaps.length?'Time conflicts':'No overlaps',overlaps.join('\n')||sum(events.map(e=>e.count))+' class meetings')
  calendar(ctx,events,'classes')
  grid(ctx,[['Day','Time','Course','Room'],...events.map(e=>[e.weekday,time(e.from)+'–'+time(e.to),e.title,e.location||''])],'classes')
})
tool('revision','Plan revision sessions','Enter an exam date and priority (1–5) per topic. Time is split by priority among upcoming exams. A final-day review gets priority. Calendar times follow local time.',
 pair(dateInput('start','Start date',0),field('hour','Start time','17:00','time','required'))+pair(number('slots','Sessions per day',3,1,10),number('length','Minutes each',35,5,180))+
 area('topics','Topic | exam date | priority','History | '+today(7)+' | 3'),
 {topics:'History | '+today(4)+' | 3\nCalculus | '+today(8)+' | 5'},(ctx,v)=>{
  const start=date(v.start),hour=clock(v.hour),len=+v.length
  check(hour+v.slots*len+(v.slots-1)*10<1440,'Allow 10-minute breaks and finish before midnight.')
  const exams=rows(v.topics,3).map(([title,d,w])=>({title,d:date(d),weight:val(w,1,5),n:0}))
  check(exams.length<=60&&exams.every(e=>e.d>start&&e.d-start<=366*dayMs),'Use up to 60 exams within one year after your start date.')
  const events=[]
  for(let t=start;;t+=dayMs){
    const due=exams.filter(e=>e.d>t)
    if(!due.length)break
    const last=new Set(due.filter(e=>e.d===t+dayMs))
    for(let j=0;j<v.slots;j++){
      const pool=last.size?[...last]:due
      const best=pool.sort((a,b)=>(a.n+1)/a.weight-(b.n+1)/b.weight||a.d-b.d)[0]
      best.n++;last.delete(best)
      events.push({day:day(t),title:'Review '+best.title,from:hour+j*(len+10),to:hour+j*(len+10)+len})
    }
  }
  const missing=exams.filter(e=>!e.n)
  answer(ctx,'Study plan',events.length+' sessions',missing.length?'No time allocated for '+missing.map(e=>e.title).join(', ')+'. Increase daily capacity.':exams.map(e=>e.title+' • '+e.n).join('\n'))
  calendar(ctx,events,'revision')
  grid(ctx,[['Date','Start','End','Topic'],...events.map(e=>[e.day,time(e.from),time(e.to),e.title])],'revision')
})
customTools.deadlines=()=>{
  const list=loadList('deadlines')
  content.innerHTML='<p>Assignments are stored on this device. Calendar export includes only unfinished work.</p><form id="newTask" class="stage">'+campus.required('task','Assignment')+pair(field('course','Course'),dateInput('due','Due date',1))+'<button class="action primary">Add assignment</button></form><output></output><div class="results"></div><div class="savedItems"></div>'
  const form=$('#newTask'),box=$('.savedItems'),files=$('.results')
  let url
  dispose=()=>{if(url)URL.revokeObjectURL(url)}
  function render(){
    box.replaceChildren();files.replaceChildren()
    list.sort((a,b)=>Number(a.done)-Number(b.done)||a.due.localeCompare(b.due))
    const pending=list.filter(t=>!t.done)
    $('output').textContent=pending.length+' open • '+pending.filter(t=>t.due<today()).length+' overdue'
    if(pending.length)calendar({result:(data,name,type)=>{
      if(url)URL.revokeObjectURL(url)
      url=URL.createObjectURL(blobOf(data,type))
      const a=create('a','↓ Export open assignments','action');a.href=url;a.download=name;files.append(a)
    }},pending.map(t=>({day:t.due,title:[t.course,t.task].filter(Boolean).join(' — ')})),'assignments')
    for(const task of list){
      const item=create('article',null,task.done?'done':'')
      const row=create('div',null,'row')
      row.append(actionButton(task.done?'Reopen':'Complete',()=>{window.stationCounts?.use('deadlines');task.done=!task.done;render()}),actionButton('Remove',()=>{window.stationCounts?.use('deadlines');list.splice(list.indexOf(task),1);render()}))
      item.append(create('b',task.task),create('small',(task.course?task.course+' • ':'')+task.due+(!task.done&&task.due<today()?' • Overdue':'')),row)
      box.append(item)
    }
    save('deadlines',JSON.stringify(list))
    if(read('deadlines')!==JSON.stringify(list))$('output').textContent+=' • Local storage unavailable'
  }
  form.onsubmit=e=>{e.preventDefault();const v=Object.fromEntries(new FormData(form));if(!v.task.trim())return;window.stationCounts?.use('deadlines');list.push({...v,done:false});form.reset();render()}
  render()
}
tool('teams','Build teams','Enter unique names. Optional experience ratings from 1–10 are distributed across teams. Unrated members default to 5. Run again to shuffle equal ratings.',
 number('count','Teams',3,2,100)+area('names','Name | optional rating','Sam | 8\nLee\nAlex | 4'),{count:2,names:'Ari | 10\nJo | 8\nDev | 3\nLee | 2\nCam | 5'},(ctx,v)=>{
  const people=rows(v.names,1,2).map(([name,rate=5])=>({name,rate:val(rate,1,10),tie:Math.random()}))
  check(people.length>=v.count&&new Set(people.map(p=>p.name)).size===people.length,'Enter at least one unique name per team.')
  const teams=Array.from({length:+v.count},(_,i)=>({n:i+1,score:0,members:[]}))
  for(const p of people.sort((a,b)=>b.rate-a.rate||a.tie-b.tie)){
    const t=teams.slice().sort((a,b)=>a.members.length-b.members.length||a.score-b.score)[0]
    t.members.push(p.name);t.score+=p.rate
  }
  grid(ctx,[['Team','Members','Rating total'],...teams.map(t=>[t.n,t.members.join(', '),t.score])],'teams')
  return people.length+' people • '+teams.length+' groups'
})
tool('meetings','Find common times','Give each person a separate row per available time window, with all times in the same time zone on one day.',
 number('length','Minimum minutes',45,1,1439)+area('slots','Name | from | to','Lee | 10:00 | 13:30'),{slots:'Sam | 10:00 | 12:00\nJo | 11:00 | 13:00\nJo | 15:00 | 16:00'},(ctx,v)=>{
  const people=new Map()
  for(const [name,a,b] of rows(v.slots,3)){
    const start=clock(a),end=clock(b)
    check(start<end,'End time must follow start time for '+name+'.')
    if(!people.has(name))people.set(name,new Uint8Array(1440))
    people.get(name).fill(1,start,end)
  }
  const ranges=[],windows=[...people.values()]
  let begin=null
  for(let i=0;i<1440;i++){
    if(windows.every(s=>s[i]))begin??=i
    else if(begin!==null){
      if(i-begin>=v.length)ranges.push([time(begin),time(i),i-begin])
      begin=null
    }
  }
  answer(ctx,'Availability for '+people.size+' people',ranges.length?ranges.length+' shared window'+(ranges.length===1?'':'s'):'No matching window',ranges.length?'Any start that leaves enough time fits.':'Try a shorter duration or another day.')
  if(ranges.length)grid(ctx,[['From','To','Minutes'],...ranges],'meeting-times')
})
tool('expenses','Split equally','Use a single currency and enter each person once. Enter zero for anyone who has not paid. Spare cents go to the first participants.',
 area('paid','Name | amount paid','Casey | 12.50'),{paid:'Mia | 60\nLee | 0\nSam | 0'},(ctx,v)=>{
  const people=rows(v.paid,2).map(([name,n])=>{
    check(/^\d+(\.\d{1,2})?$/.test(n),'Use nonnegative amounts with up to two decimals.')
    return {name,paid:Math.round(val(n,0,1e8)*100)}
  })
  check(people.length>=2&&new Set(people.map(p=>p.name)).size===people.length,'List two or more people with unique names.')
  const total=sum(people.map(p=>p.paid)),money=n=>(n/100).toFixed(2)
  people.forEach((p,i)=>{p.share=Math.floor(total/people.length)+Number(i<total%people.length);p.net=p.paid-p.share})
  const payments=[]
  for(const debtor of people.filter(p=>p.net<0))for(const creditor of people){
    if(!debtor.net)break
    if(creditor.net<=0)continue
    const amount=Math.min(-debtor.net,creditor.net);debtor.net+=amount;creditor.net-=amount
    payments.push([debtor.name,creditor.name,money(amount)])
  }
  answer(ctx,'Group total',money(total),payments.length?'Round-off reconciled to the cent.':'Everyone is settled.')
  if(payments.length)grid(ctx,[['From','To','Amount'],...payments],'repayments')
  grid(ctx,[['Person','Paid','Share'],...people.map(p=>[p.name,money(p.paid),money(p.share)])],'shares')
})
tool('cornell','Build note sheet','Use one cue and answer per line. The layout keeps prompts and recall notes together and adds your summary at the end.',
 campus.required('topic','Lecture title')+area('notes','Cue | explanation','Opportunity cost | The best alternative you give up.',5)+area('recap','Summary','What is the central idea?',2),
 {topic:'Economics 101',notes:'Scarcity | Resources are limited.\nTrade-off | Choosing one option means giving another up.',recap:'Choices have costs.'},async(ctx,v)=>{
   const pairs=rows(v.notes,2)
   grid(ctx,[['Cue','Notes'],...pairs],'cue-cards')
   return report(ctx,v.topic,'Lecture notes • '+today(),[...pairs,['Summary',v.recap]],'lecture-notes','#1758ed')
 })
})()
