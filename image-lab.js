'use strict'
;(()=>{
const {tool,answer,required}=campus,one={accept:photoTypes},many={...one,multiple:true}
const color=(name,label,hex)=>field(name,label,hex,'color')
async function batch(ctx,edit){
 const output={};let total=0
 for(const [i,f] of ctx.files.entries()){
  const image=await photoCanvas(f),c=edit(image)
  if(!i)ctx.results.append(c)
  const data=await bytes(await encode(c));total+=data.length
  check(total<=120e6,'Use a smaller batch (120 MB encoded limit).')
  output[unique(output,stem(f)+'.png')]=data
 }
 await ctx.batch(output)
 return ctx.files.length+' images • first result shown'
}
tool('adjustphoto','Apply adjustments','Set neutral values to 100% and hue to zero. Preview the first result and export lossless PNG files.',
 pair(number('light','Brightness (%)',105,0,300),number('contrast','Contrast (%)',110,0,300))+pair(number('sat','Saturation (%)',115,0,400),number('hue','Hue rotation (°)',0,-360,360)),null,
 (ctx,v)=>batch(ctx,img=>{
 const c=surface(img.width,img.height),g=c.getContext('2d')
 check('filter' in g,'Use a browser with canvas filter support.')
 g.filter='brightness('+v.light+'%) contrast('+v.contrast+'%) saturate('+v.sat+'%) hue-rotate('+v.hue+'deg)'
 g.drawImage(img,0,0);return c
 }),many)
tool('orient','Transform photos','Rotate clockwise first, then mirror across the chosen direction. Full-resolution PNG output preserves transparency.',
 pair(select('angle','Rotate clockwise',['90°','180°','270°','0°']),select('mirror','Mirror',['None','Left to right','Top to bottom','Both'])),null,
 (ctx,v)=>batch(ctx,img=>{
 const a=parseInt(v.angle),turn=a%180,c=surface(turn?img.height:img.width,turn?img.width:img.height),g=c.getContext('2d')
 g.translate(c.width/2,c.height/2);g.scale(['Left to right','Both'].includes(v.mirror)?-1:1,['Top to bottom','Both'].includes(v.mirror)?-1:1);g.rotate(Math.PI*a/180)
 g.drawImage(img,-img.width/2,-img.height/2);return c
 }),many)
tool('portraits','Build print sheet','Center-crop a portrait into repeated prints with cut lines. Print the PDF at 100%. Check the crop and dimensions for your own use.',
 pair(number('w','Print width (mm)',35,5,210,'any'),number('h','Print height (mm)',45,5,297,'any'))+pair(select('sheet','Paper',['4 × 6 inches','A4','US Letter']),number('gap','Spacing (mm)',2,1,20,'any')),null,async(ctx,v)=>{
 const [w,h]=[[101.6,152.4],[210,297],[215.9,279.4]][ctx.control('sheet').selectedIndex],k=300/25.4,x=+v.w,y=+v.h,p=+v.gap,n=Math.floor((w-10+p)/(x+p)),m=Math.floor((h-10+p)/(y+p))
 check(n>0&&m>0,'Choose smaller prints or larger paper. Allow a 5 mm margin.')
 const img=await photoCanvas(ctx.files[0]),c=surface(Math.round(w*k),Math.round(h*k),'white'),g=c.getContext('2d')
 for(let j=0;j<m;j++)for(let i=0;i<n;i++){
  const left=k*((w-n*x-(n-1)*p)/2+i*(x+p)),top=k*((h-m*y-(m-1)*p)/2+j*(y+p))
  drawFit(c,img,left,top,x*k,y*k,'Fill');g.strokeStyle='#777';g.strokeRect(left,top,x*k,y*k)
 }
 ctx.results.append(c)
 const doc=await newDoc(),pic=await doc.embedJpg(await bytes(await encode(c,'jpeg',.98))),width=w*72/25.4,height=h*72/25.4
 doc.addPage([width,height]).drawImage(pic,{x:0,y:0,width,height});await writePDF(ctx,doc,'portraits')
 return n*m+' prints • '+n+' across × '+m+' down'
},one)
tool('tiles','Slice grid','Split a photo into numbered PNGs from top left to bottom right. Edge rounding retains every pixel.',
 pair(number('cols','Columns',3,1,12),number('rows','Rows',3,1,12)),null,async(ctx,v)=>{
 const img=await photoCanvas(ctx.files[0]),{width:w,height:h}=img,r=+v.rows,n=+v.cols,out={}
 check(w>=n&&h>=r,'Choose fewer rows or columns.')
 const preview=scaled(img,w,h),g=preview.getContext('2d')
 g.strokeStyle='#17f9ff';g.lineWidth=Math.max(1,w/240)
 for(let j=0;j<r;j++)for(let i=0;i<n;i++){
 const x=Math.floor(i*w/n),y=Math.floor(j*h/r),a=Math.floor((i+1)*w/n)-x,b=Math.floor((j+1)*h/r)-y,c=surface(a,b)
 c.getContext('2d').drawImage(img,-x,-y);g.strokeRect(x,y,a,b)
 out['tile-'+String(1+i+j*n).padStart(3,'0')+'.png']=await bytes(await encode(c))
 }
 ctx.results.append(preview);await ctx.batch(out);return n*r+' tiles • guide lines are preview only'
},one)
const luma=(d,i)=>.2126*d[i]+.7152*d[i+1]+.0722*d[i+2]
const invert=select('invert','Tones',['Normal','Invert'])
tool('ascii','Render text art','Convert brightness to characters. A character height correction keeps proportions close in a monospace font.',
 pair(number('cols','Characters across',80,8,300),invert)+field('ramp','Dark to light characters','@%#*+=-:. ','text','required minlength="2" maxlength="60"'),null,async(ctx,v)=>{
 const img=await photoCanvas(ctx.files[0]),w=+v.cols,h=Math.max(1,Math.round(img.height*w/img.width/2))
 check(h<=1000,'Choose fewer columns or a shorter image.')
 const data=scaled(img,w,h,'white').getContext('2d').getImageData(0,0,w,h).data,chars=[...v.ramp]
 if(v.invert==='Invert')chars.reverse()
 const art=Array.from({length:h},(_,j)=>Array.from({length:w},(_,i)=>chars[Math.round(luma(data,(i+j*w)*4)*(chars.length-1)/255)]).join('')).join('\n')
 const pre=create('pre',art,'asciiArt');ctx.results.append(pre,actionButton('Copy art',e=>copy(e.currentTarget,art)));ctx.result(art,'art.txt','text/plain')
},one)
tool('pixelate','Create pixel art','Reduce the resolution and color levels, then enlarge with crisp square pixels. Output size follows the pixel grid.',
 pair(number('cols','Pixels across',64,4,512),number('levels','Levels per RGB channel',4,2,64))+number('scale','Block size (px)',12,1,64),null,async(ctx,v)=>{
 const img=await photoCanvas(ctx.files[0]),w=+v.cols,h=Math.max(1,Math.round(img.height*w/img.width)),s=+v.scale,c=surface(w*s,h*s),g=c.getContext('2d'),small=scaled(img,w,h),p=small.getContext('2d'),im=p.getImageData(0,0,w,h),d=im.data,k=255/(v.levels-1)
 for(let i=0;i<d.length;i++)if(i%4!==3)d[i]=Math.round(d[i]/k)*k
 p.putImageData(im,0,0);g.imageSmoothingEnabled=false;g.drawImage(small,0,0,c.width,c.height);await imageResult(ctx,c,'pixel-art')
 return w+' × '+h+' grid • '+c.width+' × '+c.height+' PNG'
},one)
tool('stencil','Make SVG stencil','Convert dark regions to a transparent one-color SVG made of joined horizontal pixel runs. Best for high-contrast marks. Invert to select bright areas.',
 pair(number('resolution','Maximum side (px)',900,20,2000),number('cut','Brightness cutoff',135,1,254))+pair(invert,color('ink','Ink','#152853')),null,async(ctx,v)=>{
 const img=await photoCanvas(ctx.files[0]),k=Math.min(1,v.resolution/Math.max(img.width,img.height)),w=Math.max(1,Math.round(k*img.width)),h=Math.max(1,Math.round(k*img.height)),c=scaled(img,w,h),g=c.getContext('2d'),data=g.getImageData(0,0,w,h).data
 g.clearRect(0,0,w,h);g.fillStyle=v.ink;const paths=[]
 for(let y=0;y<h;y++){
 let a=-1
 for(let x=0;x<=w;x++){
 const i=4*(y*w+x),on=x<w&&data[i+3]>=128&&((luma(data,i)<v.cut)===(v.invert==='Normal'))
 if(on&&a===-1)a=x
 if(!on&&a>=0){paths.push('M'+a+' '+y+'H'+x+'v1H'+a+'Z');g.fillRect(a,y,x-a,1);a=-1}
 }
 check(paths.length<=300000,'Lower resolution for this detailed image.')
 }
 check(paths.length,'Nothing selected. Adjust the threshold or invert tones.')
 ctx.result('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+w+' '+h+'"><path fill="'+v.ink+'" d="'+paths.join('')+'"/></svg>','stencil.svg','image/svg+xml')
 await imageResult(ctx,c,'stencil')
},one)
const dimensions=(w,h)=>pair(number('w','Width (px)',w,80,8000),number('h','Height (px)',h,80,8000))
tool('blurframe','Fit photo','Keep the entire photo sharp and fill the remaining space with a blurred, enlarged copy. Set padding to zero for the closest fit.',
 dimensions(1080,1920)+pair(number('pad','Inset (%)',3,0,40),number('blur','Blur (px)',32,1,120)),null,async(ctx,v)=>{
 const img=await photoCanvas(ctx.files[0]),w=+v.w,h=+v.h,p=v.pad/100,b=+v.blur,c=surface(w,h,'#172345'),g=c.getContext('2d')
 check('filter' in g,'Use a browser with canvas filter support.')
 g.filter='blur('+b+'px) brightness(70%)';drawFit(c,img,-3*b,-3*b,w+6*b,h+6*b,'Fill');g.filter='none';drawFit(c,img,p*w,p*h,w*(1-2*p),h*(1-2*p),'Fit')
 await imageResult(ctx,c,'framed')
},one)
tool('headline','Create cover','Center-crop a photo and add a shaded text panel for a video thumbnail or social post. Use line breaks for up to four headline lines.',
 dimensions(1280,720)+area('title','Headline','Campus highlights',3,'required maxlength="180"')+pair(select('place','Placement',['Bottom','Center','Top']),color('ink','Text color','#ffffff'))+number('opacity','Panel opacity (%)',65,0,100),null,async(ctx,v)=>{
 const img=await photoCanvas(ctx.files[0]),w=+v.w,h=+v.h,c=surface(w,h),g=c.getContext('2d'),lines=campus.lines(v.title)
 check(lines.length&&lines.length<=4,'Enter one to four lines.')
 drawFit(c,img,0,0,w,h,'Fill')
 g.font='bold 100px Arial';const size=Math.min(h*.13,h*.62/lines.length,...lines.map(s=>w*90/g.measureText(s).width)),height=size*(1.2*lines.length+.6),top=[h-height,(h-height)/2,0][ctx.control('place').selectedIndex]
 g.fillStyle='rgba(0,0,0,'+v.opacity/100+')';g.fillRect(0,top,w,height);g.fillStyle=v.ink;g.font='bold '+size+'px Arial';g.textAlign='center';g.textBaseline='middle'
 lines.forEach((s,i)=>g.fillText(s,w/2,top+size*(.9+1.2*i)));await imageResult(ctx,c,'cover')
},one)
tool('wallpaper','Render wallpaper','Layer soft pools of light over a solid backdrop. Change the pattern number for a different arrangement, or keep it to repeat the design.',
 dimensions(1170,2532)+pair(color('bg','Backdrop','#131535'),color('a','Light A','#4533ff'))+pair(color('b','Light B','#06eece'),color('c','Light C','#ff517d'))+pair(number('seed','Pattern number',14,1,999999),number('count','Light pools',7,1,28)),{seed:32,count:8},async(ctx,v)=>{
 let seed=+v.seed
 const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const w=+v.w,h=+v.h,c=surface(w,h,v.bg),g=c.getContext('2d')
 g.globalCompositeOperation='screen'
 for(let i=0;i<v.count;i++){
 const x=w*random(),y=h*random(),r=Math.max(w,h)*(.2+random()*.52),color=[v.a,v.b,v.c][i%3],gradient=g.createRadialGradient(x,y,0,x,y,r)
 gradient.addColorStop(0,color+'cb');gradient.addColorStop(.5,color+'55');gradient.addColorStop(1,color+'00');g.fillStyle=gradient;g.fillRect(0,0,w,h)
 }
 await imageResult(ctx,c,'wallpaper-'+v.seed)
})
})()
