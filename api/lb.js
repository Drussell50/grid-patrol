/* Grid Patrol M11: Top Pilots leaderboard API (Vercel Node function).
   Store: Neon Postgres (Vercel Marketplace, Free plan) via @neondatabase/serverless, env POSTGRES_URL (pooled) or DATABASE_URL.
   Tables (created on first call): gp11_scores (initials + score + Central day/week), gp11_tok (used run tokens), gp11_rl (rate-limit counters). Old tokens/counters are cleaned up.
   Secret: LB_SECRET (HMAC for run tokens and the hashed rate-limit keys). Nothing secret is ever logged or returned.
   Players send 3-letter initials only (A-Z). No names, emails or other personal info are accepted or stored.
   GET  /api/lb?m=pl|tour               -> top 10 Today / This week / All-time (America/Chicago days, weeks start Monday)
   GET  /api/lb?op=rank&m=pl&s=1234     -> where that score would rank
   POST /api/lb {"op":"start","m":"pl"} -> signed single-use run token
   POST /api/lb {"op":"submit","token":..,"i":"ABC","s":1234,"d":{..score parts..}} */
'use strict';
const crypto=require('crypto');
const BLOCK=new Set(["ANL","ANS","ARS","ASS","AZZ","BCH","BCK","BJS","BUM","CHK","CLT","CNT","COC","COK","COQ","CRK","CUC","CUK","CUM","CUN","DCK","DIC","DIK","DIX","DTF","DYK","FAG","FAP","FCK","FCU","FFS","FKN","FKR","FKU","FKY","FML","FUC","FUG","FUK","FUQ","FUU","FUX","GAY","GOK","GYP","HAG","HIV","HLL","HOE","HOR","JAP","JEW","JIZ","KIK","KKK","KNT","KOK","KUM","KYS","LSD","MUF","NAZ","NGA","NGG","NGR","NIG","NIP","PCP","PEE","PHK","PIS","PMS","PNS","POO","POS","PRN","PUD","PUS","RAP","RET","SEX","SHI","SHT","SLT","SOB","SPC","SPK","STD","SUK","SUX","SXY","TIT","TRD","TWT","VAG","WAD","WOP","WTF","XXX"]);
const ORIGINS=new Set(['https://drussell50.github.io','https://grid-patrol-drussell.vercel.app','https://grid-patrol.vercel.app','https://grid-patrol-git-main-drussell.vercel.app'].concat(String(process.env.LB_EXTRA_ORIGINS||'').split(',').map(s=>s.trim()).filter(Boolean)));
const TTL_S=1800,KEEP=200,SLACK=3;
/* M15 reading pause: the game holds ~3 s after each power-line scan (find) and after each campus-tour ring except the last (that ends the run).
   Clients (M15+) send d.pc (number of pauses) and d.pz (total paused ms). Rule, applied after the normal checks:
     - neither key present (M14 and older clients): pause = 0, validated exactly as before;
     - only one of the two present, either not an integer: 422 'pause';
     - 0 <= pc <= pauses the run could have had: power line pc <= f (finds); tour pc <= n-1 when all 7 rings were flown, else pc <= n;
     - 0 <= pz <= pc*PAUSE_CAP_MS (PAUSE_CAP_MS = 3500 per pause; the client countdown is 3000 ms); pc=0 requires pz=0: else 422 'pause';
     - the paused time is left out of the run's time: need' = need + pz/1000, reject 'too-quick' when age < need'. */
const PAUSE_CAP_MS=3500;
function pauseOf(m,d){
 const hc=d.pc!==undefined,hz=d.pz!==undefined;
 if(!hc&&!hz)return {pt:0};
 const pc=int(d.pc),pz=int(d.pz);
 if(pc==null||pz==null)return 'pause';
 const maxPc=m==='pl'?int(d.f):(int(d.n)===7?6:int(d.n));
 if(maxPc==null||pc<0||pc>maxPc||pz<0||pz>pc*PAUSE_CAP_MS)return 'pause';
 return {pt:pz/1000}}
