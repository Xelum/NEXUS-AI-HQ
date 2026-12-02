// NOVA / AurenXAU Lab — observation and paper simulation only.
const SOURCE='https://www.aurenxau.it/api/scenario', STEP=1800000, MAX_LATE=10*60000, COST=.0005, NOTIONAL=100, START=1000;
const slot=t=>Math.floor(t/STEP)*STEP;
const iso=t=>new Date(t).toISOString();
const validPrice=p=>typeof p==='number'&&Number.isFinite(p)&&p>0;
const rounded=n=>Math.round(n*1000000)/1000000;
function normalize(d,t){
  const at=Date.parse(d?.updatedAt), end=Date.parse(d?.nextUpdateAt), action=d?.action;
  if(d?.market!=='XAU/USD'||d?.horizon!=='30m'||!d.scenario||!validPrice(d.price)||!['buy','sell','wait'].includes(action)||at!==slot(t)||end!==at+STEP||t-at>MAX_LATE)throw new Error('Scenario non valido, non corrente o arrivato troppo tardi');
  if(action!=='wait'&&d.tradable!==true)throw new Error('Segnale operativo incoerente');
  // Auren V3.2 exposes scenario time, not the actual quote timestamp.
  const sourceTime=Date.parse(d.quoteTimestamp||d.marketDataTimestamp||'');
  const verified=Number.isFinite(sourceTime)&&sourceTime<=t&&t-sourceTime<=35*60000;
  return {at,action,price:d.price,verified:verified?1:0,sourceTime:verified?iso(sourceTime):null,quality:Number.isFinite(d.reliability)?d.reliability:null,regime:String(d.marketRegime||'unknown').slice(0,100),score:Number.isFinite(d.score)?d.score:null,threshold:Number.isFinite(d.threshold)?d.threshold:null,features:JSON.stringify({support:d.support,resistance:d.resistance,confidence:d.confidence,rsi30m:d.rsi30m,atr30m:d.atr30m,structure15m:d.structure15m,structure30m:d.structure30m,structure1h:d.structure1h,expectedMove:d.expectedMove,riskWarnings:d.riskWarnings,probability:d.scenario?.main?.probability}).slice(0,9000)};
}
function closeTrade(previous,current,t){
  if(!previous||previous.status!=='ok'||previous.trade_state!=='open'||!['buy','sell'].includes(previous.action)||!validPrice(previous.price)||!previous.open_notional)return null;
  if(current.at-previous.slot!==STEP||Math.abs(t-previous.captured_at-STEP)>5*60000)return {state:'unresolved',pnl:null,verified:0};
  const move=(current.price-previous.price)*(previous.action==='buy'?1:-1);
  return {state:'closed',pnl:rounded(previous.open_notional*(move/previous.price-COST)),verified:previous.verified&&current.verified&&Date.parse(current.sourceTime)>Date.parse(previous.quote_time)?1:0,move:rounded(move)};
}
async function cycle(env,scheduledTime){
  if(env.MONITOR_ENABLED!=='true')return;
  const now=Date.now(),id=slot(now);
  if(now-id>MAX_LATE||slot(scheduledTime)!==id)return;
  // Unique slot prevents duplicate API consumption; no automatic retry within slot.
  const claim=await env.DB.prepare("INSERT OR IGNORE INTO observations(slot,captured_at,status) VALUES(?,?,'running')").bind(id,now).run();
  if(!claim.meta.changes)return;
  try{
    const response=await fetch(SOURCE,{headers:{Accept:'application/json'},redirect:'follow',signal:AbortSignal.timeout(20000)});
    if(!response.ok)throw new Error('Auren HTTP '+response.status);
    const d=await response.json(),captured=Date.now(),s=normalize(d,captured);
    if(s.at!==id)throw new Error('Finestra cambiata durante acquisizione');
    const previous=await env.DB.prepare('SELECT * FROM observations WHERE slot=?').bind(id-STEP).first();
    const capital=await env.DB.prepare("SELECT COALESCE(SUM(pnl),0) AS total FROM observations WHERE trade_state='closed'").first();
    let balance=START+Number(capital?.total||0), result=closeTrade(previous,s,captured);
    if(result?.state==='closed')balance+=result.pnl;
    // Do not open positions on Saturday/Sunday UTC or without adequate capital.
    // This conservative filter is not a full market calendar.
    const weekday=new Date(id).getUTCDay(),eligible=weekday!==0&&weekday!==6&&s.action!=='wait'&&balance>=NOTIONAL;
    const batch=[
      env.DB.prepare("UPDATE observations SET captured_at=?,status='ok',action=?,price=?,verified=?,quote_time=?,quality=?,regime=?,score=?,threshold=?,features=?,open_notional=?,trade_state=? WHERE slot=?").bind(captured,s.action,s.price,s.verified,s.sourceTime,s.quality,s.regime,s.score,s.threshold,s.features,eligible?NOTIONAL:0,eligible?'open':'none',id),
      env.DB.prepare("UPDATE observations SET trade_state='unresolved' WHERE trade_state='open' AND slot<?").bind(id-STEP)
    ];
    if(result)batch.push(env.DB.prepare("UPDATE observations SET trade_state=?,pnl=?,trade_verified=?,exit_price=?,exit_slot=? WHERE slot=? AND trade_state='open'").bind(result.state,result.pnl,result.verified,result.state==='closed'?s.price:null,result.state==='closed'?id:null,id-STEP));
    await env.DB.batch(batch);
  }catch(e){await env.DB.batch([env.DB.prepare("UPDATE observations SET status='error',error=? WHERE slot=?").bind(String(e.message||e).slice(0,200),id),env.DB.prepare("UPDATE observations SET trade_state='unresolved' WHERE trade_state='open' AND slot<?").bind(id)]);throw e}
}
async function report(env){
 const totals=await env.DB.prepare("SELECT COUNT(*) AS cycles,SUM(status='ok') AS ok,SUM(status='error') AS errors,SUM(status='running') AS running,SUM(action='wait') AS waits,SUM(trade_state='open') AS opened,SUM(trade_state='unresolved') AS unresolved,SUM(trade_state='closed') AS closed,SUM(trade_state='closed' AND trade_verified=1) AS verified_closed,SUM(trade_state='closed' AND pnl>0) AS wins,SUM(trade_state='closed' AND pnl<0) AS losses,COALESCE(SUM(CASE WHEN trade_state='closed' THEN pnl ELSE 0 END),0) AS pnl,COALESCE(SUM(CASE WHEN trade_state='closed' AND trade_verified=1 THEN pnl ELSE 0 END),0) AS verified_pnl FROM observations").first();
 const recent=await env.DB.prepare("SELECT slot,captured_at,status,error,action,price,quality,regime,verified,trade_state,pnl,trade_verified,open_notional FROM observations ORDER BY slot DESC LIMIT 100").all();
 const daily=await env.DB.prepare("SELECT strftime('%Y-%m-%d',slot/1000,'unixepoch') AS day,COUNT(*) AS cycles,SUM(status='error') AS errors,SUM(trade_state='closed') AS closed,COALESCE(SUM(pnl),0) AS pnl FROM observations WHERE slot>=? GROUP BY day ORDER BY day DESC LIMIT 30").bind(Date.now()-30*86400000).all();
 const groups=await env.DB.prepare("SELECT action,regime,CASE WHEN quality>=75 THEN '75+' WHEN quality>=65 THEN '65–74' WHEN quality>=58 THEN '58–64' ELSE '<58/ND' END AS band,COUNT(*) AS n,SUM(pnl>0) AS wins,AVG(pnl) AS avg_pnl,SUM(pnl) AS pnl FROM observations WHERE trade_state='closed' AND slot>=? GROUP BY action,regime,band ORDER BY n DESC LIMIT 40").bind(Date.now()-90*86400000).all();
 return {service:'nexus-auren-lab',enabled:env.MONITOR_ENABLED==='true',asOf:iso(Date.now()),source:SOURCE,config:{capital:START,notional:NOTIONAL,roundTripCost:COST,mode:'paper-indicative'},totals:{...totals,balance:START+Number(totals?.pnl||0)},recent:recent.results,daily:daily.results,groups:groups.results,limitations:['Il prezzo di Auren è una quotazione indicativa, non un fill di broker.','In assenza di timestamp sorgente, le operazioni non sono verificate.','Costi convenzionali 0,05% complessivi, senza leva.','Slot mancanti o ritardati non sono recuperati con prezzi successivi.','Filtro weekend UTC prudenziale, non calendario ufficiale.']};
}

