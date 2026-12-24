'use strict'
;(()=>{
const {tool,rows,lines,required,answer,fmt}=campus
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
function url(s){
 let u
 try{u=new URL(s)}catch{}
 check(u&&/^https?:$/.test(u.protocol)&&!u.username&&!u.password,'Enter a full web address starting with https:// or http:// and no embedded login.')
 return u
}
const site=field('link','Page URL','','url','required placeholder="https://example.com/"')
const color=(n,l,v)=>field(n,l,v,'color')
const sample={link:'https://example.com/shop?size=3#choices'}
tool('utm','Build campaign link','Tag a landing page for analytics. Existing source, medium and campaign values are replaced. Optional blank tags are removed.',
 site+pair(required('source','Source'),required('medium','Medium'))+required('campaign','Campaign')+pair(field('term','Keyword (optional)'),field('content','Variant (optional)')),
 {...sample,source:'campus',medium:'poster',campaign:'fall open house',content:'library'},async(ctx,v)=>{
 const u=url(v.link)
 for(const key of ['source','medium','campaign','term','content']){
  const s=v[key].trim()
  if(['source','medium','campaign'].includes(key))check(s,'Enter the source, medium and campaign.')
  if(s)u.searchParams.set('utm_'+key,s);else u.searchParams.delete('utm_'+key)
 }
 ctx.text(u.href,'campaign.txt')
 if(u.href.length<1500)await imageResult(ctx,contactQR(u.href),'campaign-qr')
 return u.href.length+' characters'
})
tool('cleanlink','Clean links','Paste one URL per line. Remove common campaign and click IDs while keeping content parameters. Avoid changing signed URLs.',
 area('items','Web links','https://example.com/?utm_source=news')+field('more','Extra keys to strip, comma separated')+select('hash','Page anchors',['Keep anchors','Remove anchors']),
 {items:'https://example.com/news?a=2&utm_campaign=launch&fbclid=x#top\nhttps://example.org/?gclid=abc&id=12'},(ctx,v)=>{
 const keys=v.more.toLowerCase().split(',').map(x=>x.trim()).filter(Boolean)
 let count=0
 const result=lines(v.items).map(s=>{
  const u=url(s)
  for(const k of new Set(u.searchParams.keys()))if(/^utm_|^(gclid|fbclid|msclkid|ttclid|dclid|mc_cid|mc_eid|igshid|gbraid|wbraid|twclid|yclid|_hsenc|_hsmi)$/i.test(k)||keys.includes(k.toLowerCase())){count+=u.searchParams.getAll(k).length;u.searchParams.delete(k)}
  if(v.hash==='Remove anchors')u.hash=''
  return u.href
 })
 check(result.length,'Paste at least one URL.')
 ctx.text(result.join('\n'),'clean-links.txt');return count+' tracking parameters removed'
})
const preview=(ctx,html)=>{
 const frame=create('iframe');frame.title='Layout preview';frame.setAttribute('sandbox','')
 frame.srcdoc=html;frame.className='layoutPreview';ctx.results.append(frame)
}
tool('biopage','Build link page','Create a standalone, mobile-friendly profile. Review the preview and upload the downloaded HTML to your host.',
 required('title','Display name')+field('bio','Short introduction')+area('items','Label | URL','My gallery | https://example.com/gallery')+color('accent','Accent','#2148bf'),
 {title:'Ari Jones',bio:'Student photographer in Portland',items:'Photo essays | https://example.com/gallery\nBook a shoot | https://example.com/book'},(ctx,v)=>{
 const links=rows(v.items,2)
 check(links.length<=80,'Use at most 80 links.')
 const html='<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+escape(v.title)+'</title><style>body{background:#f6f7fb;color:#17203b;font:17px system-ui;text-align:center;max-width:480px;margin:8vh auto;padding:16px;overflow-wrap:anywhere}b{background:'+v.accent+';display:inline-block;width:48px;height:8px;border-radius:8px}a{display:block;text-decoration:none;background:white;border:1px solid #ddd;border-left:6px solid '+v.accent+';border-radius:12px;padding:18px;margin:14px;color:inherit;font-weight:600}a:hover{transform:translateY(-2px)}</style><main><b></b><h1>'+escape(v.title)+'</h1><p>'+escape(v.bio)+'</p>'+links.map(([s,l])=>'<a href="'+escape(url(l).href)+'" rel="noreferrer" target="_blank">'+escape(s)+'</a>').join('\n')+'</main></html>'
 preview(ctx,html);ctx.result(html,'index.html','text/html');return links.length+' links • test links in the downloaded page'
})
tool('metapreview','Generate metadata','Preview a search snippet and create HTML for the document head. Search engines can display different wording. Image URLs stay offline.',
 site+required('title','Page title')+area('description','Description','',3)+field('image','Optional social image URL','','url'),
 {...sample,title:'Illustration supplies',description:'Shop small-batch sketchbooks, inks and brush pens.'},(ctx,v)=>{
 const u=url(v.link);u.hash=''
 const card=create('div',null,'webSample')
 card.append(create('small',u.hostname),create('h3',v.title),create('p',v.description));ctx.results.append(card)
 const t=escape(v.title),d=escape(v.description),l=escape(u.href)
 const tags=['<title>'+t+'</title>','<meta name="description" content="'+d+'">','<link rel="canonical" href="'+l+'">']
 for(const [prop,content] of Object.entries({title:t,description:d,url:l,type:'website',image:v.image&&escape(url(v.image).href)}))if(content)tags.push('<meta property="og:'+prop+'" content="'+content+'">')
 ctx.text(tags.join('\n'),'head.html');return v.title.length+' title characters • '+v.description.length+' in description'
})
tool('sitemap','Create sitemap','Paste absolute page URLs from a single site. Anchors and repeated URLs are removed. Only include pages you want indexed.',
 area('items','One URL per line','https://example.com/'),{items:'https://example.com/\nhttps://example.com/shop?a=2&b=3\nhttps://example.com/shop?a=2&b=3#top'},(ctx,v)=>{
 const all=lines(v.items).map(url)
 check(all.length>0&&all.length<=50000&&all.every(u=>u.origin===all[0].origin&&u.href.length<2048),'Use 1–50,000 URLs shorter than 2,048 characters on one origin.')
 const set=new Set(all.map(u=>{u.hash='';return u.href}))
 const xml='<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+[...set].map(s=>'  <url><loc>'+escape(s)+'</loc></url>').join('\n')+'\n</urlset>'
 check(new Blob([xml]).size<=50*1024*1024,'Split this sitemap into smaller groups.')
 ctx.text(xml,'sitemap.xml');return set.size+' unique URLs • '+(all.length-set.size)+' duplicates removed'
})
const palette=pair(color('first','Start','#11315e'),color('middle','Middle','#8e69f6'))+pair(color('last','End','#ffbf7f'),number('stop','Middle stop (%)',50,1,99))
tool('gradient','Preview gradient','Set three color stops. Angle applies to linear and conic gradients. Copy the CSS into a style rule.',
 pair(select('mode','Shape',['Linear','Radial','Conic']),number('angle','Angle (°)',135,-360,360))+palette,{mode:'Linear',angle:105,stop:64},(ctx,v)=>{
 const bg=v.mode.toLowerCase()+'-gradient('+(v.mode==='Radial'?'circle':(v.mode==='Conic'?'from ':'')+v.angle+'deg')+', '+v.first+', '+v.middle+' '+v.stop+'%, '+v.last+')'
 const box=create('div',null,'webSample');box.style.cssText='height:205px;background:'+bg;ctx.results.append(box)
 ctx.text('background: '+bg+';','gradient.css')
})
tool('fluidtype','Calculate fluid type','Generate a responsive CSS font size between two viewport widths. The preview uses your specified root size.',
 pair(number('a','Small viewport (px)',360),number('b','Large viewport (px)',1280))+pair(number('low','Small text (px)',18,1,200,'any'),number('high','Large text (px)',36,1,200,'any'))+number('root','Root size (px)',16,1,100,'any')+required('sample','Preview text'),{sample:'The quick brown fox'},(ctx,v)=>{
 check(+v.b>+v.a&&+v.high>+v.low,'Choose larger values for both second endpoints.')
 const m=(v.high-v.low)/(v.b-v.a),b=v.low-m*v.a
 const slider=create('input'),sample=create('div',v.sample,'webSample'),label=create('small')
 slider.type='range';slider.min=v.a;slider.max=v.b;slider.setAttribute('aria-label','Simulated viewport width');slider.value=(+v.a+ +v.b)/2
 slider.oninput=()=>{const px=b+m*slider.value;sample.style.fontSize=px+'px';label.textContent=slider.value+'px viewport • '+fmt(px)+'px text'}
 slider.oninput();ctx.results.append(label,slider,sample)
 ctx.text('font-size: clamp('+fmt(v.low/v.root)+'rem, '+fmt(b/v.root)+'rem + '+fmt(100*m)+'vw, '+fmt(v.high/v.root)+'rem);','font-size.css')
})
tool('shadow','Preview shadow','Design a box shadow with transparency. Negative spread shrinks the shadow. Change the surface color to check contrast.',
 pair(number('x','Horizontal (px)',0,-80,80),number('y','Vertical (px)',10,-80,80))+pair(number('blur','Blur (px)',32,0,180),number('spread','Spread (px)',-4,-60,60))+pair(color('ink','Shadow','#0e2668'),color('bg','Surface','#e8efff'))+pair(number('opacity','Opacity (%)',25,0,100),select('side','Direction',['Outside','Inset'])),{x:8,y:8,blur:0,spread:0,opacity:95},(ctx,v)=>{
 const css=(v.side==='Inset'?'inset ':'')+[v.x,v.y,v.blur,v.spread].map(n=>n+'px').join(' ')+' '+v.ink+Math.round(v.opacity*2.55+1e-8).toString(16).padStart(2,'0')
 const box=create('div',null,'webSample'),card=create('div','Preview','webSample')
 box.style.cssText='background:'+v.bg+';padding:64px;overflow:hidden';card.style.boxShadow=css;box.append(card);ctx.results.append(box)
 ctx.text('box-shadow: '+css+';','shadow.css')
})
tool('mdtable','Make Markdown table','Paste a CSV or tab-separated table with headings. Pipes, HTML and common inline formatting characters are escaped.',
 area('data','CSV or TSV','Name,Score\nAri,84')+select('align','Alignment',['Auto numeric','Left','Center','Right']),{data:'Item,Price\n"Pencils, pack",3\nNotebook,5'},(ctx,v)=>{
 const {names,rows}=table(v.data)
 const line=r=>'| '+r.join(' | ')+' |'
 const format=r=>line(r.map(s=>escape(s).replace(/[\\|*_~\[\]\x60]/g,'\\$&').replace(/\r?\n/g,'<br>')))
 const marks=names.map((_,i)=>v.align==='Center'?':---:':v.align==='Right'||v.align==='Auto numeric'&&rows.every(r=>r[i].trim()&&Number.isFinite(+r[i]))?'---:':':---')
 ctx.text([format(names),line(marks),...rows.map(format)].join('\n'),'table.md');return rows.length+' rows'
})
tool('signature','Build email signature','Create an HTML signature with a clickable email address and optional website. Open the downloaded page to copy formatted text.',
 required('who','Full name')+field('role','Position or company')+field('email','Email','','email','required')+field('web','Website','','url')+color('accent','Accent','#2054ac'),
 {who:'Alex Rivera',role:'Campus Press • Editor',email:'alex@example.com',web:'https://example.com/'},(ctx,v)=>{
 const html='<div style="border-left:4px solid '+v.accent+';padding:10px 16px;font:15px/1.6 Arial,sans-serif;color:#1c273e;background:white"><strong style="font-size:18px;color:'+v.accent+'">'+escape(v.who)+'</strong><br>'+escape(v.role)+'<br><a href="mailto:'+encodeURIComponent(v.email)+'">'+escape(v.email)+'</a>'+(v.web?' • <a href="'+escape(url(v.web).href)+'">'+escape(url(v.web).hostname)+'</a>':'')+'</div>'
 preview(ctx,html);ctx.text(html,'signature.html')
})
})()
