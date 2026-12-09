/* Grid Patrol M11: Top Pilots leaderboard API (Vercel Node function).
   Store: Neon Postgres (Vercel Marketplace, Free plan) via @neondatabase/serverless, env POSTGRES_URL (pooled) or DATABASE_URL.
   Tables (created on first call): gp11_scores (initials + score + Central day/week), gp11_tok (used run tokens), gp11_rl (rate-limit counters). Old tokens/counters are cleaned up.
   Secret: LB_SECRET (HMAC for run tokens and the hashed rate-limit keys). Nothing secret is ever logged or returned.
   Players send 3-letter initials only (A-Z). No names, emails or other personal info are accepted or stored.
   GET  /api/lb?m=pl|tour               -> top 10 Today / This week / All-time (America/Chicago days, weeks start Monday)
   GET  /api/lb?op=rank&m=pl&s=1234     -> where that score would rank (ties share the better rank)
   POST /api/lb {"op":"start","m":"pl"} -> signed single-use run token
   POST /api/lb {"op":"submit","token":..,"i":"ABC","s":1234,"d":{..score parts..}}
   The top 10 is the whole board: there is no page parameter. Order is score, then earlier time, then id.
   A rejected score still consumes its token. The same accepted payload can be retried; a different payload cannot.
   Score rows are not pruned. KEEP would drop all-time ranks past 200, which is left for the owner to decide. */
'use strict';
const crypto=require('crypto');
const BLOCK=new Set(["ANL","ANS","ARS","ASS","AZZ","BCH","BCK","BJS","BUM","CHK","CLT","CNT","COC","COK","COQ","CRK","CUC","CUK","CUM","CUN","DCK","DIC","DIK","DIX","DTF","DYK","FAG","FAP","FCK","FCU","FFS","FKN","FKR","FKU","FKY","FML","FUC","FUG","FUK","FUQ","FUU","FUX","GAY","GOK","GYP","HAG","HIV","HLL","HOE","HOR","JAP","JEW","JIZ","KIK","KKK","KNT","KOK","KUM","KYS","LSD","MUF","NAZ","NGA","NGG","NGR","NIG","NIP","PCP","PEE","PHK","PIS","PMS","PNS","POO","POS","PRN","PUD","PUS","RAP","RET","SEX","SHI","SHT","SLT","SOB","SPC","SPK","STD","SUK","SUX","SXY","TIT","TRD","TWT","VAG","WAD","WOP","WTF","XXX"]);
const ORIGINS=new Set(['https://drussell50.github.io','https://grid-patrol-drussell.vercel.app','https://grid-patrol.vercel.app','https://grid-patrol-git-main-drussell.vercel.app'].concat(String(process.env.LB_EXTRA_ORIGINS||'').split(',').map(s=>s.trim()).filter(Boolean)));
const TTL_S=1800,KEEP=200,SLACK=3,SKEW_MS=5000,MAX_BODY=4096,BODY_MS=2000;
/* M15 reading pause: the game holds ~3 s after each power-line scan (find) and after each campus-tour ring except the last (that ends the run).
   Clients (M15+) send d.pc (number of pauses) and d.pz (total paused ms). Rule, applied after the normal checks:
     - neither key present (M14 and older clients): pause = 0, validated exactly as before;
     - only one of the two present, either not an integer: 422 'pause';
     - 0 <= pc <= pauses the run could have had: power line pc <= f (finds); tour pc <= n-1 when all 7 rings were flown, else pc <= n;
     - 0 <= pz <= pc*PAUSE_CAP_MS (PAUSE_CAP_MS = 3500 per pause; the client countdown is 3000 ms); pc=0 requires pz=0: else 422 'pause';
     - the paused time is left out of the run's time: need' = need + pz/1000, reject 'too-quick' when age < need'. */
const PAUSE_CAP_MS=3500;
/* M22 (Dec 8): the power line no longer pauses after a scan (a toast shows instead and the game timer keeps running), so an M22+ power-line
   client sends d.np=1 with pc=0 and pz=0 and its run time is checked with no paused allowance at all: need' = need (the M14 rule). np is only
   valid for 'pl', must be exactly 1, and then pc and pz must both be present and exactly 0, else 422 'pause'. Clients without np (M15-M21
   pages still open) keep the rule above. That rule can only ADD paused time to the required run time (need' = need + pz/1000), so sending
   or omitting np never lowers the time a score needs: the protection level is unchanged. Tour ring pauses are unchanged. */
