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
export default {
 async scheduled(event,env,ctx){ctx.waitUntil(cycle(env,event.scheduledTime))},
 async fetch(req,env){const origin=req.headers.get('Origin'),allowed=env.APP_ORIGIN||'https://xelum.github.io';const headers={'Access-Control-Allow-Origin':allowed,'Access-Control-Allow-Headers':'Authorization','Access-Control-Allow-Methods':'GET, OPTIONS','Cache-Control':'no-store','Content-Type':'application/json; charset=utf-8','Vary':'Origin'};const json=(v,s=200)=>new Response(JSON.stringify(v),{status:s,headers});if(origin&&origin!==allowed)return json({error:'Origine non autorizzata'},403);if(req.method==='OPTIONS')return new Response(null,{status:204,headers});if(!env.ACCESS_TOKEN||req.headers.get('Authorization')!=='Bearer '+env.ACCESS_TOKEN)return json({error:'Non autorizzato'},401);if(req.method!=='GET'||new URL(req.url).pathname!=='/report')return json({error:'Endpoint non disponibile'},404);try{return json(await report(env))}catch{return json({error:'Database non configurato o non disponibile'},503)}}
};
