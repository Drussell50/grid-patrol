'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const {EventEmitter} = require('events');

const SECRET = 'unit-test-leaderboard-secret-32b';
process.env.LB_SECRET = SECRET;
process.env.LB_EXTRA_ORIGINS = 'https://lb-test.example';
delete process.env.POSTGRES_URL;
delete process.env.DATABASE_URL;

const clock = {ms: Date.parse('2026-12-07T18:00:00Z'), frozen: false};
const realNow = Date.now;
const realRandom = Math.random;
Date.now = () => (clock.frozen ? clock.ms : realNow());

function createDb(){
 const scores = [], toks = new Map(), rl = new Map();
 const state = {scores, toks, rl, seq:1, failCreates:0, failCommit:null, failRank:0, padIni:false, log:[]};
 function takeCommit(){
  const f = state.failCommit;
  if(!f || f.n <= 0) return null;
  f.n -= 1;
  return f.mode}
 state.q = async function q(sql, params){
  params = params || [];
  const text = String(sql).replace(/\s+/g, ' ').trim();
  const tagged = (text.match(/\/\*\s*(gp-[\w-]+)\s*\*\//) || [])[1];
  const tag = tagged || ((text.startsWith('CREATE') || text.startsWith('ALTER')) ? 'ddl' : '');
  state.log.push(tag);
  if(tag === 'ddl'){
   if(state.failCreates > 0){state.failCreates -= 1; const e = new Error('ddl'); e.name = 'DDLError'; throw e}
   return []}
  if(tag === 'gp-sweep-rl'){for(const [k, v] of rl) if(v.exp < clock.ms) rl.delete(k); return []}
  if(tag === 'gp-sweep-tok'){for(const [k, v] of toks) if(v.exp < clock.ms) toks.delete(k); return []}
  if(tag === 'gp-rl'){
   const [key, secs, prevKey] = params;
   let row = rl.get(key);
   if(!row){row = {n:0, exp:clock.ms + Number(secs) * 1000}; rl.set(key, row)}
   row.n += 1;
   const prev = rl.get(prevKey);
   return [{n:row.n, p:prev ? prev.n : null}]}
  if(tag === 'gp-burn'){
   const [n, secs] = params;
   if(toks.has(n)) return [];
   toks.set(n, clock.ms + Number(secs) * 1000);
   return [{n}]}
  if(tag === 'gp-commit'){
   const mode = takeCommit();
   const [n, secs, m, ini, s, day, week, k] = params;
   if(mode === 'before'){const e = new Error('commit-before'); e.name = 'StoreError'; throw e}
   if(toks.has(n)) return [{n:null, k:null}];
   toks.set(n, clock.ms + Number(secs) * 1000);
   scores.push({id:state.seq++, m, ini, s:Number(s), ts:new Date(clock.ms).toISOString(), day, week, k, tok:n});
   if(mode === 'after'){const e = new Error('postgres://leaked-example.invalid/db marker=LEAKED_SECRET_MARKER'); e.name = 'StoreError'; throw e}
   return [{n, k}]}
  if(tag === 'gp-load'){
   const row = scores.find(r => r.tok === params[0]);
   if(!row) return [];
   return [{k:row.k, s:String(row.s), ini:state.padIni ? row.ini + ' ' : row.ini, m:row.m}]}
  if(tag === 'gp-boards'){
   let list = scores.filter(r => r.m === params[0]);
   if(text.includes('AND day=')) list = list.filter(r => r.day === params[1]);
   else if(text.includes('AND week=')) list = list.filter(r => r.week === params[1]);
   list = list.slice().sort((a, b) => b.s - a.s || (a.ts < b.ts ? -1 : a.ts > b.ts ? 1 : 0) || a.id - b.id).slice(0, 10);
   return list.map(r => ({ini:state.padIni ? r.ini + ' ' : r.ini, s:String(r.s), k:r.k}))}
  if(tag === 'gp-rank'){
   if(state.failRank > 0){state.failRank -= 1; const e = new Error('postgres://leaked-example.invalid/db marker=LEAKED_SECRET_MARKER'); e.name = 'RankError'; throw e}
   const [m, day, week, s] = params;
   const rows = scores.filter(r => r.m === m);
   const gt = r => Number(r.s) > Number(s);
   return [{d:String(rows.filter(r => r.day === day && gt(r)).length), w:String(rows.filter(r => r.week === week && gt(r)).length), a:String(rows.filter(gt).length)}]}
  if(tag === 'gp-del'){
   const [m, i, s] = params;
   const cands = scores.filter(r => r.m === m && r.ini === i && Number(r.s) === Number(s));
   if(!cands.length) return [];
   cands.sort((a, b) => (a.ts < b.ts ? 1 : a.ts > b.ts ? -1 : b.id - a.id));
   const idx = scores.findIndex(r => r.id === cands[0].id);
   return [{id:scores.splice(idx, 1)[0].id}]}
  throw new Error('unrecognized sql ' + text.slice(0, 140));
 };
 return state}

const db = createDb();
globalThis.__GP11_TEST_SQL = db.q;
const handler = require('./lb.js');

function reset(){
 db.scores.length = 0;
 db.toks.clear();
 db.rl.clear();
 db.seq = 1;
 db.failCreates = 0;
 db.failCommit = null;
 db.failRank = 0;
 db.padIni = false;
 db.log.length = 0;
 clock.ms = Date.parse('2026-12-07T18:00:00Z');
 clock.frozen = true;
 Math.random = () => 0.5}
function mockRes(){
 return {statusCode:0, headers:{}, body:'', writableEnded:false, headersSent:false,
  setHeader(k, v){this.headers[String(k).toLowerCase()] = v},
  end(s){this.writableEnded = true; this.headersSent = true; this.body = s == null ? '' : String(s)}}}
function call(method, opt){
 opt = opt || {};
 const res = mockRes();
 const req = new EventEmitter();
 req.method = method;
 req.url = opt.url || '/api/lb';
 req.headers = Object.assign({'x-real-ip':'203.0.113.5'}, opt.headers || {});
 req.socket = {remoteAddress:'127.0.0.1'};
 req.destroy = () => {req.destroyed = true; req.emit('error', new Error('destroyed'))};
 if(opt.stream) return opt.stream(req, res);
 if(Object.prototype.hasOwnProperty.call(opt, 'body')) req.body = opt.body;
 else if(method === 'POST') req.body = {};
 return handler(req, res).then(() => ({status:res.statusCode, headers:res.headers, raw:res.body, json:res.body ? JSON.parse(res.body) : null}))}
function signTok(p){
 const body = Buffer.from(JSON.stringify(p)).toString('base64url');
 const sig = crypto.createHmac('sha256', SECRET).update('gp11.' + body).digest().toString('base64url');
 return body + '.' + sig}
function signDel(m, i, s, exp){return crypto.createHmac('sha256', SECRET).update('del|' + m + '|' + i + '|' + s + '|' + exp).digest().toString('base64url')}
function tok(m, t){return signTok({v:1, m, t, n:crypto.randomBytes(12).toString('base64url')})}
function plParts(over){return Object.assign({f:1, a:0, g:0, r:0, l:0}, over || {})}
function plScore(d){return d.f * 100 + d.a * 150 + d.g * 200 + (d.r ? d.l * 10 + 250 : 0)}
function tourScore(d){return d.n * 100 + (d.n === 7 ? d.l * 10 + 200 : 0)}
let ipSeq = 1;
function freshIp(headers){
 ipSeq += 1;
 const o = (ipSeq >> 16) & 255, a = (ipSeq >> 8) & 255, b = ipSeq & 255;
 return Object.assign({'x-real-ip':'203.' + o + '.' + a + '.' + b}, headers || {})}
function submit(token, d, s, extra, headers){
 const body = Object.assign({op:'submit', token, i:'ABC', s, d}, extra || {});
 return call('POST', {body, headers})}
async function acceptPl(over, ageMs, extra, headers){
 const d = plParts(over);
 const token = tok('pl', clock.ms - ageMs);
 const res = await submit(token, d, plScore(d), extra, freshIp(headers));
 return {res, d, token}}
async function acceptTour(over, ageMs, extra){
 const d = Object.assign({n:7, l:0}, over || {});
 const token = tok('tour', clock.ms - ageMs);
 const res = await submit(token, d, tourScore(d), extra, freshIp());
 return {res, d, token}}

let chain = Promise.resolve();
function serial(name, fn){
 test(name, async () => {
  const prev = chain;
  let release;
  chain = new Promise(r => {release = r});
  await prev;
  const logs = [];
  const orig = console.error;
  console.error = (...a) => {logs.push(a.map(x => String(x)).join(' '))};
  reset();
  try{await fn(logs)}finally{console.error = orig; clock.frozen = false; Math.random = realRandom; release()}})}

serial('warm read returns an empty top 10 and does not repeat schema work', async () => {
 const first = await call('GET', {url:'/api/lb?m=pl'});
 assert.equal(first.status, 200);
 assert.deepEqual(first.json.day, []);
 assert.equal(first.json.dayKey, '2026-12-07');
 assert.equal(first.json.weekKey, '2026-12-07');
 assert.equal(first.headers['cache-control'], 'no-store, max-age=0');
 assert.equal(first.headers['x-content-type-options'], 'nosniff');
 assert.equal(first.headers.vary, 'Origin');
 const marks = db.log.length;
 await call('GET', {url:'/api/lb?m=pl'});
 assert.equal(db.log.slice(marks).filter(t => t === 'ddl').length, 0);
 assert.ok(db.log.slice(0, marks).includes('ddl'))});

serial('schema failure is retried on the next call', async () => {
 globalThis.__GP11_TEST_RESET = true;
 db.failCreates = 1;
 const bad = await call('GET', {url:'/api/lb?m=pl'});
 assert.equal(bad.status, 503);
 assert.equal(bad.json.err, 'unavailable');
 const good = await call('GET', {url:'/api/lb?m=tour'});
 assert.equal(good.status, 200);
 assert.equal(good.json.m, 'tour')});

serial('configuration and origin errors stay generic', async () => {
 const saved = process.env.LB_SECRET;
 process.env.LB_SECRET = 'too-short';
 const missing = await call('GET', {url:'/api/lb?m=pl'});
 process.env.LB_SECRET = saved;
 assert.equal(missing.status, 503);
 assert.equal(missing.json.err, 'not-configured');
 const hook = globalThis.__GP11_TEST_SQL;
 delete globalThis.__GP11_TEST_SQL;
 const offline = await call('GET', {url:'/api/lb?m=pl'});
 globalThis.__GP11_TEST_SQL = hook;
 assert.equal(offline.status, 503);
 assert.equal(offline.json.err, 'store-offline');
 const evil = await call('GET', {url:'/api/lb?m=pl', headers:{origin:'https://grid-patrol-drussell.vercel.app.evil.example'}});
 assert.equal(evil.status, 403);
 assert.equal(evil.json.err, 'origin');
 assert.equal(evil.headers['access-control-allow-origin'], undefined);
 const ok = await call('OPTIONS', {headers:{origin:'https://drussell50.github.io'}});
 assert.equal(ok.status, 204);
 assert.equal(ok.raw, '');
 assert.equal(ok.headers['access-control-allow-origin'], 'https://drussell50.github.io');
 assert.match(ok.headers['access-control-allow-methods'], /POST/);
 const extra = await call('GET', {url:'/api/lb?m=pl', headers:{origin:'https://lb-test.example'}});
 assert.equal(extra.status, 200);
 assert.equal(extra.headers['access-control-allow-origin'], 'https://lb-test.example');
 const preEvil = await call('OPTIONS', {headers:{origin:'https://evil.example'}});
 assert.equal(preEvil.status, 403)});

serial('rejects bad methods, missions, ranks, and bodies', async () => {
 const put = await call('PUT', {url:'/api/lb?m=pl'});
 assert.equal(put.status, 405);
 assert.equal(put.json.err, 'method');
 assert.match(put.headers.allow, /GET/);
 assert.equal((await call('GET', {url:'/api/lb?m=nope'})).json.err, 'mission');
 assert.equal((await call('GET', {url:'/api/lb?op=rank&m=pl&s=-1'})).status, 400);
 assert.equal((await call('GET', {url:'/api/lb?op=rank&m=pl&s=2751'})).json.err, 'score');
 assert.equal((await call('GET', {url:'/api/lb?op=rank&m=pl&s=1.5'})).json.err, 'score');
 assert.equal((await call('GET', {url:'/api/lb?op=rank&m=pl&s=2750'})).status, 200);
 assert.equal((await call('GET', {url:'/api/lb?op=rank&m=pl&s=0'})).json.rank.all, 1);
 assert.equal((await call('POST', {body:'{{'})).json.err, 'body');
 assert.equal((await call('POST', {body:'null'})).json.err, 'body');
 assert.equal((await call('POST', {body:[]})).json.err, 'body');
 assert.equal((await call('POST', {body:1})).json.err, 'body');
 assert.equal((await call('POST', {body:'x'.repeat(5000)})).json.err, 'body');
 assert.equal((await call('POST', {body:{op:'start', m:'pl'}, headers:{'content-length':'5000'}})).json.err, 'body');
 assert.equal((await call('POST', {body:{op:'nope'}})).json.err, 'op');
 assert.equal((await call('POST', {body:{op:'start', m:'side'}})).json.err, 'mission')});

serial('stream body accepts a small JSON payload and rejects a huge one or a hang', async () => {
 const good = await call('POST', {stream:(req, res) => {
  const p = handler(req, res);
  setImmediate(() => {req.emit('data', Buffer.from('{"op":"start","m":"pl"}')); req.emit('end')});
  return p.then(() => ({status:res.statusCode, json:JSON.parse(res.body)}))}});
 assert.equal(good.status, 200);
 assert.equal(typeof good.json.token, 'string');
 const big = await call('POST', {stream:(req, res) => {
  const p = handler(req, res);
  setImmediate(() => {req.emit('data', Buffer.alloc(5000, 0x61)); req.emit('end')});
  return p.then(() => ({status:res.statusCode, json:JSON.parse(res.body)}))}});
 assert.equal(big.status, 400);
 assert.equal(big.json.err, 'body');
 const hung = await call('POST', {stream:(req, res) => {
  req.destroy = () => {req.destroyed = true; req.emit('error', new Error('destroyed'))};
  const p = handler(req, res);
  return Promise.race([p.then(() => ({status:res.statusCode, json:JSON.parse(res.body)})), new Promise((_, rej) => setTimeout(() => rej(new Error('still hung')), 4000))])}});
 assert.equal(hung.status, 400);
 assert.equal(hung.json.err, 'body')});

serial('power line and tour formulas accept the published bounds and reject the neighbors', async () => {
 const slow = await acceptPl({}, 117000);
 assert.equal(slow.res.status, 200, JSON.stringify(slow.res.json));
 assert.equal(slow.res.json.rank.all, 1);
 assert.match(slow.res.json.id, /^[0-9a-f]{16}$/);
 const almost = await acceptPl({f:2}, 116999);
 assert.equal(almost.res.status, 422);
 assert.equal(almost.res.json.err, 'too-quick');
 const max = await acceptPl({f:12, a:1, g:1, r:1, l:95}, 22000);
 assert.equal(max.res.status, 200);
 assert.equal(max.res.json.rank.all, 1);
 const tooFast = await acceptPl({f:1, r:1, l:96}, 30000);
 assert.equal(tooFast.res.status, 422);
 assert.equal(tooFast.res.json.err, 'too-fast');
 const left = await acceptPl({l:1}, 120000);
 assert.equal(left.res.json.err, 'parts-left');
 const formula = await submit(tok('pl', clock.ms - 120000), plParts(), 101, null, freshIp());
 assert.equal(formula.json.err, 'formula');
 const parts = await submit(tok('pl', clock.ms - 120000), {f:1}, 100, null, freshIp());
 assert.equal(parts.json.err, 'parts');
 const range = await submit(tok('pl', clock.ms - 120000), plParts({f:13}), 1300, null, freshIp());
 assert.equal(range.json.err, 'parts-range');
 const tour = await acceptTour({n:4, l:0}, 147000);
 assert.equal(tour.res.status, 200);
 const tourMax = await acceptTour({n:7, l:123}, 24000);
 assert.equal(tourMax.res.status, 200);
 assert.equal(tourMax.res.json.m, 'tour');
 const tourFast = await acceptTour({n:7, l:124}, 30000);
 assert.equal(tourFast.res.status, 422);
 assert.equal(tourFast.res.json.err, 'score');
 const tourLeft = await acceptTour({n:6, l:1}, 150000);
 assert.equal(tourLeft.res.json.err, 'parts-left');
 for(const s of [0, -1, 1.5, '100', 2751, null, true]){
  const bad = await submit(tok('pl', clock.ms - 120000), plParts(), s, null, freshIp());
  assert.equal(bad.status, 422);
  assert.equal(bad.json.err, 'score')}
 const old = await submit(tok('pl', clock.ms - 117000), {f:1, a:0, g:0, r:0, l:0}, 100, null, freshIp());
 assert.equal(old.status, 200)});

serial('reading pause cap matches the published rule and adds paused time to the run', async () => {
 const cases = [
  [{f:1, pc:1, pz:3500}, 120500, 200],
  [{f:1, pc:1, pz:3500}, 120499, 422, 'too-quick'],
  [{f:1, pc:1, pz:1}, 117001, 200],
  [{f:1, pc:1, pz:1}, 117000, 422, 'too-quick'],
  [{f:1, pc:1, pz:3501}, 130000, 422, 'pause'],
  [{f:1, pc:2, pz:0}, 130000, 422, 'pause'],
  [{f:12, pc:12, pz:12 * 3500}, 117000 + 12 * 3500, 200],
  [{f:12, pc:12, pz:12 * 3500 + 1}, 200000, 422, 'pause'],
  [{f:1, pc:0, pz:0}, 117000, 200],
  [{f:1, pc:0, pz:1}, 130000, 422, 'pause'],
  [{f:1, pc:-1, pz:0}, 130000, 422, 'pause'],
  [{f:1, pc:1.5, pz:0}, 130000, 422, 'pause'],
  [{f:1, pc:'1', pz:0}, 130000, 422, 'pause'],
  [{f:1, pc:1}, 130000, 422, 'pause'],
  [{f:1, pz:0}, 130000, 422, 'pause'],
  [{f:1, pc:null, pz:null}, 130000, 422, 'pause']];
 for(const [over, age, status, err] of cases){
  const got = await acceptPl(over, age);
  assert.equal(got.res.status, status, JSON.stringify({over, age, body:got.res.json}));
  if(err) assert.equal(got.res.json.err, err)}
 const finished = await acceptTour({n:7, l:10, pc:6, pz:6 * 3500}, (150 - 10 - 3) * 1000 + 6 * 3500);
 assert.equal(finished.res.status, 200, JSON.stringify(finished.res.json));
 const oneOver = await acceptTour({n:7, l:10, pc:7, pz:0}, 150000);
 assert.equal(oneOver.res.json.err, 'pause');
 const partial = await acceptTour({n:3, l:0, pc:3, pz:3000}, 147000 + 3000);
 assert.equal(partial.res.status, 200);
 const partialOver = await acceptTour({n:3, l:0, pc:4, pz:0}, 160000);
 assert.equal(partialOver.res.json.err, 'pause')});

serial('a rejected score burns the token; bad initials do not', async () => {
 const fixable = tok('pl', clock.ms - 120000);
 const badIni = await submit(fixable, plParts(), 100, {i:'ab'});
 assert.equal(badIni.status, 400);
 assert.equal(badIni.json.err, 'initials');
 const blocked = await submit(fixable, plParts(), 100, {i:'ASS'});
 assert.equal(blocked.json.err, 'initials');
 const saved = await submit(fixable, plParts(), 100, {i:'ABC'});
 assert.equal(saved.status, 200);
 assert.equal(db.scores.length, 1);
 const burned = tok('pl', clock.ms - 120000);
 const bad = await submit(burned, plParts(), 101);
 assert.equal(bad.json.err, 'formula');
 const again = await submit(burned, plParts(), 100);
 assert.equal(again.status, 409);
 assert.equal(again.json.err, 'token-used');
 assert.equal(db.scores.length, 1)});

serial('the same accepted payload replays once; a different payload does not', async () => {
 const token = tok('pl', clock.ms - 120000);
 const first = await submit(token, plParts({f:3}), 300, {i:'SAM'});
 assert.equal(first.status, 200);
 const id = first.json.id;
 const replay = await submit(token, plParts({f:3}), 300, {i:'SAM'});
 assert.equal(replay.status, 200);
 assert.equal(replay.json.id, id);
 assert.equal(db.scores.length, 1);
 const other = await submit(token, plParts({f:4}), 400, {i:'SAM'});
 assert.equal(other.status, 409);
 const renamed = await submit(token, plParts({f:3}), 300, {i:'TOM'});
 assert.equal(renamed.status, 409);
 assert.equal(db.scores.length, 1);
 assert.equal(db.scores[0].s, 300);
 assert.equal(db.scores[0].ini, 'SAM')});

serial('a lost commit response does not duplicate or drop the score', async (logs) => {
 const token = tok('pl', clock.ms - 120000);
 db.failCommit = {mode:'before', n:1};
 const recovered = await submit(token, plParts(), 100);
 assert.equal(recovered.status, 200, JSON.stringify(recovered.json));
 assert.equal(db.scores.length, 1);
 const token2 = tok('pl', clock.ms - 120000);
 db.failCommit = {mode:'after', n:1};
 const lost = await submit(token2, plParts({f:2}), 200, {i:'LOS'});
 assert.equal(lost.status, 200);
 assert.equal(db.scores.length, 2);
 assert.equal(logs.join(' ').includes('LEAKED_SECRET_MARKER'), false);
 assert.equal(JSON.stringify(lost.json).includes('postgres://'), false);
 db.failRank = 2;
 const token3 = tok('pl', clock.ms - 130000);
 const broken = await submit(token3, plParts({f:4}), 400, {i:'BRK'});
 assert.equal(broken.status, 503);
 assert.equal(broken.json.err, 'unavailable');
 assert.equal(JSON.stringify(broken.json).includes('LEAKED_SECRET_MARKER'), false);
 assert.equal(logs.some(l => l.includes('LEAKED_SECRET_MARKER') || l.includes('postgres://')), false);
 assert.match(logs.join('\n'), /lb error RankError/);
 const retry = await submit(token3, plParts({f:4}), 400, {i:'BRK'});
 assert.equal(retry.status, 200);
 assert.equal(db.scores.filter(r => r.ini === 'BRK').length, 1)});

serial('parallel submits of one token store one score', async () => {
 const token = tok('tour', clock.ms - 160000);
 const d = {n:2, l:0};
 const [a, b] = await Promise.all([
  submit(token, d, 200, {i:'ONE'}),
  submit(token, d, 200, {i:'ONE'})]);
 assert.equal(a.status, 200);
 assert.equal(b.status, 200);
 assert.equal(a.json.id, b.json.id);
 assert.equal(db.scores.length, 1);
 const other = tok('tour', clock.ms - 160000);
 const [c, e] = await Promise.all([
  submit(other, {n:2, l:0}, 200, {i:'WIN'}),
  submit(other, {n:3, l:0}, 300, {i:'WIN'})]);
 assert.equal([c.status, e.status].sort().join(','), '200,409');
 assert.equal(db.scores.filter(r => r.ini === 'WIN').length, 1)});

serial('tokens expire, reject tampering, and allow a few seconds of clock skew', async () => {
 assert.equal((await submit('nope', plParts(), 100)).status, 401);
 const good = tok('pl', clock.ms - 120000);
 assert.equal((await submit(good.slice(0, -1) + (good.endsWith('A') ? 'B' : 'A'), plParts(), 100)).json.err, 'token');
 assert.equal((await submit(tok('pl', clock.ms - (1800 * 1000 + 1)), plParts(), 100)).json.err, 'token-expired');
 const early = tok('pl', clock.ms + 4000);
 const earlyRes = await submit(early, plParts(), 100);
 assert.equal(earlyRes.json.err, 'too-quick');
 assert.equal((await submit(early, plParts(), 100)).status, 409);
 const future = tok('pl', clock.ms + 6000);
 assert.equal((await submit(future, plParts(), 100)).json.err, 'token-expired');
 assert.equal((await submit(future, plParts(), 100)).json.err, 'token-expired');
 const skewed = tok('pl', clock.ms - 121000);
 assert.equal((await submit(skewed, plParts(), 100)).status, 200)});

serial('rate limits are per IP, count bad submits, and do not allow a boundary burst', async () => {
 clock.ms = 1800000000000;
 async function bad(headers){return call('POST', {body:{op:'submit', token:'nope', i:'ABC', s:100, d:plParts()}, headers})}
 for(let n = 0; n < 8; n++) assert.equal((await bad()).status, 401);
 assert.equal((await bad()).status, 429);
 const held = tok('pl', clock.ms - 120000);
 const blocked = await submit(held, plParts(), 100);
 assert.equal(blocked.status, 429);
 assert.equal(blocked.headers['retry-after'] > 0, true);
 assert.equal(db.scores.length, 0);
 assert.equal((await call('GET', {url:'/api/lb?m=pl'})).status, 200);
 clock.ms += 600000;
 assert.equal((await submit(held, plParts(), 100)).status, 429);
 clock.ms += 240000;
 const later = await submit(held, plParts(), 100);
 assert.equal(later.status, 200, JSON.stringify(later.json));
 assert.equal(db.scores.length, 1);
 db.rl.clear();
 clock.ms = 1800000000000;
 const ipA = {'x-vercel-forwarded-for':'203.0.113.9', 'x-forwarded-for':'198.51.100.1', 'x-real-ip':'198.51.100.2'};
 const ipSpoof = {'x-vercel-forwarded-for':'203.0.113.9', 'x-forwarded-for':'198.51.100.99'};
 const ipB = {'x-vercel-forwarded-for':'203.0.113.10', 'x-forwarded-for':'198.51.100.1'};
 for(let n = 0; n < 8; n++) assert.equal((await bad(ipA)).status, 401);
 assert.equal((await bad(ipSpoof)).status, 429);
 assert.equal((await bad(ipB)).status, 401);
 db.rl.clear();
 const realA = {'x-real-ip':'203.0.113.7', 'x-forwarded-for':'1.2.3.4'};
 const realB = {'x-real-ip':'203.0.113.8', 'x-forwarded-for':'1.2.3.4'};
 for(let n = 0; n < 8; n++) assert.equal((await bad(realA)).status, 401);
 assert.equal((await bad(realB)).status, 401)});

serial('read, start, and junk traffic have their own caps', async () => {
 clock.ms = 1800000000000;
 for(let n = 0; n < 120; n++) assert.equal((await call('GET', {url:'/api/lb?m=pl'})).status, 200);
 const limited = await call('GET', {url:'/api/lb?m=pl'});
 assert.equal(limited.status, 429);
 assert.equal(limited.json.err, 'rate');
 db.rl.clear();
 for(let n = 0; n < 40; n++) assert.equal((await call('POST', {body:{op:'start', m:'nope'}})).status, 400);
 assert.equal((await call('POST', {body:{op:'start', m:'pl'}})).status, 429);
 const other = await call('POST', {body:{op:'start', m:'pl'}, headers:{'x-real-ip':'203.0.113.50'}});
 assert.equal(other.status, 200);
 assert.equal(other.json.ttl, 1800);
 db.rl.clear();
 for(let n = 0; n < 60; n++) assert.equal((await call('POST', {body:'{{'})).status, 400);
 assert.equal((await call('POST', {body:'{{'})).status, 429);
 const still = await submit(tok('pl', clock.ms - 120000), plParts(), 100);
 assert.equal(still.status, 200)});

serial('boards are top 10, stable, and split by Central day and week', async () => {
 db.padIni = true;
 const monday = Date.parse('2026-12-07T18:00:00Z');
 clock.ms = monday;
 await acceptPl({f:5}, 120000, {i:'NEW'});
 clock.ms = monday + 1000;
 await acceptPl({f:5}, 120000, {i:'OLD'});
 clock.ms = monday + 2000;
 await acceptPl({f:9}, 120000, {i:'TOP'});
 const board = await call('GET', {url:'/api/lb?m=pl'});
 assert.deepEqual(board.json.all.map(r => r.i), ['TOP', 'NEW', 'OLD']);
 assert.deepEqual(board.json.all.map(r => r.s), [900, 500, 500]);
 assert.equal(board.json.all[1].i, 'NEW');
 const tied = await call('GET', {url:'/api/lb?op=rank&m=pl&s=500'});
 assert.equal(tied.json.rank.all, 2);
 const low = await call('GET', {url:'/api/lb?op=rank&m=pl&s=100'});
 assert.equal(low.json.rank.all, 4);
 clock.ms = monday;
 const sameT = [];
 for(const ini of ['AAA', 'BBB']){
  const token = tok('pl', clock.ms - 130000);
  sameT.push(await submit(token, plParts({f:6}), 600, {i:ini}))}
 assert.equal(sameT[0].status, 200);
 assert.equal(sameT[1].status, 200);
 const tiedBoard = (await call('GET', {url:'/api/lb?m=pl'})).json.all.filter(r => r.s === 600);
 assert.deepEqual(tiedBoard.map(r => r.i), ['AAA', 'BBB']);
 for(let n = 0; n < 9; n++){
  clock.ms = monday + 3000 + n;
  await acceptPl({f:8}, 120000, {i:'ZZZ'})}
 const top = await call('GET', {url:'/api/lb?m=pl'});
 assert.equal(top.json.all.length, 10);
 assert.equal(top.json.all[0].i, 'TOP');
 assert.equal(top.json.all.some(r => r.i === 'OLD'), false);
 const sunday = Date.parse('2026-12-06T18:00:00Z');
 clock.ms = sunday;
 const sun = await acceptPl({f:7}, 120000, {i:'SUN'});
 assert.equal(sun.res.json.dayKey, '2026-12-06');
 assert.equal(sun.res.json.weekKey, '2026-11-30');
 const sunRow = db.scores.find(r => r.ini === 'SUN');
 assert.equal(sunRow.day, '2026-12-06');
 assert.equal(sunRow.week, '2026-11-30');
 clock.ms = sunday;
 const sunBoard = await call('GET', {url:'/api/lb?m=pl'});
 assert.equal(sunBoard.json.day.some(r => r.i === 'SUN'), true);
 clock.ms = monday;
 const mon = await call('GET', {url:'/api/lb?m=pl'});
 assert.equal(mon.json.day.some(r => r.i === 'SUN'), false);
 assert.equal(mon.json.week.some(r => r.i === 'SUN'), false);
 const tour = await call('GET', {url:'/api/lb?m=tour'});
 assert.equal(tour.json.all.length, 0);
 const near = Date.parse('2026-12-08T05:50:00Z');
 clock.ms = near;
 const late = await acceptPl({f:1}, 120000, {i:'EVE'});
 assert.equal(late.res.json.dayKey, '2026-12-07');
 clock.ms = Date.parse('2026-12-08T06:10:00Z');
 const replay = await submit(late.token, plParts(), 100, {i:'EVE'});
 assert.equal(replay.status, 200);
 assert.equal(replay.json.id, late.res.json.id);
 assert.equal(replay.json.dayKey, '2026-12-08');
 assert.equal(replay.json.day.some(r => r.i === 'EVE'), false);
 const eve = db.scores.filter(r => r.ini === 'EVE');
 assert.equal(eve.length, 1);
 assert.equal(eve[0].day, '2026-12-07');
 clock.ms = Date.parse('2026-01-01T06:30:00Z');
 const year = await acceptTour({n:1, l:0}, 150000);
 assert.equal(year.res.json.dayKey, '2026-01-01');
 assert.equal(year.res.json.weekKey, '2025-12-29');
 clock.ms = Date.parse('2026-03-08T08:30:00Z');
 const dst = await acceptTour({n:1, l:0}, 150000);
 assert.equal(dst.res.json.dayKey, '2026-03-08');
 assert.equal(dst.res.json.weekKey, '2026-03-02')});

serial('cleanup drops expired limiter rows and keeps a live run token', async () => {
 const first = await acceptPl({}, 117000);
 assert.equal(first.res.status, 200);
 assert.equal(db.toks.size, 1);
 Math.random = () => 0;
 clock.ms += 1600 * 1000;
 db.rl.set('old', {n:1, exp:clock.ms - 1});
 db.rl.set('fresh', {n:1, exp:clock.ms + 60000});
 await call('GET', {url:'/api/lb?m=pl'});
 assert.equal(db.rl.has('old'), false);
 assert.equal(db.rl.has('fresh'), true);
 assert.equal(db.toks.size, 1);
 const replay = await submit(first.token, plParts(), 100);
 assert.equal(replay.status, 200);
 assert.equal(db.scores.length, 1);
 clock.ms += 1000 * 1000;
 assert.equal((await submit(first.token, plParts(), 100)).json.err, 'token-expired');
 assert.equal(db.scores.length, 1)});

serial('operator delete removes only the newest matching row and keeps a bad signature', async () => {
 clock.ms = 1800000000000;
 await acceptPl({f:2}, 120000, {i:'DEL'});
 clock.ms += 1000;
 await acceptPl({f:2}, 120000, {i:'DEL'});
 await acceptPl({f:3}, 120000, {i:'DEL'});
 const exp = clock.ms + 60000;
 const ok = await call('POST', {body:{op:'del', m:'pl', i:'DEL', s:200, exp, sig:signDel('pl', 'DEL', 200, exp)}});
 assert.equal(ok.status, 200);
 assert.equal(ok.json.removed, 1);
 assert.equal(db.scores.filter(r => r.ini === 'DEL' && r.s === 200).length, 1);
 const kept = db.scores.find(r => r.ini === 'DEL' && r.s === 200);
 assert.equal(kept.ts, new Date(1800000000000).toISOString());
 const again = await call('POST', {body:{op:'del', m:'pl', i:'DEL', s:200, exp, sig:signDel('pl', 'DEL', 200, exp)}});
 assert.equal(again.json.removed, 1);
 assert.equal(db.scores.filter(r => r.s === 200).length, 0);
 assert.equal(db.scores.filter(r => r.s === 300).length, 1);
 const none = await call('POST', {body:{op:'del', m:'pl', i:'DEL', s:200, exp, sig:signDel('pl', 'DEL', 200, exp)}});
 assert.equal(none.json.removed, 0);
 const bad = await call('POST', {body:{op:'del', m:'pl', i:'DEL', s:300, exp, sig:signDel('pl', 'DEL', 200, exp)}});
 assert.equal(bad.status, 401);
 assert.equal(db.scores.filter(r => r.s === 300).length, 1);
 const past = clock.ms - 1;
 assert.equal((await call('POST', {body:{op:'del', m:'pl', i:'DEL', s:300, exp:past, sig:signDel('pl', 'DEL', 300, past)}})).json.err, 'del');
 const far = clock.ms + 600001;
 assert.equal((await call('POST', {body:{op:'del', m:'pl', i:'DEL', s:300, exp:far, sig:signDel('pl', 'DEL', 300, far)}})).json.err, 'del');
 db.scores.push({id:99, m:'pl', ini:'ASS', s:100, ts:new Date(clock.ms).toISOString(), day:'2026-12-07', week:'2026-12-07', k:'abc', tok:'manual'});
 const scrub = await call('POST', {body:{op:'del', m:'pl', i:'ASS', s:100, exp, sig:signDel('pl', 'ASS', 100, exp)}});
 assert.equal(scrub.status, 200);
 assert.equal(scrub.json.removed, 1);
 assert.equal(db.scores.some(r => r.ini === 'ASS'), false)});

serial('responses do not echo the client IP', async () => {
 const res = await acceptPl({}, 120000, {i:'ZIP'}, {'x-real-ip':'198.51.100.44', 'x-forwarded-for':'203.0.113.90'});
 assert.equal(res.res.status, 200);
 assert.equal(JSON.stringify(res.res.json).includes('198.51.100.44'), false);
 assert.equal(JSON.stringify(res.res.json).includes('203.0.113.90'), false)});