/* M22b (Dec 8): player pause menu (and auto-pause when the tab is hidden). While paused the game timer is frozen, so the client reports
   d.uc (number of user pauses) and d.uz (total user-paused ms) and the server leaves that time out of the run exactly like pz:
   need' = need + (pz + uz)/1000. Rule: neither key present: uz = 0 (all older clients); otherwise both must be integers with
   0 <= uc <= USER_PAUSE_MAX, 0 <= uz <= TTL_S*1000, uc=0 requires uz=0 and uc>0 requires uz >= uc (every pause lasts >= 1 ms), else 422 'pause'.
   Valid for both missions, with or without np. Like pz, uz can only ADD to the time a score needs (the token TTL still bounds the run),
   so a pause can never let a score through faster: the protection level is unchanged. */
const USER_PAUSE_MAX=30;
function userPause(d){
 const hc=d.uc!==undefined,hz=d.uz!==undefined;
 if(!hc&&!hz)return 0;
 const uc=int(d.uc),uz=int(d.uz);
 if(uc==null||uz==null||uc<0||uc>USER_PAUSE_MAX||uz<0||uz>TTL_S*1000||(uc===0&&uz!==0)||uz<uc)return 'pause';
 return uz}
function pauseOf(m,d){
 const u=userPause(d);if(typeof u==='string')return u;
 const r=readPause(m,d);if(typeof r==='string')return r;
 return {ms:r.ms+u}}
function readPause(m,d){
 if(d.np!==undefined){if(m!=='pl'||d.np!==1)return 'pause';if(int(d.pc)!==0||int(d.pz)!==0)return 'pause';return {ms:0}}
 const hc=d.pc!==undefined,hz=d.pz!==undefined;
 if(!hc&&!hz)return {ms:0};
 const pc=int(d.pc),pz=int(d.pz);
 if(pc==null||pz==null)return 'pause';
 const maxPc=m==='pl'?int(d.f):(int(d.n)===7?6:int(d.n));
 if(maxPc==null||pc<0||pc>maxPc||pz<0||pz>pc*PAUSE_CAP_MS)return 'pause';
 return {ms:pz}}
const LIM={start:[200,600],submit:[60,600],read:[120,60],junk:[60,60]};
/* plausible maximums, from the game's own score formulas:
   power line: 100 per find (6 targets + 6 bonus flags), AI scan bonus 150 (once), safe dig 200 (once), reach the data center 250 + 10 per second left; 120 s timer.
     fastest possible reach: 1115 m at the drone's 30.3 m/s top speed = 37 s; cap used 45 m/s -> at most 95 s left.
   campus tour: 100 per ring (7), finish 200 + 10 per second left; 150 s timer. 1154 m ring path; cap used 40 m/s -> at most 123 s left. */
const MIS={
 /* M28: ds = the player started the guided dig themselves (+100, only with a completed dig g=1; absent = 0 for older clients) */
 pl:{limit:120,maxLeft:95,max:12*100+150+200+100+250+95*10,
  check(s,d){const f=int(d.f),a=int(d.a),g=int(d.g),r=int(d.r),l=int(d.l),ds=d.ds==null?0:int(d.ds);
   if([f,a,g,r,l,ds].some(x=>x==null))return 'parts';
   if(f<0||f>12||a<0||a>1||g<0||g>1||r<0||r>1||l<0||l>120||ds<0||ds>1)return 'parts-range';
   if(ds&&!g)return 'parts-dig';
   if(r&&l>this.maxLeft)return 'too-fast';
   if(!r&&l!==0)return 'parts-left';
   if(s!==f*100+a*150+g*200+ds*100+(r?l*10+250:0))return 'formula';
   return {need:r?this.limit-l-SLACK:this.limit-SLACK}}},
 tour:{limit:150,maxLeft:123,max:7*100+200+123*10,
  check(s,d){const n=int(d.n),l=int(d.l);
   if(n==null||l==null)return 'parts';
   if(n<0||n>7||l<0||l>150)return 'parts-range';
   const ok=n===7;
   if(ok&&l>this.maxLeft)return 'too-fast';
   if(!ok&&l!==0)return 'parts-left';
   if(s!==n*100+(ok?l*10+200:0))return 'formula';
   return {need:ok?this.limit-l-SLACK:this.limit-SLACK}}}
};
/* M17: own-property mission lookup ('__proto__', 'constructor', 'toString' etc. are not missions) */
function mis(m){return typeof m==='string'&&Object.prototype.hasOwnProperty.call(MIS,m)?MIS[m]:null}
function int(x){return (typeof x==='number'&&Number.isInteger(x))?x:null}
function letters(i){return typeof i==='string'&&/^[A-Z]{3}$/.test(i)}
function okIni(i){return letters(i)&&!BLOCK.has(i)}
function asObj(d){return (d&&typeof d==='object'&&!Array.isArray(d))?d:{}}
const b64u=b=>Buffer.from(b).toString('base64url');
function secret(){const s=process.env.LB_SECRET;return s&&s.length>=32?s:null}
function hmac(k,m){return crypto.createHmac('sha256',k).update(m).digest()}
function signTok(k,p){const body=b64u(JSON.stringify(p));return body+'.'+b64u(hmac(k,'gp11.'+body))}
function readTok(k,t){try{
 if(typeof t!=='string'||t.length>400||t.length<20)return null;const i=t.indexOf('.');if(i<1||t.indexOf('.',i+1)!==-1)return null;
 const body=t.slice(0,i),sig=Buffer.from(t.slice(i+1),'base64url'),want=hmac(k,'gp11.'+body);
 if(sig.length!==want.length||!crypto.timingSafeEqual(sig,want))return null;
 const p=JSON.parse(Buffer.from(body,'base64url').toString());
 if(!p||typeof p!=='object'||Array.isArray(p)||p.v!==1||!mis(p.m))return null;
 if(typeof p.n!=='string'||!/^[A-Za-z0-9_-]{8,40}$/.test(p.n))return null;
 if(typeof p.t!=='number'||!Number.isSafeInteger(p.t))return null;
 return p}catch(e){return null}}
