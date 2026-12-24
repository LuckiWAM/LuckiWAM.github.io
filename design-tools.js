'use strict'
;(()=>{
const {tool,answer,grid,lines,fmt}=campus
const multi={accept:photoTypes,multiple:true}
async function download(ctx,c,name){
 c.className='wideResult';ctx.results.append(c);ctx.result(await encode(c),name+'.png','image/png')
}
async function inputs(ctx,min=2,max=50){
 const list=[];let pixels=0
 check(ctx.files.length>=min&&ctx.files.length<=max,min===max?'Choose exactly '+min+' images.':'Choose '+min+' to '+max+' images.')
 for(const f of ctx.files){
  const c=await photoCanvas(f)
  pixels+=c.width*c.height;check(pixels<=40000000,'Use fewer than 40 megapixels in total.')
  list.push(c)
 }
 return list
}
function overlap(a,b){
 const h=Math.min(a.height,b.height,4000),n=64
 const extract=(c,start)=>{const s=surface(n,h,'white');s.getContext('2d').drawImage(c,0,start,c.width,h,0,0,n,h);return s.getContext('2d').getImageData(0,0,n,h).data}
 const left=extract(a,a.height-h),right=extract(b,0)
 let best=0,score=12
 for(let size=Math.floor(h*.85);size>=12;size--){
  let err=0,change=0
  for(let j=0;j<22;j++){
   const y=Math.floor(j*size/22)
   for(let i=0;i<n;i+=4){
    const k=(y*n+i)*4,p=k+(h-size)*n*4
    for(let ch=0;ch<3;ch++){
     err+=Math.abs(left[p+ch]-right[k+ch]);change+=Math.abs(right[k+ch]-right[i*4+ch])
    }
   }
  }
  const mae=err/(22*16*3)
  if(change>3500&&mae<score){score=mae;best=size}
 }
 return best
}
tool('stitch','Stitch vertically','Choose equal-width screenshots in scrolling order. Auto checks up to 4,000 shared rows and ignores flat overlaps. For sticky headers crop first or enter overlap pixels for each join.',field('manual','Overlap per join (optional)','','text','placeholder="120, 155, 90"'),null,async(ctx,v)=>{
 const images=await inputs(ctx,2,20),w=images[0].width
 check(images.every(c=>c.width===w),'All images must be the same width.')
 const offsets=v.manual.trim()?campus.nums(v.manual):images.slice(1).map((c,i)=>overlap(images[i],c))
 check(offsets.length===images.length-1&&offsets.every((n,i)=>Number.isInteger(n)&&n>=0&&n<Math.min(images[i].height,images[i+1].height)),'Enter one whole overlap per join, smaller than each adjacent image height.')
 const c=surface(w,campus.sum(images.map(c=>c.height))-campus.sum(offsets)),g=c.getContext('2d')
 let y=0
 images.forEach((image,i)=>{const skip=i?offsets[i-1]:0;g.drawImage(image,0,skip,w,image.height-skip,0,y,w,image.height-skip);y+=image.height-skip})
 answer(ctx,'Overlaps in pixels',offsets.join(', '),'Check the seams and adjust manually if necessary.')
 await download(ctx,c,'stitched')
},multi)
tool('imagediff','Map differences','Pixels are highlighted when any RGBA channel differs by more than the tolerance. Images must have equal dimensions.',number('tolerance','Channel tolerance (0–255)',10,0,255),null,async(ctx,v)=>{
 const [a,b]=await inputs(ctx,2,2),{width:w,height:h}=a
 check(w===b.width&&h===b.height,'Images must be exactly the same size.')
 const g=a.getContext('2d'),img=g.getImageData(0,0,w,h),d=img.data,t=b.getContext('2d').getImageData(0,0,w,h).data
 let count=0,left=w,top=h,right=0,bottom=0
 for(let i=0;i<d.length;i+=4){
  const delta=Math.max(Math.abs(d[i]-t[i]),Math.abs(d[i+1]-t[i+1]),Math.abs(d[i+2]-t[i+2]),Math.abs(d[i+3]-t[i+3]))
  if(delta>v.tolerance){
   const x=i/4%w,y=Math.floor(i/4/w);left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y)
   count++;d[i]=255;d[i+1]=20;d[i+2]=105
  }else d[i]=d[i+1]=d[i+2]=Math.round(145+(d[i]+d[i+1]+d[i+2])/9)
  d[i+3]=255
 }
 g.putImageData(img,0,0);answer(ctx,'Changed pixels',count+' · '+fmt(100*count/w/h)+'%',count?'Bounding box (inclusive) '+left+', '+top+' → '+right+', '+bottom:'Within tolerance')
 await download(ctx,a,'differences')
},multi)
tool('poster','Create tiled PDF','Assemble sheets left to right, then top to bottom. Each has a 10 mm print margin and the selected overlap. Print at 100%.',pair(select('paper','Paper',['A4','US Letter']),number('cols','Columns',2,1,10))+number('over','Overlap in mm',6,0,30),null,async(ctx,v)=>{
 const c=await photoCanvas(ctx.files[0]),doc=await newDoc(),[w,h]=v.paper==='A4'?[210,297]:[215.9,279.4],cols=+v.cols,over=+v.over,W=w-20,H=h-20
 const width=cols*W-(cols-1)*over,height=width*c.height/c.width,rows=Math.max(1,Math.ceil((height-over)/(H-over))),mm=72/25.4
 check(rows*cols<=100,'Reduce columns to use at most 100 pages.')
 const scale=c.width/width
 for(let r=0;r<rows;r++)for(let j=0;j<cols;j++){
  const part=surface(1520,Math.round(1520*H/W),'white')
  part.getContext('2d').drawImage(c,j*(W-over)*scale,r*(H-over)*scale,W*scale,H*scale,0,0,part.width,part.height)
  const img=await doc.embedJpg(await bytes(await encode(part,'jpeg',.95))),p=doc.addPage([w*mm,h*mm])
  p.drawImage(img,{x:10*mm,y:10*mm,width:W*mm,height:H*mm});p.drawText('Row '+(r+1)+' / Column '+(j+1),{x:10*mm,y:10,size:9})
 }
 answer(ctx,'Assembled size',Math.round(width)+' × '+Math.round(height)+' mm',cols+' columns • '+rows+' rows • '+Math.round(scale*25.4)+' source pixels per inch')
 await writePDF(ctx,doc,'poster')
},{accept:photoTypes})
tool('sprites','Pack sprite sheet','Each frame keeps its original size in a padded grid. Coordinates are measured from the top left.',pair(number('cols','Columns',4,1,64),number('pad','Padding (px)',2,0,128)),null,async(ctx,v)=>{
 const all=await inputs(ctx,1,200),cols=Math.min(+v.cols,all.length),pad=+v.pad,w=Math.max(...all.map(c=>c.width))+pad*2,h=Math.max(...all.map(c=>c.height))+pad*2
 const c=surface(w*cols,h*Math.ceil(all.length/cols)),g=c.getContext('2d')
 const frames=all.map((img,i)=>{
  const x=i%cols*w+pad,y=Math.floor(i/cols)*h+pad
  g.drawImage(img,x,y);return {name:ctx.files[i].name,x,y,width:img.width,height:img.height}
 })
 await download(ctx,c,'sprites');ctx.result(JSON.stringify({image:'sprites.png',width:c.width,height:c.height,frames},null,2),'sprites.json','application/json')
 return frames.length+' frames • '+c.width+' × '+c.height
},multi)
const rgb=hex=>hex.slice(1).match(/../g).map(s=>parseInt(s,16))
async function batch(ctx,apply,name){
 const out={},info=[['Image','Before','After']]
 for(const [i,file] of ctx.files.entries()){
  const src=await photoCanvas(file),c=apply(src),blob=await encode(c)
  if(!i){const preview=create('img');preview.src=ctx.url(blob);preview.alt='First result';ctx.results.append(preview)}
  out[unique(out,stem(file)+'-'+name+'.png')]=await bytes(blob);info.push([file.name,src.width+' × '+src.height,c.width+' × '+c.height])
  src.width=1
 }
 grid(ctx,info);await ctx.batch(out)
 return ctx.files.length+' processed • First image preview'
}
tool('duotone','Apply colors','Preserves transparency. Maps luminance to a gradient between the two colors and blends with the original.',pair(field('a','Shadows','#101755','color'),field('b','Highlights','#ffb248','color'))+number('mix','Strength (%)',100,0,100),null,(ctx,v)=>{
 const a=rgb(v.a),b=rgb(v.b),s=v.mix/100
 return batch(ctx,c=>{
  const g=c.getContext('2d'),image=g.getImageData(0,0,c.width,c.height),d=image.data
  for(let i=0;i<d.length;i+=4){const t=(.2126*d[i]+.7152*d[i+1]+.0722*d[i+2])/255;for(let j=0;j<3;j++)d[i+j]=d[i+j]*(1-s)+(a[j]*(1-t)+b[j]*t)*s}
  g.putImageData(image,0,0);return c
 },'duotone')
},multi)
tool('trimimage','Trim borders','Detects a uniform background using the top-left pixel, or removes transparent space only. Padding stays within the original image.',select('mode','Background',['Top-left pixel','Transparency only'])+pair(number('tol','Tolerance',8,0,254),number('pad','Padding (px)',0,0,999)),null,(ctx,v)=>batch(ctx,c=>{
 const {width:w,height:h}=c,d=c.getContext('2d').getImageData(0,0,w,h).data,pad=+v.pad
 let x=w,y=h,r=-1,b=-1
 for(let i=0;i<d.length;i+=4){
  const delta=v.mode==='Transparency only'||!d[3]?d[i+3]:Math.max(Math.abs(d[i]-d[0]),Math.abs(d[i+1]-d[1]),Math.abs(d[i+2]-d[2]),Math.abs(d[i+3]-d[3]))
  if(delta<=v.tol)continue
  const u=i/4%w,t=Math.floor(i/4/w)
  x=Math.min(x,u);r=Math.max(r,u);y=Math.min(y,t);b=Math.max(b,t)
 }
 if(r<0)return c
 x=Math.max(0,x-pad);y=Math.max(0,y-pad)
 const out=surface(Math.min(w,r+1+pad)-x,Math.min(h,b+1+pad)-y)
 out.getContext('2d').drawImage(c,-x,-y);return out
},'trim'),multi)
tool('contrast','Check colors','Compare solid sRGB colors using relative luminance. Suggestions move the foreground toward black or white until it reaches your target.',field('fg','Text color','#69768a','color')+area('bg','Backgrounds, one #RRGGBB per line','',3)+number('ratio','Target ratio',4.5,1,21,.1),{fg:'#6876ac',bg:'#ffffff\n#0e1938\n#ffda40',ratio:4.5},(ctx,v)=>{
 const lum=a=>sum3(a.map(x=>x/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4))
 function sum3([r,g,b]){return .2126*r+.7152*g+.0722*b}
 const fg=rgb(v.fg),out=[['Background','Ratio','Result','Suggested text','New ratio']]
 check(lines(v.bg).length&&lines(v.bg).length<=100,'Use up to 100 backgrounds.')
 for(const bg of lines(v.bg)){
  check(/^#[a-f\d]{6}$/i.test(bg),'Use six hexadecimal digits, e.g. #ffffff.')
  const b=lum(rgb(bg)),ratio=a=>(Math.max(b,lum(a))+.05)/(Math.min(b,lum(a))+.05)
  let best,dist=Infinity
  for(const end of [0,255])for(let j=0;j<=255;j++){
   const color=fg.map(x=>Math.round(x+(end-x)*j/255))
   if(ratio(color)>=+v.ratio){const d=Math.hypot(...color.map((x,i)=>x-fg[i]));if(d<dist){dist=d;best=color}break}
  }
  const hex=best?'#'+best.map(x=>x.toString(16).padStart(2,'0')).join(''):'No match'
  out.push([bg,+ratio(fg).toFixed(3),ratio(fg)>=+v.ratio?'Pass':'Below',hex,best?+ratio(best).toFixed(3):''])
  const box=create('div',null,'answer')
  box.style.background=bg;box.style.color=v.fg;box.append(create('b',bg+' • Original text'))
  if(best){const line=create('p','Suggested text • '+hex);line.style.color=hex;box.append(line)}
  ctx.results.append(box)
 }
 grid(ctx,out,'contrast')
})
})()
