'use strict'
;(()=>{
customTools.meals=()=>{
 dialog.className='studio'
 content.innerHTML='<div class="meal"><p>Use edible weights and match raw or cooked preparation. Values come from <a href="https://fdc.nal.usda.gov/download-datasets/" target="_blank" rel="noopener noreferrer">USDA SR Legacy</a> (April 2018). Check the label for your brand.</p><label>Search 7,793 foods<input type="search" placeholder="Try banana, chicken breast roasted or 173944" id="foodSearch"></label><div id="foodChoices"></div><small id="picked">Choose a match below the search box.</small><div class="row">'+number('grams','Portion in grams',100,.01,100000,'any')+'<button class="action primary" id="addFood" disabled>Add to meal</button></div><details><summary>Use a package label instead</summary><form id="foodLabel">'+campus.required('title','Product')+pair(number('weight','Grams per serving',100,.01,10000,'any'),number('kcal','kcal per serving','',0,100000,'any'))+pair(...['Protein','Carbs','Fat'].map(s=>number(s,s+' (g)','',0,10000,'any')))+'<button class="action">Add one serving</button></form></details><div id="mealList"></div>'+number('portions','Equal servings in this recipe',1,.01,10000,'any')+'<div id="foodReport"></div><output role="status"></output></div>'
 const input=$('#foodSearch'),list=$('#mealList'),report=$('#foodReport'),qty=$('[name=grams]'),portions=$('[name=portions]'),label=$('#foodLabel'),choices=$('#foodChoices'),add=$('#addFood')
 const items=[]
 let selected,url,targets,scenario
 report.addEventListener('targets',e=>{
  targets=e.detail
  const label=create('label','Compare one serving to your daily scenario')
  scenario=create('select')
  for(const [name,kcal] of targets)scenario.add(new Option(name+' · '+Math.round(kcal)+' kcal/day',name))
  scenario.value=targets.some(t=>t[0]==='Maintenance')?'Maintenance':targets[0][0]
  scenario.onchange=totals
  label.append(scenario)
  input.closest('label').before(label)
 },{once:true})
 dispose=()=>{if(url)URL.revokeObjectURL(url)}
 const fmt=n=>Number(n.toFixed(2))
 function totals(){
  report.replaceChildren()
  if(url){URL.revokeObjectURL(url);url=null}
  const count=+portions.value
  if(!items.length)return
  if(!portions.checkValidity()||items.some(i=>!i.control.checkValidity())){report.textContent='Use positive amounts and serving counts.';return}
  const sums=[0,0,0,0],rows=[['Food','FDC ID','Grams','kcal','Protein g','Carbs g','Fat g']]
  for(const {r,control} of items){
   const grams=+control.value,values=r.slice(2).map((x,j)=>{const v=x*grams/100;sums[j]+=v;return fmt(v)})
   rows.push([r[0],r[1]||'Custom',grams,...values])
  }
  const each=sums.map(n=>fmt(n/count))
  const out=[['Portion','kcal','Protein g','Carbs g','Fat g'],['Whole meal',...sums.map(fmt)],['Per serving',...each]]
  campus.answer({results:report},'Per serving',each[0]+' kcal',each[1]+' g protein · '+each[2]+' g carbs · '+each[3]+' g fat')
  resultTable({results:report},out)
  if(targets){
   const target=targets[scenario.selectedIndex]
   const comparison=[['Nutrient','Daily target','One serving','Share of day'],...['Energy (kcal)','Protein (g)','Carbs (g)','Fat (g)'].map((s,i)=>[s,target[i+1],each[i],fmt(100*sums[i]/count/target[i+1])+'%'])]
   report.append(create('b',scenario.value+' • one serving'))
   resultTable({results:report},comparison)
   rows.push([scenario.value+' target','','',...target.slice(1)],['Share of day','','',...comparison.slice(1).map(r=>r[3])])
  }
  rows.push(...out.slice(1).map(r=>[r[0],'','',...r.slice(1)]))
  const link=create('a','Download nutrition CSV','action primary')
  link.download='meal.csv';link.href=url=URL.createObjectURL(blobOf(csvOut(rows),'text/csv'));report.append(link,create('small','Calories come from USDA or the package label. They can differ from a 4/4/9 calculation.'))
 }
 function append(r,grams){
  const row=create('article'),control=create('input'),entry={r,control}
  control.type='number';control.min='.01';control.max='100000';control.step='any';control.required=true;control.value=grams;control.setAttribute('aria-label',r[0]+' in grams')
  control.oninput=totals
  const actions=create('div',null,'row')
  actions.append(control,create('span','g'),actionButton('Remove',()=>{items.splice(items.indexOf(entry),1);row.remove();totals()}))
  row.append(create('b',r[0]),actions);list.append(row);window.stationCounts?.use('meals');items.push(entry);totals()
 }
 label.onsubmit=e=>{
  e.preventDefault()
  const v=Object.fromEntries(new FormData(label))
  if(+v.Protein + +v.Carbs + +v.Fat > +v.weight+2){$('output').textContent='Check the serving weight and grams of each nutrient.';return}
  append([v.title,null,...[v.kcal,v.Protein,v.Carbs,v.Fat].map(n=>n*100/v.weight)],v.weight)
  $('output').textContent='';label.reset();label.parentElement.open=false
 }
 portions.oninput=totals
 add.onclick=()=>{if(selected&&qty.reportValidity()){append(selected,qty.value);input.value='';choices.replaceChildren();selected=null;add.disabled=true;$('#picked').textContent='Added. Search for another food.';input.focus()}}
 function search(){
  const words=input.value.toLowerCase().trim().split(/\s+/)
  add.disabled=true;selected=null;choices.replaceChildren();$('#picked').textContent='Select a matching food.'
  if(input.value.trim().length<2||!window.usdaFoods)return
  const hits=usdaFoods.filter(r=>words.every(w=>String(r[1])===w||r[0].toLowerCase().includes(w))).sort((a,b)=>a[0].length-b[0].length)
  for(const r of hits.slice(0,40)){
   const btn=actionButton(r[0],()=>{
    selected=r;add.disabled=false
    choices.replaceChildren();$('#picked').textContent=r[0]+' • FDC '+r[1]+' • '+r[2]+' kcal per 100 g'
    qty.focus()
   })
   choices.append(btn)
  }
  if(!hits.length)choices.textContent='No match. Try fewer words or use the label.'
  if(hits.length>40)choices.append(create('small','First 40 results. Add a preparation or ingredient to narrow the list.'))
 }
 input.oninput=search
 library('food').then(()=>{if(input.isConnected)search()}).catch(()=>{if(input.isConnected)choices.textContent='Food list unavailable. You can still enter a label.'})
}
})()