let SQL=null,READY=null;
function storeCfg(){if(globalThis.__GP11_TEST_RESET){READY=null;globalThis.__GP11_TEST_RESET=false}
 if(globalThis.__GP11_TEST_SQL)return globalThis.__GP11_TEST_SQL; /* local tests only; nothing in production sets this */
 const url=process.env.POSTGRES_URL||process.env.DATABASE_URL;if(!url)return null;
 if(!SQL){const {neon}=require('@neondatabase/serverless');const s=neon(url);SQL=async(q,p)=>{const r=await s.query(q,p||[]);return Array.isArray(r)?r:(r&&r.rows)||[]}}
 return SQL}
async function init(q){if(!READY)READY=(async()=>{
 await Promise.all([
  q('CREATE TABLE IF NOT EXISTS gp11_scores (id BIGSERIAL PRIMARY KEY, m TEXT NOT NULL, ini CHAR(3) NOT NULL, s INTEGER NOT NULL CHECK (s > 0), ts TIMESTAMPTZ NOT NULL DEFAULT now(), day DATE NOT NULL, week DATE NOT NULL, k TEXT NOT NULL, tok TEXT)'),
  q('CREATE TABLE IF NOT EXISTS gp11_tok (n TEXT PRIMARY KEY, exp TIMESTAMPTZ NOT NULL)'),
  q('CREATE TABLE IF NOT EXISTS gp11_rl (k TEXT PRIMARY KEY, n INTEGER NOT NULL, exp TIMESTAMPTZ NOT NULL)')]);
 await q('ALTER TABLE gp11_scores ADD COLUMN IF NOT EXISTS tok TEXT');
 await Promise.all([
  q('CREATE INDEX IF NOT EXISTS gp11_scores_all ON gp11_scores (m, s DESC, ts)'),
  q('CREATE INDEX IF NOT EXISTS gp11_scores_day ON gp11_scores (m, day, s DESC, ts)'),
  q('CREATE INDEX IF NOT EXISTS gp11_scores_week ON gp11_scores (m, week, s DESC, ts)'),
  q('CREATE UNIQUE INDEX IF NOT EXISTS gp11_scores_tok ON gp11_scores (tok)')])})().catch(e=>{READY=null;throw e});
 await READY;
 if(Math.random()<0.03){q('/* gp-sweep-rl */ DELETE FROM gp11_rl WHERE exp < now()').catch(()=>{});q('/* gp-sweep-tok */ DELETE FROM gp11_tok WHERE exp < now()').catch(()=>{})}}
const FMT=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Chicago',year:'numeric',month:'2-digit',day:'2-digit',weekday:'short'});
function ct(t){const p={};for(const x of FMT.formatToParts(new Date(t)))p[x.type]=x.value;const wd=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].indexOf(p.weekday);
 if(wd<0||!/^\d{4}$/.test(p.year||'')||!/^\d{2}$/.test(p.month||'')||!/^\d{2}$/.test(p.day||''))throw new Error('clock');
 return {day:p.year+'-'+p.month+'-'+p.day,week:new Date(Date.UTC(+p.year,+p.month-1,+p.day-wd)).toISOString().slice(0,10)}}
