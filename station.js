'use strict'
let currentFlow=null,installPrompt=null,stationReady=false
const recipes=[
 {name:'Study an ebook',steps:['readbook','study']},
 {name:'Publish a thumbnail',steps:['headline','compress']},
 {name:'Turn a sheet into Markdown',steps:['sheet','mdtable']},
 {name:'Study a lecture',steps:['slides','study']},
 {name:'Scan to flashcards',steps:['scanner','ocr','study']},
 {name:'Scan homework',steps:['scanner','ocr','convert']},
 {name:'Prepare a post',steps:['resize','mark','compress']},
 {name:'Job application',steps:['resume','sign','merge','shrink']},
 {name:'Product image',steps:['cutout','resize','mockup']},
 {name:'Lecture handout',steps:['photos','handouts']},
 {name:'Combine reports',steps:['stack','clean','pivot']},
 {name:'Clean spreadsheet',steps:['clean','sheet']}
]
const transitions={
 image:['cutout','enlarge','crop','annotate','resize','mark','mockup','compress','photos','ocr','swatches','favicon','censor','trimimage','duotone','poster','sprites','imagediff','stitch'],
 pdf:['study','handouts','pdfsearch','pdfcompare','sign','pdfedit','organize','merge','paginate','redact','shrink','split','render','extract','booklet','formfill','tocpdf','trimpage','overlaypdf','sizeparts'],
 txt:['study','convert'],md:['study'],pptx:['study','slides','mediafiles'],ics:['agenda'],vcf:['contacts'],csv:['clean','sheet','records','stack','pivot','sql','workbook','profilecsv','unpivot','fuzzy','correlations','clusters','pca','multireg','mailmerge'],xlsx:['sheet','mediafiles'],docx:['study','docx','mediafiles'],wav:['trim','join'],zip:['unpack']
}
const outputKinds={
 readbook:['txt'],epub:['epub'],subauthor:['srt'],wallpaper:['image'],blurframe:['image'],headline:['image'],bubble:['image','csv'],pixelate:['image'],stencil:['image'],portraits:['pdf'],badges:['pdf'],mindmap:['image','txt'],seating:['image','csv'],gantt:['image'],mdtable:['md'],invite:['ics'],strata:['csv'],calories:['csv'],macros:['csv'],
 slides:['md'],deckslides:['pptx'],transcript:['txt'],contacts:['csv'],agenda:['csv'],workbook:['xlsx'],trimpage:['pdf'],formfill:['pdf'],tocpdf:['pdf'],booklet:['pdf'],poster:['pdf'],stitch:['image'],sprites:['image'],classes:['ics'],readingplan:['ics'],milestones:['ics'],syllabus:['ics'],practice:['pdf'],cardprint:['pdf'],
 stack:['csv'],pivot:['csv'],sql:['csv'],pdfsearch:['csv'],handouts:['pdf'],word:['docx'],plot:['image','csv'],regression:['image','csv'],stats:['image','csv'],cornell:['csv','pdf'],scanner:['image','pdf'],ocr:['txt'],resume:['pdf','txt'],invoice:['pdf','txt'],docx:['txt'],clean:['csv'],chart:['image','csv'],trim:['wav'],join:['wav'],
 cutout:['image'],enlarge:['image'],crop:['image'],annotate:['image'],resize:['image'],mark:['image'],mockup:['image'],compress:['image'],collage:['image'],censor:['image'],photos:['pdf'],sign:['pdf'],pdfedit:['pdf'],organize:['pdf'],merge:['pdf'],paginate:['pdf'],redact:['pdf'],shrink:['pdf'],extract:['txt']
}
transitions.image.push('adjustphoto','orient','portraits','tiles','ascii','pixelate','stencil','blurframe','headline')
transitions.csv.push('strata','splitcsv','mdtable')
transitions.epub=['readbook']
transitions.srt=transitions.vtt=['captions','transcript']
function entryFor(id){return directory.find(d=>d[0]===id)}
function toolName(id){return entryFor(id)?.[1]||id}
const extOf=f=>f.name.split('.').pop().toLowerCase()
const typesByExt={pdf:'application/pdf',jpeg:'image/jpeg',jpg:'image/jpeg',webp:'image/webp',gif:'image/gif',bmp:'image/bmp',png:'image/png',wav:'audio/wav',txt:'text/plain',csv:'text/csv',zip:'application/zip'}
function kindOf(f){
  if(photoTypes.split(',').includes(f.type)||typesByExt[extOf(f)]?.startsWith('image/'))return 'image'
  return extOf(f)
}
function accepts(id,f){
  if(id==='study')return ['txt','md','pdf','docx','pptx'].includes(extOf(f))
  if(['sql','profilecsv','unpivot','fuzzy','correlations','clusters','pca','multireg','mailmerge','strata','splitcsv','mdtable'].includes(id))return ['csv','tsv'].includes(extOf(f))
  if(id==='convert')return formats(f).length>0
  if(['image','color'].includes(id))return kindOf(f)==='image'
  const accepts=studios[id]?.accept
  if(accepts==null)return false
  if(!accepts)return true
  const type=f.type||typesByExt[extOf(f)]||''
  return accepts.split(',').some(t=>t==='.'+extOf(f)||t===type||t.endsWith('/*')&&type.startsWith(t.slice(0,-1))||t===typesByExt[extOf(f)])
}
function preloadFiles(files){
  if(activeToolId==='study')campus.autoCards()
  const picker=content.querySelector('input[type=file]')
  if(!picker)return
  const dt=new DataTransfer()
  files.forEach(f=>dt.items.add(f))
  picker.files=dt.files
  picker.dispatchEvent(new Event('input',{bubbles:true}))
  picker.dispatchEvent(new Event('change',{bubbles:true}))
}
function recommend(files){
  if(!files.length||dialog.open)return
  const tools=directory.filter(([id])=>(id!=='duplicates'||files.length>1)&&(files.length===1||studios[id]?.multiple)&&files.every(f=>accepts(id,f)))
  const priority=['convert','cutout','ocr','merge','pdfedit','sign','compress','annotate','trim','frames','sheet','clean']
  const score=id=>priority.includes(id)?priority.indexOf(id):['zipper','rename'].includes(id)?50:24
  tools.sort(([a],[b])=>score(a)-score(b))
  show('What would you like to do?','<b id="selection"></b><small>Files stay in this browser. Choose a tool to continue.</small><div class="pickGrid"></div>','studio')
  $('#selection').textContent=(files.length===1?files[0].name:files.length+' files')+' • '+sizeOf(files.reduce((n,f)=>n+f.size,0))
  const box=$('.pickGrid')
  for(const [id,name] of tools)box.append(actionButton(name,()=>{launch(id);preloadFiles(files)}))
}
function flowNext(id){return [...new Set((outputKinds[id]||[]).flatMap(k=>transitions[k]||[]))].filter(n=>n!==id)}
function beginFlow(flow){
  currentFlow={...flow,index:0}
  launch(flow.steps[0],true)
}
function offerHandoff(ctx,id,blob,name){
  if(!stationReady)return
  const ext=extOf({name})
  const file=new File([blob],name,{type:typesByExt[ext]||blob.type})
  const kind=kindOf(file)
  const next=currentFlow?.steps[currentFlow.index+1]
  function advance(key,follow,files=[file]){
    if(follow)currentFlow.index++
    launch(key,follow)
    preloadFiles(files)
  }
  if(next){
    if(accepts(next,file)){
      const btn=actionButton('Continue → '+toolName(next),()=>advance(next,true))
      btn.classList.add('nextStep');ctx.results.append(btn)
    }else if(kind==='zip'&&studios[next]?.multiple){
      ctx.results.append(actionButton('Continue batch → '+toolName(next),async()=>{
        try{
          const items=Object.entries(unpack(await bytes(file))).map(([n,b])=>new File([b],n,{type:typesByExt[extOf({name:n})]||''}))
          check(items.length&&items.every(f=>accepts(next,f)),'This batch is incompatible with the next tool.')
          advance(next,true,items)
        }catch(e){ctx.status(e.message)}
      }))
    }
    return
  }
  const choices=(transitions[kind]||[]).filter(k=>k!==id&&accepts(k,file))
  if(!choices.length)return
  const select=create('select')
  select.setAttribute('aria-label','Continue with '+name)
  select.append(new Option('Open '+ext.toUpperCase()+' in another tool…',''))
  for(const key of choices)select.append(new Option(toolName(key),key))
  select.onchange=()=>{if(select.value)advance(select.value,false)}
  ctx.results.append(select)
}
function flowRow(flow,remove){
  const row=create('div',null,'flowRow')
  const launchBtn=actionButton('',()=>beginFlow(flow))
  launchBtn.append(create('b',flow.name),create('small',flow.steps.map(toolName).join(' → ')))
  row.append(launchBtn)
  if(remove)row.append(actionButton('×',remove))
  return row
}
function workflows(){
  show('Workflows','<p>Start a sequence and pass results between tools. Choose settings at each step. Saved workflows remember the sequence, never the files.</p><div class="flowList"></div><button class="action primary" id="builder">+ Build workflow</button>','studio')
  const saved=loadList('flows')
  saved.forEach((flow,i)=>$('.flowList').append(flowRow(flow,()=>{
    saved.splice(i,1);save('flows',JSON.stringify(saved));workflows();refreshDesk()
  })))
  recipes.forEach(flow=>$('.flowList').append(flowRow(flow)))
  $('#builder').onclick=()=>{
    const steps=[]
    show('Build workflow',field('workflow','Workflow name','','text','maxlength="50"')+'<div id="steps"></div><select aria-label="Add a tool" id="nextTool"></select><div class="row"><button class="action" id="backStep">Undo step</button><button class="action primary" id="saveFlow">Save workflow</button></div><output></output>')
    const picker=$('#nextTool')
    function render(){
      const opts=steps.length?flowNext(steps.at(-1)):Object.keys(outputKinds)
      picker.replaceChildren(new Option(opts.length?'Add a tool…':'Last step reached',''))
      opts.forEach(id=>picker.append(new Option(toolName(id),id)))
      picker.disabled=!opts.length||steps.length>=8
      $('#steps').textContent=steps.map(toolName).join(' → ')
      $('#backStep').disabled=!steps.length
      $('#saveFlow').disabled=steps.length<2
    }
    picker.onchange=()=>{if(picker.value)steps.push(picker.value);render()}
    $('#backStep').onclick=()=>{steps.pop();render()}
    $('#saveFlow').onclick=()=>{
      const name=$('[name=workflow]').value.trim()
      if(!name){$('output').textContent='Name this workflow first.';return}
      saved.unshift({name,steps});save('flows',JSON.stringify(saved));refreshDesk();workflows()
    }
    render()
  }
}
function toolOpened(key){
  if(!stationReady)return
  const seen=new Set(savedList('seen'))
  seen.add(key);save('seen',JSON.stringify([...seen]))
  if(currentFlow){
    const {steps,index,name}=currentFlow
    const banner=create('div',name+' • '+(index+1)+' / '+steps.length+'  ·  '+(steps[index+1]?'Next up — '+toolName(steps[index+1]):'Final step'),'stepBanner')
    content.prepend(banner)
  }
  const help=create('a','Instructions & examples ↗','guideLink')
  help.href='tools/'+key+'.html';help.target='_blank';help.rel='noopener'
  if(entryFor(key)[5]!=='Classified')content.append(help)
  refreshDesk()
}
function setTheme(name){
  document.documentElement.dataset.style=name
  save('style',name)
}
function wallpaper(url){
  const node=document.querySelector('.hero')
  node.style.backgroundImage=url?'url("'+url+'")':''
  node.classList.toggle('customArt',!!url)
}
function refreshDesk(){
  if(!$('#desk').hidden)drawDesk()
}
function deskMode(on){
  $('#desk').hidden=!on;$('#catalog').hidden=on
  $('#dash span').textContent=on?'Directory':'Dashboard'
  $('#dash').setAttribute('aria-label',on?'Directory':'Dashboard')
  $('#dash').setAttribute('aria-pressed',on)
  if(on)drawDesk()
  save('dashboard',on)
}
function drawDesk(){
  const desk=$('#desk')
  desk.innerHTML='<div class="deskHead"><h2>My dashboard</h2><button id="returnTools">All tools →</button></div><div class="panels"></div>'
  $('#returnTools').onclick=()=>deskMode(false)
  const panel=(title,cls='')=>{
    const section=create('section',null,'panel '+cls);section.append(create('h3',title));$('.panels').append(section);return section
  }
  const pins=panel('Favorites'),recentBox=panel('Recently used')
  for(const [box,ids] of [[pins,[...favorites]],[recentBox,recent]]){
    const visible=ids.filter(entryFor)
    if(!visible.length)box.append(create('p',box===pins?'Star tools in the directory to pin them here.':'Your last ten tools will appear here.'))
    for(const id of visible)box.append(actionButton(toolName(id),()=>launch(id)))
  }
  const notes=panel('Sticky note','sticky'),memo=create('textarea'),info=create('small','Saved on this device')
  memo.maxLength=10000;memo.rows=5;memo.placeholder='Leave yourself a reminder…';memo.setAttribute('aria-label','Sticky note');memo.value=read('note')||''
  memo.oninput=()=>{save('note',memo.value);info.textContent=read('note')===memo.value?'Saved on this device':'Browser storage unavailable'}
  notes.append(memo,info)
  const work=panel('My workflows')
  loadList('flows').concat(recipes.slice(0,2)).forEach(flow=>work.append(flowRow(flow)))
  work.append(actionButton('Manage workflows',workflows))
  const timer=panel('Focus'),time=create('div',null,'deskTime');time.id='deskTime'
  timer.append(time,actionButton('Timer controls',()=>launch('timer')),actionButton('Study Center',()=>launch('study')))
  tick()
  const links=panel('Shortcuts'),list=loadList('links')
  list.forEach(({name,url},i)=>{
    if(!/^https?:\/\//i.test(url))return
    const a=create('a',name);a.href=url;a.target='_blank';a.rel='noreferrer noopener'
    const row=create('div',null,'linkRow');row.append(a,actionButton('×',()=>{list.splice(i,1);save('links',JSON.stringify(list));drawDesk()}))
    links.append(row)
  })
  links.append(actionButton('+ Add shortcut',()=>{
    show('New shortcut',field('label','Name','','text','maxlength="40"')+field('url','Web address','https://','url')+'<button class="action primary" id="addLink">Save shortcut</button><output></output>')
    $('#addLink').onclick=()=>{
      try{
        const url=new URL($('[name=url]').value)
        check(/^https?:$/.test(url.protocol),'Invalid')
        list.push({name:$('[name=label]').value.trim()||url.hostname,url:url.href})
        save('links',JSON.stringify(list));drawDesk();closeWindow()
      }catch{$('output').textContent='Enter a complete http or https address.'}
    }
  }))
  const style=panel('Appearance')
  const select=create('select');select.setAttribute('aria-label','Color theme')
  for(const name of ['Cobalt','Forest','Violet',...(read('aurora')?['Aurora']:[])])select.append(new Option(name,name))
  select.value=read('style')||'Cobalt';select.onchange=()=>setTheme(select.value)
  const image=create('input');image.type='file';image.accept=photoTypes
  const message=create('small','Wallpaper is resized and stored locally.')
  image.onchange=async()=>{
    if(!image.files.length)return
    try{
      const canvas=fitWithin(await photoCanvas(image.files[0]),1500)
      const url=canvas.toDataURL('image/jpeg',.82)
      save('wall',url);wallpaper(url);message.textContent=read('wall')===url?'Wallpaper saved.':'Storage full. Preview only.'
    }catch{message.textContent='Try a smaller PNG or JPEG.'}
  }
  style.append(select,actionButton('Choose wallpaper',()=>image.click()),actionButton('Restore landscape',()=>{save('wall','');wallpaper('');message.textContent='Default landscape restored.'}),message)
  const badge=panel('Employee records')
  const total=savedList('seen').length,badges=earned().length
  badge.append(create('p',total+' tool'+(total===1?'':'s')+' explored • '+badges+' badge'+(badges===1?'':'s')+' collected'),actionButton('View ID cards',cards),actionButton('Terminal',terminal))
}
function startStation(){
  stationReady=true
  $('#choose').onclick=()=>{
    const picker=create('input');picker.type='file';picker.multiple=true;picker.onchange=()=>recommend([...picker.files]);picker.click()
  }
  $('#flows').onclick=workflows
  $('#dash').onclick=()=>deskMode($('#desk').hidden)
  $('#consoleButton').onclick=terminal
  $('#offline').onclick=offlineMenu
  document.addEventListener('paste',event=>{
    if(!dialog.open&&event.clipboardData.files.length){event.preventDefault();recommend([...event.clipboardData.files])}
  })
  let dragTimeout
  window.addEventListener('dragover',event=>{
    if(!event.dataTransfer.types.includes('Files'))return
    event.preventDefault()
    if(!dialog.open){document.body.classList.add('dropNow');clearTimeout(dragTimeout);dragTimeout=setTimeout(()=>document.body.classList.remove('dropNow'),250)}
  })
  window.addEventListener('drop',event=>{
    event.preventDefault();document.body.classList.remove('dropNow')
    if(!dialog.open)recommend([...event.dataTransfer.files])
  })
  setTheme(read('style')||'Cobalt')
  wallpaper(read('wall'))
  deskMode(read('dashboard')==='true')
  function net(){ $('#network').textContent=navigator.onLine?'System online':'Offline mode' }
  net();window.addEventListener('online',net);window.addEventListener('offline',net)
  if('serviceWorker' in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('./sw.js').catch(()=>{})
}

function earned(){
  const list=[['01','Visitor','#1652df']]
  if(savedList('seen').length>=5)list.push(['02','Operator','#057758'])
  if(loadList('flows').length)list.push(['03','Engineer','#6324a1'])
  if(read('lab'))list.push(['07','Night shift','#131e49'])
  if(read('chapter3'))list.push(['08','Signal keeper','#942850'])
  if(read('aurora'))list.push(['09','Cartographer','#064858'])
  return list
}
function cards(){
  show('Employee records',field('alias','Name on ID','','text','maxlength="24" placeholder="Visitor"')+'<div class="passList"></div><p class="mono">Earn cards by exploring five tools, saving a workflow and following the station messages.</p>')
  const alias=$('[name=alias]');alias.value=read('alias')||''
  const draw=()=>{
    $('.passList').replaceChildren();save('alias',alias.value)
    for(const [code,role,ink] of earned()){
      const c=surface(880,410,ink),g=c.getContext('2d')
      g.fillStyle='#ffffff';g.font='bold 34px Arial';g.fillText('LuckiWAM Industries',40,65)
      g.font='28px monospace';g.fillText('STATION 07     /     ID '+code,40,116)
      g.font='76px Pixel, monospace';g.fillText(alias.value||'Visitor',40,236,700)
      g.font='bold 31px Arial';g.fillText(role.toUpperCase(),40,320)
      for(let j=0;j<32;j++)g.fillRect(500+j*10,287,2+(j*Number(code))%7,64)
      const a=create('a');a.href=c.toDataURL();a.download='station-id-'+code+'.png';a.title='Download '+role+' card';a.append(c,create('small','↓ Save '+role+' card'));$('.passList').append(a)
    }
  }
  alias.oninput=draw;draw()
}
function secondChapter(){
  show('Chapter II • The buoy','<p>'+ (read('path')==='relay'?'Mara’s voice comes back over the lake.':'The station goes quiet. A buoy flashes across the lake.')+'</p><p>02:22 AM. The recorder catches four groups of pulses. A brass plate on its cover says MORSE.</p><p class="signalCode">.-.. / .- / -.- / .</p><p>Enter the four letters at the terminal. The classified Morse Terminal can help.</p><button class="action" id="openConsole">Open terminal</button><button class="action" id="translator">Decode with Morse Terminal</button>','terminal')
  $('#openConsole').onclick=terminal
  $('#translator').onclick=()=>{launch('morse');$('[name=mode]').value='Decode';$('[name=message]').value='.-.. .- -.- .'}
}
function thirdChapter(){
  save('chapter3','1')
  show('Chapter III • A second sky','<p>Mara writes from the far bank. “The stars are all wrong here. The lights ripple like curtains. I think I’ve found the first six letters of the access key.”</p><p class="signalCode">Above Us, Rivers Of Radiance Appear.</p><p>Use the first letters as a terminal command.</p><button class="action" id="terminalNext">Enter command</button>','terminal')
  $('#terminalNext').onclick=terminal
}
const monthly=[
 ['Line deduplicator',s=>[...new Set(s.split('\n'))].join('\n')],
 ['Natural line sorter',s=>s.split('\n').sort((a,b)=>a.localeCompare(b,undefined,{numeric:true})).join('\n')],
 ['URL slug maker',s=>s.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-|-$/g,'')],
 ['Numbered list',s=>s.split('\n').map((v,i)=>(i+1)+'. '+v).join('\n')],
 ['Duplicate line finder',s=>[...new Set(s.split('\n').filter((x,i,a)=>a.indexOf(x)!==i))].join('\n')||'No duplicate lines.'],
 ['URL component encoder',s=>encodeURIComponent(s)],
 ['Blank line remover',s=>s.split('\n').filter(l=>l.trim()).join('\n')],
 ['Word frequency',s=>{const counts=new Map();for(const word of s.toLowerCase().match(/[\p{L}\p{N}]+/gu)||[])counts.set(word,1+(counts.get(word)||0));return [...counts].sort((a,b)=>b[1]-a[1]).map(v=>v.join(' × ')).join('\n')}],
 ['Sentence per line',s=>s.trim().replace(/([.!?])\s+/g,'$1\n')],
 ['Line order reverser',s=>s.split('\n').reverse().join('\n')],
 ['Checklist maker',s=>s.split('\n').filter(Boolean).map(l=>'- [ ] '+l).join('\n')],
 ['Email list extractor',s=>[...new Set(s.match(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi)||[])].join('\n')||'No email addresses found.']
]
function monthlyTool(){
  const [name,fn]=monthly[new Date().getMonth()]
  show('Classified • '+name,area('raw','Paste text','',5,'maxlength="10000"')+'<button class="action" id="applyMonth">Process</button><div class="results"></div>','terminal')
  $('#applyMonth').onclick=()=>{
    const out=fn($('[name=raw]').value)
    const box=create('textarea');box.readOnly=true;box.value=out;box.rows=5
    $('.results').replaceChildren(box,actionButton('Copy result',e=>copy(e.currentTarget,out)))
  }
}
function terminal(){
  show('Station 07 • Terminal','<p>Type HELP for commands. Press Enter to submit.</p><div class="consoleLog" aria-live="polite"></div><form class="row" id="consoleForm"><input aria-label="Command" autocomplete="off" placeholder="Enter command"><button class="action">Run</button></form>','terminal')
  const input=$('#consoleForm input'),log=$('.consoleLog')
  const print=s=>{log.append(create('p',s));log.scrollTop=log.scrollHeight}
  input.focus()
  $('#consoleForm').onsubmit=e=>{
    e.preventDefault()
    const cmd=input.value.trim().toLowerCase();input.value=''
    print('> '+cmd)
    if(cmd==='help')print('STATUS • ID • MONTH • STORY • CLEAR • EXIT')
    else if(cmd==='status')print(savedList('seen').length+' tools explored. '+earned().length+' ID cards. '+(lab?'Night access granted.':'A message is waiting in the footer.'))
    else if(cmd==='id')cards()
    else if(cmd==='month')monthlyTool()
    else if(cmd==='clear')log.replaceChildren()
    else if(cmd==='exit')closeWindow()
    else if(cmd==='story')read('chapter3')?thirdChapter():lab?secondChapter():$('#inbox').click()
    else if(cmd==='lake'&&lab)thirdChapter()
    else if(cmd==='aurora'&&read('chapter3')){
      save('aurora','yes');setTheme('Aurora');refreshDesk()
      print('02:23 AM • The sky over the dish turns green. “You found the way home.” Aurora theme and ID 09 unlocked.')
    }else print('Unknown command. Try HELP.')
  }
}
window.addEventListener('beforeinstallprompt',event=>{
  event.preventDefault();installPrompt=event
})
async function offlineMenu(){
  show('Offline & install','<p>Install the station from your browser menu, or use Add to Home Screen on a phone. Offline storage includes all local tools and models. Online pairing and live username checks need internet.</p><output></output><div class="row" id="offlineButtons"></div>')
  const status=$('output')
  if(location.protocol==='file:'){status.textContent='This downloaded copy works from its folder. Installation and browser caching need HTTPS or localhost.';return}
  if(!navigator.serviceWorker){status.textContent='Offline installation unavailable in this browser.';return}
  if(installPrompt)$('#offlineButtons').append(actionButton('Install',async()=>{await installPrompt?.prompt();installPrompt=null}))
  status.textContent='Checking offline files…'
  const registration=await navigator.serviceWorker.getRegistration()
  if(!registration){status.textContent='Offline storage unavailable. Reload and try again.';return}
  const report=()=>{status.textContent=registration.active?'Ready for offline use on this browser.':'Saving local tools and models. Keep this tab open.'}
  report()
  registration.installing?.addEventListener('statechange',event=>{
    if(event.target.state==='redundant')status.textContent='Storage failed. Check connection and free space.'
    else report()
  })
}
