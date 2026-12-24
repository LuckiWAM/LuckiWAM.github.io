'use strict'
customTools.study=()=>{
  dialog.className='studio'
  let decks=loadList('decks'),sessionKeys=null
  const keyHandler=e=>{
    if(!dialog.open||e.ctrlKey||e.altKey||e.metaKey||e.repeat||!sessionKeys)return
    if(e.target.matches('input,textarea,select'))return
    sessionKeys(e)
  }
  document.addEventListener('keydown',keyHandler)
  dispose=()=>document.removeEventListener('keydown',keyHandler)
  function commit(list){
    const json=JSON.stringify(list);save('decks',json)
    if(read('decks')!==json)return false
    window.stationCounts?.use('study');decks=list
    return true
  }
  function download(d){
    const a=create('a')
    window.stationCounts?.use('study');const text=d.cards.map(row=>row.map(x=>x.replace(/[\t\r\n]+/g,' ')).join('\t')).join('\n')
    a.href=URL.createObjectURL(blobOf(text,'text/tab-separated-values;charset=utf-8'))
    a.download=(d.name.replace(/[\\/:*?"<>|]/g,'_').slice(0,65)||'deck')+'.tsv';a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),30000)
  }
  function menu(){
    sessionKeys=null;dialog.scrollTop=0
    content.innerHTML='<div class="learnHero"><small>✦ ON-DEVICE AI</small><strong>Turn notes into flashcards</strong><p>Paste notes or import a PDF, Word file or slide deck. Check the source, edit the cards and start studying.</p><button class="action" id="generateDeck">Generate AI flashcards →</button></div><div class="row deckMenu"><b>Your decks</b><button class="action" id="importDeck">Import TSV</button><button class="action" id="newDeck">Create manually</button><input type="file" hidden accept=".tsv,.txt" id="deckFile"></div><output role="status"></output><div id="decks"></div>'
    $('#generateDeck').onclick=campus.autoCards
    const picker=$('#deckFile')
    $('#importDeck').onclick=()=>picker.click()
    picker.onchange=async()=>{
      const f=picker.files[0];if(!f)return
      try{
        check(f.size<=2e6,'Choose a deck under 2 MB.')
        const text=(await f.text()).replace(/^\ufeff/,'')
        if(!picker.isConnected)return
        edit(-1,{name:stem(f),raw:text})
      }catch(e){if(picker.isConnected)$('output').textContent=e.message}
      finally{picker.value=''}
    }
    if(decks.length>=4){
      const search=create('input')
      search.type='search';search.placeholder='Search decks and cards…';search.setAttribute('aria-label','Search decks and cards')
      search.oninput=()=>{
        const term=search.value.trim().toLowerCase()
        const blocks=[...$('#decks').children]
        blocks.forEach((block,i)=>block.hidden=![decks[i].name,...decks[i].cards.flat()].some(x=>x.toLowerCase().includes(term)))
        $('output').textContent=term?blocks.filter(b=>!b.hidden).length+' matching decks':''
      }
      $('#decks').before(search)
    }
    if(!decks.length)$('#decks').append(create('small','No decks yet. Saved cards and scores stay in this browser.'))
    decks.forEach((d,i)=>{
      const block=create('div',null,'studyDeck'),heading=create('div',null,'deckHeading')
      const name=create('b',d.name)
      heading.append(name,actionButton('Edit',()=>edit(i)))
      const info=d.cards.length+(d.cards.length===1?' card':' cards')+' • Best quiz '+(d.best||0)+'%'+(d.last!=null?' • Last '+d.last+'%':'')
      block.append(heading,create('small',info))
      const row=create('div',null,'row')
      for(const [title,mode] of [['Review','review'],['Quiz','quiz'],['Multiple choice','choice']]){
        if(mode==='choice'&&new Set(d.cards.map(r=>norm(r[1]))).size<2)continue
        const btn=actionButton(title,()=>play(i,mode))
        if(mode==='review')btn.classList.add('primary')
        row.append(btn)
      }
      block.append(row);$('#decks').append(block)
      const tools=create('div',null,'row deckTools')
      for(const [title,id] of [['Practice exam','practice'],['Print cards','cardprint'],['Spaced review','spaced']]){
        tools.append(actionButton(title,()=>{launch(id);const select=$('#editor select[name=deck]');select.value=i;select.onchange()}))
      }
      tools.append(actionButton('Export TSV',()=>download(d)))
      block.append(tools)
    })
    $('#newDeck').onclick=()=>edit(-1)
  }
  function edit(i,imported){
    const d=decks[i];dialog.scrollTop=0
    content.innerHTML=field('deckName','Deck name','','text','maxlength="70"')+area('cards','One question | answer per line','Capital of Italy | Rome\n5 × 9 | 45',8)+'<small>Tabs also work. Editing card content resets saved scores for this deck.</small><output role="status"></output><div class="row" id="deckButtons"></div>'
    const name=$('[name=deckName]'),body=$('[name=cards]'),status=$('output')
    name.value=d?.name||imported?.name||'';body.value=d?d.cards.map(p=>p.join(' | ')).join('\n'):imported?.raw||''
    const parse=()=>{
      const raw=campus.lines(body.value),cards=[]
      check(name.value.trim()&&raw.length,'Add a deck name and at least one card.')
      for(const [j,s] of raw.entries()){
        const row=s.split(/[|\t]/).map(t=>t.trim())
        check(row.length===2&&row.every(Boolean),'Check card '+(j+1)+'. Use one question and answer separated by | or a tab.')
        cards.push(row)
      }
      return {name:name.value.trim(),cards}
    }
    $('#deckButtons').append(actionButton('Back',menu),actionButton('Save deck',()=>{
      try{
        const record=parse(),updated=decks.slice()
        if(d&&JSON.stringify(record.cards)===JSON.stringify(d.cards))updated[i]={...d,name:record.name}
        else if(i>=0)updated[i]={...record,best:0}
        else updated.unshift({...record,best:0})
        check(commit(updated),'Could not save locally. Export a copy of the deck first.')
        menu()
      }catch(e){status.textContent=e.message}
    }),actionButton('Export TSV',()=>{try{download(parse())}catch(e){status.textContent=e.message}}))
    if(d)$('#deckButtons').append(actionButton('Delete',()=>{
      if(!confirm('Delete this deck?'))return
      if(commit(decks.filter((_,n)=>n!==i)))menu()
      else status.textContent='Storage unavailable. The deck was not deleted.'
    }))
  }
  const norm=s=>s.normalize('NFKC').toLowerCase().trim().replace(/[’‘]/g,"'").replace(/[\u2010-\u2014]/g,'-').replace(/\s+/g,' ').replace(/[.!?]$/,'')
  const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
  function play(index,mode,subset){
    window.stationCounts?.use('study');const d=decks[index],cards=shuffle([...(subset||d.cards)]),wrong=[]
    const options=new Map(d.cards.map(([,a])=>[norm(a),a]))
    let i=0
    function next(){
      sessionKeys=null;dialog.scrollTop=0
      content.replaceChildren(create('b',d.name))
      if(i===cards.length){
        const score=Math.round((i-wrong.length)*100/i)
        content.append(create('div',score+'%','screen'),create('p',(i-wrong.length)+' of '+i+' correct'))
        if(mode!=='review'&&!subset){
          const updated=decks.slice()
          updated[index]={...d,best:Math.max(score,d.best||0),last:score}
          if(!commit(updated))content.append(create('p','Storage unavailable. This score was not saved.'))
        }
        if(wrong.length){
          const revisit=create('details'),list=create('ol')
          revisit.append(create('summary','Review '+wrong.length+' missed '+(wrong.length===1?'card':'cards')))
          wrong.forEach(([question,answer])=>{const li=create('li');li.append(create('b',question),create('p',answer));list.append(li)})
          revisit.append(list)
          content.append(revisit,actionButton('Practice missed cards',()=>play(index,mode,wrong)))
        }
        content.append(actionButton('Restart full deck',()=>play(index,mode)),actionButton('All decks',menu));return
      }
      const [question,answer]=cards[i]
      const meter=create('progress');meter.value=i;meter.max=cards.length;meter.setAttribute('aria-label','Cards completed')
      const heading=create('div',null,'deckHeading');heading.append(create('small','Card '+(i+1)+' of '+cards.length),create('small',(i-wrong.length)+' correct'))
      content.append(heading,meter,create('div',question,'flashcard'))
      const actions=create('div',null,'row'),hint=create('small'),status=create('div',null,'studyFeedback')
      status.setAttribute('role','status')
      let locked=false
      function grade(correct){if(!correct)wrong.push(cards[i]);i++;next()}
      const onKey=handlers=>{sessionKeys=e=>{if(Object.hasOwn(handlers,e.key)){e.preventDefault();handlers[e.key]()}}}
      const reveal=correct=>{
        if(locked)return
        locked=true;status.classList.add(correct?'rightAnswer':'wrongAnswer')
        status.append(create('b',correct?'Correct':'Answer'),create('p',answer))
        const proceed=actionButton('Next',()=>grade(correct))
        proceed.classList.add('primary')
        actions.replaceChildren(proceed)
        if(!correct&&mode==='quiz')actions.append(actionButton('Accept my wording',()=>grade(true)))
        hint.textContent='Press Enter for the next card.'
        proceed.focus({preventScroll:true})
        onKey({Enter:()=>{if(document.activeElement===proceed||!actions.contains(document.activeElement))grade(correct);else document.activeElement.click()}})
      }
      if(mode==='review'){
        const flip=actionButton('Reveal answer',()=>{
          status.append(create('p',answer,'flashcard'))
          actions.replaceChildren(actionButton('Again',()=>grade(false)),actionButton('Knew it',()=>grade(true)))
          hint.textContent='1 · Again     2 · Knew it'
          onKey({'1':()=>grade(false),'2':()=>grade(true)})
        })
        actions.append(flip);hint.textContent='Press Space to reveal.'
        onKey({' ':()=>flip.click()})
      }else if(mode==='choice'){
        const choices=shuffle([...options.values()].filter(a=>norm(a)!==norm(answer))).slice(0,3)
        choices.push(answer);shuffle(choices)
        const keys={}
        actions.classList.add('studyOptions')
        choices.forEach((a,j)=>{
          const button=actionButton((j+1)+'. '+a,()=>reveal(a===answer))
          keys[j+1]=()=>button.click();actions.append(button)
        })
        hint.textContent='Choose a number from 1 to '+choices.length+'.'
        onKey(keys)
      }else{
        const input=create('input');input.placeholder='Type your answer';input.setAttribute('aria-label','Your answer')
        const submit=actionButton('Check answer',()=>{
          if(!input.value.trim()){input.focus();return}
          input.disabled=true;reveal(norm(input.value)===norm(answer))
        })
        input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();e.stopPropagation();submit.click()}}
        content.append(input);actions.append(submit,actionButton('Show answer',()=>{input.disabled=true;reveal(false)}))
        input.focus()
      }
      content.append(status,actions,hint,actionButton('Leave session',menu))
      if(mode!=='quiz')actions.firstElementChild.focus({preventScroll:true})
    }
    next()
  }
  menu()
}
