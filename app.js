'use strict'
const $ = selector => document.querySelector(['textarea','select','output','canvas','video','input[type=file]'].includes(selector)?'#content '+selector:selector)
const dialog = $('dialog'), content = $('#content'), query = $('#query')
const read = key => {
  try { return localStorage.getItem('lw.' + key) } catch { return null }
}
function save(key, value) {
  try { localStorage.setItem('lw.' + key, value) } catch {}
}
const directory = [
  ['qr', 'QR Generator', 'Turn text or links into scannable QR codes.', qrTool, 'url barcode png'],
  ['image', 'Image Converter', 'Convert images between PNG, JPG and WebP.', imageTool, 'jpeg file'],
  ['timer', 'Focus Timer', 'Stay on track with a simple Pomodoro timer.', timerTool, 'clock break productivity'],
  ['text', 'Text Tools', 'Count words, change case and clean up text.', textTool, 'characters uppercase lowercase'],
  ['color', 'Color Picker', 'Pick colors from images and copy HEX or RGB.', colorTool, 'eyedropper palette'],
  ['wheel', 'Decision Wheel', 'Add your options and spin to make a choice.', wheelTool, 'random picker choose']
]
function dark(on) {
  document.documentElement.classList.toggle('dark', on)
  $('#theme use').setAttribute('href', on ? '#sun' : '#moon')
  $('#theme').setAttribute('aria-pressed',on)
  save('dark',on)
}
dark(read('dark') === 'true')
$('#theme').onclick = () => dark(!document.documentElement.classList.contains('dark'))
const views = document.querySelectorAll('.switch button')
function layout(list) {
  $('#tools').classList.toggle('list',list)
  views.forEach((button,i) => button.setAttribute('aria-pressed', Boolean(i) === list))
  save('list',list)
}
views.forEach((button,i) => button.onclick = () => layout(Boolean(i)))
layout(read('list') === 'true')

function show(name, html, style=''){
  dialog.onpaste=null
  $('#share').hidden=!activeToolId; dialog.className = style
  $('#title').textContent = name
  content.innerHTML = html
  if(!dialog.open) dialog.showModal()
  dialog.scrollTop = 0
  $('#close').focus({preventScroll:true})
}
function closeWindow(){
  exitTool()
  dialog.close()
}
$('#close').onclick = closeWindow
dialog.oncancel = event => {event.preventDefault();closeWindow()}
dialog.onclose = () => { if(!dialog.open){content.replaceChildren(); exitTool()} }
dialog.onclick = e => {
  if(e.target !== dialog) return
  const r=dialog.getBoundingClientRect()
  if(e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) closeWindow()
}
$('#about').onclick = () => show('About this station', `
  <img width="56" src="assets/mark.svg" alt="">
  <p>LuckiWAM Industries runs 201 free tools from a very remote hilltop. Files are processed in your browser. Device Transfer connects online only when you choose to pair. It sends a file only after you confirm. Username Checker contacts selected public services when you run a live check.</p>
  <p>Press <strong>/</strong> to search, <strong>Ctrl or ⌘ + K</strong> for quick launch and <strong>Esc</strong> to close a window. Favorites, recent tools, layout, theme, timer and story progress are stored on this device when available.</p>
  <p class="mono">Station memo • If an envelope appears below the directory, please ignore it.</p>`)
function download(canvas,name,mime='image/png',quality){
  canvas.toBlob(blob => {
    if(!blob || blob.type !== mime){ $('output').textContent='This browser cannot export that format.'; return }
    const link=document.createElement('a')
    link.href=URL.createObjectURL(blob)
    link.download=name
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href),30000)
  },mime,quality)
}
function copy(button,value){
  navigator.clipboard?.writeText(value).then(() => {
    const before = button.textContent
    button.textContent='Copied!'
    button.disabled=true
    setTimeout(() => { button.textContent=before; button.disabled=false },1200)
  }).catch(() => manualCopy(value))
  if(!navigator.clipboard) manualCopy(value)
}
function manualCopy(value){ window.prompt('Select and copy the result',value) }

