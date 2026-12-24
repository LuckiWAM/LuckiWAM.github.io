'use strict'
;(()=>{
const services=[
 ['GitHub',n=>'https://github.com/'+n,n=>'https://api.github.com/users/'+n,(d,n)=>d.login?.toLowerCase()===n],
 ['Bluesky',n=>'https://bsky.app/profile/'+n+'.bsky.social',n=>'https://public.api.bsky.app/xrpc/app.bsky.actor.getProfile?actor='+n+'.bsky.social',(d,n)=>d.handle?.toLowerCase()===n+'.bsky.social'],
 ['Chess.com',n=>'https://www.chess.com/member/'+n,n=>'https://api.chess.com/pub/player/'+n,(d,n)=>d.username?.toLowerCase()===n],
 ['GitLab',n=>'https://gitlab.com/'+n,n=>'https://gitlab.com/api/v4/users?username='+n,(d,n)=>Array.isArray(d)&&d.some(x=>x.username?.toLowerCase()===n)],
 ['DEV',n=>'https://dev.to/'+n,n=>'https://dev.to/api/users/by_username?url='+n,(d,n)=>d.username?.toLowerCase()===n],
 ['Instagram',n=>'https://www.instagram.com/'+n+'/'],['TikTok',n=>'https://www.tiktok.com/@'+n],
 ['YouTube',n=>'https://www.youtube.com/@'+n],['X',n=>'https://x.com/'+n],['Twitch',n=>'https://www.twitch.tv/'+n],
 ['Roblox',n=>'https://www.roblox.com/search/users?keyword='+n],['Reddit',n=>'https://www.reddit.com/user/'+n+'/'],
 ['Pinterest',n=>'https://www.pinterest.com/'+n+'/'],['Steam',n=>'https://steamcommunity.com/id/'+n],
 ['SoundCloud',n=>'https://soundcloud.com/'+n],['Facebook',n=>'https://www.facebook.com/'+n]
]
customTools.handles=()=>{
 dialog.className='studio'
 content.innerHTML='<form id="handleForm"><p>Check a name before choosing a handle. Public matches mean a name is in use. An app can reserve names even when no profile appears.</p>'+field('handle','Username','','text','required maxlength="64" autocomplete="off" autocapitalize="none" placeholder="@yourname"')+'<fieldset><legend>Live profile checks</legend><div class="serviceChecks"></div></fieldset><small>Check sends only the entered handle to selected services using public APIs. Bluesky checks .bsky.social. Other platforms open only when you choose their links.</small><div class="row"><button class="action primary">Check username</button><button type="button" class="action" id="localOnly">Links only</button></div><output role="status"></output></form><div class="handleList"></div>'
 const form=$('#handleForm'),input=form.elements.handle,status=form.querySelector('output'),list=$('.handleList'),toggles=new Map()
 for(const [name,,api] of services)if(api){
  const label=create('label',name),toggle=create('input');toggle.type='checkbox';toggle.checked=true
  label.prepend(toggle);toggles.set(name,toggle);$('.serviceChecks').append(label)
 }
 let current=null
 function reset(){current?.abort();current=null;list.replaceChildren();status.textContent=''}
 dispose=reset;form.oninput=reset
 async function run(online){
  reset()
  const name=input.value.trim().replace(/^@/,'').toLowerCase()
  if(!/^(?=.*[a-z0-9])[a-z0-9_.-]{1,63}$/.test(name)){status.textContent='Enter one handle with letters, numbers, periods, hyphens or underscores.';return}
  const ctrl=current=new AbortController(),rows=[],tasks=[]
  let found=0,missing=0,failed=0
  for(const [platform,url,api,match] of services){
   const link=url(encodeURIComponent(name)),row=create('article'),result=create('small','Manual check'),btn=create('a',platform==='Roblox'?'Search ↗':'Open ↗')
   btn.href=link;btn.target='_blank';btn.rel='noopener noreferrer'
   const info=create('div');info.append(create('b',platform),result);row.append(info,btn);list.append(row)
   rows.push([platform,link,result])
   if(!online||!api||!toggles.get(platform)?.checked)continue
   if(platform==='Bluesky'&&!/^[a-z0-9](?:[a-z0-9-]{0,48}[a-z0-9])?$/.test(name)){result.textContent='Check handle format';continue}
   result.textContent='Checking…'
   tasks.push((async()=>{
    const timeout=new AbortController(),timer=setTimeout(()=>timeout.abort(),7500)
    ctrl.signal.addEventListener('abort',()=>timeout.abort(),{once:true})
    try{
     const res=await fetch(api(name),{signal:timeout.signal,credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer'})
     const data=await res.json().catch(()=>null)
     if(res.ok&&data&&match(data,name)){
      result.textContent='Taken · public match';row.classList.add('taken');found++
     }else if((res.status===404&&data&&platform!=='Bluesky')||(res.ok&&platform==='GitLab'&&Array.isArray(data)&&!data.length)||(platform==='Bluesky'&&data?.error==='ProfileNotFound')){
      result.textContent='No public match · verify';missing++
     }else{failed++;result.textContent=res.status===429?'Rate limited · verify manually':'Unconfirmed · open to check'}
    }catch{failed++;result.textContent='No response · open to check'}
    finally{clearTimeout(timer)}
   })())
  }
  status.textContent=tasks.length?'Looking for @'+name+'…':'Profile links for @'+name
  await Promise.all(tasks)
  if(current!==ctrl||!form.isConnected)return
  if(tasks.length)status.textContent='@'+name+' • '+found+' taken • '+missing+' without public matches • '+failed+' unconfirmed'
  window.stationCounts?.use('handles');const download=create('a','Save results CSV','action')
  const data=csvOut([['Username','Platform','Link','Status'],...rows.map(([p,url,r])=>[name,p,url,r.textContent])])
  download.href=URL.createObjectURL(blobOf(data,'text/csv'));download.download='username-check.csv'
  ctrl.signal.addEventListener('abort',()=>URL.revokeObjectURL(download.href),{once:true})
  list.append(download)
 }
 form.onsubmit=e=>{e.preventDefault();run(true)}
 $('#localOnly').onclick=()=>run(false)
 input.focus()
}
})()
