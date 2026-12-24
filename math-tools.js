'use strict'
;(()=>{
const {tool,answer,note,fmt,lines,nums,grid,required}=campus
const num=(name,label,value)=>number(name,label,value,-1e9,1e9,'any')
const range=pair(num('lo','Lower bound',0),num('hi','Upper bound',3))
const expression=required('expr','Function of x','x^2 + sin(x)')
const help='Use + − * / ^, parentheses, pi, e, sin, cos, tan, sqrt, abs, exp or log (natural). Angles in radians.'
function evaluate(node){
 const code=node.compile()
 return x=>{try{const y=code.evaluate({x});return Number.isFinite(y)?y:NaN}catch{return NaN}}
}
async function parse(s,allowX=true,allowY=false){
 await library('algebra')
 s=s.replaceAll('−','-').trim()
 check(s.length>0&&s.length<=110&&/^[\w+\-*/^().\s]+$/.test(s),'Use a short arithmetic expression, up to 110 characters.')
 const n=calculus.parse(s)
 let count=0
 n.traverse((a,path,parent)=>{
   check(++count<=55,'Simplify this expression first.')
   const ok=a.isConstantNode&&Number.isFinite(a.value)||a.isParenthesisNode||
    a.isSymbolNode&&(['pi','e'].includes(a.name)||allowX&&a.name==='x'||allowY&&a.name==='y'||parent?.isFunctionNode&&path==='fn')||
    a.isOperatorNode&&['+','-','*','/','^'].includes(a.op)||
    a.isFunctionNode&&a.fn.isSymbolNode&&a.args.length===1&&['sin','cos','tan','sqrt','exp','log','abs','asin','acos','atan','log10'].includes(a.name)
   check(ok,'Unsupported expression. '+help)
 })
 return n
}
campus.slope=async s=>(await parse(s,true,true)).compile()
function finite(n){check(Number.isFinite(n),'No finite real result here. Check the domain and inputs.');return n}
const history=[]
function showHistory(ctx){
 ctx.stage.replaceChildren()
 for(const [s,value] of history)ctx.stage.append(actionButton(s+' = '+value,()=>{
  const input=ctx.control('expr');input.value=s;input.dispatchEvent(new Event('input',{bubbles:true}));input.focus()
 }))
}
tool('calculate','Calculate',help+' Select a past expression to reuse it in this tab.',required('expr','Expression','sqrt(81) + 2^3'),{expr:'sqrt(81) + 2^3'},async(ctx,v)=>{
 const value=fmt(finite(evaluate(await parse(v.expr,false))(0)))
 note(ctx,'Result',value,'calculation')
 history.unshift([v.expr,value]);history.splice(6);showHistory(ctx)
},{init:showHistory})

const colors=['#2154db','#be245a','#008065']
function line(g,x,y,u,v,color='#cfdbeb',width=1){
 g.strokeStyle=color;g.lineWidth=width;g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke()
}
async function chart(ctx,c,name){
 c.className='plotCanvas';c.setAttribute('aria-label',name)
 ctx.results.append(c);ctx.result(await encode(c,'png'),name+'.png','image/png')
}
tool('plot','Draw graph',help+' Enter one expression per line. Drag over the graph to inspect it.',
 area('functions','Functions of x','sin(x)',3)+pair(num('xmin','X min',-7),num('xmax','X max',7))+pair(num('ymin','Y min',-2),num('ymax','Y max',2)),
 {functions:'sin(x)\ncos(x)',xmin:-7,xmax:7,ymin:-2,ymax:2},async(ctx,v)=>{
 const labels=lines(v.functions)
 check(labels.length>=1&&labels.length<=3,'Enter one to three functions.')
 const funcs=await Promise.all(labels.map(async s=>evaluate(await parse(s))))
 const [a,b,d,e]=[v.xmin,v.xmax,v.ymin,v.ymax].map(Number)
 check(b>a&&e>d,'Each maximum must exceed its minimum.')
 const c=surface(1120,710,'white'),g=c.getContext('2d')
 const X=x=>100+960*(x-a)/(b-a),Y=y=>560-520*(y-d)/(e-d)
 const samples=Array.from({length:1921},(_,i)=>{const x=a+(b-a)*i/1920;return [x,...funcs.map(fn=>fn(x))]})
 g.font='18px monospace';g.fillStyle='#233353'
 const label=x=>String(Number(x.toPrecision(4)))
 for(let i=0;i<=8;i++){
  const x=100+120*i,y=560-65*i
  line(g,x,40,x,560);line(g,100,y,1060,y)
  g.textAlign='center';g.fillText(label(a+(b-a)*i/8),x,590,112)
  g.textAlign='right';g.fillText(label(d+(e-d)*i/8),90,y+6,85)
 }
 g.save();g.beginPath();g.rect(100,40,960,520);g.clip()
 line(g,X(0),40,X(0),560,'#70829f',2);line(g,100,Y(0),1060,Y(0),'#70829f',2)
 funcs.forEach((fn,j)=>{
  let prev
  for(const row of samples){
   const y=Y(row[j+1]),x=X(row[0])
   if(Number.isFinite(y)&&Number.isFinite(prev)&&Math.abs(y-prev)<520)line(g,x-.5,prev,x,y,colors[j],3)
   prev=y
  }
 })
 g.restore();g.textAlign='left';g.font='bold 21px monospace'
 labels.forEach((s,i)=>{g.fillStyle=colors[i];g.fillText('y = '+s,100,623+i*32,940)})
 await chart(ctx,c,'functions')
 const read=create('div',null,'answer');c.after(read)
 const clean=g.getImageData(0,0,c.width,c.height)
 function inspect(i){
  const [x,...ys]=samples[i]
  g.putImageData(clean,0,0);line(g,X(x),40,X(x),560,'#132344',2)
  read.textContent='x = '+fmt(x)+'   ·   '+ys.map((y,j)=>labels[j]+' = '+fmt(y)).join('   ·   ')
  ys.forEach((y,j)=>{if(y>=d&&y<=e){g.fillStyle=colors[j];g.beginPath();g.arc(X(x),Y(y),7,0,Math.PI*2);g.fill()}})
 }
 let pos=960;inspect(pos)
 c.style.touchAction='pan-y';c.tabIndex=0
 c.onpointermove=c.onpointerdown=ev=>inspect(pos=Math.max(0,Math.min(1920,Math.round((ev.offsetX/c.clientWidth*1120-100)*2))))
 c.onkeydown=ev=>{if(['ArrowLeft','ArrowRight'].includes(ev.key)){ev.preventDefault();inspect(pos=Math.max(0,Math.min(1920,pos+(ev.key==='ArrowLeft'?-1:1))))}}
 ctx.result(csvOut([['x',...labels],...samples.map(row=>row.map(x=>Number.isFinite(x)?x:''))]),'samples.csv','text/csv')
 return '1,921 samples per curve. Check discontinuities separately.'
})
tool('differentiate','Differentiate',help+' Use a smooth function at the evaluation point.',expression+num('at','Evaluate at x',2),{expr:'x^3',at:2},async(ctx,v)=>{
 const n=await parse(v.expr),x=+v.at
 check(n.toString().length<70,'Use a shorter expression for symbolic differentiation.')
 const first=calculus.derivative(n,'x')
 check(first.toString().length<500,'The derivative is too large to differentiate again.')
 const second=calculus.derivative(first,'x')
 const [y,m,t]=[n,first,second].map(a=>finite(evaluate(a)(x))),b=finite(y-m*x)
 note(ctx,'Derivatives at x = '+x,'f′(x) = '+first.toString()+'\nf″(x) = '+second.toString()+'\n\nValue '+fmt(y)+'   ·   Slope '+fmt(m)+'   ·   f″ at point '+fmt(t)+'\nTangent   y = '+fmt(m)+'x '+(b<0?'− ':'+ ')+fmt(Math.abs(b)),'derivatives')
})
tool('integrate','Estimate integral',help+' Composite Simpson’s rule assumes a smooth function throughout the interval.',expression+range,{expr:'x^2',lo:0,hi:3},async(ctx,v)=>{
 const f=evaluate(await parse(v.expr)),a=+v.lo,b=+v.hi,rows=[['Intervals','Estimate','Change']]
 let prev,change
 for(let n=8;n<=4096;n*=2){
  const h=(b-a)/n
  let s=f(a)+f(b)
  for(let i=1;i<n;i++)s+=f(a+h*i)*(i%2?4:2)
  const estimate=finite(s*h/3)
  change=Math.abs(estimate-prev)
  rows.push([n,fmt(estimate),prev===undefined?'':fmt(change)]);prev=estimate
 }
 answer(ctx,'Approximate integral',fmt(prev),'Last change '+fmt(change)+'. Sampling can miss narrow peaks or singularities.')
 grid(ctx,rows,'refinements')
})
tool('roots','Find root',help+' Choose an interval containing a sign change and no discontinuities.',expression+range+number('tol','Interval tolerance',0.000001,1e-12,1,'any'),{expr:'x^2 - 2',lo:1,hi:2,tol:1e-6},async(ctx,v)=>{
 const f=evaluate(await parse(v.expr)),rows=[['Left','Right','Midpoint','f(midpoint)']]
 let a=+v.lo,b=+v.hi,fa=finite(f(a)),fb=finite(f(b)),x=fa===0?a:b
 check(b>a&&Math.sign(fa)*Math.sign(fb)<=0,'Use increasing bounds with opposite signs at the ends.')
 if(fa&&fb)for(let i=0;i<100;i++){
  x=(a+b)/2
  const y=finite(f(x));rows.push([a,b,x,y])
  if(!y||b-a<=+v.tol||x===a||x===b)break
  if(Math.sign(y)===Math.sign(fa)){a=x;fa=y}else b=x
 }
 const residual=Math.abs(f(x))
 answer(ctx,'Bisection estimate',String(+x.toPrecision(15)),'Absolute residual '+fmt(residual)+(residual>Math.sqrt(+v.tol)?'. Large residual. Check for a pole or a steep slope.':''))
 grid(ctx,rows,'bisection')
})

function matrix(text){
 const m=lines(text).map(nums)
 check(m.length&&m.length<=12&&m[0].length<=13&&m.every(r=>r.length===m[0].length),'Use equally sized rows, up to 12 rows by 13 columns.')
 return m
}
tool('systems','Reduce matrix','Separate coefficients with spaces. Put each equation on a new line with its right side last. Uses partial pivoting with a 10⁻¹⁰ zero tolerance.',area('eq','Augmented matrix','1 1 5\n2 -1 1'),{eq:'1 1 5\n2 -1 1'},(ctx,v)=>{
 const a=matrix(v.eq),n=a[0].length-1,steps=[],pivots=[],zero=x=>Math.abs(x)<1e-10
 check(n>=1,'Include a right-hand side.')
 const vars=Array.from({length:n},(_,i)=>'x'+(i+1))
 const snapshot=label=>steps.push(label+'\n'+a.map(row=>row.map(x=>zero(x)?0:fmt(finite(x))).join('   ')).join('\n'))
 snapshot('Start')
 for(let c=0,r=0;c<n&&r<a.length;c++){
  let p=r
  for(let i=r+1;i<a.length;i++)if(Math.abs(a[i][c])>Math.abs(a[p][c]))p=i
  const d=a[p][c]
  if(zero(d))continue
  if(p!==r){[a[p],a[r]]=[a[r],a[p]];snapshot('Swap R'+(r+1)+' and R'+(p+1))}
  a[r]=a[r].map(x=>x/d);snapshot('R'+(r+1)+' ÷ '+fmt(d))
  a.forEach((row,i)=>{
   const f=row[c]
   if(i===r||zero(f))return
   a[i]=row.map((x,j)=>x-f*a[r][j])
   snapshot('R'+(i+1)+' − ('+fmt(f)+') × R'+(r+1))
  })
  pivots.push(c);r++
 }
 const free=vars.map((_,i)=>i).filter(i=>!pivots.includes(i))
 const bad=a.some(row=>row.slice(0,n).every(zero)&&!zero(row[n]))
 const result=bad?'No solution':free.length?'Infinitely many solutions':'Unique solution'
 const detail=bad?'A zero row has a nonzero right side.':pivots.map((c,i)=>vars[c]+' = '+fmt(a[i][n])+free.filter(j=>!zero(a[i][j])).map(j=>' − ('+fmt(a[i][j])+')'+vars[j]).join('')).concat(free.map(j=>vars[j]+' is free')).join('\n')
 answer(ctx,'Row reduction',result,detail)
 grid(ctx,[[...vars,'RHS'],...a.map(row=>row.map(x=>zero(x)?0:Number(fmt(x))))],'reduced')
 ctx.text(steps.join('\n\n'),'operations.txt')
})
tool('matrix','Compute','Use spaces or commas between entries. Enter one row per line. Matrix B is only used for products.',
 select('op','Operation',['Inverse','Determinant','Transpose','A × B'])+area('a','Matrix A','1 2\n3 4',3)+area('b','Matrix B for multiplication','',3,''),{a:'1 2\n3 4',b:'1 0\n0 1',op:'Inverse'},async(ctx,v)=>{
 await library('algebra')
 const a=matrix(v.a)
 if(['Inverse','Determinant'].includes(v.op))check(a.length===a[0].length,'Choose a square matrix.')
 if(v.op==='Determinant')return void note(ctx,'Determinant',fmt(finite(calculus.det(a))),'determinant')
 const out=v.op==='Inverse'?calculus.inv(a):v.op==='Transpose'?calculus.transpose(a):calculus.multiply(a,matrix(v.b))
 grid(ctx,[out[0].map((_,i)=>'Column '+(i+1)),...out.map(r=>r.map(x=>Number(fmt(finite(x)))))],'matrix')
})
const angle=x=>Math.acos(Math.max(-1,Math.min(1,x)))*180/Math.PI
tool('triangle','Solve triangle','Enter three lengths in the same units. Each angle is opposite its matching side.',
 pair(...['a','b','c'].map((s,i)=>number(s,'Side '+s,i+3,1e-8,1e9,'any'))),{a:3,b:4,c:5},async(ctx,v)=>{
 const a=+v.a,b=+v.b,c=+v.c,s=(a+b+c)/2
 check(s>Math.max(a,b,c),'Each side must be shorter than the sum of the other two.')
 const area=Math.sqrt(s*(s-a)*(s-b)*(s-c)),A=angle((b*b+c*c-a*a)/(2*b*c)),B=angle((a*a+c*c-b*b)/(2*a*c))
 answer(ctx,'Area',fmt(area),'Perimeter '+fmt(2*s)+'\nA '+fmt(A)+'°   B '+fmt(B)+'°   C '+fmt(180-A-B)+'°')
 const h=2*area/c,x=b*Math.cos(A*Math.PI/180),left=Math.min(0,x),scale=Math.min(760/(Math.max(x,c)-left),400/h)
 const cv=surface(960,580,'white'),g=cv.getContext('2d')
 g.fillStyle='#e0ecff';g.strokeStyle='#2254cf';g.lineWidth=5;g.beginPath()
 const pts=[[0,0],[c,0],[x,h]].map(([u,t])=>[100+(u-left)*scale,480-t*scale])
 for(const [u,t] of pts)g.lineTo(u,t)
 g.closePath();g.fill();g.stroke();g.font='bold 26px monospace';g.fillStyle='#142549';g.textAlign='center'
 pts.forEach(([u,t],i)=>{const [p,q]=pts[(i+1)%3];g.fillText('ABC'[i],u,t+(i===2?-20:38));g.fillText(['c = '+c,'a = '+a,'b = '+b][i],(u+p)/2+(i===1?56:i===2?-56:0),(t+q)/2+(i?0:38),100)})
 await chart(ctx,cv,'triangle')
})
tool('vectors','Compare vectors','Separate two or three components with spaces. The projection is A onto B.',
 pair(required('a','Vector A'),required('b','Vector B')),{a:'1 0 0',b:'0 1 0'},(ctx,v)=>{
 const a=nums(v.a),b=nums(v.b),u=Math.hypot(...a.slice(0,3)),w=Math.hypot(...b.slice(0,3))
 check(u&&w&&[2,3].includes(a.length)&&a.length===b.length,'Enter two nonzero vectors of equal dimension, either 2D or 3D.')
 const dot=campus.sum(a.map((x,i)=>x*b[i])),cross=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
 note(ctx,'Vector relationships','Dot product '+fmt(dot)+'\nAngle '+fmt(angle(dot/u/w))+'°\nLengths '+fmt(u)+' and '+fmt(w)+'\nProjection ('+b.map(x=>fmt(dot/w*x/w)).join(', ')+')\n'+(a.length===3?'A × B ('+cross.map(fmt).join(', ')+')':'Signed area '+fmt(cross[2])),'vectors')
})
tool('units','Convert','Case-sensitive units. Try km/h to m/s, degC to degF, cm^2 to m^2 or lb to kg.',num('amount','Value',72)+pair(required('from','From','km/h'),required('to','To','m/s')),{amount:72,from:'km/h',to:'m/s'},async(ctx,v)=>{
 await library('algebra')
 const result=calculus.unit(+v.amount,v.from).toNumber(v.to)
 note(ctx,v.amount+' '+v.from,fmt(finite(result))+' '+v.to,'conversion')
})
})()