function firstIp(v){if(Array.isArray(v))v=v.join(',');const s=String(v==null?'':v).split(',')[0].trim();return s}
function ipOf(req){const h=req.headers||{};
 return firstIp(h['x-vercel-forwarded-for'])||firstIp(h['x-real-ip'])||firstIp(h['x-forwarded-for'])||(req.socket&&req.socket.remoteAddress)||'?'}
function ipHash(k,req){return hmac(k,'ip|'+ipOf(req)).toString('hex').slice(0,20)}
async function limited(q,kind,ih){const [n,w]=LIM[kind],nowS=Date.now()/1000,b=Math.floor(nowS/w),elapsed=nowS-b*w,key=kind+':'+ih+':'+b,prev=kind+':'+ih+':'+(b-1);
 const r=await q("/* gp-rl */ WITH upd AS (INSERT INTO gp11_rl (k,n,exp) VALUES ($1,1,now() + make_interval(secs => $2)) ON CONFLICT (k) DO UPDATE SET n = gp11_rl.n + 1 RETURNING n) SELECT upd.n AS n, (SELECT p.n FROM gp11_rl p WHERE p.k=$3) AS p FROM upd",[key,w*2+60,prev]);
 const cur=Number(r&&r[0]&&r[0].n),prevN=r&&r[0]&&r[0].p!=null?Number(r[0].p):0;
 if(!Number.isFinite(cur)||!Number.isFinite(prevN))throw new Error('rate');
 return {limited:cur+prevN*(w-elapsed)/w>n,retry:Math.max(1,Math.ceil(w-elapsed))}}
