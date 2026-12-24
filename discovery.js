'use strict'
// Keep title matches ahead of incidental words in examples.
const discovery=(()=>{
 const phrases={
  calories:'calorie calculator | maintenance calories | daily calories | lose weight | gain weight | tdee | bulk | cut | activity level | calorie deficit | weight loss | weight gain | energy expenditure | low active | step count | steps | workout days | calorie and macro calculator',
  macros:'macro calculator | macros | protein calculator | protein carbs fat | daily protein | grams per meal | macro split | macronutrients | calorie split',
  meals:'food calculator | nutrition | calorie counter | food tracker | USDA | meal planner',
  handles:'username checker | username availability | is my username taken | handle search | social media | roblox instagram tiktok reddit github youtube twitch | web tracing',

  study:'automatic flash cards | ai flashcards | study center | notes to flashcards | pdf to flashcards | quizlet | anki | flashcard maker | make quizzes | practice questions',
  practice:'mock test | test generator | multiple choice | answer key | quiz maker',
  spaced:'spaced repetition | due cards | daily review',cardprint:'print flashcards | index cards | double sided cards',
  cloze:'fill in the blank | cloze deletion',summary:'summarize text | summarise notes | tldr | summary generator',
  deckslides:'make slides | presentation maker | powerpoint | pptx | text to slides',
  slides:'powerpoint to text | ppt to notes | pptx to notes | speaker notes',
  syllabus:'syllabus to calendar | due dates',revision:'study schedule | exam timetable | study planner',
  readingplan:'pages per day | reading schedule',deadlines:'todo list | homework tracker | assignments',
  gpa:'grade point average | college gpa | cumulative gpa',weighted:'grade calculator | weighted average | grades',target:'what do i need on my final | final grade calculator | final exam score',
  cite:'apa citation | works cited | references | citation generator',bib:'convert bibliography | bibtex ris',
  expenses:'split bill | split expenses | roommates',jobfit:'resume checker | ats keywords | cv match',resume:'cv builder | make resume',
  merge:'combine pdf | join pdf | merge pdf | combine documents | pdf merger',photos:'jpg to pdf | images to pdf | png to pdf | photo to pdf',
  render:'pdf to png | pdf to jpg | pdf to image',split:'separate pdf | split pages | extract pages',
  shrink:'shrink pdf | compress pdf | reduce pdf size | make pdf smaller',sizeparts:'split pdf by size | attachment limit',
  organize:'rotate pdf | delete pdf pages | reorder pages | rearrange pdf',pdfedit:'edit pdf | type on pdf | write on pdf',
  extract:'pdf to text | copy pdf text | extract pdf text',sign:'e signature | sign a pdf',tocpdf:'table of contents | pdf links',
  compress:'reduce image size | shrink photo | compress jpg | compress image | image to kb | smaller pictures',
  resize:'resize image | change dimensions | resize photo | batch resize',cutout:'remove background | background remover | transparent background | cut out | remove bg',
  enlarge:'upscale image | enlarge photo | image upscaler',image:'jpg to png | png to jpg | webp to png | image format | convert image',
  ocr:'scan text | photo to text | picture to text | image to text | copy text from screenshot',
  animate:'make gif | pictures to gif',annotate:'draw on photo | highlight screenshot',censor:'black out image | hide photo details',
  trim:'cut audio | trim mp3 | audio cutter',join:'combine audio | merge audio',frames:'video to image | extract frames',
  captions:'sync subtitles | shift srt | fix subtitle delay',transcript:'subtitles to text | srt to text',
  sheet:'xlsx to csv | csv to xlsx | excel to csv | csv to excel',stack:'combine csv | merge tables | append csv',
  clean:'remove duplicates | deduplicate csv',lookup:'vlookup | xlookup | join tables',
  qr:'make qr code | create qr code | qr generator',decode:'scan qr code | qr reader',
  plot:'graph functions | graphing calculator | plot equation',calculate:'scientific calculator | math calculator',
  systems:'solve equations | simultaneous equations | gaussian elimination | rref',roots:'solve equation | zeros of function',
  differentiate:'differentiate | derivative calculator',integrate:'integration | integral calculator',timer:'pomodoro timer | countdown',
  word:'markdown to docx | text to word',docx:'word to text | docx to text',zipper:'zip files | make archive',unpack:'unzip files | open zip'
 }
 function clean(x){
  return x.toLowerCase().normalize('NFKD').replace(/\p{M}/gu,'').replace(/[^a-z0-9]+/g,' ').trim()
   .replace(/\b(pdfs|images|photos|files|decks|cards|calculators|tools)\b/g,s=>s.slice(0,-1)).replace(/\bjpeg\b/g,'jpg').replace(/\bflash cards?\b/g,'flashcard').replace(/\bflashcards\b/g,'flashcard')
 }
 const cache=new Map()
 function record([id,name,desc,,tags,group]){
  if(!cache.has(id)){
   const title=clean(name),aliases=(phrases[id]||'').split('|').map(clean).filter(Boolean)
   const terms=clean([title,desc,group,...aliases].join(' ')),body=clean(terms+' '+tags)
   cache.set(id,{title,aliases,terms,body,words:[...new Set(terms.split(' '))]})
  }
  return cache.get(id)
 }
 function near(a,b){
  if(a.length<4||Math.abs(a.length-b.length)>1)return false
  let i=0
  while(i<a.length&&a[i]===b[i])i++
  if(a.length===b.length)return a.slice(i+1)===b.slice(i+1)||(a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2))
  return a.length>b.length?a.slice(i+1)===b.slice(i):a.slice(i)===b.slice(i+1)
 }
 function search(text,filter){
  const q=clean(text),tokens=q.split(' ').filter(w=>!['i','want','need','to','a','the','of','my','from','how','can','do','please','for','and'].includes(w))
  const pool=directory.filter(([id,,,,,group])=>filter==='All'||filter===group||filter==='New'&&fresh.has(id)||filter==='Favorites'&&favorites.has(id)||filter==='Recent'&&recent.includes(id))
  const scored=[]
  for(const row of pool){
   let score=0,fuzzy=false
   if(q){
    const r=record(row)
    if(q===r.title)score=1000
    else if(r.aliases.includes(q))score=950
    else{
     if(r.title.startsWith(q))score+=110
     else if(r.title.includes(q))score+=65
     if(r.aliases.some(s=>s.includes(q)))score+=32
     for(const word of tokens.length?tokens:[q]){
      if(r.title.split(' ').includes(word))score+=30
      else if(r.title.includes(word))score+=22
      else if(r.words.includes(word))score+=15
      else if(r.terms.includes(word))score+=8
      else if(r.body.includes(word))score+=1
      else if(r.words.some(w=>near(word,w)||word.endsWith('s')&&near(word.slice(0,-1),w)))fuzzy=true
      else{score=-1;break}
     }
    }
   }
   if(score>=0)scored.push({row,score,fuzzy})
  }
  const exact=scored.filter(s=>!s.fuzzy)
  const hits=exact.length?exact:scored
  hits.sort((a,b)=>b.score-a.score||(filter==='Recent'?recent.indexOf(a.row[0])-recent.indexOf(b.row[0]):Number(favorites.has(b.row[0]))-Number(favorites.has(a.row[0]))||rank(a.row[0])-rank(b.row[0])))
  return {list:hits.map(x=>x.row),approx:!exact.length&&hits.length>0}
 }
 return {search}
})()