function qrTool(){
  content.innerHTML=`<label>Link or text<textarea rows="2" placeholder="https://luckiwam.me" maxlength="1000"></textarea></label>
  <canvas style="width:226px" aria-label="QR code"></canvas><output></output>
  <button class="primary action" disabled>Download PNG</button>`
  const input=$('textarea'), canvas=$('canvas'), button=$('#content button')
  input.oninput = () => {
    const text=input.value
    button.disabled=true
    canvas.hidden=true
    $('output').textContent='Enter something to generate a code.'
    if(!text.trim()) return
    try{
      qrcode.stringToBytes=qrcode.stringToBytesFuncs['UTF-8']
      const qr=qrcode(0,'M')
      qr.addData(text)
      qr.make()
      const n=qr.getModuleCount(), scale=Math.ceil(800/(n+8))
      canvas.height=canvas.width=(n+8)*scale
      const ctx=canvas.getContext('2d')
      ctx.fillStyle='white'
      ctx.fillRect(0,0,canvas.width,canvas.height)
      ctx.fillStyle='black'
      for(let y=0;y<n;y++) for(let x=0;x<n;x++)
        if(qr.isDark(y,x)) ctx.fillRect((x+4)*scale,(y+4)*scale,scale,scale)
      canvas.hidden=false
      $('output').textContent=canvas.width+' × '+canvas.height+' px'
      button.disabled=false
      window.stationCounts?.use('qr')
    }catch{ $('output').textContent='Try a shorter message.' }
  }
  input.oninput()
  input.focus()
  button.onclick=()=>download(canvas,'luckiwam-qr.png')
}

