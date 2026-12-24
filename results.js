'use strict'
// A view is always derived from the original rows. Never sort a tool's source in place.
function resultTable(ctx,rows,name,limit=80){
 const [header,...source]=rows
 if(!header)return
 const section=create('div',null,'dataView'),bar=create('div',null,'tableBar'),wrap=create('div',null,'gridOutput'),table=create('table')
 const paging=create('div',null,'tablePage'),count=create('small'),filter=create('input')
 const label=name||'results',interactive=source.length>6||header.length>6||['joined','query','combined','pivot','long-form','index','changes','profile','forecast','cleaned'].includes(name)
 const width=40,batch=Math.min(limit,50)
 let start=0,first=0,order=-1,direction=1,view=source
 const collator=new Intl.Collator(undefined,{numeric:true,sensitivity:'base'})
 const compare=(a,b)=>{
  const x=a[order],y=b[order]
  const empty=v=>v==null||String(v).trim()===''
  if(empty(x)||empty(y))return Number(empty(x))-Number(empty(y))
  const numeric=v=>typeof v==='number'||typeof v==='string'&&Number.isFinite(+v)
  return direction*(numeric(x)&&numeric(y)?Number(x)-Number(y):collator.compare(String(x),String(y)))
 }
 filter.type='search';filter.placeholder='Filter rows…';filter.setAttribute('aria-label','Filter '+label)
 filter.onkeydown=e=>{if(e.key==='Enter')e.preventDefault()}
 filter.oninput=()=>{start=0;refresh()}
 const reset=actionButton('Reset',()=>{start=first=0;order=-1;direction=1;filter.value='';refresh()})
 const subset=actionButton('Save view',()=>{
  const link=create('a')
  link.href=URL.createObjectURL(blobOf(csvOut([header,...view]),'text/csv;charset=utf-8'));link.download=label+'-view.csv';link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),30000)
 })
 subset.title='Download all matching rows in the current order, including other pages'
 const prev=actionButton('‹ Back',()=>{start=Math.max(0,start-batch);paint()})
 const next=actionButton('Next ›',()=>{start+=batch;paint()})
 const cols=create('select');cols.setAttribute('aria-label','Columns displayed')
 for(let i=0;i<header.length;i+=width)cols.add(new Option('Columns '+(i+1)+'–'+Math.min(i+width,header.length),i))
 cols.onchange=()=>{first=+cols.value;paint()}
 function refresh(){
  const text=filter.value.trim().toLowerCase()
  view=text?source.filter(row=>row.some(v=>String(v??'').toLowerCase().includes(text))):source
  if(order>=0)view=view.slice().sort(compare)
  paint()
 }
 function paint(){
  const changed=!!(filter.value||order>=0||first)
  reset.hidden=!changed;subset.hidden=!changed||!view.length
  cols.value=first
  const end=Math.min(start+batch,view.length)
  count.textContent=(view.length?(start+1)+'–'+end:'0')+' of '+view.length.toLocaleString()+(view.length===source.length?' rows':' matches')
  prev.disabled=!start;next.disabled=end>=view.length
  prev.hidden=next.hidden=view.length<=batch
  const head=create('thead'),tr=create('tr'),body=create('tbody')
  header.slice(first,first+width).forEach((value,j)=>{
   const i=first+j,th=create('th')
   th.scope='col'
   if(interactive&&source.length>1){
    const btn=actionButton(String(value??'')+(order===i?(direction>0?' ↑':' ↓'):''),()=>{
     direction=order===i?-direction:1;order=i;start=0;refresh()
     table.querySelectorAll('th button')[j]?.focus({preventScroll:true})
    })
    btn.title='Sort by '+value;btn.className='sortColumn'
    th.setAttribute('aria-sort',order===i?direction===1?'ascending':'descending':'none');th.append(btn)
   }else th.textContent=value??''
   tr.append(th)
  })
  head.append(tr)
  for(const row of view.slice(start,end)){
   const tr=create('tr')
   row.slice(first,first+width).forEach((v,j)=>{
    const td=create('td',String(v??''))
    if(name==='correlations'&&first+j>0){
     const x=Number(v);td.style.background='hsl('+(x<0?343:220)+' 74% '+(96-52*Math.abs(x))+'%)';td.style.color=Math.abs(x)>.65?'white':'#16213a'
    }
    tr.append(td)
   })
   body.append(tr)
  }
  table.replaceChildren(head,body);wrap.scrollTop=0
 }
 if(interactive){
  bar.append(filter,reset,subset)
  if(header.length>width)bar.append(cols)
  section.append(bar)
 }
 count.setAttribute('role','status')
 wrap.tabIndex=0;wrap.setAttribute('aria-label',label+' table')
 wrap.append(table);section.append(wrap)
 if(interactive){paging.append(count,prev,next);section.append(paging)}
 ctx.results.append(section);paint()
 if(name)ctx.result(csvOut(rows),name+'.csv','text/csv;charset=utf-8')
}
