'use strict'
;(()=>{
const {tool,answer,grid,nums,val,fmt,lines,sum,required}=campus
const csvField=area('csv','Table with headers','Paste CSV or TSV',5,'required maxlength="2000000"')+field('source','Import table (optional)','','file','accept=".csv,.tsv"')
const demo='Name,Jan,Feb,Mar\nNora,32,47,51\nAri,25,41,38\nNoraa,32,47,52\nLuis,4,9,12'
const numeric='Hours,Tests,Score\n2,1,63\n3,3,70\n2,4,68\n8,7,93\n7,8,91\n6,6,84\n5,3,79'
const mean=a=>sum(a)/a.length
function column(t,s){const i=t.names.indexOf(s.trim());check(i>=0,'Unknown column “'+s+'”. Check the header spelling.');return i}
function quant(a,p){const x=(a.length-1)*p;return a[Math.floor(x)]*(1-x%1)+a[Math.ceil(x)]*(x%1)}
function csvTool(id,action,hint,fields,sample,run){
 tool(id,action,hint,csvField+fields,sample,(ctx,v)=>{
  const t=table(v.csv)
  check(t.rows.length*t.names.length<=250000&&t.names.length<=200,'Use up to 250,000 cells and 200 columns.')
  return run(ctx,v,t)
 },{init:campus.csvInput})
}
function data(t,limit=20000){
 check(t.rows.length>=3&&t.rows.length<=limit&&t.names.length>=2&&t.names.length<=32,'Use 2–32 numeric columns with 3–'+limit+' complete rows.')
 return t.rows.map(r=>r.map(x=>val(x,-1e12,1e12)))
}
function columns(a){return a[0].map((_,i)=>a.map(r=>r[i]))}
function standard(a){
 const cols=columns(a),center=cols.map(mean),sd=cols.map((col,i)=>Math.sqrt(sum(col.map(x=>(x-center[i])**2))/(col.length-1)))
 check(sd.every(s=>s>0),'Remove constant columns.')
 return {center,sd,z:a.map(r=>r.map((x,j)=>(x-center[j])/sd[j]))}
}
campus.dataset={csvTool,data,columns,numeric,mean}
csvTool('profilecsv','Audit table','Reports exact duplicate rows. Numeric outliers fall beyond 1.5 times the interquartile range. Review flags before removing observations.','',{csv:demo+'\nAri,25,41,38\nJo,680,,14'},(ctx,v,t)=>{
 const out=t.names.map((key,i)=>{
  const a=t.rows.map(r=>r[i].trim()).filter(Boolean),numeric=a.length&&a.every(s=>Number.isFinite(+s))
  const row=[key,a.length?numeric?'Numeric':'Text':'Empty',t.rows.length-a.length,new Set(a).size]
  if(!numeric)return [...row,'','','','']
  const sorted=a.map(Number).sort((a,b)=>a-b),l=quant(sorted,.25),h=quant(sorted,.75),w=(h-l)*1.5
  return [...row,sorted[0],quant(sorted,.5),sorted.at(-1),sorted.filter(x=>x<l-w||x>h+w).length]
 })
 answer(ctx,'Data quality',t.rows.length+' rows · '+t.names.length+' fields',(t.rows.length-new Set(t.rows.map(r=>JSON.stringify(r))).size)+' repeated rows • '+sum(out.map(r=>r[2]))+' blanks')
 grid(ctx,[['Field','Type','Missing','Distinct','Min','Median','Max','Outliers'],...out],'profile')
})
tool('reconcile','Compare versions','Use a unique nonempty key in both tables. Other fields are compared by name regardless of column order.',
 area('old','Original CSV')+area('newer','Revised CSV')+pair(required('key','Key column'),select('mode','Matching',['Exact','Ignore case and edge spaces'])),
 {old:'ID,Name,Stock\n1,Blue,5\n2,Green,7',newer:'Name,ID,Stock\nBlue,1,8\nRed,3,9',key:'ID'},(ctx,v)=>{
 const norm=s=>v.mode==='Exact'?s:s?.trim().toLowerCase()
 function index(text){
  const t=table(text),i=column(t,v.key),map=new Map()
  for(const row of t.rows){
   const k=norm(row[i]);check(k.trim()&&!map.has(k),'Each key must be unique and nonempty.')
   map.set(k,new Map(t.names.map((name,j)=>[name,row[j]])))
  }
  return map
 }
 const a=index(v.old),b=index(v.newer),out=[]
 for(const k of new Set([...a.keys(),...b.keys()])){
  const x=a.get(k),y=b.get(k)
  if(!x||!y)out.push([k,x?'Removed row':'Added row','',x?JSON.stringify(Object.fromEntries(x)):'',y?JSON.stringify(Object.fromEntries(y)):''])
  else for(const name of new Set([...x.keys(),...y.keys()]))if(norm(x.get(name))!==norm(y.get(name)))out.push([k,x.has(name)?y.has(name)?'Changed':'Removed field':'Added field',name,x.get(name)??'',y.get(name)??''])
 }
 grid(ctx,[['Key','Change','Field','Before','After'],...out],'changes')
 return out.length+' differences'
})
csvTool('unpivot','Reshape table','Keep one or more identifiers. Every remaining column turns into a labeled row.',required('ids','Identifier columns, comma separated')+select('missing','Blank cells',['Keep','Skip']),{csv:demo,ids:'Name'},(ctx,v,t)=>{
 const ids=[...new Set(v.ids.split(',').map(x=>column(t,x)))],other=t.names.map((_,i)=>i).filter(i=>!ids.includes(i))
 check(other.length&&t.rows.length*other.length*(ids.length+2)<=1e6,'Keep at least one measure and limit the output to a million cells.')
 const out=[ids.map(i=>t.names[i])]
 for(let s of ['Measure','Value']){while(out[0].includes(s))s+='_';out[0].push(s)}
 for(const row of t.rows)for(const i of other)if(row[i]||v.missing==='Keep')out.push([...ids.map(j=>row[j]),t.names[i],row[i]])
 grid(ctx,out,'long-form')
 return out.length-1+' rows'
})
csvTool('fuzzy','Find candidates','Compares character bigrams using the Dice coefficient. Ignores case, spaces, accents and punctuation. Up to 1,200 rows. No records are deleted.',pair(required('col','Field'),number('min','Minimum similarity (%)',80,1,100)),{csv:demo,col:'Name',min:80},(ctx,v,t)=>{
 const i=column(t,v.col)
 check(t.rows.length<=1200,'Use up to 1,200 records per comparison.')
 const values=t.rows.map(row=>{
  const raw=row[i],s=raw.normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'')
  check(s.length<=128,'Compare shorter fields under 129 letters.')
  const grams=new Map()
  for(let j=1;j<s.length;j++){const k=s.slice(j-1,j+1);grams.set(k,(grams.get(k)||0)+1)}
  return {s,grams,raw}
 })
 const out=[]
 values.forEach((a,j)=>{
  if(!a.s)return
  for(let k=0;k<j;k++){
   const b=values[k];if(!b.s)continue
   let common=0
   for(const [key,n] of a.grams)common+=Math.min(n,b.grams.get(key)||0)
   const score=a.s===b.s?100:200*common/Math.max(1,a.s.length+b.s.length-2)
   if(score>=+v.min)out.push([+score.toFixed(2),k+2,j+2,b.raw,a.raw])
   check(out.length<=30000,'Too many matches. Compare a smaller subset or raise the threshold.')
  }
 })
 grid(ctx,[['Match %','Row A','Row B','A','B'],...out.sort((a,b)=>b[0]-a[0])],'possible-duplicates')
 return out.length+' candidate pairs'
})
campus.lineChart=async(ctx,series,name)=>{
 const all=series.flatMap(s=>s.points)
 check(all.length&&all.every(r=>r.every(Number.isFinite)),'Calculation exceeds the numeric range.')
 const c=surface(1120,610,'white'),g=c.getContext('2d'),xs=all.map(r=>r[0]),ys=all.map(r=>r[1])
 const xmin=Math.min(...xs),xmax=Math.max(...xs),ymin=Math.min(...ys),ymax=Math.max(...ys)
 const x=t=>115+950*(t-xmin)/(xmax-xmin||1),y=t=>510-450*(t-ymin)/(ymax-ymin||1)
 g.font='20px monospace';g.fillStyle='#182843';g.strokeStyle='#d6e0f1'
 for(let i=0;i<=5;i++){
  const u=115+i*190,h=510-i*90
  g.beginPath();g.moveTo(u,60);g.lineTo(u,510);g.moveTo(115,h);g.lineTo(1065,h);g.stroke()
  g.textAlign='right';g.fillText(fmt(ymin+(ymax-ymin)*i/5),102,h+7,92);g.textAlign='center';g.fillText(fmt(xmin+(xmax-xmin)*i/5),u,542,110)
 }
 series.forEach(({points,label,dots},j)=>{
  g.fillStyle=g.strokeStyle=['#1950d0','#d22b61','#05845b'][j%3];g.lineWidth=4;g.beginPath()
  for(const [u,h] of points){if(dots){g.beginPath();g.arc(x(u),y(h),5,0,7);g.fill()}else g.lineTo(x(u),y(h))}
  if(!dots)g.stroke()
  g.textAlign='left';g.fillText(label,115+j*315,587,300)
 })
 c.className='wideResult';ctx.results.append(c);ctx.result(await encode(c),name+'.png','image/png')
}
tool('forecast','Forecast series','Holt trend smoothing with parameters chosen by training error. Compares with a last-value baseline on the final observations. No seasonality.',area('series','Observations, oldest first')+pair(number('test','Holdout points',3,1,200),number('future','Periods ahead',6,1,100)),{series:'20 21 22 25 24 28 30 29 33 35 36 39',test:3,future:6},async(ctx,v)=>{
 const a=nums(v.series),n=a.length,h=+v.test
 check(n>=h+4&&n<=10000,'Leave at least four training points. Maximum 10,000 observations.')
 function fit(a,p,b){
  let level=a[1],trend=a[1]-a[0],err=0
  for(let i=2;i<a.length;i++){const old=level;err+=(a[i]-level-trend)**2;level=p*a[i]+(1-p)*(level+trend);trend=b*(level-old)+(1-b)*trend}
  return {err,p,b,predict:i=>level+i*trend}
 }
 let best={err:Infinity}
 for(let p=1;p<=10;p++)for(let b=0;b<=10;b++){const fit0=fit(a.slice(0,-h),p/10,b/10);if(fit0.err<best.err)best=fit0}
 const error=f=>mean(a.slice(-h).map((y,i)=>Math.abs(f(i+1)-y))),mae=error(best.predict),naive=error(()=>a[n-h-1])
 const model=fit(a,best.p,best.b),future=Array.from({length:+v.future},(_,i)=>[n+i+1,model.predict(i+1)])
 answer(ctx,'Next period estimate',fmt(future[0][1]),'Holdout mean absolute error '+fmt(mae)+' • Baseline '+fmt(naive)+'\nLevel '+best.p+' • Trend '+best.b+(mae>=naive?'\nThe baseline performed as well or better.':''))
 await campus.lineChart(ctx,[{label:'History',points:a.map((y,i)=>[i+1,y])},{label:'Forecast',points:[[n,a.at(-1)],...future]}],'trend')
 grid(ctx,[['Period','Forecast'],...future],'forecast')
})
csvTool('correlations','Compare columns','Complete numeric rows only. Rank correlation uses average ranks for ties. Constant columns must be removed.',select('method','Measure',['Pearson','Spearman']),{csv:numeric},(ctx,v,t)=>{
 let a=data(t)
 if(v.method==='Spearman')a=columns(columns(a).map(col=>{
  const sorted=col.slice().sort((a,b)=>a-b),ranks=new Map()
  for(let i=0;i<sorted.length;){let j=i+1;while(sorted[j]===sorted[i])j++;ranks.set(sorted[i],(i+1+j)/2);i=j}
  return col.map(x=>ranks.get(x))
 }))
 const z=columns(standard(a).z),out=z.map((r,i)=>[t.names[i],...z.map(s=>+fmt(sum(r.map((x,j)=>x*s[j]))/(r.length-1)))])
 grid(ctx,[['Variable',...t.names],...out],'correlations')

 return v.method+' • Blue positive, red negative'
})
tool('anova','Compare groups','Separate groups by lines. Each row contains at least two independent observations. Assumes similar group variances and approximately normal residuals.',area('groups','One group per line'),{groups:'12 13 10 15\n19 18 21 22\n13 16 15 16'},async(ctx,v)=>{
 await library('statsengine')
 const groups=lines(v.groups).map(nums),a=groups.flat(),k=groups.length,n=a.length
 check(k>=2&&k<=100&&groups.every(r=>r.length>=2),'Use 2–100 groups with at least two values each.')
 const m=mean(a),stats=groups.map((r,i)=>{const avg=mean(r);return [i+1,r.length,avg,sum(r.map(x=>(x-avg)**2))]})
 const between=sum(stats.map(r=>r[1]*(r[2]-m)**2)),within=sum(stats.map(r=>r[3]))
 check(within>0,'At least one group needs nonzero variance.')
 const f=between/(k-1)/(within/(n-k)),p=prob.centralF.cdf(1/f,n-k,k-1)
 answer(ctx,'F('+ (k-1)+', '+(n-k)+') = '+fmt(f),'p = '+fmt(f===0?1:p),'Eta squared '+fmt(between/(within+between)))
 grid(ctx,[['Group','N','Mean','Within sum of squares'],...stats],'anova')
})
tool('bootstrap','Resample','A 95% percentile interval for independent observations. Sampling with replacement uses a repeatable seed.',area('x','Sample')+select('metric','Statistic',['Mean','Median'])+pair(number('reps','Resamples',2000,100,10000),number('seed','Seed',42,1,2147483646)),{x:'10 15 12 18 24 15 16 10 17 21'},(ctx,v)=>{
 const a=nums(v.x);check(a.length>=3&&a.length*v.reps<=5e6,'Use at least 3 values and at most 5 million total draws.')
 let seed=+v.seed
 const stat=r=>v.metric==='Mean'?mean(r):quant(r.sort((x,y)=>x-y),.5)
 const result=Array.from({length:+v.reps},()=>stat(a.map(()=>a[Math.floor((seed=seed*16807%2147483647)/2147483647*a.length)]))).sort((a,b)=>a-b)
 answer(ctx,'95% interval for the '+v.metric.toLowerCase(),fmt(quant(result,.025))+' to '+fmt(quant(result,.975)),'Observed '+fmt(stat(a))+' • '+v.reps+' resamples')
 grid(ctx,[['Percentile','Estimate'],...[.025,.25,.5,.75,.975].map(p=>[p*100,quant(result,p)])])
 ctx.result(csvOut([['Sorted estimates'],...result.map(x=>[x])]),'bootstrap.csv','text/csv')
})
csvTool('clusters','Group observations','K-means with deterministic farthest-point initialization and standardized numeric columns. IDs should be removed first.',number('k','Clusters',2,2,10),{csv:numeric,k:2},async(ctx,v,t)=>{
 const a=data(t,3000),{z,center,sd}=standard(a),k=+v.k,dist=(u,w)=>u.reduce((n,x,j)=>n+(x-w[j])**2,0)
 let means=[z[0]],labels=[],passes=0
 while(means.length<k){
  const d=z.map(r=>Math.min(...means.map(m=>dist(r,m)))),max=Math.max(...d)
  check(max>0,'Use no more clusters than distinct rows.');means.push(z[d.indexOf(max)])
 }
 for(;passes<80;passes++){
  const next=z.map(r=>{const d=means.map(m=>dist(m,r));return d.indexOf(Math.min(...d))})
  if(next.every((x,i)=>x===labels[i]))break
  labels=next
  means=means.map((_,i)=>{const members=z.filter((r,j)=>labels[j]===i);check(members.length,'Empty cluster. Try fewer groups.');return columns(members).map(mean)})
 }
 check(passes<80,'Did not converge. Try a different cluster count.')
 const rows=a.map((r,i)=>[i+1,labels[i]+1,Math.sqrt(dist(z[i],means[labels[i]])),...r])
 answer(ctx,'Within-cluster sum of squares',fmt(sum(rows.map(r=>r[2]**2))),passes+' updates • Distances in standardized units')
 grid(ctx,[['Group','Size',...t.names],...means.map((m,i)=>[i+1,labels.filter(x=>x===i).length,...m.map((x,j)=>x*sd[j]+center[j])])],'centers')
 grid(ctx,[['Observation','Group','Distance',...t.names],...rows],'assignments')
})
csvTool('pca','Find components','Standardize each variable, then decompose the data using singular values. Exclude identifiers and constant columns.','',{csv:numeric},async(ctx,v,t)=>{
 await library('matrices')
 const a=data(t,5000),{z}=standard(a)
 check(a.length>t.names.length,'Provide more rows than columns.')
 const matrix=new mx.Matrix(z),svd=new mx.SVD(matrix),V=svd.rightSingularVectors,scores=matrix.mmul(V).to2DArray(),variance=svd.diagonal.map(x=>x*x/(a.length-1)),names=variance.map((_,i)=>'PC'+(i+1))
 answer(ctx,'First two components',fmt((variance[0]+variance[1])/sum(variance)*100)+'% of variance')
 await campus.lineChart(ctx,[{label:'PC1 vs PC2',points:scores.map(r=>r.slice(0,2)),dots:true}],'scores')
 grid(ctx,[['Component','Variance','Share %'],...variance.map((x,i)=>[names[i],x,x/sum(variance)*100])],'variance')
 grid(ctx,[['Variable',...names],...V.to2DArray().map((r,i)=>[t.names[i],...r])],'weights')
 grid(ctx,[['Observation',...names],...scores.map((r,i)=>[i+1,...r])],'scores')
})
})()