const upload = '<label>Open an image<input type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/bmp"></label><canvas hidden></canvas>'
function loadImage(ready){
  const file=$('input[type=file]'), canvas=$('canvas'), status=$('output')
  allowFileDrop(file)
  let attempt=0
  file.onchange = async () => {
    const img=file.files[0]
    if(!img) return
    const id=++attempt
    ready(null)
    canvas.hidden=true
    status.textContent='Opening…'
    let bitmap
    try{
      bitmap=await createImageBitmap(img)
      if(id!==attempt || !file.isConnected) return
      if(bitmap.width*bitmap.height>32000000 || Math.max(bitmap.width,bitmap.height)>16384) throw Error()
      canvas.width=bitmap.width
      canvas.height=bitmap.height
      canvas.getContext('2d').drawImage(bitmap,0,0)
      canvas.hidden=false
      status.textContent=bitmap.width+' × '+bitmap.height+' px'
      ready(img)
    }catch{ if(id===attempt) status.textContent='Try a valid image under 32 megapixels.' }
    finally{bitmap?.close()}
  }
}
function imageTool(){
  content.innerHTML=upload+`<output>Animated images export as a single frame.</output>
    <label>Export as<select><option value="png">PNG</option><option value="jpeg">JPG • white background</option><option value="webp">WebP</option></select></label>
    <button class="action primary" disabled>Convert &amp; download</button>`
  const button=$('#content button'), source=$('canvas')
  let filename
  loadImage(file=>{button.disabled=!file; filename=file?.name.replace(/\.[^.]+$/,'')})
  button.onclick=()=>{
    const format=$('select').value
    let target=source
    if(format==='jpeg'){
      target=document.createElement('canvas')
      target.width=source.width
      target.height=source.height
      const ctx=target.getContext('2d')
      ctx.fillStyle='white'
      ctx.fillRect(0,0,target.width,target.height)
      ctx.drawImage(source,0,0)
    }
    window.stationCounts?.use('image');download(target,filename+'.'+(format==='jpeg'?'jpg':format),'image/'+format,.93)
  }
}
function colorTool(){
  content.innerHTML=upload+`<output>Tap a pixel or select a color below.</output>
    <input type="color" aria-label="Choose color" id="swatch" value="#1758ed">
    <div class="row"><button class="action" title="Copy HEX"></button><button class="action" title="Copy RGB"></button></div><small class="center">Select a value to copy it.</small>`
  const canvas=$('canvas'), swatch=$('#swatch')
  canvas.id='sample'
  function refresh(){
    const hex=swatch.value.toUpperCase()
    const rgb=hex.slice(1).match(/../g).map(x=>parseInt(x,16))
    content.querySelectorAll('button').forEach((button,i)=>{
      const value=i?'rgb('+rgb.join(', ')+')':hex
      const fresh=button.cloneNode()
      button.replaceWith(fresh)
      fresh.disabled=false
      fresh.textContent=value
      fresh.onclick=()=>copy(fresh,value)
    })
  }
  swatch.oninput=()=>{window.stationCounts?.use('color');refresh()}
  refresh()
  loadImage(file=>{if(file) $('output').textContent='Tap the image to sample a pixel.'})
  canvas.onclick=e=>{
    const r=canvas.getBoundingClientRect()
    const x=Math.floor((e.clientX-r.left)*canvas.width/r.width)
    const y=Math.floor((e.clientY-r.top)*canvas.height/r.height)
    const data=canvas.getContext('2d').getImageData(x,y,1,1).data
    window.stationCounts?.use('color');swatch.value='#'+Array.from(data.slice(0,3),n=>n.toString(16).padStart(2,'0')).join('')
    $('output').textContent='Opacity '+Math.round(data[3]*100/255)+'%'
    refresh()
  }
}
function textTool(){
  content.innerHTML=`<label>Your text<textarea rows="6" placeholder="Paste or type here…"></textarea></label>
    <output></output><div class="row"><button class="action">UPPERCASE</button><button class="action">lowercase</button><button class="action">Clean spaces</button></div>
    <div class="row"><button class="action" disabled>Undo</button><button class="primary action">Copy text</button></div>`
  const box=$('textarea'), [upper,lower,clean,undo,copyText]=content.querySelectorAll('button')
  let previous
  function count(){
    const words=box.value.match(/\S+/g)?.length||0
    $('output').textContent=words+' word'+(words===1?'':'s')+' • '+[...box.value].length+' characters'
  }
  function change(text){
    previous=box.value
    box.value=text
    undo.disabled=false
    count()
  }
  upper.onclick=()=>change(box.value.toUpperCase())
  lower.onclick=()=>change(box.value.toLowerCase())
  clean.onclick=()=>change(box.value.trim().replace(/[^\S\n]+/g,' ').replace(/ *\n */g,'\n'))
  undo.onclick=()=>{box.value=previous;undo.disabled=true;count()}
  copyText.onclick=()=>copy(copyText,box.value)
  box.oninput=()=>{if(box.value.trim())window.stationCounts?.use('text');undo.disabled=true;count()}
  count()
  box.focus()
}

