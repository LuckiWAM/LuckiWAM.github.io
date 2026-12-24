'use strict'
;(()=>{
const {tool,lines,answer,grid,required}=campus
const draft='A city park can cool a neighborhood. Trees provide shade for people at bus stops. Their leaves also release water into the air. Shade helps keep the pavement cool. More trees can help a city cope with summer heat. Residents can measure the temperature in a city park and compare it with nearby streets.'
const words=s=>s.toLowerCase().match(/[\p{L}\p{N}]+(?:['’][\p{L}]+)?/gu)||[]
const sentences=s=>[...new Intl.Segmenter('en',{granularity:'sentence'}).segment(s)].map(o=>o.segment.trim()).filter(x=>words(x).length)
const prose=area('draft','Draft','Paste a passage here…',7,'required maxlength="100000"')
const example={draft}
tool('cite','Format citation','Use one author per line, surname first. Enter the publication or site name when relevant. This plain-text reference is a draft. Verify capitalization, punctuation and italic formatting before submission.',
 pair(select('kind','Source',['Book','Journal article','Web page']),select('style','Style',['APA','Harvard','Vancouver']))+required('title','Title')+area('authors','Authors (Last, First)','Ng, Alex',2,'')+
 pair(field('year','Year','','number','min="1" max="9999"'),field('source','Publisher, journal or site'))+
 pair(field('volume','Volume'),field('issue','Issue'))+pair(field('pages','Page range'),field('doi','DOI'))+field('url','Web address','','url'),
 {kind:'Book',title:'Pride and Prejudice',authors:'Austen, Jane',year:1813,source:'T. Egerton'},async(ctx,v)=>{
  await library('citations')
  const entry={id:'ref1',type:({'Book':'book','Journal article':'article-journal','Web page':'webpage'})[v.kind],title:v.title.trim()}
  check(entry.title,'Enter the work title.')
  if(v.authors.trim())entry.author=lines(v.authors).map(a=>{
    const [family,...given]=a.split(',').map(t=>t.trim())
    return given.length?{family,given:given.join(' ')}:{literal:family}
  })
  if(v.year)entry.issued={'date-parts':[[+v.year]]}
  if(v.source)entry[v.kind==='Book'?'publisher':'container-title']=v.source
  if(v.kind==='Journal article')for(const [k,value] of Object.entries({volume:v.volume,issue:v.issue,page:v.pages}))if(value)entry[k]=value
  if(v.doi)entry.DOI=v.doi.trim().replace(/^https?:\/\/(dx\.)?doi\.org\//i,'')
  if(v.url)entry.URL=v.url
  const cite=new Cite([entry])
  const reference=cite.format('bibliography',{format:'text',template:{APA:'apa',Harvard:'harvard1',Vancouver:'vancouver'}[v.style]}).trim()
  ctx.text(reference,'citation.txt')
  ctx.result(JSON.stringify([entry],null,2),'reference.json','application/json')
  return v.style+' • '+v.kind
})
tool('bib','Convert bibliography','Paste up to 500 references. CSL JSON must contain an array of records. Check for lost fields before importing the output.',
 pair(select('from','Input',['BibTeX','RIS','CSL JSON']),select('to','Output',['RIS','BibTeX','CSL JSON']))+
 area('records','Bibliography','@book{…}',7,'required maxlength="1500000"'),
 {from:'BibTeX',to:'RIS',records:'@book{austen1813, author={Austen, Jane}, title={Pride and Prejudice}, year={1813}, publisher={T. Egerton}}'},async(ctx,v)=>{
   await library('citations')
   let collection
   if(v.from==='CSL JSON'){
     const records=JSON.parse(v.records)
     check(Array.isArray(records)&&records.length<=500&&records.every(r=>typeof r?.type==='string'),'Use an array of CSL objects with a type field.')
     collection=new Cite(records)
   }else{
     check(v.from==='BibTeX'?/@\w+\s*[{(]/.test(v.records):/^TY\s+-/m.test(v.records),'Check the input format.')
     collection=new Cite(v.records.trim(),{forceType:v.from==='RIS'?'@ris/file':'@bibtex/text'})
   }
   check(collection.data.length&&collection.data.length<=500,'Enter 1–500 valid records.')
   const ext={'CSL JSON':'json',RIS:'ris',BibTeX:'bib'}[v.to]
   const result=ext==='json'?JSON.stringify(collection.data,(k,x)=>k==='_graph'?undefined:x,2):collection.format(ext==='bib'?'bibtex':'ris')
   ctx.text(result,'bibliography.'+ext)
   grid(ctx,[['Record','Title'],...collection.data.map((r,i)=>[i+1,r.title||'(untitled)'])])
   return collection.data.length+(collection.data.length===1?' record':' records')+' • '+v.to
 })
customTools.reference=()=>{
  const list=loadList('sources')
  content.innerHTML='<p>Save a reading list in this browser. Search across titles, tags and notes.</p><form class="stage" id="newSource">'+required('title','Title')+field('url','Link','','url')+field('tags','Tags')+area('notes','Notes','Quotes, page numbers or ideas',3,'')+'<button class="action primary">Save source</button></form><input type="search" placeholder="Filter sources…" aria-label="Filter sources"><output></output><div class="results"></div><div class="savedItems"></div>'
  const filter=$('#content input[type=search]'),form=$('#newSource'),box=$('.savedItems'),exports=$('.results')
  let url,editing
  dispose=()=>{if(url)URL.revokeObjectURL(url)}
  function draw(){
    const filtered=list.filter(r=>Object.values(r).join(' ').toLowerCase().includes(filter.value.toLowerCase()))
    $('output').textContent=filtered.length+' of '+list.length+' sources'
    exports.replaceChildren();box.replaceChildren()
    if(url)URL.revokeObjectURL(url)
    if(filtered.length){
      const a=create('a','↓ Export listed sources','action')
      a.download='reading-list.csv';a.href=url=URL.createObjectURL(blobOf(csvOut([['Title','URL','Tags','Notes'],...filtered.map(r=>[r.title,r.url,r.tags,r.notes])]),'text/csv'))
      exports.append(a)
    }
    for(const r of filtered){
      const article=create('article'),buttons=create('div',null,'row')
      const title=create(/^https?:\/\//i.test(r.url)?'a':'b',r.title)
      if(title.tagName==='A'){title.href=r.url;title.target='_blank';title.rel='noreferrer noopener'}
      buttons.append(actionButton('Edit',()=>{
        editing=r;for(const key of ['title','url','tags','notes'])form.elements.namedItem(key).value=r[key]
        form.querySelector('button').textContent='Update source';form.elements.namedItem('title').focus()
      }),actionButton('Remove',()=>{
        if(!confirm('Remove this source?'))return
        if(r===editing){form.reset();editing=null;form.querySelector('button').textContent='Save source'}
        window.stationCounts?.use('reference');list.splice(list.indexOf(r),1);save('sources',JSON.stringify(list));draw()
      }))
      article.append(title,create('small',r.tags),create('p',r.notes),buttons);box.append(article)
    }
  }
  form.onsubmit=e=>{
    e.preventDefault();const record=Object.fromEntries(new FormData(form))
    if(!record.title.trim()||record.url&&!/^https?:\/\//i.test(record.url)){$('output').textContent='Enter a title and use http or https for links.';return}
    if(editing)list[list.indexOf(editing)]=record
    else list.unshift(record)
    editing=null;form.querySelector('button').textContent='Save source'
    window.stationCounts?.use('reference');filter.value='';save('sources',JSON.stringify(list));form.reset();draw()
    if(read('sources')!==JSON.stringify(list))$('output').textContent='Local storage unavailable. Export the list before closing.'
  }
  filter.oninput=draw;draw()
}
tool('readability','Analyze reading level','English estimates using Flesch formulas and approximate syllable counts. Short passages and technical terms can skew the results.',prose,example,(ctx,v)=>{
 const chunks=sentences(v.draft),tokens=words(v.draft)
 check(tokens.length>=10,'Use at least ten words.')
 const syllables=tokens.reduce((n,w)=>n+Math.max(1,(w.replace(/(?:[^laeiouy]e|ed|es)$/,'').match(/[aeiouy]+/g)||[]).length),0)
 const a=tokens.length/chunks.length,b=syllables/tokens.length
 answer(ctx,'Reading ease',(206.835-1.015*a-84.6*b).toFixed(1),'Higher scores are easier to read. Estimated US grade level '+Math.max(0,.39*a+11.8*b-15.59).toFixed(1)+'.')
 grid(ctx,[['Words','Sentence'],...chunks.map(s=>[words(s).length,s]).sort((a,b)=>b[0]-a[0])],'sentences')
 return chunks.length+' sentences • '+a.toFixed(1)+' words per sentence'
})
tool('summary','Find key sentences','An extractive summary selects sentences with recurring terms. Check the context before quoting. English stop words are ignored.',prose+number('count','Sentences to keep',3,1,30),example,(ctx,v)=>{
 const parts=sentences(v.draft)
 check(parts.length>=2,'Enter at least two sentences.')
 const skip=new Set('and the you for with its their are was have had has but this that these those into can could then else about also from been such our their not which they she his her where how when who will would than what all were any there each more some through does'.split(' '))
 const freq=new Map()
 const ranks=parts.map((s,i)=>{
   const terms=[...new Set(words(s).filter(w=>w.length>2&&!skip.has(w)))]
   for(const t of terms)freq.set(t,(freq.get(t)||0)+1)
   return {s,i,terms}
 })
 for(const r of ranks)r.score=sumTerms(r.terms)/Math.sqrt(r.terms.length||1)
 function sumTerms(t){return t.reduce((n,x)=>n+Math.log(freq.get(x)),0)}
 const selected=ranks.sort((a,b)=>b.score-a.score).slice(0,+v.count).sort((a,b)=>a.i-b.i)
 ctx.text(selected.map(p=>p.s).join(' '),'key-sentences.txt')
 return 'Original sentences '+selected.map(p=>p.i+1).join(', ')+' of '+parts.length
})
tool('phrases','Find repeated phrases','Counts consecutive words within each sentence, ignoring case and punctuation. Overlapping phrases count separately.',prose+pair(number('length','Words in phrase',3,1,8),number('minimum','Minimum uses',2,2,5000)),{...example,length:2},(ctx,v)=>{
 const found=new Map(),n=+v.length
 sentences(v.draft).forEach((s,i)=>{
   const tokens=words(s)
   for(let j=0;j<=tokens.length-n;j++){
     const phrase=tokens.slice(j,j+n).join(' ')
     if(!found.has(phrase))found.set(phrase,[phrase,0,i+1])
     found.get(phrase)[1]++
   }
 })
 const list=[...found.values()].filter(r=>r[1]>=v.minimum).sort((a,b)=>b[1]-a[1])
 if(!list.length)return 'No matching repeats. Try a shorter phrase.'
 grid(ctx,[['Phrase','Count','First sentence'],...list],'repeated-phrases')
 return list.length+' repeated sequences'
})
tool('speech','Prepare rehearsal','Estimate speaking time and rehearse with a timed scrolling script. Nothing is recorded.',
 prose+number('speed','Words per minute',130,40,350),example,(ctx,v)=>{
 const total=Math.ceil(words(v.draft).length*60/v.speed)
 check(total>0,'Enter a script with words.')
 const display=create('div',v.draft,'reader'),clock=create('b'),row=create('div',null,'row')
 const label=n=>Math.floor(n/60)+':'+String(n%60).padStart(2,'0')
 let time=0,start=0,frame=0
 function stop(){cancelAnimationFrame(frame);frame=0;toggle.textContent=time>=total?'Replay':time?'Resume':'Start'}
 function refresh(){
   clock.textContent=label(Math.floor(time))+' / '+label(total)
   display.scrollTop=Math.max(0,display.scrollHeight-display.clientHeight)*time/total
 }
 function play(){
   if(!display.isConnected)return
   time=Math.min(total,(performance.now()-start)/1000);refresh()
   if(time>=total)stop();else frame=requestAnimationFrame(play)
 }
 const toggle=actionButton('Start',()=>{
   if(frame){stop();return}
   if(time>=total)time=0
   start=performance.now()-time*1000;toggle.textContent='Pause';play()
 })
 ctx.cleanup(stop)
 row.append(toggle,actionButton('Reset',()=>{time=0;stop();refresh()}))
 ctx.results.append(clock,display,row)
 refresh()
 ctx.result(v.draft,'speech.txt','text/plain')
 return words(v.draft).length+' words • '+label(total)+' estimated'
})
tool('cloze','Create recall cards','Use one statement per line and surround each answer with square brackets. Each answer creates its own card. Other answers remain visible.',
 required('title','Deck name')+area('notes','Marked notes','The capital of [France] is [Paris].',6),
 {title:'Geography',notes:'The capital of [France] is [Paris].\nThe [Nile] flows into the Mediterranean.'},(ctx,v)=>{
 const cards=[]
 for(const line of lines(v.notes)){
   const clean=line.replace(/[|\t]/g,' '),matches=[...clean.matchAll(/\[([^\[\]]+)\]/g)]
   check(matches.length&&matches.every(m=>m[1].trim())&&!/[\[\]]/.test(clean.replace(/\[([^\[\]]+)\]/g,'')),'Add a complete bracketed answer on every line.')
   check(cards.length+matches.length<=300&&line.length<=2000,'Limit each line to 2,000 characters and each deck to 300 cards.')
   for(const match of matches){
     const prompt=(clean.slice(0,match.index)+'_____ '+clean.slice(match.index+match[0].length)).replace(/[\[\]]/g,'').replace(/ +([,.!?])/g,'$1')
     cards.push([prompt,match[1].trim()])
   }
 }
 check(cards.length&&v.title.trim(),'Enter a deck name and marked statements.')
 ctx.results.append(actionButton('Save & open Study Center',()=>{
   const decks=loadList('decks')
   decks.unshift({name:v.title,cards,best:0})
   save('decks',JSON.stringify(decks))
   if(read('decks')!==JSON.stringify(decks)){ctx.status('Storage unavailable. Download the TSV instead.');return}
   launch('study')
 }))
 grid(ctx,[['Question','Answer'],...cards])
 ctx.result(cards.map(r=>r.join('\t')).join('\n'),'recall.tsv','text/tab-separated-values')
 return cards.length+' cards'
})
})()
