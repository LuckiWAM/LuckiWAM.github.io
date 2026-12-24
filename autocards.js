'use strict'
;(()=>{
const {tool,lines,required}=campus
const sampleNotes='Photosynthesis is the process plants use to turn light into chemical energy.\nChlorophyll absorbs blue and red light in the chloroplasts.\nStomata are small openings that control gas exchange in leaves.\nThe Calvin cycle uses carbon dioxide to make sugar.\nXylem transports water from roots to leaves.\nPhloem carries sugars to other parts of the plant.'
async function sourceText(file){
 check(file.size<=25e6,'Choose a document smaller than 25 MB.')
 if(/\.pdf$/i.test(file.name))return (await campus.pdfPages(file)).join('\n')
 if(/\.(pptx|docx)$/i.test(file.name)){
  let output=''
  await studios[/\.pptx$/i.test(file.name)?'slides':'docx'].run({files:[file],text:s=>output=s},{notes:'Slides and speaker notes'})
  return output
 }
 check(/\.(txt|md)$/i.test(file.name),'Select TXT, Markdown, PDF, DOCX or PPTX.')
 return file.text()
}
campus.importNotes=(ctx,target='notes',title='')=>{
 const input=ctx.control('source')
 const load=async file=>{
  if(!file)return
  ctx.form.inert=true
  try{
   ctx.status('Reading '+file.name+'…')
   const body=(await sourceText(file)).trim()
   check(body,'No selectable text found. Try Image to Text for a scan.')
   check(body.length<=80000,'Use a shorter excerpt under 80,000 characters.')
   const field=ctx.control(target)
   field.value=body;field.dispatchEvent(new Event('input',{bubbles:true}))
   if(title)ctx.control(title).value=stem(file).slice(0,70)
   ctx.status('Imported '+file.name+' • '+body.length.toLocaleString()+' characters')
  }catch(e){ctx.status(e.message)}
  finally{input.value='';ctx.form.inert=false}
 }
 input.onchange=()=>load(input.files[0])
}
campus.sourceField=field('source','Import notes (optional)','','file','accept=".txt,.md,.pdf,.docx,.pptx"')
function extract(text,mode,limit,focus){
 const nlp=englishNLP,it=nlp.its,items=[],freq=new Map()
 const norm=s=>s.toLowerCase().replace(/^(a|an|the)\s+/,'').trim()
 const avoid=/^(there|here|this|that|these|those|it|we|they|which|what|why|how|you|he|she|i|some|many|example|note|also|however|first|second|third|one|two|people|thing|things|part|way|use|uses|other|new|more|most|both|all|each|such)$/i
 const chunks=lines(text).map(s=>s.replace(/^([#>*•–-]+|\d+[.)])\s*/,'')).filter(s=>s.length>9&&!/^slide \d+$|^speaker notes$/i.test(s))
 check(chunks.length<=1800,'Please choose fewer than 1,800 paragraphs.')
 for(const line of chunks){
  nlp.readDoc(line).sentences().each(sentence=>{
   const s=sentence.out().trim()
   if(s.length<10||s.length>500||s.endsWith('?')||focus&&!s.toLowerCase().includes(focus))return
   const tokens=sentence.tokens(),pos=tokens.out(it.pos),words=tokens.out(),terms=[]
   for(let j=0;j<pos.length;){
    if(!['ADJ','NOUN','PROPN','NUM'].includes(pos[j])){j++;continue}
    let k=j
    while(k+1<pos.length&&['ADJ','NOUN','PROPN'].includes(pos[k+1])&&k-j<3)k++
    const term=words.slice(j,k+1).join(' '),key=norm(term)
    if(pos[k]!=='ADJ'&&s.includes(term)&&!avoid.test(key)&&key.length>=2&&key.length<65){
     terms.push({term,key,priority:(pos[j]==='PROPN'?2:0)+(pos[j]==='NUM'?2:0)+(j<2?2:0)+Math.min(2,k-j)})
     freq.set(key,(freq.get(key)||0)+1)
    }
    j=k+1
   }
   const def=s.match(/^(.{2,72}?)(?:\s+(?:is defined as|refers to|means|is|are|was|were)\s+|\s*[:–—]\s+|\s+-\s+)(.{3,320})$/i)
   const subject=def?.[1].trim().replace(/^(the|a|an)\s+/i,''),definition=def?.[2].replace(/[.!]$/,'').trim()
   const valid=def&&subject.split(/\s+/).length<=9&&!avoid.test(norm(subject))&&!/^(it|this|that|these|they|there|we|he|she)\b/i.test(subject)&&!definition.toLowerCase().includes(norm(subject))&&terms.length
   items.push({s,terms,def:valid?[subject,definition]:null})
  })
 }
 const candidates=[]
 items.forEach(({s,terms,def},index)=>{
  if(def&&mode!=='Fill the gap'){
   const [subject,definition]=def
   const front=mode==='Definitions'?'Define “'+subject+'”.':'Which term matches this description?\n'+definition
   candidates.push({front,back:mode==='Definitions'?definition:subject,key:norm(subject),source:s,index,score:14+Math.log(1+(freq.get(norm(subject))||0))})
  }
  if(mode!=='Definitions')for(const {term,key,priority} of terms){
   if(s.length-term.length<10||s.toLowerCase().split(term.toLowerCase()).length>2)continue
   candidates.push({front:s.replace(term,'_____'),back:term,key,source:s,index,score:priority+Math.log(1+freq.get(key))*1.6+Math.min(term.length/8,2)})
  }
 })
 const used=new Set(),sources=new Set(),cards=[]
 for(const card of candidates.sort((a,b)=>b.score-a.score)){
  if(sources.has(card.source.toLowerCase())||used.has(card.key))continue
  sources.add(card.source.toLowerCase());used.add(card.key);cards.push(card)
  if(cards.length===limit)break
 }
 return cards.sort((a,b)=>a.index-b.index)
}
tool('autodeck','Generate flashcards','Paste English notes or choose a file. A local language model identifies key phrases and definitions. Review each draft before saving.',
 campus.sourceField+field('title','Deck title','My study deck','text','maxlength="70" required')+area('notes','Source notes','Paste a lecture, chapter or list of definitions…',6,'required maxlength="80000"')+
 pair(select('mode','Card style',['Mixed recall','Definitions','Fill the gap']),number('count','Maximum cards',12,1,60))+field('focus','Only include sentences containing (optional)','','text','maxlength="80"'),
 {title:'Plant biology',notes:sampleNotes,mode:'Mixed recall',focus:'',count:12},async(ctx,v)=>{
 ctx.status('Finding key ideas on this device…')
 await library('language')
 const drafts=extract(v.notes,v.mode,+v.count,v.focus.trim().toLowerCase())
 check(drafts.length,'No suitable sentences found. Try Mixed recall, remove the filter or add more complete statements.')
 const header=create('div',null,'deckActions'),list=create('div',null,'draftList'),counter=create('b')
 function buildCard(d,i){
  const row=create('article'),label=create('label','Card '+(i+1)),include=create('input')
  include.type='checkbox';include.checked=true;label.prepend(include)
  const details=create('details');details.append(create('summary','Source sentence'),create('p',d.source))
  row.append(label)
  function edit(name,value){
   const label=create('label',name),field=create('textarea');field.value=value;field.rows=Math.min(6,Math.ceil(value.length/50)+1);label.append(field);row.append(label);return field
  }
  const front=edit('Question',d.front),back=edit('Answer',d.back)
  include.onchange=()=>{row.classList.toggle('skipped',!include.checked);refresh()}
  if(d.source)row.append(details)
  list.append(row)
  return {include,front,back}
 }
 const fields=drafts.map(buildCard)
 function refresh(){
  const count=fields.filter(f=>f.include.checked).length
  counter.textContent=count+' of '+fields.length+' selected'
  toggleAll.textContent=count===fields.length?'Select none':'Select all'
 }
 function readCards(){
  const clean=s=>s.replace(/[\r\n\t|]+/g,' ').trim()
  const cards=fields.filter(f=>f.include.checked).map(f=>[clean(f.front.value),clean(f.back.value)])
  if(!cards.length||cards.some(r=>r.some(x=>!x))){ctx.status('Choose at least one card and fill in both sides.');return}
  return cards
 }
 const saveDeck=actionButton('Save to Study Center',()=>{
  const cards=readCards();if(!cards)return
  const decks=loadList('decks');decks.unshift({name:ctx.control('title').value.trim()||'Study deck',cards,best:0})
  save('decks',JSON.stringify(decks))
  if(read('decks')!==JSON.stringify(decks)){ctx.status('Local storage unavailable. Export the cards as TSV.');return}
  launch('study')
 })
 saveDeck.classList.add('primary')
 const exportDeck=actionButton('Export TSV',()=>{
  const cards=readCards();if(!cards)return
  const a=create('a');a.href=ctx.url(blobOf(cards.map(r=>r.join('\t')).join('\n'),'text/tab-separated-values'));a.download='flashcards.tsv';a.click()
 })
 const toggleAll=actionButton('Select none',()=>{
  const select=!fields.every(f=>f.include.checked)
  fields.forEach(({include})=>{include.checked=select;include.closest('article').classList.toggle('skipped',!select)})
  refresh()
 })
 const add=actionButton('Add card',()=>{
  if(fields.length>=100){ctx.status('Keep this deck to 100 cards or fewer.');return}
  const card=buildCard({front:'',back:''},fields.length)
  fields.push(card);refresh();card.front.focus()
 })
 header.append(counter,saveDeck,exportDeck)
 const row=create('div',null,'row draftControls')
 row.append(toggleAll,add);header.append(row);refresh()
 ctx.results.append(header,list)
 return 'Review and edit both sides. Uncheck cards to skip them.'
},{init(ctx){
 campus.importNotes(ctx,'notes','title')
 ctx.control('title').dataset.keepResults=''
 ctx.form.classList.add('autoDeck')
 ctx.form.prepend(actionButton('← Study Center',()=>launch('study')))
}})
campus.autoCards=()=>{
 clearStudio()
 dialog.scrollTop=0
 $('#title').textContent='AI Flashcards'
 return studio('autodeck')
}
})()