let duration=Number(read('minutes'))||25
let remaining=Number(read('seconds')??duration*60)
let deadline=Number(read('deadline'))
const originalTitle=document.title
function storeTimer(){
  save('minutes',duration)
  save('seconds',remaining)
  save('deadline',deadline)
  tick()
}
function tick(){
  const now=new Date()
  $('#time').textContent=now.toLocaleTimeString('en-US',{hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:true})
  if(deadline){
    remaining=Math.max(0,Math.ceil((deadline-Date.now())/1000))
    if(!remaining){deadline=0;save('deadline',0);save('seconds',0)}
  }
  const label=[Math.floor(remaining/60),remaining%60].map(n=>String(n).padStart(2,'0')).join(':')
  const active=deadline||remaining!==duration*60
  const status=remaining?(deadline?'Focus':'Paused'):'Time’s up!'
  if($('#deskTime'))$('#deskTime').textContent=label+(deadline?' • Running':'')
  document.title=active?label+' • '+status:originalTitle
  if(!$('#timer'))return
  $('#timer').classList.toggle('running',Boolean(active))
  $('#timer small').textContent=active?status+' • '+label:directory[2][2]
  if($('#digits')){
    $('#digits').textContent=remaining?label:'Done!'
    $('#start').textContent=deadline?'Pause':remaining===duration*60?'Start':remaining?'Resume':'Restart'
  }
}
tick()
setInterval(tick,500)
function timerTool(){
  content.innerHTML=`<div class="screen" id="digits"></div>
    <label>Session length<select>${[5,10,15,20,25,30,45,60].map(n=>'<option value="'+n+'">'+n+' minutes</option>').join('')}</select></label>
    <div class="row"><button class="action primary" id="start"></button><button class="action" id="reset">Reset</button></div>
    <small>Keep this tab open. The silent countdown continues when you close this window.</small>`
  $('select').value=duration
  $('select').onchange=$('#reset').onclick=()=>{
    duration=Number($('select').value)
    deadline=0
    remaining=duration*60
    storeTimer()
  }
  $('#start').onclick=()=>{
    if(!remaining)remaining=duration*60
    deadline=deadline?0:Date.now()+remaining*1000
    if(deadline)window.stationCounts?.use('timer')
    storeTimer()
  }
  tick()
}
function wheelTool(){
  content.innerHTML=`<div><div class="pointer"></div><canvas width="600" height="600" id="spinDisc"></canvas></div>
  <output>Enter 2–12 choices, one per line.</output>
  <textarea aria-label="Options, one per line" rows="4" maxlength="600">Pizza\nTacos\nSushi\nBurgers</textarea>
  <button class="primary action">Spin the wheel</button>`
  const canvas=$('canvas'), ctx=canvas.getContext('2d'), box=$('textarea'), button=$('#content button'), result=$('output')
  const colors=['#1758ed','#ef4f59','#7738b9','#02826f','#b74d0b','#324469']
  let choices, angle=0
  function draw(){
    choices=box.value.split('\n').map(s=>s.trim()).filter(Boolean)
    button.disabled=choices.length<2||choices.length>12
    result.textContent='Enter 2–12 choices, one per line.'
    canvas.hidden=button.disabled
    if(button.disabled)return
    const arc=2*Math.PI/choices.length
    ctx.save()
    ctx.translate(300,300)
    ctx.rotate(-Math.PI/2-arc/2)
    ctx.strokeStyle='#162449'
    ctx.lineWidth=6
    ctx.font='bold 34px Arial'
    ctx.textAlign='center'
    choices.forEach((choice,i)=>{
      ctx.beginPath()
      ctx.moveTo(0,0)
      ctx.arc(0,0,294,0,arc)
      ctx.closePath()
      ctx.fillStyle=colors[i%6]
      ctx.fill()
      ctx.stroke()
      ctx.rotate(arc/2)
      ctx.fillStyle='white'
      ctx.fillText(choice.length>14?choice.slice(0,13)+'…':choice,169,11,205)
      ctx.rotate(arc/2)
    })
    ctx.beginPath()
    ctx.arc(0,0,28,0,2*Math.PI)
    ctx.fill()
    ctx.stroke()
    ctx.restore()
  }
  box.oninput=draw
  draw()
  button.onclick=()=>{
    const winner=Math.floor(Math.random()*choices.length)
    window.stationCounts?.use('wheel');box.disabled=button.disabled=true
    angle=Math.ceil(angle/360)*360+1800-winner*360/choices.length
    canvas.style.transform='rotate('+angle+'deg)'
    result.textContent='Spinning…'
    setTimeout(()=>{
      result.textContent='Selected • '+choices[winner]
      box.disabled=button.disabled=false
    },matchMedia('(prefers-reduced-motion: reduce)').matches?0:2520)
  }
}

