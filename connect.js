'use strict'
customTools.recorder=()=>{
  dialog.className='studio'
  content.innerHTML='<p>Choose a screen, window or tab using the browser picker. This recorder captures video only. Stop to preview and save it locally. Closing discards the recording.</p><video muted playsinline hidden></video><output>Ready</output><div class="row"><button class="action primary" id="capture">Choose screen</button><button class="action" id="hold" disabled>Pause</button><button class="action" id="finish" disabled>Stop</button></div><div class="results"></div>'
  const start=$('#capture'),hold=$('#hold'),stop=$('#finish'),status=$('output'),player=$('video'),result=$('.results')
  let recorder,stream,url,timer,started,elapsed=0
  const end=()=>{clearInterval(timer);stream?.getTracks().forEach(t=>t.stop())}
  const release=()=>{if(url)URL.revokeObjectURL(url)}
  dispose=()=>{if(recorder?.state==='recording'||recorder?.state==='paused')recorder.stop();end();release()}
  if(!navigator.mediaDevices?.getDisplayMedia||!window.MediaRecorder){
    start.disabled=true;status.textContent='Open the HTTPS site in a desktop browser with screen capture support.';return
  }
  stop.onclick=()=>{if(recorder&&recorder.state!=='inactive')recorder.stop();end()}
  hold.onclick=()=>{
    if(recorder.state==='recording'){recorder.pause();elapsed+=Date.now()-started;hold.textContent='Resume'}
    else{recorder.resume();started=Date.now();hold.textContent='Pause'}
  }
  start.onclick=async()=>{
    start.disabled=true
    try{
      stream=await navigator.mediaDevices.getDisplayMedia({video:{frameRate:{ideal:30}},audio:false})
      if(!start.isConnected){end();return}
      const parts=[]
      const mimeType=['video/webm;codecs=vp8','video/webm;codecs=vp9','video/mp4'].find(type=>MediaRecorder.isTypeSupported(type))
      recorder=new MediaRecorder(stream,mimeType?{mimeType}:undefined)
      elapsed=0;started=Date.now()
      let total=0
      recorder.ondataavailable=e=>{
        if(e.data.size){parts.push(e.data);total+=e.data.size}
        if(total>=300e6&&recorder.state!=='inactive')stop.onclick()
      }
      recorder.onstop=()=>{
        end()
        if(!start.isConnected)return
        start.disabled=false;hold.disabled=stop.disabled=true
        if(!parts.length){status.textContent='No frames captured. Try a longer recording.';return}
        const type=parts[0].type||recorder.mimeType
        const blob=new Blob(parts,{type})
        release();url=URL.createObjectURL(blob)
        player.srcObject=null;player.controls=true;player.src=url;player.hidden=false
        const link=create('a','↓ Save video • '+sizeOf(blob.size),'action primary')
        link.href=url;link.download='recording-'+Date.now()+(type.includes('mp4')?'.mp4':'.webm')
        result.replaceChildren(link);status.textContent=total>=300e6?'Stopped at the 300 MB limit':'Recording ready'
      }
      stream.getVideoTracks()[0].onended=stop.onclick
      recorder.start(1000);window.stationCounts?.use('recorder')
      player.hidden=true;player.pause();result.replaceChildren()
      hold.disabled=stop.disabled=false;hold.textContent='Pause'
      const update=()=>{status.textContent=(recorder.state==='paused'?'Paused':'Recording')+' • '+Math.floor((elapsed+(recorder.state==='recording'?Date.now()-started:0))/1000)+'s • '+sizeOf(total)+' / 300 MB'}
      timer=setInterval(update,300);update()
    }catch(err){end();start.disabled=false;status.textContent=err.name==='NotAllowedError'?'Screen selection canceled or blocked.':'Unable to record in this browser. '+err.message}
  }
}
// Only begin network pairing after a visitor chooses a role.
customTools.send=()=>{
  dialog.className='studio'
  content.innerHTML='<p>Transfer one file up to 100 MB. Keep both tabs open. Pair online through PeerJS or use manual pairing on the same network.</p><small>Online pairing contacts the public PeerJS signaling and STUN services. Peers can see connection information including IP addresses. Files travel directly over WebRTC. Pair only with someone you trust.</small>'+select('connection','Connection',['Online code','Manual • local network'])+'<div class="row" id="roles"><button class="action primary" id="sender">Send a file</button><button class="action" id="recipient">Receive a file</button></div><div class="stage"></div><output role="status"></output><div class="results"></div>'
  const stage=$('.stage'),result=$('.results'),status=$('output'),mode=$('[name=connection]')
  let peer,link,pc,expiry,url,dead=false,active=false,started=false
  function shutdown(){clearTimeout(expiry);link?.close();peer?.destroy();pc?.close()}
  dispose=()=>{dead=true;shutdown();if(url)URL.revokeObjectURL(url)}
  function fail(message){if(dead)return;dead=true;shutdown();status.textContent=message;stage.replaceChildren(actionButton('Start over',()=>{clearStudio();customTools.send()}))}
  function setup(sending){
    const manual=mode.selectedIndex===1
    mode.disabled=true;$('#roles').remove()
    const picker=create('input');picker.type='file';picker.setAttribute('aria-label','File to send')
    if(sending)stage.append(picker)
    const code=create('input')
    code.placeholder='Enter sender code';code.setAttribute('aria-label','Sender code')
    if(!manual&&!sending)stage.append(code)
    const start=actionButton(manual?(sending?'Create offer':'Enter offer'):sending?'Create pairing code':'Join sender',async()=>{
      const file=picker.files[0]
      if(sending&&(!file||!file.size||file.size>100e6)){status.textContent='Choose one nonempty file up to 100 MB.';return}
      if(!manual&&!sending&&!/^[0-9a-f]{12}$/i.test(code.value.trim())){status.textContent='Enter the 12-character sender code.';return}
      code.disabled=picker.disabled=start.disabled=true
      expiry=setTimeout(()=>fail('Session expired. Pair again.'),10*60*1000)
      function bind(transport){
        if(active||dead){transport.close();return}
        active=true;link=transport
        const channel=manual?link:link.dataChannel
        const token=()=>Array.from(crypto.getRandomValues(new Uint8Array(3)),x=>x.toString(16).padStart(2,'0')).join('').toUpperCase()
        const pin=token()
        const send=data=>transport.send(data)
        let pieces=[],count=0,meta,accepted=false,complete=false,confirmed=false
        function receive(payload){
          if(dead||complete)return
          if(typeof payload==='string'){
            let packet
            try{packet=JSON.parse(payload)}catch{return fail('Invalid message.')}
            if(sending&&packet.ready&&started&&!confirmed){
              confirmed=true
              ;(async()=>{
                for(let pos=0;pos<file.size;pos+=16384){
                  while(channel.bufferedAmount>524288&&!dead)await new Promise(r=>setTimeout(r,25))
                  if(dead)return
                  send(await file.slice(pos,pos+16384).arrayBuffer())
                  status.textContent='Sending • '+Math.min(100,Math.floor((pos+16384)/file.size*100))+'%'
                }
              })().catch(()=>fail('Sending interrupted.'))
            }else if(!sending&&packet.pin&&!meta&&!accepted){
              status.textContent='Compare this session code with the sender'
              stage.replaceChildren(create('div',String(packet.pin).slice(0,6),'screen'))
            }else if(!sending&&packet.name&&!meta&&Number.isSafeInteger(packet.size)&&packet.size>0&&packet.size<=100e6){
              meta=packet
              status.textContent='Incoming file'
              stage.replaceChildren(create('p',String(meta.name).slice(0,255)+' • '+sizeOf(meta.size)),actionButton('Accept file',()=>{accepted=true;stage.replaceChildren();send('{"ready":true}')}),actionButton('Decline',()=>fail('Transfer declined.')))
            }else if(sending&&confirmed&&packet.done){window.stationCounts?.use('send');complete=true;status.textContent='File received on the other device.';clearTimeout(expiry);shutdown()}
            return
          }
          if(!accepted||!(payload instanceof ArrayBuffer)||!payload.byteLength||count+payload.byteLength>meta.size)return fail('Unexpected file data.')
          count+=payload.byteLength;pieces.push(payload)
          status.textContent='Receiving • '+Math.floor(count/meta.size*100)+'%'
          if(count===meta.size){
            complete=true;clearTimeout(expiry)
            url=URL.createObjectURL(new Blob(pieces,{type:'application/octet-stream'}));pieces=[]
            const saveLink=create('a','↓ Save '+String(meta.name).slice(0,255),'action primary')
            saveLink.href=url;saveLink.download=String(meta.name).split(/[\\/]/).pop()||'transfer.bin'
            window.stationCounts?.use('send');result.append(saveLink);status.textContent='Received • '+sizeOf(count);send('{"done":true}')
          }
        }
        const closed=()=>{if(!complete&&!dead)fail('Connection closed. Try pairing again.')}
        if(manual){link.binaryType='arraybuffer';link.onmessage=e=>receive(e.data);link.onclose=closed}
        else{link.on('data',receive);link.on('close',closed);link.on('error',closed)}
        status.textContent='Paired • waiting for sender'
        if(sending){
          send(JSON.stringify({pin}))
          status.textContent='Confirm the receiver sees the same session code'
          stage.replaceChildren(create('div',pin,'screen'),create('p',file.name+' • '+sizeOf(file.size)),actionButton('Confirm and send',()=>{
            if(started)return
            started=true;stage.replaceChildren();status.textContent='Waiting for acceptance…'
            send(JSON.stringify({name:file.name,size:file.size}))
          }),actionButton('Cancel',()=>fail('Transfer canceled.')))
        }
      }
      try{
        if(manual){
          pc=new RTCPeerConnection({iceServers:[]})
          const wire=ch=>{ch.onopen=()=>bind(ch)}
          const box=create('textarea');box.rows=4;box.setAttribute('aria-label','Pairing data')
          const local=async desc=>{
            const ready=new Promise(resolve=>{pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete')resolve()};setTimeout(resolve,5000)})
            await pc.setLocalDescription(desc);await ready
            box.value=btoa(JSON.stringify(pc.localDescription));box.readOnly=true
            stage.replaceChildren(box,actionButton('Copy '+(sending?'offer':'answer'),e=>copy(e.currentTarget,box.value)))
            status.textContent=sending?'Pass this offer privately to the receiver.':'Return this answer privately to the sender.'
          }
          const accept=async input=>{
            const desc=JSON.parse(atob(input.value.trim()))
            check(desc.type===(sending?'answer':'offer'),'Incorrect pairing data.')
            await pc.setRemoteDescription(desc)
          }
          if(sending){
            wire(pc.createDataChannel('station'))
            await local(await pc.createOffer())
            const answer=create('textarea');answer.placeholder='Paste receiver answer';answer.rows=3
            stage.append(answer,actionButton('Connect',async()=>{try{await accept(answer)}catch{status.textContent='Check the receiver answer.'}}))
          }else{
            pc.ondatachannel=e=>wire(e.channel)
            box.placeholder='Paste sender offer'
            stage.replaceChildren(box,actionButton('Create answer',async()=>{try{await accept(box);await local(await pc.createAnswer())}catch{status.textContent='Check the sender offer.'}}))
          }
        }else{
          status.textContent='Connecting to the pairing service…'
          await library('peer')
          if(dead)return
          const id=Array.from(crypto.getRandomValues(new Uint8Array(6)),n=>n.toString(16).padStart(2,'0')).join('')
          peer=new Peer('lw2-'+id,{config:{iceServers:[{urls:'stun:stun.l.google.com:19302'}]}})
          peer.on('error',()=>{if(!active)fail('Online pairing unavailable. Check the code or try manual mode.')})
          peer.on('connection',conn=>{if(!sending||active)return conn.close();conn.on('open',()=>bind(conn))})
          peer.on('open',()=>{
            if(sending){
              stage.replaceChildren(create('b',id,'pairCode'),actionButton('Copy pairing code',e=>copy(e.currentTarget,id)))
              status.textContent='Share this code privately. Expires in ten minutes.'
            }else{
              status.textContent='Waiting for a direct connection…'
              const conn=peer.connect('lw2-'+code.value.trim().toLowerCase(),{serialization:'raw',reliable:true})
              conn.on('open',()=>bind(conn))
            }
          })
        }
      }catch(err){fail(err.message||'Pairing failed.')}
    })
    stage.append(start)
  }
  $('#sender').onclick=()=>setup(true);$('#recipient').onclick=()=>setup(false)
}
