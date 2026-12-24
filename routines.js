'use strict'
;(()=>{
const {tool,rows,lines,val,fmt,answer,grid,sum,day,date,today,required,time,clock}=campus
const qty=text=>{
 const m=text.match(/^(?:(\d+)\s+)?(\d+)\/(\d+)$/)
 return m?Number(m[1]||0)+Number(m[2])/val(m[3],1):val(text,0)
}
const list=area('items','Quantity | unit | ingredient','1 1/2 | cups | flour\n2 | tsp | baking powder')
const food='1 1/2 | cups | flour\n2 | tsp | baking powder\n1/4 | cup | sugar\n150 | g | butter'
tool('scalefood','Scale ingredients','Enter a decimal, fraction or mixed number. Scaling changes ingredient quantities only. Check cooking time separately.',
 pair(number('from','Original servings',4,.01,10000,'any'),number('to','New servings',6,.01,10000,'any'))+list,{items:food},(ctx,v)=>{
 const scale=v.to/v.from
 grid(ctx,[['Ingredient','Unit','Original','Scaled','Nearest 1/16'],...rows(v.items,3).map(([q,u,name])=>{
  const n=qty(q)*scale,a=Math.round(n*16),d=[16,8,4,2,1].find(x=>a%x===0)
  return [name,u,q,fmt(n),a===0&&n>0?'< 1/32':a%16?(a>=16?Math.floor(a/16)+' ':'')+(a%16/d)+'/'+16/d:fmt(a/16)]
 })],'scaled-recipe')
 return fmt(scale)+'× the original recipe'
})
const units={kg:['g',1000],g:['g',1],lb:['g',453.59237],oz:['g',28.349523125],l:['ml',1000],ml:['ml',1],each:['each',1]}
tool('pricepack','Compare offers','Enter the total price for each offer and the amount in one pack. Compare weights (kg, g, lb, oz), volumes (l, ml) or counts (each).',
 area('items','Product | total price | packs | amount per pack | unit','')+number('need','Amount needed in base units (g, ml or each)',1000,.01,1e8,'any'),
 {items:'Family | 8.99 | 2 | 500 | g\nSingle | 4.59 | 1 | 550 | g\nBulk | 16 | 1 | 2 | kg'},(ctx,v)=>{
 let base
 const offers=rows(v.items,5).map(([name,p,c,q,u])=>{
 const unit=units[u.toLowerCase()]
 check(Array.isArray(unit)&&(!base||unit[0]===base),'Use supported units of the same kind on every line.')
 base=unit[0]
 const amount=val(c,1,1e6)*val(q,.00001,1e9)*unit[1],cost=val(p,0,1e10),count=Math.ceil(v.need/amount-1e-12)||1
 check(Number.isInteger(+c),'Pack counts must be whole numbers.')
 return [name,amount,cost/amount*(base==='each'?1:100),count,count*cost,count*amount-v.need]
 }).sort((a,b)=>a[4]-b[4]||a[5]-b[5])
 answer(ctx,'Lowest checkout cost for '+v.need+' '+base,offers[0][0]+' · '+offers[0][4].toFixed(2),'Buying whole offers of one product at a time.')
 grid(ctx,[['Product','Total '+base,'Price / '+(base==='each'?'each':'100 '+base),'Offers','Cost','Extra '+base],...offers.map(([s,...ns])=>[s,...ns.map(fmt)])],'price-comparison')
})
tool('grocery','Combine shopping list','Merge the same ingredient across recipes. Weights convert to grams and liters to ml. Other units stay separate. Tick items as you shop.',
 list,{items:food+'\n0.5 | kg | Butter\n2 | cups | flour'},(ctx,v)=>{
 const map=new Map()
 for(const [q,u,n] of rows(v.items,3)){
  const name=u.toLowerCase().replace(/^(cup|lb|tsp|tbsp)s$/,'$1'),[unit,factor]=Object.hasOwn(units,name)?units[name]:[name,1]
  const key=n.toLowerCase()+'|'+unit,item=map.get(key)||[n,0,unit]
  item[1]+=qty(q)*factor;map.set(key,item)
 }
 const all=[...map.values()].sort((a,b)=>a[0].localeCompare(b[0])).map(([n,q,u])=>[n,fmt(q),u])
 const progress=create('progress');progress.max=all.length;progress.value=0;ctx.results.append(progress)
 for(const [n,q,u] of all){
  const label=create('label',null,'checkItem'),tick=create('input');tick.type='checkbox';tick.onchange=()=>{progress.value+=tick.checked?1:-1;label.style.textDecoration=tick.checked?'line-through':''}
  label.append(tick,document.createTextNode(n+' · '+q+' '+u));ctx.results.append(label)
 }
 ctx.result(csvOut([['Item','Quantity','Unit'],...all]),'shopping.csv','text/csv')
 return all.length+' shopping items'
})
const duration=s=>String(Math.floor(Math.round(s)/3600)).padStart(2,'0')+':'+time(Math.round(s)%3600)
tool('pace','Build split plan','Set a finish time and distance. Choose a faster second half for a negative split. Partial final splits count toward your exact finish time.',
 pair(number('length','Race distance',10,.01,1000,'any'),select('unit','Units',['km','miles']))+pair(field('finish','Finish time (h:mm:ss)','0:55:00','text','required'),number('interval','Split distance',1,.01,1000,'any'))+number('swing','First half slower than average (%)',0,-30,30,'any'),{length:21.0975,finish:'1:50:30',swing:3,unit:'km',interval:1},(ctx,v)=>{
 check(/^\d{1,3}:[0-5]\d:[0-5]\d$/.test(v.finish),'Use h:mm:ss, for example 1:15:30.')
 const t=v.finish.split(':').reduce((s,n)=>60*s+Number(n),0),d=+v.length,k=v.swing/100,n=Math.ceil(d/v.interval)
 check(t>0&&n<=2000,'Choose a positive time and at most 2,000 splits.')
 const at=x=>t*(x+k*Math.min(x,d-x))/d
 answer(ctx,'Average pace',duration(t/d)+' / '+v.unit,'Halfway at '+duration(at(d/2))+' • '+fmt(d*3600/t)+' '+v.unit+'/hour')
 grid(ctx,[['Distance ('+v.unit+')','Split','Elapsed'],...Array.from({length:n},(_,i)=>{
 const x=Math.min(d,(i+1)*v.interval)
 return [fmt(x),duration(Math.round(at(x))-Math.round(at(i*v.interval))),duration(at(x))]
 })],'race-splits')
})
let stop=()=>{}
tool('intervals','Start workout','A silent visual timer. Keep the tab visible for live changes. Each round includes work followed by rest, except the last.',
 pair(number('work','Work (seconds)',40,1,3600),number('rest','Rest (seconds)',20,0,3600))+pair(number('rounds','Rounds',8,1,200),number('warm','Countdown (seconds)',5,0,600)),{work:30,rest:15,rounds:6,warm:5},(ctx,v)=>{
 stop()
 const plan=[['Get ready',+v.warm]]
 for(let i=1;i<=v.rounds;i++){plan.push(['Work '+i+' / '+v.rounds,+v.work]);if(i<v.rounds&&+v.rest)plan.push(['Rest after '+i,+v.rest])}
 const label=create('h2'),timer=create('strong',null,'liveTimer'),bar=create('progress')
 let i=0,end=Date.now()+plan[0][1]*1000,paused=0
 const pause=actionButton('Pause',()=>{if(paused){end+=Date.now()-paused;paused=0;pause.textContent='Pause'}else{paused=Date.now();pause.textContent='Resume'}})
 const skip=actionButton('Next phase',()=>{end=paused||Date.now();tick()})
 function tick(){
  if(!label.isConnected)return stop()
  const now=paused||Date.now()
  while(i<plan.length&&now>=end){i++;if(i<plan.length)end+=plan[i][1]*1000}
  if(i===plan.length){stop();label.textContent='Workout complete';timer.textContent='✓';bar.value=bar.max;skip.disabled=pause.disabled=true;return}
  label.textContent=plan[i][0];timer.textContent=duration(Math.ceil((end-now)/1000));bar.max=plan[i][1]*1000;bar.value=bar.max-(end-now)
 }
 ctx.results.append(label,timer,bar,pause,skip)
 const handle=setInterval(tick,100);stop=()=>clearInterval(handle);ctx.cleanup(stop);tick()
 return 'Total time '+duration(sum(plan.map(p=>p[1])))
})
tool('zones','Compare time zones','Use your device’s local start time. Add one IANA zone per line. The browser applies local daylight saving rules for the selected date.',
 field('when','Meeting start • '+Intl.DateTimeFormat().resolvedOptions().timeZone,today()+'T12:00','datetime-local','required')+number('mins','Meeting length (minutes)',60,1,1440)+area('items','Time zones','Europe/Berlin\nAmerica/Chicago'),{items:'America/New_York\nEurope/London\nAsia/Kolkata\nAsia/Tokyo\nAustralia/Sydney'},(ctx,v)=>{
 const start=new Date(v.when),end=new Date(+start+v.mins*60000)
 check(time(start.getHours()*60+start.getMinutes())===v.when.slice(11,16),'That time does not exist on the local clock.')
 const zones=[...new Set(lines(v.items))]
 check(zones.length&&zones.length<=100,'Use 1–100 zones.')
 grid(ctx,[['Zone','Start','End'],...zones.map(z=>{
 try{const f=new Intl.DateTimeFormat('en-GB',{timeZone:z,dateStyle:'medium',timeStyle:'short'});return [z,f.format(start),f.format(end)]}catch{throw Error('Unknown zone “'+z+'”. Try Europe/London.')}
 })],'meeting-times')
 return 'Start in UTC • '+start.toISOString().slice(0,16).replace('T',' ')
})
tool('workdays','Count business days','Count working days including both dates. Add closure dates, one per line. Holidays are only excluded if listed.',
 pair(field('start','From',today(),'date','required'),field('end','Through',today(30),'date','required'))+select('off','Weekend',['Saturday and Sunday','Friday and Saturday','Sunday only','None'])+area('items','Extra closures','YYYY-MM-DD',3,''),{items:today(5)+'\n'+today(20)},(ctx,v)=>{
 const a=date(v.start),b=date(v.end),off=new Set(lines(v.items).map(date)),weekend=['06','56','0',''][ctx.control('off').selectedIndex],out=[]
 check(a<=b&&b-a<=3659*86400000,'Choose a forward range of up to ten years.')
 let count=0
 for(let d=a;d<=b;d+=86400000){const reason=weekend.includes(new Date(d).getUTCDay())?'Weekend':off.has(d)?'Closure':'Workday';if(reason==='Workday')count++;out.push([day(d),reason,count])}
 answer(ctx,'Working days',count,out.length+' calendar days • '+(out.length-count)+' days off')
 grid(ctx,[['Date','Status','Running total'],...out],'workdays')
})
tool('habits','Open tracker','Track the last 28 days for a named habit. Each change saves in this browser when storage is available. Use the same habit name to return.',
 required('habit','Habit name','Read for 20 minutes'),{habit:'Read for 20 minutes'},(ctx,v)=>{
 const key='habit-'+v.habit.trim().toLowerCase()
 check(key.length>6,'Enter a name.')
 let saved={}
 try{saved=JSON.parse(read(key)||'{}')}catch{}
 const title=create('b'),box=create('div',null,'habitGrid'),days=Array.from({length:28},(_,i)=>today(i-27))
 function refresh(){
  const count=days.filter(d=>saved[d]).length
  let streak=0
  for(let i=saved[today()]?27:26;i>=0&&saved[days[i]];i--)streak++
  title.textContent=count+'/28 days • '+streak+' day streak in this window'
 }
 for(const d of days){
  const b=actionButton(d.slice(5).replace('-','/'),()=>{
   if(saved[d])delete saved[d];else saved[d]=true
   b.setAttribute('aria-pressed',!!saved[d]);refresh()
   try{save(key,JSON.stringify(saved));check(read(key)===JSON.stringify(saved),'')}catch{ctx.status('Storage unavailable. Export your dates before closing.')}
  })
  b.setAttribute('aria-pressed',!!saved[d]);b.title=d;box.append(b)
 }
 ctx.results.append(title,box,actionButton('Copy completed dates',e=>copy(e.currentTarget,Object.keys(saved).sort().join('\n')||'No completed dates')))
 refresh();return 'Select a date to mark it complete or undo.'
})
})()
