'use strict'
// Only these two actions and the fixed home load are sent. No input or URL is read.
window.initStationCounts=()=>{
 const origin='https://luckiwam.me'
 const endpoint='https://luckiwam-station-stats.netlify.app/event'
 const ids=new Set(directory.filter(row=>row[5]!=='Classified').map(row=>row[0]))
 let current='',used=false
 const blocked=()=>navigator.globalPrivacyControl===true||navigator.doNotTrack==='1'||window.doNotTrack==='1'
 const allowed=()=>location.origin===origin&&navigator.onLine!==false&&!blocked()&&read('noCounts')!=='1'
 function send(code){
  try{
   if(!allowed())return
   fetch(endpoint,{method:'POST',mode:'no-cors',credentials:'omit',referrerPolicy:'origin',
     cache:'no-store',keepalive:true,body:code}).catch(()=>{})
  }catch{}
 }
 const privacy=$('#usagePrivacy')
 if(privacy)privacy.onclick=()=>{
  show('Usage & privacy','<p>We count directory loads, tool opens and the first use of each tool per opening. Repeated visits can count again.</p><p>Our analytics sends only a fixed event code and a tool ID to Netlify. We don’t send uploads, names, field values, searches, results or page paths. We don’t assign visitor IDs. Like any web host, Netlify receives standard connection details such as your IP address.</p><p>The totals help us decide which tools to improve. You can turn counting off in this browser. We also honor Global Privacy Control and Do Not Track.</p><button id="toggleCounts" class="action"></button><output aria-live="polite"></output>')
  const b=$('#toggleCounts'),status=$('output')
  function update(){
   const locked=blocked()||location.origin!==origin,off=locked||read('noCounts')==='1'
   b.hidden=locked
   b.textContent=off?'Allow anonymous counts':'Turn off anonymous counts'
   status.textContent=locked?'Counting is disabled here.':off?'Counting is off in this browser.':'Counting is on in this browser.'
  }
  b.onclick=()=>{
   const choice=read('noCounts')==='1'?'0':'1'
   save('noCounts',choice);update()
   if(read('noCounts')!==choice)status.textContent='Could not save the setting. Check your browser storage permissions.'
  }
  update()
 }
 function pageLoad(){if(document.visibilityState!=='visible')return;document.removeEventListener('visibilitychange',pageLoad);send('home')}
 document.addEventListener('visibilitychange',pageLoad);pageLoad()
 return {
  open(id){current=ids.has(id)?id:'';used=false;if(current)send('open:'+current)},
  close(){current='';used=false},
  use(id){
   if(!current||used||current!==id)return
   used=true;send('use:'+current)
  }
 }
}
