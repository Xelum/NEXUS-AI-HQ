/* MUSE: one instruction, job cards, no technical review forms. */
(()=>{
'use strict';
const $=id=>document.getElementById(id),api='https://nexus-muse-ai.alex-morneala.workers.dev',m=window.nexus.muse;
let token='',snapshot=null,busy=false;
const status=s=>$('muse-cloud-status').textContent=s;
const legacyPending=p=>snapshot?.version>=4&&p.status==='review'&&!p.layout_total;
const printPending=p=>snapshot?.version===5&&snapshot.printReady&&p.status==='review'&&p.layout_total>0&&p.layout_done===p.layout_total&&[28,60].includes(p.activity_count)&&!p.pdf_total;
const pdfReady=p=>p.pdf_done===2&&p.pdf_total===2&&['review','archived'].includes(p.status);
const active=p=>['queued','running','blocked'].includes(p.status)||legacyPending(p)||printPending(p);
const ready=p=>p.layout_total>0&&p.layout_done===p.layout_total&&['review','archived'].includes(p.status);
function instruction(text){
 text=text.trim();if(!text||text.length>350)throw Error('Scrivi un incarico breve.');
 const patterns=[['dinosauri',/\b(?:dinosaur\w*|triceratop\w*|giurassic\w*)/i],['spazio',/\b(?:spazio|astronaut\w*|pianet\w*|razz\w*|stell\w*|galassi\w*)/i],['pirati',/\b(?:pirat\w*|corsar\w*|bucanier\w*)/i],['mare',/\b(?:mare|ocean\w*|abiss\w*|sottomarin\w*|pesci|polp\w*|delfin\w*)/i]];
 const theme=patterns.find(x=>x[1].test(text))?.[0];if(!theme)throw Error('Per ora posso produrre libri su dinosauri, spazio, pirati o mare. Indica uno di questi temi.');
 const explicit=text.match(/(?:titolo|intitolato|intitolata)\s*[:=]?\s*["“«]([^"”»]{1,100})["”»]/i);
 const countMatch=text.match(/\b(\d+)\s+(?:attivit[aà]|giochi|missioni)\b/i),pageMatch=text.match(/\b(\d+)\s+pagin[ea]\b/i);
 const options=[7,14,28,60],count=countMatch?Number(countMatch[1]):pageMatch?options.find(n=>5+n+Math.ceil(n/4)===Number(pageMatch[1])):60;
 if(!options.includes(count))throw Error('Formati disponibili: 7, 14, 28 o 60 giochi (14, 23, 40 o 80 pagine interne).');
 if(/\b(?:inglese|francese|spagnolo|tedesco)\b/i.test(text))throw Error('La collana attuale è in italiano.');
 return {title:explicit?.[1]||window.MuseEngine.themes[theme].title,theme,count,difficulty:/\bfacil[ei]\b/i.test(text)?'facile':/\bmedi[ao]\b/i.test(text)?'media':'progressiva',brief:text}
}
async function call(path,body){if(!token)throw Error('Accedi a MUSE');const headers={Authorization:'Bearer '+token};if(body!==undefined)headers['Content-Type']='application/json';const r=await fetch(api+path,{method:body===undefined?'GET':'POST',headers,body:body===undefined?undefined:JSON.stringify(body),cache:'no-store',signal:AbortSignal.timeout(30000)});let j;try{j=await r.json()}catch{throw Error('Risposta cloud non valida')}if(!r.ok){if(r.status===401){token='';snapshot=null;render()}throw Error(j.error||'Errore HTTP '+r.status)}return j}
function controls(){const on=!!snapshot&&!busy;$('muse-cloud-connect').disabled=busy;$('muse-cloud-queue').disabled=!on||snapshot.projects.some(active);$('muse-cloud-brief').disabled=!on;$('muse-cloud-start').disabled=!on||snapshot.enabled||!snapshot.projects.some(p=>['queued','running'].includes(p.status)||legacyPending(p)||printPending(p));$('muse-cloud-stop').disabled=!on||!snapshot.enabled;$('muse-cloud-refresh').disabled=!on;$('muse-cloud-disconnect').disabled=busy;for(const btn of $('muse-cloud-jobs').querySelectorAll('button'))btn.disabled=busy}
async function run(fn){if(busy)return;busy=true;controls();try{await fn()}catch(e){status(e.message)}finally{busy=false;controls()}}
function button(text,fn){const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=()=>run(fn);return b}
function render(){
 $('muse-cloud-login').hidden=!!snapshot;$('muse-cloud-work').hidden=!snapshot;const list=$('muse-cloud-jobs');list.replaceChildren();if(!snapshot){controls();return}
 $('muse-cloud-usage').textContent='Produzione '+(snapshot.enabled?'attiva':'sospesa')+' · oggi: '+snapshot.usage.stories+'/2 testi, '+snapshot.usage.images+'/5 immagini';
 const labels={queued:'In attesa',running:'Al lavoro',blocked:'Serve un intervento',review:'Materiali disponibili',archived:'Archiviato'};
 if(!snapshot.projects.length){list.textContent='Nessun incarico. Assegna il primo libro.'}
 for(const p of snapshot.projects){const card=document.createElement('article');card.className='muse-simple-job';const title=document.createElement('strong');title.textContent=p.title+(p.edition===6?' · Illustrato V6':'');const sub=document.createElement('small');sub.textContent=(['queued','running'].includes(p.status)&&p.art_total>0&&p.art_done<p.art_total?'Creazione delle illustrazioni':pdfReady(p)?'PDF pronti da revisionare':printPending(p)?'In attesa dei PDF':legacyPending(p)?'In attesa di assemblaggio cloud':(['queued','running'].includes(p.status)&&p.pdf_total>0&&p.layout_done===p.layout_total?'Preparazione dei PDF':ready(p)?([7,14].includes(p.activity_count)?'Campione di prova':p.status==='archived'?'Bozza archiviata':'Bozza completa da revisionare'):(labels[p.status]||p.status)));card.append(title,sub);
 if(['queued','running'].includes(p.status)){const progress=document.createElement('progress');progress.max=100;progress.value=p.progress;progress.setAttribute('aria-label','Avanzamento produzione');card.append(progress);const n=document.createElement('small');n.textContent=p.progress+'%'+(p.art_total?' · '+p.art_done+'/'+p.art_total+' illustrazioni':'')+(p.layout_total?' · '+p.layout_done+'/'+p.layout_total+' blocchi di impaginazione':'');card.append(n)}
 const actions=document.createElement('div');actions.className='actions';
 if(pdfReady(p)){actions.append(button('Apri libro PDF',()=>getFile(p,'interior',true)),button('Scarica copertina PDF',()=>getFile(p,'cover',false)),button('Scheda editoriale',()=>getFile(p,'editorial',false)))}else if(ready(p)&&!printPending(p))actions.append(button('Apri bozza',()=>openDocument(p,'proof')));else if(!legacyPending(p)&&!printPending(p)&&(p.status==='review'||p.status==='archived'))actions.append(button('Apri vecchia bozza',()=>openBook(p)));
 if(p.status==='blocked')actions.append(button('Riprova',async()=>{if(!confirm('Riprovare il lavoro usando la quota AI disponibile?'))return;await call('/studio/retry',{id:p.id});await refresh()}));
 if(ready(p)||['queued','blocked','review'].includes(p.status)){const more=document.createElement('details'),s=document.createElement('summary');s.textContent='Altre azioni';more.append(s);if(ready(p)){more.append(button('Apri bozza HTML',()=>openDocument(p,'proof')),button('Apri solo interno HTML',()=>openDocument(p,'interior')))}if(pdfReady(p))more.append(button('Scarica interno PDF',()=>getFile(p,'interior',false)),button('Apri Amazon KDP',()=>{window.open('https://kdp.amazon.com/','_blank','noopener,noreferrer')}));if(p.error_message){const err=document.createElement('p');err.textContent=p.error_message;more.append(err)}if(p.status!=='archived')more.append(button('Archivia',async()=>{if(!confirm('Archiviare il lavoro senza cancellarne i risultati?'))return;await call('/studio/archive',{id:p.id});await refresh()}));actions.append(more)}
 card.append(actions);list.append(card)}
 controls();
}
async function refresh(){const data=await call('/studio');if(![2,3,4,5].includes(data.version)||!Array.isArray(data.projects)||!data.usage)throw Error('Worker non riconosciuto');snapshot=data;render()}
function parse(text){const clean=text.replace(/\*\*/g,'').replace(/^\s*[-#]+\s*/gm,'');const matches=[...clean.matchAll(/^\s*(Titolo|Mascotte|Trama|Capitolo\s+[1-6]|Finale)\s*:\s*([\s\S]*?)(?=^\s*(?:Titolo|Mascotte|Trama|Capitolo\s+[1-6]|Finale)\s*:|(?![\s\S]))/gmi)];let f={};for(const x of matches)f[x[1].toLowerCase().replace(/\s+/g,' ')]=x[2].trim().replace(/\s+/g,' ');const v={hero:f.mascotte,intro:f.trama,chapters:Array.from({length:6},(_,i)=>f['capitolo '+(i+1)]),ending:f.finale};return m.validStory(v)?v:null}
async function getFile(p,mode,open){
 const tab=open?window.open('about:blank','_blank'):null;if(tab)tab.opener=null;
 try{
  const path=mode==='editorial'?'/studio/editorial?id='+encodeURIComponent(p.id):'/studio/pdf?id='+encodeURIComponent(p.id)+'&mode='+encodeURIComponent(mode);
  const r=await fetch(api+path,{headers:{Authorization:'Bearer '+token},cache:'no-store',signal:AbortSignal.timeout(60000)});
  if(!r.ok){let msg='HTTP '+r.status;try{msg=(await r.json()).error||msg}catch{}if(r.status===401){token='';snapshot=null;render()}throw Error(msg)}
  const type=r.headers.get('Content-Type')||'';if(mode==='editorial'?!/^text\/plain\b/i.test(type):!/^application\/pdf\b/i.test(type))throw Error('File non valido');
  const blob=await r.blob();if(!blob.size)throw Error('File vuoto');const url=URL.createObjectURL(blob);
  if(tab&&!tab.closed)tab.location.href=url;else{const a=document.createElement('a');a.href=url;a.download='MUSE-'+mode+(mode==='editorial'?'.txt':'.pdf');a.click()}
  setTimeout(()=>URL.revokeObjectURL(url),600000);status('File pronto. Controlla contenuti, qualità di stampa e diritti prima di pubblicare.');
 }catch(e){if(tab&&!tab.closed)tab.close();throw e}
}
async function openDocument(p,mode){
 const tab=window.open('about:blank','_blank');if(tab)tab.opener=null;
 try{
  status('Apertura del libro conservato nel cloud…');
  const r=await fetch(api+'/studio/book?id='+encodeURIComponent(p.id)+'&mode='+encodeURIComponent(mode),{headers:{Authorization:'Bearer '+token},cache:'no-store',signal:AbortSignal.timeout(60000)});
  if(!r.ok){let msg='HTTP '+r.status;try{msg=(await r.json()).error||msg}catch{}if(r.status===401){token='';snapshot=null;render()}throw Error(msg)}
  if(!/^text\/html\b/i.test(r.headers.get('Content-Type')||''))throw Error('Documento non valido');
  const blob=await r.blob(),url=URL.createObjectURL(blob);
  if(tab&&!tab.closed){tab.location.href=url;status('Libro aperto. Puoi stamparlo o salvarlo in PDF per la revisione.')}
  else{status('Documento pronto. ');const a=document.createElement('a');a.href=url;a.target='_blank';a.rel='noopener';a.textContent='Apri il documento';$('muse-cloud-status').append(a)}
  setTimeout(()=>URL.revokeObjectURL(url),600000);
 }catch(e){if(tab&&!tab.closed)tab.close();throw e}
}
async function openBook(p){
 if(m.openCloud(p.id)){status('Libro aperto.');return}
 const x=await call('/studio/project?id='+encodeURIComponent(p.id)),story=x.tasks.find(t=>t.task_type==='story'&&t.status==='done'),cover=x.tasks.find(t=>t.task_type==='cover'&&t.status==='done');if(!story||!cover)throw Error('Il libro non è ancora completo.');
 const v=parse(JSON.parse(story.result_json).text);
 if(!v){if(![3,4,5].includes(snapshot.version))throw Error('Il testo è incompleto. Installa il Worker V3 per farlo correggere automaticamente.');if(p.status==='archived')throw Error('Incarico archiviato con testo incompleto. Crea un nuovo libro.');if(!confirm('La storia è incompleta. Affidare la correzione a MUSE?'))return;await call('/studio/repair',{id:p.id});if(!snapshot.enabled)await call('/studio/settings',{enabled:true});await refresh();status('MUSE correggerà la storia al prossimo ciclo disponibile.');return}
 const art=JSON.parse(cover.result_json),data='data:image/jpeg;base64,'+art.image;if(art.mime!=='image/jpeg'||!m.validCover(data))throw Error('Illustrazione non importabile.');const img=new Image();await new Promise((ok,no)=>{img.onload=ok;img.onerror=()=>no(Error('Illustrazione illeggibile'));img.src=data});
 m.importCloud(JSON.parse(x.project.config_json),v,data,p.id);status('Bozza assemblata. Controllala prima di pubblicare.');
}
$('muse-cloud-connect').onclick=()=>run(async()=>{token=$('muse-cloud-token').value;$('muse-cloud-token').value='';try{await refresh();status(snapshot.version<5?'MUSE collegata. I PDF automatici richiedono il Worker V5.':!snapshot.printReady?'MUSE collegata. Per i PDF aggiungi BROWSER e l’archivio PDF.':snapshot.enabled?(snapshot.engineVersion===6?'MUSE V6 è operativa.':'MUSE è operativa.'):'MUSE è sospesa. Puoi riprendere da Gestione produzione.')}catch(e){token='';snapshot=null;render();throw e}});
$('muse-cloud-form').onsubmit=e=>{e.preventDefault();run(async()=>{const v=instruction($('muse-cloud-brief').value);if(!confirm('Assegnare «'+v.title+'» ('+v.count+' giochi) e avviare MUSE entro i limiti della quota AI?'))return;await call('/studio/queue',v);$('muse-cloud-brief').value='';try{if(!snapshot.enabled)await call('/studio/settings',{enabled:true})}catch(e){await refresh();throw Error('Incarico salvato, avvio non riuscito. Usa Riprendi.')}await refresh();status('Incarico ricevuto. MUSE lavorerà anche a computer spento.')})};
$('muse-cloud-refresh').onclick=()=>run(refresh);$('muse-cloud-start').onclick=()=>run(async()=>{await call('/studio/settings',{enabled:true});await refresh();status('Produzione ripresa.')});$('muse-cloud-stop').onclick=()=>run(async()=>{await call('/studio/settings',{enabled:false});await refresh();status('Produzione sospesa.')});$('muse-cloud-disconnect').onclick=()=>{token='';snapshot=null;render();status('Scollegato. Gli incarichi cloud restano salvati.')};
render();setInterval(()=>{if(snapshot&&!busy&&$('muse-terminal').open&&!document.querySelector('[data-muse-pane="cloud"]').hidden)run(refresh)},30000);
})();