// Station 07 • the lost transmission
let story=read('story')||'new'
function progress(stage){
  story=stage
  save('story',stage)
  $('#inbox span').textContent=stage==='new'?'1 unread message':stage==='read'?'Station mail':stage==='tuning'?'Resume signal':'Signal archive'
  $('#inbox i').hidden=stage!=='new'
  document.body.classList.toggle('echo',stage==='relay')
}
progress(story)
$('#expand').onclick=()=>{
  show('Station 07 • Observation deck',`
    <img src="assets/station.png" class="preview" alt="A white satellite dish overlooking a lake in a forested valley.">
    <div class="row"><span class="mono">RECEIVER 07 &nbsp; / &nbsp; 107.3 MHz</span>
    <a class="action primary" download="station-07.png" href="assets/station.png">Save wallpaper</a></div>`,'wide')
}
$('#inbox').onclick=()=>{
  if(story==='read'||story==='new') mail()
  else receiver()
}
function mail(){
  progress('read')
  show('Incoming • Unknown sender',`
    <p>“You weren’t supposed to scroll this far.”</p>
    <p>That’s what they told me to write. I’m Mara, the night operator. Three minutes ago, the receiver printed tomorrow’s shift log. My name was missing.</p>
    <p>There’s a backup channel. Close this message and type <strong>ECHO</strong> into the tool search. The frequency is printed under the full station panorama.</p>
    <p>— M. &nbsp; 02:17 AM</p>`,'terminal')
}
function receiver(){
  if(story==='relay'||story==='cut'){ending(story);return}
  progress('tuning')
  show('Maintenance • Receiver 07',`
    <p>Find the frequency under the station panorama. Use the corner icon on the landscape to open it.</p>
    <label class="center"><span class="signal"></span><input aria-label="Frequency in tenths of a megahertz" type="range" min="880" max="1080" step="1" value="1000"></label>
    <div class="row"><button class="action" id="minus">− 0.1</button><button class="action" id="plus">+ 0.1</button></div>
    <output></output>
    <button id="listen" class="action" disabled>Decode transmission</button>`,'terminal')
  const dial=$('#content input')
  function tune(){
    const n=Number(dial.value)
    $('.signal').textContent=(n/10).toFixed(1)+' MHz'
    $('#listen').disabled=n!==1073
    $('output').textContent=n===1073?'▂▄▆█  SIGNAL LOCKED':Math.abs(n-1073)<6?'▂▄▆_  CARRIER DETECTED':'▂___  STATIC'
  }
  dial.oninput=tune
  $('#minus').onclick=()=>{dial.stepDown();tune()}
  $('#plus').onclick=()=>{dial.stepUp();tune()}
  tune()
  $('#listen').onclick=()=> {
    show('Recovered log • 02:20 AM',`
      <p>OPERATOR: MARA VALE<br>DATE: TOMORROW</p>
      <p>“Mara, if you’re reading this, that’s my name too. They copied your whole shift into the transmitter. I wake up every night at 02:17. I get three minutes.”</p>
      <p>“Send me out past the lake. Or switch me off before it starts again.”</p>
      <button class="action" id="relay">Relay the signal</button><button class="action" id="cut">Cut the power</button>`,'terminal')
    $('#relay').onclick=()=>ending('relay')
    $('#cut').onclick=()=>ending('cut')
  }
}
function ending(choice){
  progress(choice); unlockLab()
  save('path',choice)
  const sent=choice==='relay'
  show(sent?'Archive 01 • Across the lake':'Archive 02 • Quiet hours',`
    <p>${sent?'The sky shifts color. Across the lake, every radio lights up at once. A new line appears in the log.':'The receiver winds down. At 02:21 the printer wakes up, four minutes later than it ever has before.'}</p>
    <p>${sent?'“It’s 02:21. I’ve never seen this minute before. Thank you.”':'“Night shift complete. Operator Mara Vale clocked out.”'}</p>
    <p>Three classified tools unlocked in the directory.</p><p>END • ${sent?'1':'2'} / 2</p>
    <button class="action" id="moreStory">Chapter II • The buoy</button>
    <button class="action" id="replay">Replay from first message</button>`,'terminal')
  $('#moreStory').onclick=secondChapter
  $('#replay').onclick=mail
}
