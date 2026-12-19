'use strict'
// All sample names, URLs and events stay in this tab.
const $=q=>document.querySelector(q)
const paths={
 phone:'M5 3h4l2 5-2.5 2.5a15 15 0 0 0 5 5L16 13l5 2v4c0 2-2 3-4 2C9 19 5 15 3 7 2 5 3 3 5 3z M14 3a8 8 0 0 1 7 7m-7-3a4 4 0 0 1 3 3',
 bike:'M9 16a4 4 0 1 1-8 0 4 4 0 1 1 8 0m14 0a4 4 0 1 1-8 0 4 4 0 1 1 8 0M5 16l4-8h7l-5 8H5m6 0L8 6H6m13 10L15 4h4',
 clock:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 7v5l4 2',
 reset:'M3 11a9 9 0 1 1 3 8M3 4v7h7',
 settings:'M3 7h10m5 0h3M3 17h4m5 0h9M18 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M12 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
 signal:'M3 20v-3h2v3zm5 0v-7h2v7zm5 0V9h2v11zm5 0V5h2v15z',
 battery:'M2 7h18v10H2zm21 4v2M5 10h11v4H5z',
 miss:'M3 4l9 9 9-9M3 10V4h6M1 20l1-4q10-5 20 0l1 4-6 1-1-4-8 0-1 4z',
 close:'M6 6l12 12M6 18 18 6',check:'M4 13l5 5L20 6',msg:'M3 4h18v13H9l-6 4zM7 9h10m-10 4h6',
 book:'M3 4q5-1 9 2 5-3 9-2v15q-5-1-9 2-5-3-9-2zM12 6v15',
 cut:'M8 8a3 3 0 1 1-4-4 3 3 0 0 1 4 4l13 12M8 16a3 3 0 1 0-4 4 3 3 0 0 0 4-4L21 4',
 next:'M4 12h16m-6-6 6 6-6 6'
}
const icon=k=>'<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.8"><path d="'+paths[k]+'"/></svg>'
document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon))
const shops=[
 ['Maple Bike Shop','Bike repair','Reparación de bicis','bike','maple'],
 ['Orchard Barber','Haircut','Corte de pelo','cut','orchard'],
 ['Corner Tutors','Study session','Tutoría','book','tutors']
]
const names=['Maya','Luis','Sam']
const policy=globalThis.RingPolicy
const day=86400000
const screenEl=$('#screen'), form=$('#settings'), start=$('#start')
let shop,lang,caller,now,stats,people,events,mode,slot
const choice=()=>document.querySelector('[name=outcome]:checked').value
const info=()=>shops[shop]
const tr=(en,es)=>lang==='es'?es:en
const name=()=>info()[0]
const service=()=>info()[lang==='es'?2:1]
const person=()=>people[shop+'-'+caller]??={optedOut:false,lastSentAt:null}
const time=()=>new Date(now).toISOString().slice(11,16)
const key=(action,label,cls='')=>'<button class="'+cls+'" data-action="'+action+'">'+label+'</button>'
const badge=type=>'<i class="badge">'+icon(type)+'</i>'
const heading=()=>'<h2>'+name()+'</h2>'
const slots=['10:00 AM','11:30 AM','2:00 PM','4:30 PM']
const stopKey=()=>key('stop',tr('Reply STOP','Responder STOP'))
function reset(){
 shop=0;lang='en';caller=0;now=Date.UTC(2026,0,1,9,41);stats=[0,0,0];people={};events=[];slot=null
 $('#caller').value='0';$('[name=outcome]').checked=true
 log('phone','Ready for a call','Choose an outcome to begin.','')
 show('idle',false)
}
function log(sym,title,detail,who=names[caller]){
 events.unshift({sym,title,detail,who,stamp:'D'+(1+Math.floor((now-Date.UTC(2026,0,1))/day))+' · '+time()})
 events.length=Math.min(events.length,60)
 $('#events').innerHTML=events.map(e=>'<li><i>'+icon(e.sym)+'</i><div><b>'+(e.who?e.who+' · ':'')+e.title+'</b><small>'+e.detail+'</small></div><time>'+e.stamp+'</time></li>').join('')
 $('#events').scrollTop=0
 $('#say').textContent=title+'. '+detail
}
function show(state,focus=true){
 mode=state
 const shopName=name()
 $('#shop').textContent=shopName;$('.stamp').innerHTML=icon(info()[3])
 $('#service').textContent=info()[1];$('#lang').textContent=lang==='en'?'EN':'ES'
 $('#who').textContent=names[caller]+' · 010'+(caller+1)
 $('#time').textContent=time()
 $('#metrics').innerHTML=stats.map((n,i)=>'<span><b>'+n+'</b> '+['call','text','request'][i]+(n===1?'':'s')+'</span>').join('')
 start.innerHTML=(choice()==='completed'?'Simulate answered call':'Simulate missed call')+icon('next')
 let content='',caption=''
 const newCall=key('back',tr('Back to simulator','Volver al simulador'))
 switch(state){
 case 'idle':
  content=badge(info()[3])+heading()+'<p>'+service()+'</p><button class="dial" data-action="call" aria-label="'+tr('Simulate call','Simular llamada')+'">'+icon('phone')+'</button><p>'+tr('Tap to simulate a call','Toca para simular una llamada')+'</p>'
  caption='Start a call to try the caller’s side.'
  if(person().optedOut){content+=key('resume',tr('Reply START','Responder START'));caption='This caller opted out. No text will be sent.'}
  break
 case 'consent':
  content=badge('miss')+heading()+'<p>'+tr('We missed your call. Press 1 for one text with our booking link. Message and data rates may apply. Reply STOP to opt out.','No pudimos atenderte. Pulsa 1 para recibir un solo mensaje con el enlace de reservas. Pueden aplicarse tarifas. Responde STOP para cancelar.')+'</p>'+key('accept',tr('Press 1 · Get link','Pulsa 1 · Recibir enlace'),'solid')+key('decline',tr('Hang up','Colgar'))
  caption='Waiting for the caller to choose. No text sent.'
  break
 case 'ready':{
  const booking='book.example/'+info()[4]
  const sms=policy.compose({shop:shopName,booking,language:lang})
  content='<small>'+tr('TEXT MESSAGE','MENSAJE DE TEXTO')+'</small><div class="bubble">'+sms.replace(booking,key('calendar',booking))+'</div>'+key('calendar',tr('Open booking link','Abrir reservas'),'solid')+stopKey()
  caption='One simulated text. Open the link to try a request.'
  break
 }
 case 'calendar':
  content=heading()+'<p>'+service()+' · '+tr('Tomorrow','Mañana')+'</p><small>'+tr('Sample times only','Horarios de ejemplo')+'</small><div class="timepick">'+slots.map((x,i)=>'<button data-action="pick" data-i="'+i+'" aria-pressed="'+(i===slot)+'">'+x+'</button>').join('')+'</div><button class="solid" data-action="request" '+(slot===null?'disabled':'')+'>'+tr('Request time','Solicitar hora')+'</button>'+key('message',tr('Back to text','Volver al mensaje'))
  caption='Sample booking page. These times are fictional.'
  break
 case 'booked':
  content=badge('check')+'<h2>'+tr('Request recorded','Solicitud registrada')+'</h2><p>'+service()+' · '+slots[slot]+'</p><p>'+tr('Demo only. No real appointment.','Simulación sin cita real.')+'</p>'+stopKey()+newCall
  caption='A request is different from a confirmed booking.'
  break
 default:{
  const [title,details]={
   answered:[tr('Call answered','Llamada atendida'),tr('You reached the shop directly.','La tienda contestó.')],
   declined:[tr('Call ended','Llamada finalizada'),tr('You hung up without requesting a link.','Colgaste sin pedir un enlace.')],
   cooldown:[tr('Text limit reached','Límite alcanzado'),tr('Check the link in your earlier message.','Revisa el enlace del mensaje anterior.')],
   blocked:[tr('Texts paused','Mensajes en pausa'),tr('You opted out of messages from this shop.','Cancelaste los mensajes de esta tienda.')],
   resumed:[tr('Opt-out cleared','Bloqueo desactivado'),tr('You can request a new text by phone.','Puedes solicitar un nuevo mensaje por teléfono.')]
  }[state]
  content=badge(state==='answered'?'phone':'msg')+'<h2>'+title+'</h2><p>'+details+'</p>'
  if(state==='blocked')content+=key('resume',tr('Reply START','Responder START'),'solid')
  if(state==='cooldown')content+=stopKey()
  content+=newCall;caption='No new booking text was sent.'
 }}
 screenEl.lang=lang;screenEl.innerHTML=content
 $('#caption').textContent=caption
 if(focus){
  screenEl.focus({preventScroll:true})
  if(matchMedia('(max-width:800px)').matches)$('.preview').scrollIntoView({block:'start'})
 }
}
function outcome(status,consent){
 const p=person()
 return policy.decide({status,consent,optedOut:p.optedOut,lastSentAt:p.lastSentAt,now,duplicate:false})
}
function end(state){
 const r={answered:'Answered by shop',blocked:'Opt-out active',cooldown:'24-hour limit',declined:'No consent',resumed:'START received'}
 log('msg',r[state],name()+' · No text sent')
 show(state)
}
const actions={
 reset,
 settings(){ $('#business').value=shop;$('#language').value=lang;form.showModal() },
 close(){form.close()},
 advance(){now+=day;log('clock','One day later','Opt-outs still apply.','');show('idle',false)},
 call(){
  now+=60000;stats[0]++;slot=null
  const r=outcome(choice(),false)
  if(r==='consent'){log('miss','Missed call',name()+' · Awaiting consent');show(r)}
  else end(r)
 },
 accept(){
  if(mode!=='consent')return
  const r=outcome('no-answer',true)
  if(r!=='ready')return end(r)
  person().lastSentAt=now;stats[1]++
  log('msg','Text simulated',name()+' · Pressed 1');show('ready')
 },
 decline(){end('declined')},
 calendar(){show('calendar')},
 message(){show('ready')},
 stop(){person().optedOut=true;log('close','STOP received','Texts paused for '+name());show('blocked')},
 resume(){person().optedOut=false;end('resumed')},
 back(){show('idle',false);start.focus();$('.setup').scrollIntoView({block:'nearest'})},
 pick(b){slot=Number(b.dataset.i);document.querySelectorAll('[data-i]').forEach(el=>el.setAttribute('aria-pressed',el===b));$('[data-action=request]').disabled=false},
 request(){if(mode!=='calendar'||slot===null)return;stats[2]++;log('check','Sample time requested',name()+' · '+slots[slot]);show('booked')}
}
document.addEventListener('click',e=>{const btn=e.target.closest('[data-action]');if(btn)actions[btn.dataset.action](btn)})
$('#caller').onchange=e=>{caller=Number(e.target.value);show('idle',false)}
document.querySelectorAll('[name=outcome]').forEach(a=>a.onchange=()=>show('idle',false))
$('#settingsForm').onsubmit=e=>{
 e.preventDefault();shop=Number($('#business').value);lang=$('#language').value
 form.close();show('idle',false)
}
reset()