function rows(a){return a.map(x=>({i:String(x.ini).trim(),s:Number(x.s),k:String(x.k)}))}
function send(res,code,obj,origin){if(res.writableEnded||res.headersSent)return;res.statusCode=code;res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('Cache-Control','no-store, max-age=0');res.setHeader('X-Content-Type-Options','nosniff');
 if(origin&&ORIGINS.has(origin)){res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Access-Control-Allow-Methods','GET, POST, OPTIONS');res.setHeader('Access-Control-Allow-Headers','Content-Type');res.setHeader('Access-Control-Max-Age','86400')}
 res.setHeader('Vary','Origin');res.end(code===204?'':JSON.stringify(obj))}
function tooMany(res,origin,retry){res.setHeader('Retry-After',String(retry));return send(res,429,{ok:false,err:'rate'},origin)}
function plain(o){return !!o&&typeof o==='object'&&!Array.isArray(o)&&!Buffer.isBuffer(o)}
async function readBody(req){const cl=req.headers&&req.headers['content-length'];
 if(cl!=null&&cl!==''&&(!/^\d+$/.test(String(cl))||Number(cl)>MAX_BODY))throw new Error('big');
 let b=req.body;if(b!=null&&typeof b.then==='function')b=await b;
 if(b!=null){if(typeof b==='string'){if(Buffer.byteLength(b)>MAX_BODY)throw new Error('big');return JSON.parse(b||'{}')}
  if(Buffer.isBuffer(b)){if(b.length>MAX_BODY)throw new Error('big');return JSON.parse(b.toString()||'{}')}
  if(!plain(b))throw new Error('body');if(Buffer.byteLength(JSON.stringify(b))>MAX_BODY)throw new Error('big');return b}
 return await new Promise((ok,bad)=>{let bufs=[],n=0,done=false;
  const fail=e=>{if(done)return;done=true;clearTimeout(tm);bad(e)};
  const tm=setTimeout(()=>{fail(new Error('timeout'));if(req.destroy)req.destroy()},BODY_MS);
  req.on('data',c=>{if(done)return;const chunk=Buffer.isBuffer(c)?c:Buffer.from(String(c));n+=chunk.length;if(n>MAX_BODY){fail(new Error('big'));if(req.destroy)req.destroy();return}bufs.push(chunk)});
  req.on('end',()=>{if(done)return;done=true;clearTimeout(tm);try{ok(JSON.parse(Buffer.concat(bufs).toString()||'{}'))}catch(e){bad(e)}});
  req.on('error',fail)})}
async function boards(q,m,t){const c=ct(t),Q='/* gp-boards */ SELECT ini,s,k FROM gp11_scores WHERE m=$1',O=' ORDER BY s DESC, ts ASC, id ASC LIMIT 10';
 const [d,w,a]=await Promise.all([q(Q+' AND day=$2'+O,[m,c.day]),q(Q+' AND week=$2'+O,[m,c.week]),q(Q+O,[m])]);
 return {day:rows(d),week:rows(w),all:rows(a),dayKey:c.day,weekKey:c.week}}
async function ranks(q,m,s,t){const c=ct(t);const r=await q('/* gp-rank */ SELECT (SELECT count(*) FROM gp11_scores WHERE m=$1 AND day=$2 AND s>$4) AS d, (SELECT count(*) FROM gp11_scores WHERE m=$1 AND week=$3 AND s>$4) AS w, (SELECT count(*) FROM gp11_scores WHERE m=$1 AND s>$4) AS a',[m,c.day,c.week,s]);
 const d=Number(r&&r[0]&&r[0].d),w=Number(r&&r[0]&&r[0].w),a=Number(r&&r[0]&&r[0].a);
 if(!Number.isFinite(d)||!Number.isFinite(w)||!Number.isFinite(a))throw new Error('rank');
 return {day:d+1,week:w+1,all:a+1}}
async function burn(q,n){const r=await q("/* gp-burn */ INSERT INTO gp11_tok (n,exp) VALUES ($1, now() + make_interval(secs => $2)) ON CONFLICT (n) DO NOTHING RETURNING n",[n,TTL_S+600]);return r.length>0}
async function loadPlaced(q,n){const r=await q('/* gp-load */ SELECT k,s,ini,m FROM gp11_scores WHERE tok=$1',[n]);return r[0]||null}
async function commitScore(q,n,row){const r=await q(`/* gp-commit */ WITH tok AS (
 INSERT INTO gp11_tok (n,exp) VALUES ($1, now() + make_interval(secs => $2)) ON CONFLICT (n) DO NOTHING RETURNING n),
 ins AS (INSERT INTO gp11_scores (m,ini,s,day,week,k,tok) SELECT $3,$4,$5,$6::date,$7::date,$8,$1 WHERE EXISTS (SELECT 1 FROM tok) RETURNING k)
 SELECT (SELECT n FROM tok) AS n, (SELECT k FROM ins) AS k`,[n,TTL_S+600,row.m,row.i,row.s,row.day,row.week,row.k]);return r[0]||{}}
function sameScore(prev,row){return !!prev&&String(prev.m)===row.m&&String(prev.ini).trim()===row.i&&Number(prev.s)===row.s}
async function placeScore(q,n,row){for(let attempt=0;attempt<2;attempt++){try{
  const r=await commitScore(q,n,row);
  if(r&&r.n&&r.k)return {k:String(r.k)};
  const prev=await loadPlaced(q,n);
  if(!prev)return null;
  if(!sameScore(prev,row))return {conflict:true};
  return {k:String(prev.k),replay:true}}catch(e){let prev=null;try{prev=await loadPlaced(q,n)}catch(e2){prev=null}
  if(prev)return sameScore(prev,row)?{k:String(prev.k),replay:true}:{conflict:true};
  if(attempt===1)throw e}}}
async function readPair(q,m,s,t){try{return await Promise.all([ranks(q,m,s,t),boards(q,m,t)])}catch(e){return await Promise.all([ranks(q,m,s,t),boards(q,m,t)])}}
module.exports=async function handler(req,res){
 const origin=req.headers&&(req.headers.origin||req.headers.Origin);
 try{
  if(origin&&!ORIGINS.has(origin))return send(res,403,{ok:false,err:'origin'});
  if(req.method==='OPTIONS')return send(res,204,null,origin);
  const k=secret(),cfg=storeCfg();
  if(!k)return send(res,503,{ok:false,err:'not-configured'},origin);
  if(!cfg)return send(res,503,{ok:false,err:'store-offline'},origin);
  await init(cfg);
  const ih=ipHash(k,req),now=Date.now();
  if(req.method==='GET'){
   let sp;try{sp=new URL(req.url||'/','http://x').searchParams}catch(e){return send(res,400,{ok:false,err:'mission'},origin)}
   const lim=await limited(cfg,'read',ih);if(lim.limited)return tooMany(res,origin,lim.retry);
   const m=sp.get('m');if(!mis(m))return send(res,400,{ok:false,err:'mission'},origin);
   if(sp.get('op')==='rank'){const s=Number(sp.get('s'));if(!Number.isInteger(s)||s<0||s>MIS[m].max)return send(res,400,{ok:false,err:'score'},origin);return send(res,200,{ok:true,m,rank:await ranks(cfg,m,s,now)},origin)}
   return send(res,200,Object.assign({ok:true,m},await boards(cfg,m,now)),origin)}
  if(req.method!=='POST'){res.setHeader('Allow','GET, POST, OPTIONS');return send(res,405,{ok:false,err:'method'},origin)}
  let b;try{b=await readBody(req)}catch(e){const lim=await limited(cfg,'junk',ih);if(lim.limited)return tooMany(res,origin,lim.retry);return send(res,400,{ok:false,err:'body'},origin)}
  if(!plain(b)){const lim=await limited(cfg,'junk',ih);if(lim.limited)return tooMany(res,origin,lim.retry);return send(res,400,{ok:false,err:'body'},origin)}
  if(b.op==='start'){
   const lim=await limited(cfg,'start',ih);if(lim.limited)return tooMany(res,origin,lim.retry);
   if(!mis(b.m))return send(res,400,{ok:false,err:'mission'},origin);
   return send(res,200,{ok:true,token:signTok(k,{v:1,m:b.m,t:now,n:crypto.randomBytes(12).toString('base64url')}),ttl:TTL_S},origin)}
  if(b.op==='submit'){
   const lim=await limited(cfg,'submit',ih);if(lim.limited)return tooMany(res,origin,lim.retry);
   const p=readTok(k,b.token);if(!p)return send(res,401,{ok:false,err:'token'},origin);
   const M=MIS[p.m],ageMs=now-p.t;
   if(ageMs<-SKEW_MS||ageMs>TTL_S*1000)return send(res,401,{ok:false,err:'token-expired'},origin);
   if(!okIni(b.i))return send(res,400,{ok:false,err:'initials'},origin);
   const d=asObj(b.d),s=b.s;
   const bad=async(err)=>{if(!await burn(cfg,p.n))return send(res,409,{ok:false,err:'token-used'},origin);return send(res,422,{ok:false,err},origin)};
   if(!Number.isInteger(s)||s<=0||s>M.max)return bad('score');
   const v=M.check(s,d);if(typeof v==='string')return bad(v);
   const pz=pauseOf(p.m,d);if(typeof pz==='string')return bad(pz);
   if(ageMs<v.need*1000+pz.ms)return bad('too-quick');
   const c=ct(now),k6=crypto.randomBytes(8).toString('hex');
   const placed=await placeScore(cfg,p.n,{m:p.m,i:b.i,s,day:c.day,week:c.week,k:k6});
   if(!placed||placed.conflict)return send(res,409,{ok:false,err:'token-used'},origin);
   const [rank,bd]=await readPair(cfg,p.m,s,now);
   return send(res,200,Object.assign({ok:true,m:p.m,rank,id:placed.k},bd),origin)}
  if(b.op==='del'){ /* operator cleanup of one test entry: signed with LB_SECRET offline, valid 10 min. Removes the newest match only. */
   const exp=int(b.exp),m=b.m,i=b.i,s=int(b.s);if(!mis(m)||!letters(i)||s==null||exp==null||exp<now||exp>now+600000)return send(res,400,{ok:false,err:'del'},origin);
   const want=hmac(k,'del|'+m+'|'+i+'|'+s+'|'+exp);let sig;try{sig=Buffer.from(String(b.sig||''),'base64url')}catch(e){return send(res,401,{ok:false,err:'sig'},origin)}
   if(sig.length!==want.length||!crypto.timingSafeEqual(sig,want))return send(res,401,{ok:false,err:'sig'},origin);
   const del=await cfg('/* gp-del */ DELETE FROM gp11_scores WHERE id = (SELECT id FROM gp11_scores WHERE m=$1 AND ini=$2 AND s=$3 ORDER BY ts DESC, id DESC LIMIT 1) RETURNING id',[m,i,s]);
   return send(res,200,{ok:true,removed:del.length},origin)}
  const junk=await limited(cfg,'junk',ih);if(junk.limited)return tooMany(res,origin,junk.retry);
  return send(res,400,{ok:false,err:'op'},origin)
 }catch(e){console.error('lb error',e&&e.name||'?');try{if(res&&!res.writableEnded&&!res.headersSent)return send(res,503,{ok:false,err:'unavailable'},origin)}catch(e2){}}
};
