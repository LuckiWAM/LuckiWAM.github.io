'use strict'
const studios={}, loads={}
let dispose=()=>{}
function clearStudio(){dispose();dispose=()=>{}}
function library(name){
  if(!loads[name]) loads[name]=new Promise((resolve,reject)=>{
    const s=document.createElement('script')
    s.src='assets/lib/'+name+'.js'
    s.onload=resolve
    s.onerror=()=>{delete loads[name];reject(Error('Library unavailable. Reload the page and try again.'))}
    document.head.append(s)
  })
  return loads[name]
}
function check(ok,msg){if(!ok)throw Error(msg)}
const bytes=async file=>new Uint8Array(await file.arrayBuffer())
const stem=file=>file.name.replace(/\.[^.]+$/,'')
const sizeOf=n=>n<1024?n+' B':n<1048576?(n/1024).toFixed(1)+' KB':(n/1048576).toFixed(2)+' MB'
function unique(data,name){
  name=name.replace(/[\\/:*?"<>|]/g,'_')
  if(!(name in data))return name
  let i=2
  while(i+'-'+name in data)i++
  return i+'-'+name
}
const blobOf=(data,type)=>data instanceof Blob?data:new Blob([data],{type})
const pack=files=>new Promise((resolve,reject)=>zip.zip(files,{level:5},(err,out)=>err?reject(err):resolve(out)))
function create(tag,text,cls){
  const el=document.createElement(tag)
  if(text!=null)el.textContent=text
  if(cls)el.className=cls
  return el
}
const field=(name,label,value='',type='text',attrs='')=>`<label>${label}<input name="${name}" type="${type}" value="${value}" ${attrs}></label>`
const number=(name,label,value,min=1,max=10000,step=1)=>field(name,label,value,'number',`required min="${min}" max="${max}" step="${step}"`)
const area=(name,label,hint='',rows=4,attrs='required')=>`<label>${label}<textarea name="${name}" rows="${rows}" placeholder="${hint}" ${attrs}></textarea></label>`
const select=(name,label,values)=>`<label>${label}<select name="${name}">${values.map(v=>'<option>'+v+'</option>').join('')}</select></label>`
const pair=(...inputs)=>'<div class="pair">'+inputs.join('')+'</div>'
const photoTypes='image/jpeg,image/png,image/webp,image/bmp,image/gif'
function allowFileDrop(file){
  const area=file.closest('label')
  area.classList.add('upload')
  area.append(create('small',file.accept.includes('image/')?'Drop files here or paste a screenshot.':'You can also drop files here.'))
  function use(files){
    const status=$('#content output')
    if(!file.isConnected||file.disabled||file.closest('[inert]')||!files.length)return
    if(!file.multiple&&files.length>1){status.textContent='Choose one file at a time.';return}
    const types=file.accept.toLowerCase().split(',').filter(Boolean)
    const valid=f=>types.some(t=>t.startsWith('.')?f.name.toLowerCase().endsWith(t):
      t.endsWith('/*')?f.type.startsWith(t.slice(0,-1)):f.type===t||t===pdfType&&/\.pdf$/i.test(f.name))
    if(types.length&&files.some(f=>!valid(f))){status.textContent='This tool accepts '+file.accept.replaceAll(',',', ')+'.';return}
    const dt=new DataTransfer()
    files.forEach(f=>dt.items.add(f))
    const target=file.multiple&&$('.queue input[type=file]')||file
    target.files=dt.files
    target.dispatchEvent(new Event('input',{bubbles:true}))
    target.dispatchEvent(new Event('change',{bubbles:true}))
  }
  area.ondragover=e=>{e.preventDefault();area.classList.add('dropping')}
  area.ondragleave=()=>area.classList.remove('dropping')
  area.ondrop=e=>{e.preventDefault();area.classList.remove('dropping');use([...e.dataTransfer.files])}
  dialog.onpaste=e=>{
    if(file.isConnected&&file.accept.includes('image/')&&e.clipboardData.files.length){
      e.preventDefault();use([...e.clipboardData.files])
    }
  }
}
function studio(id){
  const config=studios[id]
  dialog.className='studio'
  content.innerHTML=`<form id="editor"><p class="hint"></p>
    ${config.accept!=null?`<label class="upload">${config.multiple?'Choose files':'Choose a file'}<input type="file" accept="${config.accept}" ${config.multiple?'multiple':''} required></label><div class="queue"></div>`:''}
    ${config.fields||''}
    <div class="stage"></div>
    <button class="action primary run">${config.action||'Create'}</button>
    <output role="status"></output>
    <div class="results"></div></form>`
  const form=$('#editor'), file=form.querySelector('[type=file]'), queue=$('.queue'), results=$('.results'), stage=$('.stage')
  if(file)allowFileDrop(file)
  $('.hint').textContent=config.hint||directory.find(e=>e[0]===id)[2]
  const urls=[], disposals=[], resultUrls=[],exports=[]
  const ctx={form,stage,files:[],results,control:key=>form.elements.namedItem(key),
    values:()=>Object.fromEntries(new FormData(form)),cleanup:fn=>disposals.push(fn),
    url:blob=>{const url=URL.createObjectURL(blob);urls.push(url);return url},
    status:text=>{check(form.isConnected,'Closed');form.querySelector('output').textContent=text},
    result:(data,name,type='application/octet-stream')=>{
      if(!form.isConnected)return
      const blob=blobOf(data,type)
      const a=create('a','↓ '+name+' · '+sizeOf(blob.size),'action primary')
      a.download=name;a.href=URL.createObjectURL(blob);resultUrls.push(a.href);results.append(a)
      exports.push({blob,name})
      offerHandoff(ctx,id,blob,name)
    },
    text:(value,name)=>{
      const txt=create('textarea');txt.value=value;txt.rows=6;txt.readOnly=true;txt.setAttribute('aria-label','Result')
      const button=create('button','Copy text','action');button.type='button';button.onclick=()=>copy(button,value)
      results.append(txt,button);ctx.result(value,name,'text/plain;charset=utf-8')
    },
    batch:async entries=>{
      const names=Object.keys(entries)
      check(names.length,'Nothing to export.')
      if(names.length===1)ctx.result(entries[names[0]],names[0])
      else ctx.result(await pack(entries),id+'.zip','application/zip')
    }
  }
  function reset(){
    exports.length=0
    ctx.forwarded=false
    resultUrls.splice(0).forEach(url=>URL.revokeObjectURL(url))
    results.replaceChildren()
    if(!form.isConnected)return
    ctx.status('')
  }
  form.addEventListener('input',event=>{if(!results.contains(event.target)&&!event.target.hasAttribute('data-keep-results'))reset()})
  function fail(e){
    if(form.isConnected){results.replaceChildren();ctx.status((e.message||String(e)).slice(0,240))}
  }
  function redraw(){
    queue.replaceChildren()
    if(!config.multiple)return
    ctx.showHeaders?.()
    if(ctx.files.length){
      const bar=create('div',null,'fileBar')
      const count=ctx.files.length
      bar.append(create('small',count+(count===1?' file':' files')+' • '+sizeOf(ctx.files.reduce((n,f)=>n+f.size,0))))
      if(count>1){
        bar.append(actionButton('Sort A–Z',()=>{ctx.files.sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true}));redraw();reset()}))
        bar.append(actionButton('Reverse',()=>{ctx.files.reverse();redraw();reset()}))
      }
      queue.append(bar)
    }
    ctx.files.forEach((f,i)=>{
      const line=create('div',null,'fileRow'), name=create('span',(i+1)+'. '+f.name);name.title=f.name+' • '+sizeOf(f.size)
      if(config.accept===photoTypes&&ctx.files.length<=50){
        const thumb=create('img')
        thumb.src=URL.createObjectURL(f);thumb.alt=''
        thumb.onload=thumb.onerror=()=>URL.revokeObjectURL(thumb.src)
        line.append(thumb)
      }
      line.append(name)
      config.fileRow?.(ctx,f,line,i)
      for(const offset of [-1,1,0]){
        const btn=create('button',offset===0?'×':offset<0?'↑':'↓')
        btn.type='button';btn.disabled=!ctx.files[i+offset]
        btn.setAttribute('aria-label',offset===0?'Remove '+f.name:'Move '+f.name+(offset<0?' up':' down'))
        btn.onclick=()=>{
          if(offset)ctx.files.splice(i+offset,0,...ctx.files.splice(i,1))
          else ctx.files.splice(i,1)
          if(!ctx.files.length)file.value=''
          redraw();reset()
        }
        line.append(btn)
      }
      queue.append(line)
    })
    if(ctx.files.length){
      const more=create('input')
      more.type='file';more.multiple=true;more.accept=config.accept;more.hidden=true
      more.onchange=()=>{ctx.files.push(...more.files);redraw();reset()}
      queue.append(more,actionButton('+ Add files',()=>more.click()))
    }
  }
  if(file)file.onchange=async()=>{
    ctx.files=[...file.files]
    redraw();reset()
    if(config.load&&ctx.files.length){
      form.querySelector('.run').disabled=file.disabled=true
      try{await config.load(ctx,ctx.files[0])}catch(e){file.value='';ctx.files=[];fail(e)}
      finally{form.querySelector('.run').disabled=file.disabled=false}
    }
  }
  form.onsubmit=async e=>{
    e.preventDefault()
    reset()
    const v=ctx.values()
    form.inert=true
    try{
      ctx.status('Working…')
      if(config.accept!=null)check(ctx.files.length,'Choose a file first.')
      const status=await config.run(ctx,v)
      if(form.isConnected)window.stationCounts?.use(id==='autodeck'?'study':id)
      if(exports.length>1&&exports.length<=100&&exports.reduce((n,f)=>n+f.blob.size,0)<80e6){
        const items=exports.slice()
        const all=actionButton('Download all '+items.length+' files as ZIP',async()=>{
          all.disabled=true
          try{
            const files={}
            for(const {blob,name} of items)files[unique(files,name)]=await bytes(blob)
            const data=await pack(files)
            if(!all.isConnected)return
            const link=create('a')
            link.href=ctx.url(blobOf(data,'application/zip'));link.download=id+'-results.zip';link.click()
          }catch(e){if(all.isConnected)ctx.status('Unable to bundle results. Download the individual files.')}
          finally{all.disabled=false}
        })
        all.classList.add('allResults');results.prepend(all)
      }
      ctx.status(status||'Ready')
    }catch(err){fail(err)}
    finally{
      form.inert=false
      if(form.isConnected){
        const status=form.querySelector('output')
        const top=status.getBoundingClientRect().top-dialog.getBoundingClientRect().top
        dialog.scrollTop+=top-85
      }
    }
  }
  dispose=()=>{[...urls,...resultUrls].forEach(url=>URL.revokeObjectURL(url));disposals.forEach(fn=>fn())}
  config.init?.(ctx)
  return ctx
}
function surface(w,h,background){
  check(w>0&&h>0&&w*h<=32000000&&Math.max(w,h)<=16384,'Choose a smaller image or scale (up to 32 megapixels).')
  const c=create('canvas')
  c.width=w;c.height=h
  if(background){const g=c.getContext('2d');g.fillStyle=background;g.fillRect(0,0,w,h)}
  return c
}
const encode=(canvas,format='png',quality=.9)=>new Promise((resolve,reject)=>canvas.toBlob(blob=>blob&&blob.type==='image/'+format?resolve(blob):reject(Error('Cannot encode this image. Try a smaller size or another format.')),'image/'+format,quality))
