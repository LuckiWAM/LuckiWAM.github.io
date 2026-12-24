'use strict'
;(()=>{
const {tool,grid,val,sum,fmt}=campus
const ref='https://www.canada.ca/en/health-canada/services/food-nutrition/healthy-eating/dietary-reference-intakes/tables/'
const source=(title,url)=>'<a href="'+url+'" target="_blank" rel="noopener noreferrer">'+title+' ↗</a>'
const refs='<small class="calcRefs">'+source('Health Canada equations & daily examples',ref+'equations-estimate-energy-requirement.html')+' · '+source('Choosing an activity level','https://www.ncbi.nlm.nih.gov/books/NBK591020/')+'</small>'
const round=n=>Math.round(n*100)/100
const whole=n=>Math.round(n).toLocaleString('en-US')
const pound=.45359237
// Health Canada, adult DRI energy equations. Each row is intercept, years, cm, kg.
// These predict total daily expenditure directly, including physical activity.
const coefficients={
 Male:[[753.07,-10.83,6.50,14.10],[581.47,-10.83,8.30,14.94],[1004.82,-10.83,6.52,15.91],[-517.88,-10.83,15.61,19.11]],
 Female:[[584.90,-7.01,5.72,11.71],[575.77,-7.01,6.60,12.14],[710.25,-7.01,6.54,12.34],[511.83,-7.01,9.07,12.56]]
}
const tiers=['Inactive','Low active','Active','Very active']
const examples=[
 'Mostly seated at work or school, with ordinary chores and some walking. A few short workouts can still fit here.',
 'Daily tasks plus roughly 60–80 extra minutes of brisk walking a day, or a similar effort across the week.',
 'Sustained activity most days. For example, a 40-minute brisk walk, 45 minutes cycling and 40 minutes of doubles tennis in a day.',
 'Long daily activity with hard efforts. For example, 45 minutes cycling, a 25-minute run and an hour of doubles tennis.'
]
const cardGroup='<fieldset class="activityBox"><legend>Which week sounds like yours?</legend>'+
 '<p>Count work, commuting and exercise across <b>all seven days</b>. Compare average days, including rest days. These examples illustrate effort and duration.</p>'+
 '<details class="weekGuide"><summary>How do steps and gym days count?</summary>'+
 '<p><b>Steps</b> include walking at work and on a treadmill. Count that movement once. A step total misses lifting, swimming and cycling. There’s no single step cutoff.</p>'+
 '<p><b>Work</b> matters too. Walking a delivery route or carrying loads takes more effort than standing at a counter. Include that time even if you never go to the gym.</p>'+
 '<p><b>Workouts</b> vary in intensity. Three 45-minute sessions average about 19 minutes per day. With a seated job, compare Inactive and Low active first.</p>'+
 pair(number('walk','Extra brisk walking (min/week)',0,0,10080),number('sessions','Other workouts/week',0,0,35))+
 number('minutes','Active minutes per workout',0,0,720)+
 '<small class="weekMath" aria-live="polite"></small><small>Include brisk walking at work or on your commute. Leave it out of workout minutes if you already counted it. This helper only averages time. You choose the level below.</small></details>'+
 '<div class="activityCards">'+tiers.map((name,i)=>'<label class="activityChoice"><span><input required type="radio" name="tier" value="'+name+'"><b>'+name+'</b><em class="levelMeter" aria-hidden="true">'+[1,2,3,4].map(x=>'<em class="'+(i>=x-1?'lit':'')+'"></em>').join('')+'</em></span><small>'+examples[i]+'</small><strong class="tierEnergy"></strong></label>').join('')+'</div>'+
 '<small>Already included in maintenance • skip adding watch or gym calories again.</small></fieldset>'
const n=(k,l,lo,hi,step='any')=>number(k,l,'',lo,hi,step)
const inputs='<div class="profileFields">'+pair(select('sex','Sex used by equation',['Female','Male']),n('age','Age in years',19,120,1))+
 select('units','Units',['US customary','Metric'])+
 '<div class="metricFields">'+pair(n('cm','Height (cm)',80,260),n('kg','Weight (kg)',25,350))+'</div>'+
 '<div class="usFields">'+pair(n('ft','Height (ft)',2,8,1),n('inch','Extra inches',0,11.99999999))+n('lb','Weight (lb)',55,772)+'</div></div>'+
 cardGroup+
 '<details class="weekGuide options"><summary>Adjust loss and gain or compare with my records</summary>'+
 number('delta','Change from maintenance (5–15%)',10,5,15)+
 '<p>For a second estimate, enter 3–8 full weeks at your usual activity level, oldest first. Each row pairs average daily intake with average morning weight. Leave blank to use just the formula.</p>'+
 area('log','Daily kcal | weekly mean weight (lb)','2200 | 155.2\n2230 | 155.1\n2210 | 155.2',4,'')+
 select('basis','Maintenance estimate',['Use the formula','Use logged intake if consistent'])+
 '<small>A steady weight can help check the formula. The optional log stays in this window.</small></details>'+refs
const sample={sex:'Female',age:28,units:'Metric',cm:168,kg:65,delta:10,log:'',basis:'Use the formula',walk:420,sessions:0,minutes:0}
function profile(v){
 const metric=v.units==='Metric'
 const kg=metric?+v.kg:v.lb*pound,cm=metric?+v.cm:(v.ft*12+Number(v.inch))*2.54
 const age=Number(v.age),co=coefficients[v.sex]
 if(!co||!Number.isInteger(age)||age<19||age>120||!(kg>=25-1e-7&&kg<=350+1e-7&&cm>=80-1e-7&&cm<=260+1e-7))return null
 if(!metric&&(!v.ft||v.inch===''||+v.inch<0||+v.inch>=12||!Number.isInteger(+v.ft)))return null
 return {age,kg,cm,co,energy:co.map(([c,a,h,w])=>c+a*age+h*cm+w*kg)}
}
function readLog(v,kg,estimate){
 const requested=v.basis==='Use logged intake if consistent'
 if(!v.log.trim()){
  check(!requested,'Enter 3–8 weekly averages in the records section or select the formula.')
  return null
 }
 const rows=campus.rows(v.log,2).map(([e,w])=>[val(e,1,30000),val(w,1,1000)*(v.units==='Metric'?1:pound)])
 check(rows.length>=3&&rows.length<=8,'Enter 3–8 weekly averages, or clear the optional log.')
 const weights=rows.map(r=>r[1]),average=sum(weights)/rows.length,intake=sum(rows.map(r=>r[0]))/rows.length
 const spread=(Math.max(...weights)-Math.min(...weights))/average
 const issues=[]
 if(spread>.01)issues.push('weekly weights vary by more than 1% of their mean')
 if(Math.abs(average-kg)>kg*.02)issues.push('your current weight is over 2% away from the logged mean')
 if(Math.abs(intake-estimate)>estimate*.25||intake<=1000)issues.push('intake differs by more than 25% from the estimate or is at most 1,000 kcal/day')
 if(weights.every((w,i)=>!i||w>weights[i-1])||weights.every((w,i)=>!i||w<weights[i-1]))issues.push('your weight is moving in one direction every week')
 return {intake,count:rows.length,use:requested&&!issues.length,issues}
}
function go(id,detail){
 launch(id)
 $('#editor').dispatchEvent(new CustomEvent('fromCalculator',{detail}))
}
tool('calories','Estimate daily calories','For adults 19+ outside pregnancy and breastfeeding. Your results estimate a typical day across your whole week.',inputs,sample,(ctx,v)=>{
 const p=profile(v),idx=tiers.indexOf(v.tier)
 check(p&&idx>=0,'Check your measurements, units and activity choice.')
 const {age,cm,kg,co,energy}=p,estimate=energy[idx]
 check(estimate>1000,'Check your measurements. This estimate needs individual review.')
 let log
 try{log=readLog(v,kg,estimate)}catch(e){ctx.form.querySelector('.options').open=true;throw e}
 const base=log?.use?log.intake:estimate,ratio=+v.delta/100
 const allow=kg/(cm/100)**2>=18.5&&base*(1-ratio)>=1500
 const choices=[],cards=create('div',null,'goalCards')
 const data=[['Scenario','kcal/day','Change (%)','Basis','Activity level']]
 for(const [style,title,change] of [['cut','Weight loss',-1],['maintain','Maintenance',0],['gain','Weight gain',1]]){
  const kcal=base*(1+change*ratio),el=create('div',null,'goal '+style)
  el.append(create('b',title))
  if(!allow&&change<0){
   el.append(create('strong','—'),create('small','Get individual advice first.'))
  }else{
   el.append(create('strong',whole(kcal)),create('small','kcal/day · '+(change?((change<0?'−':'+')+v.delta+'%'):'baseline')))
   data.push([title,round(kcal),change*v.delta,log?.use?'Intake log':'DRI equation',v.tier])
   choices.push({title,kcal:Math.round(kcal)})
  }
  cards.append(el)
 }
 ctx.results.append(cards)
 if(!allow)ctx.results.append(create('small','This tool withholds a deficit if BMI is below 18.5 or estimated intake would fall below 1,500 kcal/day. These checks cannot establish a personal minimum.'))
 const choose=create('select')
 choose.setAttribute('aria-label','Daily goal for the Macro Calculator')
 for(const item of choices)choose.add(new Option(item.title+' · '+whole(item.kcal)+' kcal',item.title))
 choose.value='Maintenance'
 const transfer=create('div',null,'goalTransfer')
 transfer.append(choose,actionButton('Set macros →',()=>go('macros',{choices,goal:choose.value,profile:v})))
 ctx.results.append(transfer)
 if(log){
  const box=create('div',null,'logCompare')
  box.append(create('b',whole(estimate)+' formula  /  '+whole(log.intake)+' logged kcal per day'),create('p',log.count+' weeks of records. '+(log.issues.length?'Using the formula because '+log.issues.join(' and ')+'. Check your units and the weight trend.':log.use?'Using your selected intake average.':'Using the formula. You can choose your intake average under records.')),create('small','The consistency checks are approximate. Incomplete food records and short-term weight changes can affect the comparison.'))
  ctx.results.append(box)
 }
 const uncertainty=create('div',null,'estimateNote')
 uncertainty.append(create('b','How close is this estimate?'),create('p','In the study data, the '+v.sex.toLowerCase()+' equations differed from measured daily energy use by '+(v.sex==='Male'?266:191)+' kcal on average in either direction. Your difference could be larger. Compare your average intake and weight trend over several weeks.'))
 const citation=create('small',null,'calcRefs')
 citation.innerHTML=source('National Academies • Table 5-5','https://www.nationalacademies.org/read/26818/chapter/7')
 uncertainty.append(citation)
 ctx.results.append(create('p',allow?'Loss and gain use ±'+v.delta+'% ('+whole(base*ratio)+' kcal/day) as adjustable examples. These amounts cannot guarantee a weight change.':'The gain example adds '+v.delta+'% to your estimated maintenance.'),uncertainty)
 const info=create('details',null,'weekGuide'),[c,a,h,w]=co[idx]
 info.append(create('summary','Check the math and compare activity levels'),create('p','The adult DRI equation estimates total energy for '+v.sex.toLowerCase()+' adults in the '+v.tier.toLowerCase()+' category, including movement.'))
 info.append(create('div',c+' − '+(-a)+' × '+age+' years + '+h+' × '+fmt(cm)+' cm + '+w+' × '+fmt(kg)+' kg = '+round(estimate)+' kcal/day','calcEquation'))
 const box=create('div');info.append(box)
 grid({results:box},[['Activity','Formula kcal/day'],...tiers.map((t,i)=>[t,round(energy[i])])])
 info.append(create('small','All calculations use unrounded values. Cards show whole calories. The optional log check uses a weight range within 1% of the mean, current weight within 2% of that mean, no uninterrupted rise or fall, and average intake above 1,000 kcal within 25% of the estimate.'))
 ctx.results.append(info,create('small','Seek personal guidance before changing intake if you have a medical condition or a history of disordered eating.'))
 ctx.result(csvOut(data),'daily-calories.csv','text/csv;charset=utf-8')
 return (log?.use?'Intake log':'DRI estimate')+' • '+v.tier+' • daily average'
},{init(ctx){
 ctx.form.classList.add('macroForm','calorieForm')
 const get=k=>ctx.control(k),find=s=>ctx.form.querySelector(s)
 get('sex').add(new Option('Select sex',''),0);get('sex').selectedIndex=0;get('sex').required=true
 get('inch').value=0
 let previous=get('units').value
 const refresh=()=>{
  const metric=get('units').value==='Metric'
  for(const [selector,on] of [['.metricFields',metric],['.usFields',!metric]]){
   const group=find(selector);group.hidden=!on;group.querySelectorAll('input').forEach(input=>input.disabled=!on)
  }
  get('log').parentNode.firstChild.textContent='Daily kcal | weekly mean weight ('+(metric?'kg':'lb')+')'
  get('log').placeholder=metric?'2200 | 70.2\n2230 | 70.1\n2210 | 70.2':'2200 | 155.2\n2230 | 155.1\n2210 | 155.2'
  const p=profile(ctx.values())
  ctx.form.querySelectorAll('.tierEnergy').forEach((label,i)=>{
   label.textContent=p&&p.energy[i]>1000?whole(p.energy[i])+' kcal/day':''
  })
  const w=Number(get('walk').value),t=get('sessions').value*get('minutes').value
  find('.weekMath').textContent=w+t>10080?'There are only 10,080 minutes in a week. Check for overlap.':'Daily average • '+round(w/7)+' min brisk walking + '+round(t/7)+' min other workouts. Intensity matters too.'
 }
 for(const key of ['walk','sessions','minutes'])get(key).required=false
 ctx.form.addEventListener('invalid',e=>{const d=e.target.closest('details');if(d)d.open=true},true)
 get('units').oninput=get('units').onchange=()=>{
  const unit=get('units').value
  if(previous===unit)return refresh()
  const factor=previous==='Metric'?1/pound:pound
  get('log').value=get('log').value.replace(/([|\t][ \t]*)(\d+(?:\.\d+)?)(?=[ \t]*$)/gm,(_,sep,w)=>sep+Number((w*factor).toFixed(8)))
  previous=unit
  const convert=(from,to)=>get(to).value=get(from).value?Number((get(from).value*factor).toFixed(8)):''
  if(unit==='Metric'){
   get('cm').value=get('ft').value?Number((2.54*(get('ft').value*12+Number(get('inch').value))).toFixed(8)):''
   convert('lb','kg')
  }else{
   const inches=Number((get('cm').value/2.54).toFixed(8))
   get('ft').value=inches?Math.floor(inches/12):''
   get('inch').value=Number((inches%12).toFixed(8))
   convert('kg','lb')
  }
  refresh()
 }
 find('.sample').addEventListener('click',()=>{get('tier').value='Low active';refresh()})
 ctx.form.addEventListener('fromCalculator',e=>{
  const values=e.detail.profile
  if(!values)return
  for(const [key,value] of Object.entries(values))get(key).value=value
  previous=values.units
  refresh()
  ctx.form.requestSubmit()
 })
 ctx.form.addEventListener('input',refresh);refresh()
}})

const macroInputs='<div class="fromCalories"></div>'+
 pair(number('target','Daily calories (kcal)','',1000,15000,1),number('mealsPerDay','Meals per day',3,1,12))+
 '<div class="macroAdjust">'+select('mode','Set protein by',['Percent of calories','Grams per day'])+
 '<div class="splitPresets"><small>Example splits</small></div>'+
 '<div class="pair"><div>'+number('protein','Protein (%)',25,10,35,.1)+number('gramsP','Protein (g)','',.01,1500,'any')+'</div>'+number('fat','Fat (%)',25,20,35,.1)+'</div>'+
 '<div class="macroBar" aria-hidden="true"><span></span><span></span><span></span></div><div class="splitLabels" aria-live="polite"></div></div>'+
 '<small>Carbs use the remaining calories. Adult reference ranges are 10–35% protein, 45–65% carbs and 20–35% fat. Choose a split that suits your needs.</small>'+
 '<small class="calcRefs">'+source('Adult macro ranges',ref+'reference-values-macronutrients.html')+' · '+source('USDA calories per gram','https://www.nal.usda.gov/programs/fnic')+'</small>'
const splitFor=v=>{
 const kcal=Number(v.target),fat=Number(v.fat)
 const protein=v.mode==='Grams per day'?Number(v.gramsP)*400/kcal:Number(v.protein)
 const carbs=100-protein-fat
 if(![protein,carbs,fat].every(Number.isFinite)||protein<10-1e-8||protein>35+1e-8||fat<20||fat>35||carbs<45-1e-8||carbs>65+1e-8)return null
 return {pct:[protein,carbs,fat],grams:[kcal*protein/400,kcal*carbs/400,kcal*fat/900]}
}
const nutrients=['Protein','Carbs','Fat']
tool('macros','Calculate macros','Use a daily calorie target to plan grams of protein, carbs and fat. For adults 19+ outside pregnancy and breastfeeding.',macroInputs,
 {target:2200,mode:'Percent of calories',protein:25,fat:25,mealsPerDay:4},(ctx,v)=>{
 const split=splitFor(v)
 check(split,'Adjust protein or fat to keep your split in the displayed ranges.')
 const {pct,grams}=split,kcal=Number(v.target),meals=Number(v.mealsPerDay)
 const current=ctx.transfer?.choices.find(x=>x.kcal===kcal)
 const name=current?.title||'Daily goal',target=[name,kcal,...grams]
 const cards=create('div',null,'goalCards nutrientCards')
 nutrients.forEach((item,i)=>{
  const card=create('div',null,'goal')
  card.append(create('b',item),create('strong',round(grams[i])+' g'),create('small',round(pct[i])+'% · '+round(kcal*pct[i]/100)+' kcal'))
  cards.append(card)
 })
 ctx.results.append(cards)
 const serving=[kcal,...grams].map(n=>round(n/meals))
 const data=[['Portion','kcal','Protein (g)','Carbs (g)','Fat (g)'],[name,kcal,...grams.map(round)],['1 of '+meals+' meals',...serving]]
 ctx.results.append(create('b',meals===1?'Daily totals':'If you split the day into '+meals+' equal meals'))
 grid({results:ctx.results},data)
 ctx.results.append(actionButton('Compare a meal with this target →',()=>{
  launch('meals')
  $('#foodReport').dispatchEvent(new CustomEvent('targets',{detail:[target]}))
 }))
 const info=create('details',null,'weekGuide')
 info.append(create('summary','Check the calorie total'),create('p','Protein and carbs each provide 4 kcal per gram. Fat provides 9. The calculation uses full precision before rounding grams for display.'),create('div',round(kcal*pct[0]/100)+' + '+round(kcal*pct[1]/100)+' + '+round(kcal*pct[2]/100)+' ≈ '+whole(kcal)+' kcal/day','calcEquation'))
 ctx.results.append(info)
 ctx.result(csvOut(data),'macro-targets.csv','text/csv;charset=utf-8')
 return name+' • '+whole(kcal)+' kcal/day'
},{init(ctx){
 ctx.form.classList.add('macroForm','macroOnly')
 const get=k=>ctx.control(k),find=s=>ctx.form.querySelector(s),header=find('.fromCalories')
 const presets=find('.splitPresets'),bar=find('.macroBar'),labels=find('.splitLabels')
 const edit=()=>get('target').dispatchEvent(new Event('input',{bubbles:true}))
 const matchGoal=()=>{
  for(const b of header.querySelectorAll('[data-energy]'))b.setAttribute('aria-pressed',Number(b.dataset.energy)===Number(get('target').value))
 }
 function refresh(){
  const gramMode=get('mode').value==='Grams per day'
  for(const [input,show] of [[get('protein'),!gramMode],[get('gramsP'),gramMode]]){
   input.disabled=!show;input.parentNode.hidden=!show
  }
  presets.hidden=gramMode
  matchGoal()
  const v=ctx.values(),choice=splitFor(v)
  labels.replaceChildren();bar.hidden=!choice
  for(const b of presets.querySelectorAll('button'))b.setAttribute('aria-pressed',b.dataset.split===v.protein+'/'+v.fat)
  if(!choice){
   if(gramMode&&+v.target>=1000&&+v.fat>=20&&+v.fat<=35){
    const lo=Math.max(10,35-v.fat)*v.target/400,hi=Math.min(35,55-v.fat)*v.target/400
    labels.textContent='For this calorie and fat target, use '+(Math.ceil(lo*100)/100)+'–'+(Math.floor(hi*100)/100)+' g protein.'
   }else labels.textContent=gramMode?'Enter daily calories to set protein in grams.':'Adjust the split so carbs account for 45–65%.'
   return
  }
  const {pct}=choice
  pct.forEach((value,i)=>{
   bar.children[i].style.width=value+'%'
   labels.append(create('span',nutrients[i]+' '+round(value)+'%'))
  })
 }
 for(const [p,f] of [[20,30],[25,25],[30,25]]){
  const b=actionButton(p+' / '+(100-p-f)+' / '+f,()=>{get('protein').value=p;get('fat').value=f;edit()})
  b.dataset.split=p+'/'+f;b.setAttribute('aria-label',p+'% protein, '+(100-p-f)+'% carbs, '+f+'% fat')
  presets.append(b)
 }
 presets.firstChild.textContent='Protein / carbs / fat (%)'
 get('mode').onchange=()=>{
  const kcal=Number(get('target').value)
  if(kcal&&get('mode').value==='Grams per day')get('gramsP').value=Number((kcal*get('protein').value/400).toFixed(7))
  else if(kcal&&get('gramsP').value)get('protein').value=Number((get('gramsP').value*400/kcal).toFixed(1))
  refresh()
 }
 header.append(actionButton('Need a target? Open Calorie Calculator →',()=>launch('calories')))
 ctx.form.addEventListener('fromCalculator',e=>{
  ctx.transfer=e.detail
  const {choices,goal,profile}=ctx.transfer
  header.replaceChildren(create('b','From your calorie estimate'))
  const controls=create('div',null,'goalPicker')
  for(const item of choices){
   const b=actionButton(item.title+' · '+whole(item.kcal),()=>{get('target').value=item.kcal;edit()})
   b.dataset.energy=item.kcal;controls.append(b)
  }
  header.append(controls,actionButton('← Edit calorie estimate',()=>go('calories',{profile})))
  get('target').value=choices.find(item=>item.title===goal).kcal
  refresh()
 })
 ctx.form.addEventListener('input',refresh);refresh()
}})
})()