const LIM={start:[40,600],submit:[8,600],read:[120,60]};
/* plausible maximums, from the game's own score formulas:
   power line: 100 per find (6 targets + 6 bonus flags), AI scan bonus 150 (once), safe dig 200 (once), reach the data center 250 + 10 per second left; 120 s timer.
     fastest possible reach: 1115 m at the drone's 30.3 m/s top speed = 37 s; cap used 45 m/s -> at most 95 s left.
   campus tour: 100 per ring (7), finish 200 + 10 per second left; 150 s timer. 1154 m ring path; cap used 40 m/s -> at most 123 s left. */
const MIS={
 pl:{limit:120,maxLeft:95,max:12*100+150+200+250+95*10,
  check(s,d){const f=int(d.f),a=int(d.a),g=int(d.g),r=int(d.r),l=int(d.l);
   if([f,a,g,r,l].some(x=>x==null))return 'parts';
   if(f<0||f>12||a<0||a>1||g<0||g>1||r<0||r>1||l<0||l>120)return 'parts-range';
   if(r&&l>this.maxLeft)return 'too-fast';
   if(!r&&l!==0)return 'parts-left';
   if(s!==f*100+a*150+g*200+(r?l*10+250:0))return 'formula';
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
const b64u=b=>Buffer.from(b).toString('base64url');
function secret(){const s=process.env.LB_SECRET;return s&&s.length>=32?s:null}
function hmac(k,m){return crypto.createHmac('sha256',k).update(m).digest()}
function signTok(k,p){const body=b64u(JSON.stringify(p));return body+'.'+b64u(hmac(k,'gp11.'+body))}
function readTok(k,t){if(typeof t!=='string'||t.length>400)return null;const i=t.indexOf('.');if(i<1)return null;const body=t.slice(0,i),sig=Buffer.from(t.slice(i+1),'base64url'),want=hmac(k,'gp11.'+body);
 if(sig.length!==want.length||!crypto.timingSafeEqual(sig,want))return null;try{return JSON.parse(Buffer.from(body,'base64url').toString())}catch(e){return null}}
let SQL=null,READY=null;
function storeCfg(){if(globalThis.__GP11_TEST_SQL)return globalThis.__GP11_TEST_SQL; /* local tests only; nothing in production sets this */
 const url=process.env.POSTGRES_URL||process.env.DATABASE_URL;if(!url)return null;
 if(!SQL){const {neon}=require('@neondatabase/serverless');const s=neon(url);SQL=async(q,p)=>{const r=await s.query(q,p||[]);return Array.isArray(r)?r:(r&&r.rows)||[]}}
 return SQL}
async function init(q){if(!READY)READY=(async()=>{
 await q('CREATE TABLE IF NOT EXISTS gp11_scores (id BIGSERIAL PRIMARY KEY, m TEXT NOT NULL, ini CHAR(3) NOT NULL, s INTEGER NOT NULL CHECK (s > 0), ts TIMESTAMPTZ NOT NULL DEFAULT now(), day DATE NOT NULL, week DATE NOT NULL, k TEXT NOT NULL)');
 await q('CREATE INDEX IF NOT EXISTS gp11_scores_all ON gp11_scores (m, s DESC, ts)');
 await q('CREATE INDEX IF NOT EXISTS gp11_scores_day ON gp11_scores (m, day, s DESC, ts)');
 await q('CREATE INDEX IF NOT EXISTS gp11_scores_week ON gp11_scores (m, week, s DESC, ts)');
 await q('CREATE TABLE IF NOT EXISTS gp11_tok (n TEXT PRIMARY KEY, exp TIMESTAMPTZ NOT NULL)');
 await q('CREATE TABLE IF NOT EXISTS gp11_rl (k TEXT PRIMARY KEY, n INTEGER NOT NULL, exp TIMESTAMPTZ NOT NULL)')})().catch(e=>{READY=null;throw e});
 await READY;
 if(Math.random()<0.03){q('DELETE FROM gp11_rl WHERE exp < now()').catch(()=>{});q('DELETE FROM gp11_tok WHERE exp < now()').catch(()=>{})}}
const FMT=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Chicago',year:'numeric',month:'2-digit',day:'2-digit',weekday:'short'});
function ct(t){const p={};for(const x of FMT.formatToParts(new Date(t)))p[x.type]=x.value;const wd=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].indexOf(p.weekday);
 return {day:p.year+'-'+p.month+'-'+p.day,week:new Date(Date.UTC(+p.year,+p.month-1,+p.day-wd)).toISOString().slice(0,10)}}
function ipOf(req){const h=req.headers||{};const x=String(h['x-forwarded-for']||'').split(',')[0].trim()||String(h['x-real-ip']||'')||(req.socket&&req.socket.remoteAddress)||'?';return x}
function ipHash(k,req){return hmac(k,'ip|'+ipOf(req)).toString('hex').slice(0,20)}
async function limited(q,kind,ih){const [n,w]=LIM[kind],b=Math.floor(Date.now()/1000/w),key=kind+':'+ih+':'+b;
 const r=await q("INSERT INTO gp11_rl (k,n,exp) VALUES ($1,1,now() + make_interval(secs => $2)) ON CONFLICT (k) DO UPDATE SET n = gp11_rl.n + 1 RETURNING n",[key,w+60]);return Number(r[0].n)>n}
function rows(a){return a.map(x=>({i:String(x.ini),s:Number(x.s),k:String(x.k)}))}
function okIni(i){return typeof i==='string'&&/^[A-Z]{3}$/.test(i)&&!BLOCK.has(i)}
function send(res,code,obj,origin){res.statusCode=code;res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('Cache-Control','no-store, max-age=0');res.setHeader('X-Content-Type-Options','nosniff');
 if(origin&&ORIGINS.has(origin)){res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Access-Control-Allow-Methods','GET, POST, OPTIONS');res.setHeader('Access-Control-Allow-Headers','Content-Type');res.setHeader('Access-Control-Max-Age','86400')}
 res.setHeader('Vary','Origin');res.end(code===204?'':JSON.stringify(obj))}
async function body(req){if(req.body!=null){if(typeof req.body==='string')return JSON.parse(req.body||'{}');if(Buffer.isBuffer(req.body))return JSON.parse(req.body.toString()||'{}');return req.body}
 return await new Promise((ok,bad)=>{let s='',big=false;req.on('data',c=>{if(big)return;s+=c;if(s.length>4096){big=true;s=''}});req.on('end',()=>{if(big)return bad(new Error('big'));try{ok(JSON.parse(s||'{}'))}catch(e){bad(e)}});req.on('error',bad)})}
async function boards(q,m,t){const c=ct(t),Q='SELECT ini,s,k FROM gp11_scores WHERE m=$1';
 const [d,w,a]=await Promise.all([q(Q+' AND day=$2 ORDER BY s DESC, ts ASC LIMIT 10',[m,c.day]),q(Q+' AND week=$2 ORDER BY s DESC, ts ASC LIMIT 10',[m,c.week]),q(Q+' ORDER BY s DESC, ts ASC LIMIT 10',[m])]);
 return {day:rows(d),week:rows(w),all:rows(a),dayKey:c.day,weekKey:c.week}}
async function ranks(q,m,s,t){const c=ct(t);const r=await q('SELECT count(*) FILTER (WHERE day=$2 AND s>$4) AS d, count(*) FILTER (WHERE week=$3 AND s>$4) AS w, count(*) FILTER (WHERE s>$4) AS a FROM gp11_scores WHERE m=$1',[m,c.day,c.week,s]);
 return {day:Number(r[0].d)+1,week:Number(r[0].w)+1,all:Number(r[0].a)+1}}
module.exports=async function handler(req,res){
 const origin=req.headers&&req.headers.origin;
 try{
  if(origin&&!ORIGINS.has(origin))return send(res,403,{ok:false,err:'origin'});
  if(req.method==='OPTIONS')return send(res,204,null,origin);
  const k=secret(),cfg=storeCfg();
  if(!k)return send(res,503,{ok:false,err:'not-configured'},origin);
  if(!cfg)return send(res,503,{ok:false,err:'store-offline'},origin);
  await init(cfg);
  const ih=ipHash(k,req),now=Date.now();
  if(req.method==='GET'){
   const q=new URL(req.url,'http://x').searchParams,m=q.get('m');if(!mis(m))return send(res,400,{ok:false,err:'mission'},origin);
   if(await limited(cfg,'read',ih))return send(res,429,{ok:false,err:'rate'},origin);
   if(q.get('op')==='rank'){const s=Number(q.get('s'));if(!Number.isInteger(s)||s<0||s>MIS[m].max)return send(res,400,{ok:false,err:'score'},origin);return send(res,200,{ok:true,m,rank:await ranks(cfg,m,s,now)},origin)}
   return send(res,200,Object.assign({ok:true,m},await boards(cfg,m,now)),origin)}
  if(req.method!=='POST')return send(res,405,{ok:false,err:'method'},origin);
  let b;try{b=await body(req)}catch(e){return send(res,400,{ok:false,err:'body'},origin)}
  if(!b||typeof b!=='object')return send(res,400,{ok:false,err:'body'},origin);
  if(b.op==='start'){
   if(!mis(b.m))return send(res,400,{ok:false,err:'mission'},origin);
   if(await limited(cfg,'start',ih))return send(res,429,{ok:false,err:'rate'},origin);
   return send(res,200,{ok:true,token:signTok(k,{v:1,m:b.m,t:now,n:crypto.randomBytes(12).toString('base64url')}),ttl:TTL_S},origin)}
  if(b.op==='submit'){
   const p=readTok(k,b.token);if(!p||p.v!==1||!mis(p.m))return send(res,401,{ok:false,err:'token'},origin);
   const M=mis(p.m),age=(now-p.t)/1000;
   if(!(age>=0)||age>TTL_S)return send(res,401,{ok:false,err:'token-expired'},origin);
   if(await limited(cfg,'submit',ih))return send(res,429,{ok:false,err:'rate'},origin);
   if(!okIni(b.i))return send(res,400,{ok:false,err:'initials'},origin);
   const used=await cfg("INSERT INTO gp11_tok (n,exp) VALUES ($1, now() + make_interval(secs => $2)) ON CONFLICT (n) DO NOTHING RETURNING n",[String(p.n).slice(0,40),TTL_S+600]);
   if(!used.length)return send(res,409,{ok:false,err:'token-used'},origin);
   const s=b.s;if(!Number.isInteger(s)||s<=0||s>M.max)return send(res,422,{ok:false,err:'score'},origin);
   const v=M.check(s,b.d||{});if(typeof v==='string')return send(res,422,{ok:false,err:v},origin);
   const pz=pauseOf(p.m,b.d||{});if(typeof pz==='string')return send(res,422,{ok:false,err:pz},origin);
   if(age<v.need+pz.pt)return send(res,422,{ok:false,err:'too-quick'},origin);
   const c=ct(now),k6=crypto.randomBytes(3).toString('hex');
   await cfg('INSERT INTO gp11_scores (m,ini,s,day,week,k) VALUES ($1,$2,$3,$4,$5,$6)',[p.m,b.i,s,c.day,c.week,k6]);
   const [rank,bd]=await Promise.all([ranks(cfg,p.m,s,now),boards(cfg,p.m,now)]);
   return send(res,200,Object.assign({ok:true,m:p.m,rank,id:k6},bd),origin)}
  if(b.op==='del'){ /* operator cleanup of a test entry: signed with LB_SECRET offline, valid 10 min */
   const exp=int(b.exp),m=b.m,i=b.i,s=int(b.s);if(!mis(m)||!okIni(i)||s==null||exp==null||exp<now||exp>now+600000)return send(res,400,{ok:false,err:'del'},origin);
   const want=hmac(k,'del|'+m+'|'+i+'|'+s+'|'+exp),sig=Buffer.from(String(b.sig||''),'base64url');
   if(sig.length!==want.length||!crypto.timingSafeEqual(sig,want))return send(res,401,{ok:false,err:'sig'},origin);
   const del=await cfg('DELETE FROM gp11_scores WHERE m=$1 AND ini=$2 AND s=$3 RETURNING id',[m,i,s]);
   return send(res,200,{ok:true,removed:del.length},origin)}
  return send(res,400,{ok:false,err:'op'},origin)
 }catch(e){console.error('lb error',e&&e.name||'?');return send(res,503,{ok:false,err:'unavailable'},origin)}
};
