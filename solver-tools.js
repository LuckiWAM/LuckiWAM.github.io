'use strict'
;(()=>{
const {tool,nums,lines,grid,fmt,val,rows,answer,required,sum}=campus
const {csvTool,data,mean,numeric}=campus.dataset
const scalar=(id,name,n)=>number(id,name,n,-1e7,1e7,'any')
async function regression(X,y,labels,ctx){
 await library('matrices')
 const m=new mx.Matrix(X),svd=new mx.SVD(m)
 check(svd.rank===labels.length&&svd.condition<1e12,'Predictors are redundant or poorly scaled. Remove dependent columns or rescale.')
 const b=svd.solve(mx.Matrix.columnVector(y)).getColumn(0)
 const predict=r=>sum(b.map((v,i)=>v*r[i]))
 const fitted=X.map(predict),avg=mean(y),ss=sum(y.map((x,i)=>(x-fitted[i])**2)),total=sum(y.map(x=>(x-avg)**2))
 answer(ctx,'Least squares','R² '+(total?fmt(1-ss/total):'undefined'),'RMSE '+fmt(Math.sqrt(ss/y.length))+' • '+y.length+' observations')
 grid(ctx,[['Term','Coefficient'],...labels.map((l,i)=>[l,b[i]])],'coefficients')
 grid(ctx,[['Row','Actual','Fitted','Residual'],...y.map((v,i)=>[i+1,v,fitted[i],v-fitted[i]])],'residuals')
 return predict
}
csvTool('multireg','Fit model','Use numeric predictors with the outcome in the last column. One row per observation. An intercept is included.',field('at','Predict using these values in column order (optional)'),{csv:numeric,at:'4 3'},async(ctx,v,t)=>{
 const a=data(t,5000)
 check(a.length>t.names.length,'Use more rows than columns.')
 const fit=await regression(a.map(r=>[1,...r.slice(0,-1)]),a.map(r=>r.at(-1)),['Intercept',...t.names.slice(0,-1)],ctx)
 if(v.at.trim()){const x=nums(v.at);check(x.length===t.names.length-1,'Supply one number for every predictor.');answer(ctx,'Predicted '+t.names.at(-1),fmt(fit([1,...x])))}
})
const input=area('points','One x y pair per line','',5)+scalar('at','Evaluate at x',2.5)
const example={points:'0 1\n1 3\n2 9\n3 19\n4 33',at:2.5}
function points(v){
 const p=lines(v.points).map(nums).sort((a,b)=>a[0]-b[0])
 check(p.length>=3&&p.length<=3000&&p.every((r,i)=>r.length===2&&(!i||p[i-1][0]!==r[0])&&r.every(x=>Math.abs(x)<=1e8)),'Supply 3–3,000 pairs with distinct x values and magnitudes up to 100 million.')
 return p
}
async function draw(ctx,p,f,label){
 const a=p[0][0],b=p.at(-1)[0],curve=Array.from({length:501},(_,i)=>{const x=i===500?b:a+(b-a)*i/500;return [x,f(x)]})
 await campus.lineChart(ctx,[{label,points:curve},{label:'Observations',points:p,dots:true}],'curve')
 ctx.result(csvOut([['x','y'],...curve]),'curve.csv','text/csv')
}
tool('curvefit','Fit polynomial','Coefficients are in ascending powers of x. Use a low degree to reduce overfitting.',input+number('order','Degree',2,1,6),example,async(ctx,v)=>{
 const p=points(v),pow=Array.from({length:+v.order+1},(_,i)=>i),row=x=>pow.map(n=>x**n)
 check(p.length>=pow.length,'Use at least degree + 1 observations.')
 const predict=await regression(p.map(r=>row(r[0])),p.map(r=>r[1]),pow.map(i=>'x^'+i),ctx),f=x=>predict(row(x))
 answer(ctx,'At x = '+v.at,fmt(f(+v.at)),+v.at<p[0][0]||+v.at>p.at(-1)[0]?'Extrapolation outside the data.':'')
 await draw(ctx,p,f,'Polynomial')
})
tool('spline','Interpolate','A natural cubic spline passes through each point and has zero second derivative at the endpoints. Use a query inside the data range.',input,example,async(ctx,v)=>{
 const p=points(v),x=p.map(r=>r[0]),y=p.map(r=>r[1]),n=x.length-1,h=x.slice(1).map((z,i)=>z-x[i]),u=[0],z=[0],c=Array(n+1).fill(0),coeff=[]
 check(+v.at>=x[0]&&+v.at<=x[n],'Choose x inside the observed interval.')
 for(let i=1;i<n;i++){
  const d=2*(x[i+1]-x[i-1])-h[i-1]*u[i-1]
  u[i]=h[i]/d;z[i]=(3*((y[i+1]-y[i])/h[i]-(y[i]-y[i-1])/h[i-1])-h[i-1]*z[i-1])/d
 }
 for(let i=n-1;i>=0;i--){
  c[i]=z[i]-u[i]*c[i+1]
  coeff[i]=[x[i],x[i+1],y[i],(y[i+1]-y[i])/h[i]-h[i]*(c[i+1]+2*c[i])/3,c[i],(c[i+1]-c[i])/(3*h[i])]
 }
 const f=t=>{const [l,,a,b,c,d]=coeff.find(r=>t<=r[1])||coeff.at(-1),s=t-l;return a+s*(b+s*(c+s*d))}
 answer(ctx,'Interpolated y at '+v.at,fmt(f(+v.at)),'Each piece uses a + bt + ct² + dt³ with t = x − left endpoint.')
 await draw(ctx,p,f,'Natural spline');grid(ctx,[['Left','Right','a','b','c','d'],...coeff],'pieces')
})
tool('ode','Solve trajectory','Fourth-order Runge–Kutta. Enter a real slope expression in x and y. Compare step refinements and avoid discontinuities.',required('slope','dy/dx','x + y')+pair(scalar('x','Initial x',0),scalar('y','Initial y',1))+pair(scalar('end','Final x',1),number('steps','Steps',100,2,3000)),{slope:'y',x:0,y:1,end:1,steps:100},async(ctx,v)=>{
 const fn=await campus.slope(v.slope)
 const f=(x,y)=>{const n=fn.evaluate({x,y});check(Number.isFinite(n),'Slope is undefined. Check the domain or step size.');return n}
 function run(n){
  const h=(v.end-v.x)/n,a=[[+v.x,+v.y]]
  check(h!==0,'Choose a different final x.')
  for(let i=0;i<n;i++){
   const [x,y]=a.at(-1),k1=f(x,y),k2=f(x+h/2,y+h*k1/2),k3=f(x+h/2,y+h*k2/2),k4=f(x+h,y+h*k3)
   a.push([+v.x+(i+1)*h,y+h*(k1+2*k2+2*k3+k4)/6])
  }
  return a
 }
 const coarse=run(+v.steps),fine=run(v.steps*2),end=fine.at(-1)[1]
 answer(ctx,'Refined result at x = '+v.end,'y ≈ '+fmt(end),'Change after doubling steps '+fmt(Math.abs(coarse.at(-1)[1]-end)))
 await campus.lineChart(ctx,[{label:'RK4 solution',points:fine}],'trajectory');grid(ctx,[['x','y'],...fine],'trajectory')
})
tool('pathfinder','Find least-cost path','Use one edge per line, costs of zero or greater and consistent node names. Two-way edges work in both directions.',area('edges','From | to | cost','',5)+pair(required('a','From'),required('b','To'))+select('mode','Network',['Two-way','Directed']),{edges:'A | B | 3\nA | C | 10\nB | C | 4\nC | D | 1\nB | D | 8',a:'A',b:'D'},(ctx,v)=>{
 const adj=new Map(),d=new Map([[v.a,0]]),prev=new Map()
 for(const [a,b,w] of rows(v.edges,3)){
  const cost=val(w,0,1e12)
  for(const k of [a,b])if(!adj.has(k))adj.set(k,[])
  adj.get(a).push([b,cost]);if(v.mode==='Two-way')adj.get(b).push([a,cost])
 }
 check(adj.has(v.a)&&adj.has(v.b),'Use endpoints included in the edge list.')
 const remaining=new Set(adj.keys())
 while(remaining.size){
  let node,best=Infinity
  for(const k of remaining)if(d.get(k)<best){node=k;best=d.get(k)}
  if(!node)break
  remaining.delete(node)
  for(const [k,cost] of adj.get(node))if(best+cost<(d.get(k)??Infinity)){d.set(k,best+cost);prev.set(k,node)}
 }
 const route=[]
 if(d.has(v.b))for(let k=v.b;k;k=prev.get(k))route.unshift(k)
 answer(ctx,'Minimum cost',route.length?fmt(d.get(v.b)):'Unreachable',route.join(' → '))
 grid(ctx,[['Node','Cost from start','Previous'],...[...adj.keys()].map(k=>[k,d.get(k)??'Unreachable',prev.get(k)||''])],'paths')
})
tool('assignment','Optimize pairing','Hungarian algorithm. Each worker gets exactly one task, and each task is used once. Enter one row per worker.',area('cost','Costs by task','',5),{cost:'4 1 3\n2 0 5\n3 2 2'},(ctx,v)=>{
 const a=lines(v.cost).map(nums),n=a.length
 check(n>1&&n<=150&&a.every(r=>r.length===n&&r.every(x=>Math.abs(x)<1e10)),'Enter a square matrix of 2–150 rows with costs below 10 billion in magnitude.')
 const zeros=()=>Array(n+1).fill(0),u=zeros(),w=zeros(),p=zeros(),way=zeros()
 for(let i=1;i<=n;i++){
  p[0]=i
  let j=0
  const low=zeros().fill(Infinity),used=zeros()
  do{
   used[j]=1
   const r=p[j];let delta=Infinity,next=0
   for(let k=1;k<=n;k++)if(!used[k]){
    const cost=a[r-1][k-1]-u[r]-w[k]
    if(cost<low[k]){low[k]=cost;way[k]=j}
    if(low[k]<delta){delta=low[k];next=k}
   }
   for(let k=0;k<=n;k++)if(used[k]){u[p[k]]+=delta;w[k]-=delta}else low[k]-=delta
   j=next
  }while(p[j])
  do{const k=way[j];p[j]=p[k];j=k}while(j)
 }
 const out=p.slice(1).map((r,j)=>[r,j+1,a[r-1][j]]).sort((a,b)=>a[0]-b[0])
 answer(ctx,'Minimum total cost',fmt(sum(out.map(r=>r[2]))));grid(ctx,[['Worker','Task','Cost'],...out],'pairings')
})
tool('linearplan','Optimize','Use only coefficients in variable order. Each constraint ends with <=, >= or = and the limit. All variables are continuous and nonnegative.',select('mode','Objective',['Maximize','Minimize'])+required('goal','Objective coefficients','3 2')+area('limits','Constraints','1 1 <= 4',5),{goal:'3 2',limits:'1 1 <= 4\n1 0 <= 2\n0 1 <= 3'},async(ctx,v)=>{
 await library('optimize')
 const a=nums(v.goal),variables={},constraints={}
 check(a.length<=50&&lines(v.limits).length<=100&&lines(v.limits).length,'Use up to 50 variables and 100 constraints.')
 a.forEach((n,i)=>variables['x'+(i+1)]={gain:n})
 const limits=lines(v.limits).map((line,j)=>{
  const m=line.match(/^([^<>=]+)(<=|>=|=)([^<>=]+)$/);check(m,'Check constraint '+(j+1))
  const c=nums(m[1]),b=val(m[3]),name='r'+j
  check(c.length===a.length,'Each row must match the objective length.')
  constraints[name]={[{'<=':'max','>=':'min','=':'equal'}[m[2]]]:b}
  c.forEach((n,i)=>variables['x'+(i+1)][name]=n)
  return {c,b,sign:m[2]}
 })
 const solution=linearSolver.Solve({optimize:'gain',opType:v.mode==='Maximize'?'max':'min',variables,constraints})
 check(solution.feasible,'The constraints have no feasible solution.');check(solution.bounded,'The objective is unbounded.')
 const result=Object.keys(variables).map(k=>[k,solution[k]||0])
 answer(ctx,'Optimal objective',fmt(solution.result))
 grid(ctx,[['Variable','Value'],...result],'optimum')
 grid(ctx,[['Constraint','Left','Relation','Limit'],...limits.map(({c,b,sign},j)=>[j+1,sum(c.map((x,i)=>x*result[i][1])),sign,b])],'constraints')
})
})()
