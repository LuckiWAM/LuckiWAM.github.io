'use strict'
let activeToolId='', category='All', lab=false
const savedList = key => {
  try { return JSON.parse(read(key)||'[]').filter(x=>typeof x==='string') } catch { return [] }
}
const favorites=new Set(savedList('stars'))
let recent=savedList('recent')
const groups=['Daily','Images','Daily','Business','Images','Daily']
const extras=[
 ['merge','Merge PDFs','Combine documents in your chosen order.','PDF','join combine'],
 ['compress','Image Compressor','Shrink a batch of photos with adjustable quality.','Images','jpg webp reduce'],
 ['invoice','Invoice Maker','Itemize a bill and export a polished PDF.','Business','receipt freelancer'],
 ['split','Split PDF','Save individual pages or custom ranges as a ZIP.','PDF','extract separate'],
 ['resize','Batch Resizer','Fit photos to pixel limits without stretching.','Images','dimensions downscale'],
 ['sheet','Excel ↔ CSV','Convert spreadsheets and export every sheet.','Data','xlsx workbook'],
 ['organize','PDF Organizer','Reorder, delete, duplicate and rotate pages.','PDF','sort remove'],
 ['crop','Image Cropper','Select an area and save a full-resolution crop.','Images','trim'],
 ['resume','Résumé Builder','Build a clean, printable résumé from your details.','Business','resume job cv'],
 ['photos','Images to PDF','Turn a stack of photos into one PDF.','PDF','jpeg jpg scan png'],
 ['mark','Watermark','Stamp text onto a whole batch of photos.','Images','copyright branding'],
 ['zipper','ZIP Creator','Bundle and compress files into one archive.','Files','pack folder'],
 ['render','PDF to Images','Export pages as crisp PNG or JPG images.','PDF','jpeg convert'],
 ['remove','Color Eraser','Remove a solid background by sampling its color.','Images','transparent cutout'],
 ['unpack','ZIP Extractor','Preview an archive and save selected files.','Files','unzip decompress'],
 ['shrink','PDF Compressor','Reduce scan sizes with adjustable resolution.','PDF','flatten optimize'],
 ['censor','Photo Redactor','Cover sensitive details with solid blocks.','Images','blackout redact hide'],
 ['rename','Bulk Renamer','Number, prefix and rename files in a batch.','Files','organize'],
 ['extract','PDF to Text','Extract selectable text from a page range.','PDF','copy txt'],
 ['favicon','Favicon Kit','Create app icons and a browser icon set.','Images','png ico logo'],
 ['docx','Word to Text','Extract paragraphs and tables from DOCX.','Files','word document txt'],
 ['compare','Text Compare','Highlight additions and deletions between drafts.','Business','diff changes'],
 ['trim','Audio Trimmer','Cut a clip and export an uncompressed WAV.','Media','mp3 cut sound'],
 ['barcode','Barcode Studio','Make printable product and inventory labels.','Data','ean upc code128'],
 ['markdown','Markdown Studio','Preview a draft and save HTML or print to PDF.','Business','md write'],
 ['join','Audio Joiner','Combine clips in order into one WAV file.','Media','merge sound'],
 ['json','JSON Studio','Validate, format and minify JSON files.','Data','beautify developer'],
 ['frames','Video Frames','Make a contact sheet or export still frames.','Media','thumbnail screenshot'],
 ['clean','CSV Cleaner','Trim fields, remove duplicates and sort rows.','Data','spreadsheet columns']
]
const additions=[
 ['ocr','Image to Text','Read printed English text from photos and screenshots.','Images','ocr extract recognition'],
 ['sign','Sign PDF','Draw your signature and place it on a PDF page.','PDF','autograph annotation'],
 ['scanner','Document Scanner','Straighten a photo of a page and clean up the scan.','Images','perspective deskew pdf'],
 ['paginate','Page Numbers','Add page numbers or custom footers to a PDF.','PDF','numbering stamp'],
 ['redact','PDF Redactor','Black out selected regions in a flattened PDF.','PDF','sensitive hide blackout'],
 ['collage','Collage Maker','Arrange photos in a custom grid with borders.','Images','layout montage contact sheet'],
 ['swatches','Palette Extractor','Turn a photo into color swatches and CSS variables.','Images','hex colors design'],
 ['mockup','Screenshot Studio','Frame a screenshot with a gradient and shadow.','Images','mockup social graphic'],
 ['decode','QR Reader','Read a QR code from a saved photo or screenshot.','Daily','scan decode'],
 ['chart','Chart Maker','Create bar or line charts from a table of values.','Data','csv graph plot'],
 ['lookup','CSV Lookup','Join two tables by matching a shared column.','Data','merge vlookup join'],
 ['records','CSV ↔ JSON','Convert a table to JSON records and back.','Data','spreadsheet array export'],
 ['contact','Contact Card','Make a scannable business card and vCard file.','Business','vcf phone address book'],
 ['captions','Subtitle Sync','Shift captions and convert SRT and WebVTT files.','Media','subtitle delay retime'],
 ['animate','GIF Maker','Turn photos into a looping animated GIF.','Media','frames animation']
]
const premium=[
 ['cutout','AI Background Remover','Isolate a subject and save a transparent PNG.','Images','ai remove background transparent'],
 ['convert','File Converter','Convert photos, documents, audio and data files.','Files','universal pdf jpg png wav webp'],
 ['recorder','Screen Recorder','Capture a tab, window or screen as a video.','Media','record screen capture'],
 ['pdfedit','PDF Editor','Add text, highlights, shapes and drawings.','PDF','edit annotate forms'],
 ['enlarge','Image Upscaler','Enlarge images with adjustable sharpening.','Images','upscale increase resolution'],
 ['send','Device Transfer','Send a file directly to another browser.','Files','share transfer temporary'],
 ['annotate','Screenshot Editor','Mark up a screenshot with arrows, blur and notes.','Images','edit blur highlight screenshot'],
 ['study','AI Flashcards & Study Center','Turn notes, PDFs and slides into cards and quizzes.','Daily','study learning quiz revision AI automatic flash cards generate deck recall pptx docx']
]
const fresh=new Set(newCatalog.map(row=>row[0]))
const rewards=[
 ['scrub','Photo Scrubber','Re-encode photos without the original metadata.','Classified','exif'],
 ['morse','Morse Terminal','Translate letters and digits to dots and dashes.','Classified','decode'],
 ['signal','Signal Printer','Draw a waveform poster from an audio clip.','Classified','wav visualization']
]
directory.forEach((d,i)=>d.push(groups[i]))
function register([key,title,description,group,tags]){
  directory.push([key,title,description,customTools[key]||(()=>studio(key)),tags,group])
}
extras.forEach(register)
additions.forEach(register)
premium.forEach(register)
campusCatalog.forEach(register)
extraCatalog.forEach(register)
newCatalog.forEach(register)
const featured=['calories','macros','handles','study','meals','deckslides','plot','merge','gpa','practice','cutout','jobfit','cite','ocr','sql','critical','convert','revision','pdfedit','clusters','summary','compress','recorder','annotate','enlarge','send','sign','invoice','animate','qr','image','scanner','sheet','chart','resume','timer','text','resize','color','wheel']
const rank=id=>featured.includes(id)?featured.indexOf(id):featured.length
function unlockLab(){
  if(lab)return
  lab=true
  save('lab','yes')
  rewards.forEach(register)
  drawDirectory()
}
function drawDirectory(){
  const categories=['All','New','Favorites','Recent','College','Writing','Math','PDF','Images','Business','Files','Data','Media','Daily','Web']
  if(lab)categories.push('Classified')
  $('#filters').replaceChildren()
  for(const name of categories){
    const tab=document.createElement('button')
    tab.textContent=name==='All'?'All '+directory.length:name==='New'?'New '+fresh.size:name==='Favorites'?'★ Favorites':name
    tab.dataset.tab=name
    tab.onclick=()=>{category=name;filterTools()}
    $('#filters').append(tab)
  }
  $('#tools').replaceChildren()
  for(const [key,name,desc] of directory){
    const shell=document.createElement('div')
    shell.className='tile'
    shell.innerHTML=`<button class="card" id="${key}"><img loading="lazy" src="assets/${key==="mark"?"watermark":key}.svg" alt=""><span><b>${name}</b><small>${desc}</small></span></button><button class="star" aria-label="Favorite ${name}"></button>`
    const card=shell.firstChild, star=shell.lastChild
    if(rank(key)<12)card.querySelector('img').loading='eager'
    if(fresh.has(key))card.append(create('span','NEW','newTag'))
    if(key==='study')card.append(create('span','✦ ON-DEVICE AI','newTag'))
    card.onclick=()=>launch(key)
    star.onclick=()=>{
      if(favorites.has(key))favorites.delete(key)
      else favorites.add(key)
      save('stars',JSON.stringify([...favorites]))
      filterTools()
    }
    $('#tools').append(shell)
  }
  filterTools()
}
function matches(text=query.value,filter=category){
  return discovery.search(text,filter).list
}
function filterTools(){
  if(query.value.trim().toLowerCase()==='echo'){
    query.value=''
    filterTools()
    receiver()
    return
  }
  const {list,approx}=discovery.search(query.value,category)
  const summary=$('#matchSummary')
  summary.hidden=!query.value.trim()
  const outside=category!=='All'&&!list.length&&query.value.trim()?matches(query.value,'All').length:0
  summary.querySelector('span').textContent=(approx?'Closest matches • ':'')+list.length+(list.length===1?' result':' results')+(category==='All'?'':' in '+category)
  const reset=summary.querySelector('button')
  reset.textContent=outside?'See all '+outside+' matches':'Clear search'
  reset.onclick=()=>{if(outside)category='All';else query.value='';filterTools();query.focus()}
  document.querySelectorAll('#filters button').forEach(el=>el.setAttribute('aria-pressed',el.dataset.tab===category))
  const orderByEntry=new Map(list.map((item,i)=>[item,i]))
  for(const item of directory){
    const card=document.getElementById(item[0]), star=card.nextElementSibling, order=orderByEntry.get(item)??-1
    card.parentNode.hidden=order<0
    card.parentNode.style.order=order
    const pinned=favorites.has(item[0])
    star.textContent=pinned?'★':'☆'
    star.title=pinned?'Remove favorite':'Add favorite'
    star.setAttribute('aria-pressed',pinned)
  }
  $('#empty').hidden=list.length>0
  $('#empty').firstChild.textContent=category==='Favorites'&&!favorites.size?'Star a tool to save it here. ':category==='Recent'&&!recent.length?'Open a tool to see it here. ':'No matching tools. '
  $('#shuffle').disabled=!list.length
}
function launch(key,continuing=false){
  const entry=directory.find(([id])=>id===key)
  if(!entry)return
  if(!continuing)currentFlow=null
  clearStudio()
  activeToolId=key
  recent=[key,...recent.filter(id=>id!==key)].slice(0,10)
  save('recent',JSON.stringify(recent))
  filterTools()
  if(location.hash!=='#'+key)history.replaceState(null,'','#'+key)
  show(entry[1],'')
  entry[3]()
  toolOpened(key)
  window.stationCounts?.open(key)
}
function exitTool(){
  window.stationCounts?.close()
  currentFlow=null
  if(activeToolId&&location.hash==='#'+activeToolId)history.replaceState(null,'',location.href.split('#')[0])
  activeToolId=''
  clearStudio()
}
function route(){
  const id=location.hash.slice(1)
  if(id===activeToolId)return
  if(dialog.open){clearStudio();dialog.close()}
  if(id)launch(id)
}
window.onhashchange=route
$('#share').onclick=()=>{
  const url=location.protocol==='file:'?'https://luckiwam.me/#'+activeToolId:location.href
  if(location.protocol==='file:')window.prompt('Link for the published site',url)
  else copy($('#share'),url)
}
query.oninput=filterTools
$('#empty button').textContent='Show all'
$('#empty button').onclick=()=>{category='All';query.value='';filterTools();query.focus()}
$('#shuffle').onclick=()=>{
  const pool=matches()
  if(pool.length)launch(pool[Math.floor(Math.random()*pool.length)][0])
}
function palette(){
  show('Quick launch','<input aria-label="Find a tool" placeholder="Search all tools…" autocomplete="off"><div class="palette"></div><small>↑ ↓ Select • Enter Open • Esc Close</small>')
  const input=$('#content input'),box=$('.palette')
  let selected=0,list=[]
  function paint(){
    box.replaceChildren()
    list=matches(input.value,'All').slice(0,7)
    for(const [i,[key,name,,, ,group]] of list.entries()){
      const btn=create('button',name)
      btn.append(create('small',group))
      btn.classList.toggle('selected',i===selected)
      btn.onclick=()=>launch(key)
      box.append(btn)
    }
    if(!list.length)box.textContent='No matching tools'
  }
  input.oninput=()=>{selected=0;paint()}
  input.onkeydown=e=>{
    if(!list.length)return
    if(e.key==='Enter'){e.preventDefault();launch(list[selected][0])}
    if(['ArrowUp','ArrowDown'].includes(e.key)){
      e.preventDefault()
      selected=(selected+(e.key==='ArrowUp'?-1:1)+list.length)%list.length
      paint()
    }
  }
  paint()
  input.focus()
}
document.addEventListener('keydown',e=>{
  if(dialog.open||e.altKey)return
  if(document.activeElement!==query&&document.activeElement.matches('input,textarea,select'))return
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){
    e.preventDefault();palette()
  }else if(e.key==='/'&&document.activeElement!==query){
    e.preventDefault();if(!$('#desk').hidden)deskMode(false);query.focus();query.select()
  }else if(e.key==='Enter'&&document.activeElement===query&&matches().length){
    e.preventDefault();launch(matches()[0][0])
  }
})
if(['relay','cut'].includes(story)||read('lab')==='yes')unlockLab()
else drawDirectory()
tick()
startStation()
window.stationCounts=window.initStationCounts?.()
route()