// V0.5: immutable forward experiments, derived from the same observation ledger.
// Original baseline, cron, source requests and original table remain unchanged.
const MAX_ROWS=5000;
function parseExperiment(v){
 const name=typeof v?.name==='string'?v.name.trim():'',capital=v?.capital,notional=v?.notional,costPercent=v?.costPercent,leverage=v?.leverage??0;
 if(!name||name.length>60||!Number.isFinite(capital)||capital<10||capital>10000000||!Number.isFinite(notional)||notional<1||notional>capital||!Number.isFinite(costPercent)||costPercent<0||costPercent>5||!Number.isInteger(leverage)||leverage<0||leverage>100)throw new Error('Parametri non validi: capitale 10–10.000.000 USD, importo 1–capitale, costi 0–5%, leva intera 0–100.');
 return {name,capital:Math.round(capital*100)/100,notional:Math.round(notional*100)/100,cost:costPercent/100,leverage};
}
function simulate(run,rows,now){
 const modern=run.version>=2,leverage=modern?Number(run.leverage??0):0,multiplier=Math.max(1,leverage),exposure=run.notional*multiplier;let marginExhausted=0;
 let balance=run.capital,peak=balance,drawdown=0,drawdownPct=0,profits=0,losses=0,wins=0,closed=0,verified=0,waits=0,unresolved=0,errors=0,open=null,history=[],equity=[{slot:run.start_slot,balance}],last=null;
 for(const r of rows){
   if(r.slot<run.start_slot||run.end_slot!=null&&r.slot>run.end_slot)continue;
   if(open){
     if(r.status==='running'&&r.slot===open.slot+STEP&&now-r.slot<MAX_LATE){last=r;continue;}
     let exact=r.slot===open.slot+STEP&&r.status==='ok'&&validPrice(r.price)&&Math.abs(r.captured_at-open.captured_at-STEP)<=5*60000;
     if(exact){let raw=exposure*((r.price-open.price)/open.price*(open.action==='buy'?1:-1)-run.cost),exhausted=modern&&raw<=-run.notional,pnl=rounded(modern?Math.max(-run.notional,raw):raw);if(exhausted)marginExhausted++;balance+=pnl;closed++;if(pnl>0){wins++;profits+=pnl}else if(pnl<0)losses-=pnl;
       const v=Boolean(open.verified&&r.verified&&Date.parse(r.quote_time)>Date.parse(open.quote_time));if(v)verified++;
       peak=Math.max(peak,balance);drawdown=Math.max(drawdown,peak-balance);drawdownPct=Math.max(drawdownPct,peak>0?(peak-balance)/peak*100:0);
       history.push({slot:open.slot,exit_slot:r.slot,action:open.action,price:open.price,exit_price:r.price,quality:open.quality,pnl,state:'closed',verified:v,margin:run.notional,exposure,leverage,marginExhausted:exhausted});equity.push({slot:r.slot,balance:rounded(balance)});
     }else{unresolved++;history.push({slot:open.slot,action:open.action,price:open.price,state:'unresolved',pnl:null})}open=null;
   }
   last=r;if(r.status==='error')errors++;if(r.status!=='ok')continue;
   if(r.action==='wait')waits++;
   if(run.end_slot!=null&&r.slot>=run.end_slot)continue;
   const wd=new Date(r.slot).getUTCDay();if(wd!==0&&wd!==6&&['buy','sell'].includes(r.action)&&validPrice(r.price)&&balance>=run.notional)open=r;
 }
 if(open&&now>open.slot+STEP+MAX_LATE){unresolved++;history.push({slot:open.slot,action:open.action,price:open.price,state:'unresolved',pnl:null});open=null}
 if(open)history.push({slot:open.slot,action:open.action,price:open.price,state:'open',pnl:null});
 return {leverage,exposure,marginExhausted,balance:rounded(balance),pnl:rounded(balance-run.capital),returnPct:rounded((balance-run.capital)/run.capital*100),closed,wins,verified,waits,errors,unresolved,opened:open?1:0,profitFactor:losses>0?rounded(profits/losses):null,drawdown:rounded(drawdown),drawdownPct:rounded(drawdownPct),history:history.slice(-150).reverse(),equity:equity.length>500?equity.filter((_,i)=>i===0||i===equity.length-1||i%Math.ceil(equity.length/498)===0):equity,lastSlot:last?.slot??null};
}
async function experiments(env,id){
 const rows=await env.DB.prepare('SELECT *,leverage AS leverage FROM experiments ORDER BY start_slot DESC LIMIT 100').all();
 const list=rows.results,run=id?await env.DB.prepare('SELECT * FROM experiments WHERE id=?').bind(id).first():list[0]||null;
 if(id&&!run)return null;if(!run)return {version:6,list,run:null,stats:null};
 const obs=await env.DB.prepare('SELECT slot,captured_at,status,action,price,quality,verified,quote_time FROM observations WHERE slot>=? AND slot<=? ORDER BY slot ASC LIMIT ?').bind(run.start_slot,run.end_slot??slot(Date.now()),MAX_ROWS+1).all();
 const truncated=obs.results.length>MAX_ROWS;
 return {version:6,list,run,stats:simulate(run,obs.results.slice(0,MAX_ROWS),truncated?obs.results[MAX_ROWS-1].slot+STEP:Date.now()),truncated,method:'Forward replay M30; sessioni V2 con margine isolato e perdita limitata al margine al prezzo M30 successivo; non simula liquidazioni intraperiodo, spread dinamico, slippage o condizioni broker. Sessioni precedenti immutate.'};
}
async function createExperiment(env,body){
 const v=parseExperiment(body),now=Date.now(),begin=slot(now)+STEP,id=crypto.randomUUID();
 await env.DB.batch([
  env.DB.prepare('UPDATE experiments SET end_slot=? WHERE end_slot IS NULL').bind(begin),
  env.DB.prepare('INSERT INTO experiments(id,name,created_at,start_slot,capital,notional,cost,version,leverage) VALUES(?,?,?,?,?,?,?,2,?)').bind(id,v.name,now,begin,v.capital,v.notional,v.cost,v.leverage)
 ]);
 return {id,start_slot:begin};
}
export default {
 async scheduled(event,env,ctx){ctx.waitUntil(cycle(env,event.scheduledTime))},
 async fetch(req,env){const origin=req.headers.get('Origin'),allowed=env.APP_ORIGIN||'https://xelum.github.io';const headers={'Access-Control-Allow-Origin':allowed,'Access-Control-Allow-Headers':'Authorization, Content-Type','Access-Control-Allow-Methods':'GET, POST, OPTIONS','Cache-Control':'no-store','Content-Type':'application/json; charset=utf-8','Vary':'Origin'};const json=(v,s=200)=>new Response(JSON.stringify(v),{status:s,headers});if(origin&&origin!==allowed)return json({error:'Origine non autorizzata'},403);if(req.method==='OPTIONS')return new Response(null,{status:204,headers});if(!env.ACCESS_TOKEN||req.headers.get('Authorization')!=='Bearer '+env.ACCESS_TOKEN)return json({error:'Non autorizzato'},401);
 const url=new URL(req.url);
 if(req.method==='GET'&&url.pathname==='/report'){try{return json(await report(env))}catch{return json({error:'Database non configurato o non disponibile'},503)}}
 if(url.pathname!=='/experiments')return json({error:'Endpoint non disponibile'},404);
 if(req.method==='GET'){try{const d=await experiments(env,url.searchParams.get('id'));return d?json(d):json({error:'Sessione non trovata'},404)}catch{return json({error:'Migrazione V0.6 non eseguita o database non disponibile'},503)}}
 if(req.method==='POST'){let v;try{const raw=await req.text();if(raw.length>2000)throw Error('Richiesta troppo grande');v=JSON.parse(raw);parseExperiment(v)}catch(e){return json({error:e.message||'Parametri non validi'},400)}try{return json(await createExperiment(env,v),201)}catch{return json({error:'Impossibile creare la sessione: verifica la migrazione oppure attendi la prossima finestra M30 se ne hai già creata una.'},409)}}
 return json({error:'Metodo non disponibile'},405)
 }
};
