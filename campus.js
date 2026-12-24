'use strict'
// All campus tools use the same form controls, export links and local file handoff.
const campus={
 tool(id,action,hint,fields,sample,run,extra={}){
   studios[id]={action,hint,fields,run,...extra,init(ctx){
     ctx.form.classList.add('campus')
     if(sample){
       const example=actionButton('Try an example',()=>{
         for(const [name,value] of Object.entries(sample)){
           const input=ctx.control(name)
           input.value=value
           input.dispatchEvent(new Event('input',{bubbles:true}))
           input.dispatchEvent(new Event('change',{bubbles:true}))
         }
         ctx.status('Example loaded. Adjust the inputs or run the tool.')
       })
       example.className='sample';ctx.form.querySelector('.hint').after(example)
     }
     extra.init?.(ctx)
   }}
 },
 lines(text){return text.split(/\r?\n/).map(x=>x.trim()).filter(Boolean)},
 rows(text,min,max=min){
   const lines=campus.lines(text)
   check(lines.length>0&&lines.length<=2000,'Enter 1–2,000 nonempty rows.')
   return lines.map((s,i)=>{
     const r=s.split(/[|\t]/).map(x=>x.trim())
     check(r.length>=min&&r.length<=max&&r.every(Boolean),'Check row '+(i+1)+'. Separate the fields with a vertical bar or tab.')
     return r
   })
 },
 val(s,lo=-1e100,hi=1e100){
   const n=Number(s)
   check(String(s).trim()!==''&&Number.isFinite(n)&&n>=lo&&n<=hi,'Check the number “'+String(s).slice(0,22)+'”.')
   return n
 },
 nums(text){return text.trim().split(/[\s,;]+/).map(n=>campus.val(n))},
 sum:a=>a.reduce((s,n)=>s+n,0),
 fmt(x){return Number.isFinite(x)?String(Number(x.toPrecision(9))):'undefined'},
 answer(ctx,label,text,detail=''){
   const box=create('div',null,'answer')
   box.append(create('small',label),create('strong',String(text)))
   if(detail)box.append(create('p',detail))
   ctx.results.append(box)
 },
 grid:resultTable,
 note(ctx,title,text,name){
   campus.answer(ctx,title,text)
   ctx.results.append(actionButton('Copy result',e=>copy(e.currentTarget,String(text))))
   ctx.result(String(text),name+'.txt','text/plain;charset=utf-8')
 },
 required:(name,label,hint='')=>field(name,label,'','text','required maxlength="250" placeholder="'+hint+'"'),
 today(offset=0){
   const d=new Date();d.setDate(d.getDate()+offset)
   return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10)
 },
 date(s){
   const d=new Date(s+'T00:00:00Z')
   check(/^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(+d)&&d.toISOString().startsWith(s),'Use a valid date like 2027-02-15.')
   return +d
 },
 clock(s){
   check(/^([01]\d|2[0-3]):[0-5]\d$/.test(s),'Use a 24-hour time like 09:30.')
   return Number(s.slice(0,2))*60+Number(s.slice(-2))
 },
 time(m){return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')},
 day:n=>new Date(n).toISOString().slice(0,10),
 calendar(ctx,events,name){
   const esc=s=>s.replace(/[\\;,]/g,'\\$&').replace(/\r?\n/g,'\\n')
   const stamp=new Date().toISOString().replace(/[-:]/g,'').slice(0,15)+'Z'
   const date=d=>d.replaceAll('-','')
   const rows=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//LuckiWAM//Utility Station//EN']
   for(const [i,e] of events.entries()){
     const at=t=>date(e.day)+'T'+campus.time(t).replace(':','')+'00'
     rows.push('BEGIN:VEVENT','UID:'+name+'-'+Date.now()+'-'+i+'@luckiwam.me','DTSTAMP:'+stamp,'SUMMARY:'+esc(e.title))
     if(e.from==null)rows.push('DTSTART;VALUE=DATE:'+date(e.day),'DTEND;VALUE=DATE:'+date(campus.day(campus.date(e.day)+86400000)))
     else rows.push('DTSTART:'+at(e.from),'DTEND:'+at(e.to))
     if(e.location)rows.push('LOCATION:'+esc(e.location))
     if(e.count>1)rows.push('RRULE:FREQ=WEEKLY;COUNT='+e.count)
     rows.push('END:VEVENT')
   }
   rows.push('END:VCALENDAR','')
   const enc=new TextEncoder()
   const lines=rows.map(s=>{let size=0,out='';for(const ch of s){const n=enc.encode(ch).length;if(size+n>74){out+='\r\n ';size=1}out+=ch;size+=n}return out})
   ctx.result(lines.join('\r\n'),name+'.ics','text/calendar;charset=utf-8')
 }
}
