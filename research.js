'use strict'
;(()=>{
const {tool,answer,lines,nums,sum,fmt,grid,val}=campus
const mean=a=>sum(a)/a.length
function sample(s){
 const a=nums(s)
 check(a.length>=2&&a.length<=50000,'Use a sample of 2 to 50,000 values.')
 const n=a.length,m=mean(a),variance=sum(a.map(x=>(x-m)**2))/(n-1)
 return {a,n,m,variance}
}
async function chart(ctx,c,name){
 c.className='plotCanvas';c.setAttribute('aria-label',name);ctx.results.append(c);ctx.result(await encode(c,'png'),name+'.png','image/png')
}
tool('stats','Analyze sample','Separate values with spaces, commas or line breaks. Quartiles use linear interpolation between adjacent ranks.',area('sample','Observations')+number('bins','Histogram bins',6,2,45),{sample:'12 18 25 20 23 14 18 16 21 20 25 43',bins:6},async(ctx,v)=>{
 const {a,n,m,variance}=sample(v.sample)
 a.sort((x,y)=>x-y)
 const quantile=p=>{const i=p*(n-1);return a[Math.floor(i)]+(i%1)*(a[Math.ceil(i)]-a[Math.floor(i)])}
 const min=a[0],max=a.at(-1),bins=min===max?1:+v.bins,w=(max-min)/bins
 const counts=Array(bins).fill(0)
 for(const x of a)counts[w?Math.min(bins-1,Math.floor((x-min)/w)):0]++
 answer(ctx,n+' observations','Mean '+fmt(m)+'   ·   Median '+fmt(quantile(.5)),'Sample standard deviation '+fmt(Math.sqrt(variance)))
 const c=surface(1000,520,'white'),g=c.getContext('2d')
 g.textAlign='center';g.font='20px monospace'
 counts.forEach((count,i)=>{
  const dx=900/bins,h=count/Math.max(...counts)*375,x=50+i*dx
  g.fillStyle='#2464e9';g.fillRect(x+1,440-h,dx-2,h);g.fillStyle='#162549';g.fillText(count,x+dx/2,430-h,dx)
  if(i%Math.ceil(bins/7)===0&&bins-i>=bins/12)g.fillText(fmt(min+w*i),x,478,94)
 })
 g.fillText(fmt(max),950,478,94)
 await chart(ctx,c,'histogram')
 grid(ctx,[['Statistic','Value'],['Count',n],['Mean',m],['Sample variance',variance],['Sample SD',Math.sqrt(variance)],['Min',min],['Lower quartile',quantile(.25)],['Median',quantile(.5)],['Upper quartile',quantile(.75)],['Max',max],['IQR',quantile(.75)-quantile(.25)]],'statistics')
 grid(ctx,[['From','To (last inclusive)','Count'],...counts.map((count,i)=>[min+w*i,min+w*(i+1),count])],'histogram')
})
tool('regression','Fit line','Enter one x y pair per line, separated by spaces or a comma. Ordinary least squares with an intercept.',area('pairs','Paired data','1, 65\n2, 70')+field('at','Predict at x (optional)','','number','step="any"'),{pairs:'1 65\n2 73\n3 72\n4 84\n5 86\n6 94',at:3.5},async(ctx,v)=>{
 const pairs=lines(v.pairs).map(nums)
 check(pairs.length>=2&&pairs.length<=10000&&pairs.every(r=>r.length===2),'Supply 2 to 10,000 x y pairs.')
 const xs=pairs.map(r=>r[0]),ys=pairs.map(r=>r[1]),mx=mean(xs),my=mean(ys),sx=sum(xs.map(x=>(x-mx)**2)),sy=sum(ys.map(y=>(y-my)**2))
 check(sx>0,'At least two x values must differ.')
 const slope=sum(pairs.map(([x,y])=>(x-mx)*(y-my)))/sx,b=my-mx*slope,f=x=>my+(x-mx)*slope
 const residuals=pairs.map(([x,y])=>y-f(x)),ss=sum(residuals.map(y=>y*y)),lo=Math.min(...xs),hi=Math.max(...xs)
 answer(ctx,'Fitted line','y = '+fmt(slope)+'x '+(b<0?'− ':'+ ')+fmt(Math.abs(b)),'R² '+fmt(1-ss/sy)+'    ·    RMSE '+fmt(Math.sqrt(ss/xs.length))+(v.at!==''?'\nAt x = '+v.at+', ŷ = '+fmt(f(val(v.at)))+(+v.at<lo||+v.at>hi?' (extrapolation)':''):''))
 const c=surface(1000,720,'white'),g=c.getContext('2d')
 function plot(title,values,fn,top,height){
  let min=Math.min(...values,fn(lo),fn(hi)),max=Math.max(...values,fn(lo),fn(hi))
  if(max-min<1e-12){min-=1;max+=1}
  const X=x=>130+(x-lo)/(hi-lo)*790,Y=y=>top+height-(y-min)/(max-min)*height
  g.fillStyle='#edf4ff';g.fillRect(115,top-10,820,height+20);g.fillStyle='#182548';g.font='bold 23px sans-serif';g.fillText(title,115,top-26)
  g.font='18px monospace';g.fillText(fmt(max),8,top+10,100);g.fillText(fmt(min),8,top+height,100);g.fillText(fmt(lo),116,top+height+35,100);g.fillText(fmt(hi),890,top+height+35,100)
  g.strokeStyle='#de3b64';g.lineWidth=3;g.beginPath();g.moveTo(X(lo),Y(fn(lo)));g.lineTo(X(hi),Y(fn(hi)));g.stroke()
  g.fillStyle='#2156be';values.forEach((y,i)=>{g.beginPath();g.arc(X(xs[i]),Y(y),6,0,2*Math.PI);g.fill()})
 }
 plot('Y vs. X',ys,f,70,300);plot('Residual vs. X',residuals,()=>0,480,180)
 await chart(ctx,c,'regression')
 grid(ctx,[['x','y','Fitted','Residual'],...pairs.map(([x,y],i)=>[x,y,f(x),residuals[i]])],'regression')
})
tool('ttest','Compare means','Use independent, approximately normal samples or sufficiently large samples. Unequal variances allowed.',area('a','Sample A','',3)+area('b','Sample B','',3),{a:'4 5 6 7 8',b:'1 2 3 4 5'},async(ctx,v)=>{
 await library('statsengine')
 const a=sample(v.a),b=sample(v.b),u=a.variance/a.n,w=b.variance/b.n,se=Math.sqrt(u+w),delta=a.m-b.m
 check(se>0,'At least one group must have nonzero spread.')
 const t=delta/se,df=(u+w)**2/(u*u/(a.n-1)+w*w/(b.n-1)),p=2*prob.studentt.cdf(-Math.abs(t),df),h=se*prob.studentt.inv(.975,df)
 answer(ctx,'Two-sided Welch test','p = '+fmt(p),'A − B = '+fmt(delta)+'\n95% confidence interval ['+fmt(delta-h)+', '+fmt(delta+h)+']')
 grid(ctx,[['Statistic','Value'],['Mean A',a.m],['Mean B',b.m],['Standard error',se],['t',t],['Degrees of freedom',df],['p',p],['Lower',delta-h],['Upper',delta+h]],'welch')
})
tool('chisq','Test independence','Use independent observations. Enter integer counts only, one row per category. Pearson test without continuity correction.',area('cells','Observed counts','30 20\n20 30'),{cells:'30 20\n20 30'},async(ctx,v)=>{
 await library('statsengine')
 const rows=lines(v.cells).map(nums),n=rows.length,m=rows[0]?.length
 check(n>=2&&m>=2&&n<=40&&m<=40&&rows.every(row=>row.length===m&&row.every(x=>Number.isInteger(x)&&x>=0&&x<=1e9)),'Use a rectangular table of nonnegative counts between 2 × 2 and 40 × 40.')
 const totals=rows.map(sum),cols=rows[0].map((_,j)=>sum(rows.map(row=>row[j]))),total=sum(totals)
 check([...totals,...cols].every(Boolean),'Remove empty rows and columns.')
 let chi=0,small=0
 const expected=rows.map((r,i)=>r.map((x,j)=>{const e=totals[i]*cols[j]/total;chi+=(x-e)**2/e;if(e<5)small++;return e}))
 const df=(m-1)*(n-1),p=1-prob.chisquare.cdf(chi,df)
 answer(ctx,'Pearson χ² = '+fmt(chi),p<1e-14?'p < 10⁻¹⁴':'p = '+fmt(p),'Degrees of freedom '+df+'   ·   N = '+total+(small?'\n'+small+' expected counts below five. The approximation may be unreliable.':''))
 grid(ctx,[cols.map((_,i)=>'Expected '+(i+1)),...expected.map(r=>r.map(fmt))],'expected')
})
const param=(name,label,v)=>number(name,label,v,-1e8,1e8,'any')
tool('distribution','Find probability','Normal uses mean and standard deviation. Binomial uses trial count and success probability (0–1). Both bounds are included.',select('model','Distribution',['Normal','Binomial'])+pair(param('a','Mean / trials',0),param('b','Standard deviation / probability',1))+pair(param('lo','From',-1),param('hi','Through',1)),{model:'Binomial',a:10,b:.5,lo:5,hi:5},async(ctx,v)=>{
 await library('statsengine')
 const [a,b,l,h]=[v.a,v.b,v.lo,v.hi].map(Number)
 check(h>=l,'Place the lower bound first.')
 let p
 if(v.model==='Normal'){
  check(b>0,'Standard deviation must be positive.')
  const c=x=>prob.normal.cdf(x,a,b)
  p=l>a?c(2*a-l)-c(2*a-h):c(h)-c(l)
 }else{
  check([a,l,h].every(Number.isInteger)&&a>=1&&a<=10000&&b>=0&&b<=1&&l>=0&&h<=a,'Use 1–10,000 trials, probability 0–1 and integer bounds within 0 to trials.')
  if(b===0||b===1)p=+(l<=a*b&&a*b<=h)
  else{
   let log=a*Math.log1p(-b);p=0
   for(let k=0;k<=h;k++){if(k>=l)p+=Math.exp(log);log+=Math.log((a-k)/(k+1))+Math.log(b)-Math.log1p(-b)}
  }
 }
 answer(ctx,'P('+l+' ≤ X ≤ '+h+')',fmt(Math.min(1,p)*100)+'%',v.model+' probability ≈ '+fmt(p))
})

tool('pivot','Build pivot','Choose different row and column categories. Sum and mean require numeric values in every row. Empty combinations stay blank.',select('method','Calculation',['Count','Sum','Mean']),null,(ctx,v)=>{
 const {names,rows}=ctx.data,i=+v.row,j=+v.col,k=+v.measure
 check(i!==j,'Choose two different categories.')
 const keys=[...new Set(rows.map(r=>r[j]))],groups=new Map()
 check(keys.length<=200,'Choose a column with at most 200 categories.')
 for(const row of rows){
  if(!groups.has(row[i]))groups.set(row[i],new Map())
  const group=groups.get(row[i])
  if(!group.has(row[j]))group.set(row[j],{n:0,total:0})
  const cell=group.get(row[j]);cell.n++;if(v.method!=='Count')cell.total+=val(row[k])
 }
 check(keys.length*groups.size<=200000,'Choose categories with fewer combinations.')
 const out=[[names[i]+' / '+names[j],...keys]]
 for(const [key,group] of groups)out.push([key,...keys.map(k=>{
  const c=group.get(k)
  return !c?'':v.method==='Count'?c.n:v.method==='Mean'?c.total/c.n:c.total
 })])
 grid(ctx,out,'pivot')
 return groups.size+' groups across '+keys.length+' columns'
},{accept:'.csv,.tsv',async load(ctx,file){
 ctx.stage.replaceChildren();check(file.size<8000000,'Choose a file under 8 MB.')
 const {names}=ctx.data=table(await file.text())
 check(names.length>=2,'Choose at least two columns.')
 for(const [i,key] of ['row','col','measure'].entries()){
  const label=create('label',['Row labels','Column labels','Numeric value for sum or mean'][i]),input=create('select')
  input.name=key;names.forEach((name,j)=>input.add(new Option(name,j)));input.selectedIndex=Math.min(i,names.length-1)
  label.append(input);ctx.stage.append(label)
 }
}})
async function sqlWorker({data}){
 try{
  const {names,rows,query,wasmBinary}=data
  const SQL=await initSqlJs({wasmBinary}),db=new SQL.Database()
  const numeric=names.map((_,i)=>rows.every(row=>!row[i].trim()||/^[+-]?(?:0|[1-9]\d*)(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(row[i].trim())&&Number.isFinite(+row[i])&&Math.abs(+row[i])<Number.MAX_SAFE_INTEGER))
  db.run('CREATE TABLE data ('+names.map((s,i)=>'"'+s.replaceAll('"','""')+'" '+(numeric[i]?'REAL':'TEXT')).join(',')+')')
  db.run('BEGIN')
  const insert=db.prepare('INSERT INTO data VALUES ('+names.map(()=>'?').join(',')+')')
  for(const row of rows)insert.run(row.map((s,i)=>!s.trim()?null:numeric[i]?Number(s):s))
  insert.free();db.run('COMMIT');db.run('PRAGMA query_only=ON');db.run('PRAGMA hard_heap_limit=33554432')
  const stmt=db.prepare(query),out=[stmt.getColumnNames()]
  let size=0
  while(stmt.step()){
   const row=stmt.get().map(x=>x instanceof Uint8Array?'[binary]':x)
   size+=JSON.stringify(row).length
   if(size>4000000||out.length>10000)throw Error('Limit the output to 10,000 rows and 4 MB using WHERE or LIMIT.')
   out.push(row)
  }
  stmt.free();db.close();self.postMessage({out})
 }catch(e){self.postMessage({error:e.message})}
}
tool('sql','Run query','The table is named data. Quote fields with spaces using double quotes. Empty cells become NULL. Pure numeric columns become numbers. Each query starts fresh.',
 field('source','Import a CSV or TSV (optional)','','file','accept=".csv,.tsv"')+area('csv','Table with headers','course,score',5)+area('query','SQL','SELECT * FROM data LIMIT 10',5),
 {csv:'course,student,score\nArt,Mina,91\nArt,Theo,75\nMath,Mina,89\nMath,Theo,95\nMusic,Mina,72',query:'SELECT course, ROUND(AVG(score), 1) AS average\nFROM data\nGROUP BY course\nHAVING AVG(score) >= 80\nORDER BY average DESC;'},async(ctx,v)=>{
 const query=v.query.trim().replace(/;$/,'')
 check(/^(select|with)\b/i.test(query)&&!query.includes(';')&&query.length<=5000,'Use a single SELECT or WITH query, up to 5,000 characters.')
 check(v.csv.length<=3000000,'Limit input to 3 million characters.')
 const {names,rows}=table(v.csv)
 check(names.length<=100&&rows.length<=50000&&rows.length*names.length<=400000,'Use up to 50,000 rows, 100 fields and 400,000 cells.')
 await library('sqlite')
 const url=URL.createObjectURL(new Blob([sqlSource[0],'\n;self.onmessage=',sqlWorker.toString()],{type:'text/javascript'}))
 let worker,timer
 try{
  worker=new Worker(url)
  const out=await new Promise((resolve,reject)=>{
   const fail=message=>reject(Error(message))
   timer=setTimeout(()=>fail('Query took over 6 seconds. Try filtering or simplifying it.'),6000)
   ctx.cleanup(()=>{worker.terminate();fail('Closed')})
   worker.onmessage=e=>e.data.error?fail(e.data.error):resolve(e.data.out)
   worker.onerror=e=>{e.preventDefault();fail(e.message||'Unable to start SQLite.')}
   const wasmBinary=Uint8Array.from(atob(sqlSource[1]),c=>c.charCodeAt(0))
   worker.postMessage({names,rows,query,wasmBinary},[wasmBinary.buffer])
  })
  grid(ctx,out,'query')
  return (out.length-1)+' rows returned'
 }finally{clearTimeout(timer);worker?.terminate();URL.revokeObjectURL(url)}
},{init(ctx){
 const input=ctx.control('source')
 input.onchange=async()=>{
  const f=input.files[0];if(!f)return
  if(f.size>3000000){input.value='';ctx.status('Choose a file under 3 MB.');return}
  ctx.control('csv').value=await f.text();input.value='';ctx.status('Imported '+f.name)
 }
}})
})()
