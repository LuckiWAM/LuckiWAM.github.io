'use strict'
;(()=>{
const {tool,rows,lines,val,fmt,answer,grid,sum,day,date,today,required,time,clock,calendar}=campus
const names=area('names','One name per line','Ari\nJo\nBen')
const students={names:'Mia Chen\nRene Kim\nWren Davis\nSam Lee\nJune Park'}
const uniqueNames=v=>{
 const list=lines(v.names)
 check(list.length&&list.length<=200&&new Set(list).size===list.length,'Enter 1–200 distinct names. Add initials for duplicates.')
 return list
}
tool('invite','Create calendar file','Set a local time on a single day. The event floats in each recipient’s local time zone. Choose a repeat count for weekly events.',
 required('title','Event')+field('location','Location or meeting URL')+field('date','First date',today(),'date','required')+pair(field('start','Start','13:00','time','required'),field('end','End','14:00','time','required'))+number('count','Number of weeks',1,1,104),{title:'Study group',location:'Library 304',count:8},(ctx,v)=>{
 const from=clock(v.start),to=clock(v.end)
 check(to>from,'End after the start time.')
 calendar(ctx,[{title:v.title,day:v.date,location:v.location,from,to,count:v.count}],'event')
 grid(ctx,[['Date','Starts','Ends','Minutes'],...Array.from({length:+v.count},(_,i)=>[day(date(v.date)+604800000*i),v.start,v.end,to-from])],'event-dates')
})
tool('badges','Create badge sheets','Print ten cut-out name tags per US Letter page at actual size. Long names shrink to fit. Use distinct names for attendees.',
 field('event','Event heading','WELCOME')+names+field('accent','Band color','#234dbb','color'),students,async(ctx,v)=>{
 const list=uniqueNames(v),doc=await newDoc()
 for(let i=0;i<list.length;i+=10){
  const c=surface(1700,2200,'white'),g=c.getContext('2d')
  list.slice(i,i+10).forEach((name,j)=>{
   g.save();g.translate(100+760*(j%2),75+410*Math.floor(j/2));g.fillStyle=v.accent;g.fillRect(0,0,740,110)
   g.strokeStyle='#999';g.lineWidth=2;g.strokeRect(0,0,740,390)
   g.textAlign='center';g.fillStyle='white';g.font='bold 48px Arial';g.fillText(v.event,370,74,680)
   g.fillStyle='#151f37';g.font='bold 82px Arial';g.fillText(name,370,275,690);g.restore()
  })
  if(!i)ctx.results.append(c)
  const img=await doc.embedPng(await bytes(await encode(c)))
  doc.addPage([612,792]).drawImage(img,{x:0,y:0,width:612,height:792})
 }
 await writePDF(ctx,doc,'badges');return list.length+' badges'
})
tool('packing','Check luggage','Use one weight unit for every item, including empty bags. Set the weight limit per bag. Export a packing manifest.',
 pair(number('limit','Limit per bag',23,.01,1000,'any'),select('unit','Weight unit',['kg','lb']))+area('items','Bag | item | count | unit weight',''),
 {items:'Case | Empty case | 1 | 3.5\nCase | Jacket | 2 | 0.8\nCarry-on | Backpack | 1 | 1\nCarry-on | Laptop | 1 | 1.4'},(ctx,v)=>{
 const bags=new Map(),all=rows(v.items,4).map(([bag,n,a,w])=>{
 const total=val(a,1,1e6)*val(w,0,1e6);check(Number.isInteger(+a),'Use whole quantities.')
 bags.set(bag,(bags.get(bag)||0)+total);return [bag,n,a,w,fmt(total)]
 })
 grid(ctx,[['Bag','Weight ('+v.unit+')','Room left','Status'],...[...bags].map(([k,n])=>[k,fmt(n),fmt(v.limit-n),n-1e-9>v.limit?'Over limit':'Within limit'])],'bag-totals')
 grid(ctx,[['Bag','Item','Count','Per item','Total '+v.unit],...all],'packing-list')
 return fmt(sum([...bags.values()]))+' '+v.unit+' combined'
})
tool('league','Create fixtures','Give every team one game against each opponent. Odd counts get rotating byes. A return leg reverses every matchup.',
 names+select('legs','Meetings per pair',['One','Two']),students,(ctx,v)=>{
 const teams=uniqueNames(v)
 check(teams.length>=2&&teams.length<=80,'Use 2–80 teams.')
 if(teams.length%2)teams.push(null)
 const n=teams.length,out=[]
 for(let i=1;i<n;i++){
  for(let j=0;j<n/2;j++){
   let a=teams[j],b=teams[n-1-j]
   if((j===0&&i%2)||!a)[a,b]=[b,a]
   if(!a)[a,b]=[b,a]
   out.push([i,a,b||'— Bye —'])
  }
  teams.splice(1,0,teams.pop())
 }
 if(v.legs==='Two')out.push(...out.map(([i,a,b])=>[i+n-1,b==='— Bye —'?a:b,b==='— Bye —'?b:a]))
 grid(ctx,[['Round','Home','Away'],...out],'fixtures')
 return out.at(-1)[0]+' rounds'
})
tool('seating','Arrange seats','Create a seating chart facing the front. Reserve unavailable seats with comma-separated numbers, starting at 1 from the front left.',
 names+pair(number('cols','Seats per row',5,1,12),select('order','Order',['Shuffle','As entered','Alphabetical']))+field('block','Blocked seats',''),{...students,cols:3,block:'2'},async(ctx,v)=>{
 const list=uniqueNames(v),cols=+v.cols,blocked=new Set(v.block.trim()?v.block.split(',').map(x=>val(x,1,240)):[])
 check([...blocked].every(Number.isInteger),'Use whole seat numbers.')
 const n=Math.ceil(Math.max(...blocked,list.length+blocked.size)/cols)
 check(n<=40,'Use more columns to fit the room in 40 rows.')
 if(v.order==='Alphabetical')list.sort((a,b)=>a.localeCompare(b))
 if(v.order==='Shuffle')for(let i=list.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[list[i],list[j]]=[list[j],list[i]]}
 const c=surface(cols*300,110*n+90,'white'),g=c.getContext('2d'),out=[]
 g.textAlign='center';g.fillStyle='#1b3568';g.font='bold 32px Arial';g.fillText('FRONT',c.width/2,54)
 for(let i=1;i<=cols*n;i++){
  const x=(i-1)%cols*300,y=Math.floor((i-1)/cols)*110+85,blockedHere=blocked.has(i),person=blockedHere?'Blocked':list.shift()||'Empty'
  g.fillStyle=blockedHere?'#ddd':'#e2efff';g.fillRect(x+6,y,288,100);g.fillStyle='#1b3568';g.font='22px Arial';g.fillText(i,x+150,y+30);g.font='bold 29px Arial';g.fillText(person,x+150,y+72,270);out.push([i,person])
 }
 await imageResult(ctx,c,'seating');grid(ctx,[['Seat','Name'],...out],'seating')
})
tool('coverage','Check coverage','Find gaps in one day of shifts. Enter split shifts on separate lines. Overlapping entries for the same name count once.',
 pair(field('start','Open','09:00','time','required'),field('end','Close','17:00','time','required'))+number('need','Minimum staff',2,1,1000)+area('items','Name | start | end',''),
 {items:'Ari | 09:00 | 13:00\nBea | 09:30 | 17:00\nCal | 12:30 | 16:00'},(ctx,v)=>{
 const a=clock(v.start),b=clock(v.end),cuts=new Set([a,b])
 check(a<b,'Choose a forward interval on one day.')
 const shifts=rows(v.items,3).map(([n,s,e])=>{
 const x=clock(s),y=clock(e);check(x<y,'End each shift after it starts.')
 for(const t of [x,y])if(t>a&&t<b)cuts.add(t)
 return [n,x,y]
 })
 const times=[...cuts].sort((x,y)=>x-y);let missing=0
 const out=times.slice(1).map((end,i)=>{
  const t=times[i],staff=[...new Set(shifts.filter(([,x,y])=>x<=t&&t<y).map(r=>r[0]))],gap=Math.max(0,v.need-staff.length)
  if(gap)missing+=end-t
  return [time(t),time(end),staff.length,gap,staff.join(', ')]
 })
 answer(ctx,'Below minimum',missing+' minutes');grid(ctx,[['From','To','Staff','Short by','On duty'],...out],'staffing')
})
tool('rankvote','Count ranked ballots','Enter one ballot per line, best first, separated by >. Blank later choices are allowed. Tied eliminations pause the count for review.',
 area('items','Ballots','A > B > C\nB > C'),{items:'A > C > B\nA > B > C\nC > A\nB > A\nB > C'},(ctx,v)=>{
 const ballots=lines(v.items).map(l=>l.split('>').map(x=>x.trim()))
 check(ballots.length&&ballots.length<=10000&&ballots.every(a=>a.every(Boolean)&&new Set(a).size===a.length),'Use 1–10,000 ballots with distinct nonempty choices.')
 const live=new Set(ballots.flat());check(live.size<=60,'Use at most 60 options.')
 const out=[]
 for(let i=1;live.size;i++){
  const scores=new Map([...live].map(n=>[n,0]))
  let used=0
  for(const b of ballots){const n=b.find(x=>live.has(x));if(n){scores.set(n,scores.get(n)+1);used++}}
  const tallies=[...scores].sort((a,b)=>b[1]-a[1]),low=tallies.at(-1)[1],tie=tallies.filter(x=>x[1]===low).length>1,winner=tallies[0][1]>used/2
  for(const [n,c] of tallies)out.push([i,n,c,ballots.length-used,winner&&c>used/2?'Winner':!winner&&c===low?tie?'Tie':'Eliminated':''])
  if(winner||tie){answer(ctx,winner?'Majority of active ballots':'Tied for last place',winner?tallies[0][0]:tallies.filter(x=>x[1]===low).map(x=>x[0]).join(', '));break}
  live.delete(tallies.at(-1)[0])
 }
 grid(ctx,[['Round','Choice','Votes','Exhausted','Outcome'],...out],'rounds')
})
tool('gantt','Draw project timeline','Show tasks in input order, including both boundary dates. Add an optional completion percentage for each bar.',
 area('items','Task | start date | end date | optional %',''),{items:'Research | '+today()+' | '+today(4)+' | 75\nDraft | '+today(3)+' | '+today(10)+' | 20\nReview | '+today(11)+' | '+today(13)},async(ctx,v)=>{
 const data=rows(v.items,3,4).map(([name,s,e,p=0])=>{const a=date(s),b=date(e);check(a<=b,'Check the date range for '+name);return [name,a,b,val(p,0,100)]})
 check(data.length<=160,'Use up to 160 tasks.')
 const start=Math.min(...data.map(x=>x[1])),end=Math.max(...data.map(x=>x[2])),step=86400000,days=(end-start)/step+1
 const c=surface(1800,data.length*82+110,'white'),g=c.getContext('2d'),at=t=>400+(t-start)/step*1380/days
 g.font='24px Arial'
 for(let i=0;i<days;i+=Math.ceil(days/8)){
 const x=at(start+step*i);g.fillStyle='#e0e7ef';g.fillRect(x,65,2,c.height);g.fillStyle='#304475';g.fillText(day(start+step*i),x,48,Math.min(150,1795-x))
 }
 data.forEach(([n,s,e,p],i)=>{
 const y=95+i*82,x=at(s),w=at(e+step)-x
 g.fillStyle='#193054';g.font='bold 28px Arial';g.fillText(n,20,y+18,355);g.font='20px Arial';g.fillText(day(s)+' – '+day(e)+' • '+p+'%',20,y+47,360)
 g.fillStyle='#abc6ff';g.fillRect(x,y,Math.max(2,w),45);g.fillStyle='#214eee';g.fillRect(x,y,w*p/100,45)
 })
 await imageResult(ctx,c,'timeline');return days+' calendar days • dark fill shows progress'
})
tool('mindmap','Draw topic map','Start each line with the same root topic. Separate levels with >. Matching paths merge into shared branches.',
 area('items','Topic paths','Topic > Branch > Detail'),{items:'Research > Sources > Books\nResearch > Sources > Journals\nResearch > Methods > Interviews\nResearch > Methods > Survey\nResearch > Findings'},async(ctx,v)=>{
 const tree=new Map()
 for(const row of lines(v.items)){
 const path=row.split('>').map(s=>s.trim());check(path.length<=8&&path.every(Boolean),'Use up to eight nonempty levels.')
 let branch=tree;for(const n of path){if(!branch.has(n))branch.set(n,new Map());branch=branch.get(n)}
 }
 check(tree.size===1,'Start every path with the same root.')
 let depth=0,count=0
 function layout([name,kids],d=0){
 depth=Math.max(depth,d)
 const children=[...kids].map(k=>layout(k,d+1)),y=children.length?(children[0].y+children.at(-1).y)/2:55+110*count++
 return {name,x:22+380*d,y,children}
 }
 const root=layout([...tree][0]),c=surface((depth+1)*380,count*110,'#f5f8ff'),g=c.getContext('2d')
 function draw({name,x,y,children}){
 for(const kid of children){g.strokeStyle='#748db6';g.lineWidth=4;g.beginPath();g.moveTo(x+298,y);g.bezierCurveTo(x+343,y,x+343,kid.y,kid.x,kid.y);g.stroke();draw(kid)}
 g.fillStyle=x===22?'#184bdf':'#16305a';g.fillRect(x,y-35,298,70);g.fillStyle='white';g.font='bold 25px Arial';g.textAlign='center';g.fillText(name,x+149,y+9,275)
 }
 draw(root);await imageResult(ctx,c,'topics');ctx.text(v.items,'topics.txt')
})
})()
