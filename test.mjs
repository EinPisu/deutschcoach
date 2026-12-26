import {test} from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
test('local HTTP app, AI response, generated vocabulary and validation (mock Ollama)', async()=>{
 let requests=[];
 const mock=http.createServer(async(req,res)=>{res.setHeader('content-type','application/json');if(req.url==='/api/tags')return res.end(JSON.stringify({models:[{name:'qwen3:4b'}]}));let b='';for await(const c of req)b+=c;let j=JSON.parse(b);requests.push(j);let isUpgrade=j.messages[0].content.includes('JSON: {\"upgrades\"');let content=isUpgrade?JSON.stringify({upgrades:Array.from({length:4},(_,i)=>['a'+i,'b'+i,'uz','ein Beispiel','noch ein Beispiel','usage'])}):j.format?JSON.stringify({words:['Haus','Tisch','Tür','Fenster'].map((de,i)=>({de,uz:'test '+i,example:'Das ist ein Test.',translation:'Bu sinov.',level:'A2'}))}):'Heute gehe ich zur Arbeit. V2: Heute birinchi, gehe ikkinchi.';res.end(JSON.stringify({message:{content}}))});
 mock.listen(0,'127.0.0.1');await once(mock,'listening');const url='http://127.0.0.1:'+mock.address().port;
 const appPort=3391;let child=spawn(process.execPath,['server.js'],{env:{...process.env,PORT:String(appPort),OLLAMA_URL:url}});try{await once(child.stdout,'data');let base='http://127.0.0.1:'+appPort;
 assert.equal((await fetch(base)).status,200);
 assert.deepEqual((await (await fetch(base+'/api/models')).json()).models,['qwen3:4b']);
 const post=async(mode,text,model='qwen3:4b')=>fetch(base+'/api/coach',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({mode,text,level:'B1',model})});
 let bad=await post('correct','Hallo','not-installed');assert.equal(bad.status,400);
 let r=await post('correct','Heute ich gehe zur Arbeit.');assert.match((await r.json()).answer,/Heute gehe/);assert.equal(requests[0].think,false);
 r=await post('words','Wohnung');assert.equal((await r.json()).words.length,4);r=await post('upgrades','Alltag');assert.equal((await r.json()).upgrades.length,4);
 assert.equal((await fetch(base+'/api/models',{headers:{origin:'https://external.example'}})).status,403);
 }finally{child.kill();mock.close()}
});
test('hosted Telegram owner authentication rejects missing, wrong, forged and expired users', async()=>{
 const {createHmac}=await import('node:crypto');
 const token='test-token-not-real';let child=spawn(process.execPath,['server.js'],{env:{...process.env,PORT:'3392',HOSTED:'1',TELEGRAM_BOT_TOKEN:token,OWNER_TELEGRAM_ID:'12345',GEMINI_API_KEY:'fake-key'}});
 const auth=(id,date=Math.floor(Date.now()/1000))=>{let q=new URLSearchParams({auth_date:String(date),user:JSON.stringify({id})});let data=[...q.entries()].sort(([a],[b])=>a<b?-1:1).map(([k,v])=>k+'='+v).join('\n');let secret=createHmac('sha256','WebAppData').update(token).digest();q.set('hash',createHmac('sha256',secret).update(data).digest('hex'));return q.toString()};
 try{await once(child.stdout,'data');let base='http://127.0.0.1:3392',call=(url,data)=>fetch(base+url,{headers:data?{'x-telegram-init-data':data}:{}});assert.equal((await call('/health')).status,200);assert.equal((await call('/api/models')).status,403);assert.equal((await call('/api/models',auth(999))).status,403);assert.equal((await call('/api/models',auth(12345,1))).status,403);assert.equal((await call('/api/models',auth(12345).replace(/hash=./,'hash=z'))).status,403);const r=await call('/api/session',auth(12345));assert.equal((await r.json()).allowed,true);assert.equal((await call('/api/models',auth(12345))).status,200);
 }finally{child.kill()}
});

test('browser voice bundle uses only the WASM runtime files served by the app', async()=>{
 const fs=await import('node:fs/promises');
 const bundle=await fs.readFile('voice-worker.js','utf8');
 assert.match(bundle,/ort-wasm-simd-threaded\.mjs/);
 assert.match(bundle,/ort-wasm-simd-threaded\.wasm/);
 assert.doesNotMatch(bundle,/ort-wasm-simd-threaded\.jsep\.(mjs|wasm)/);
});

test('one-time Telegram owner pairing and browser session',async()=>{
 const {createHmac}=await import('node:crypto');
 const token='pair-test-token';let child=spawn(process.execPath,['server.js'],{env:{...process.env,PORT:'3393',HOSTED:'1',TELEGRAM_BOT_TOKEN:token,OWNER_TELEGRAM_ID:'12345',GEMINI_API_KEY:'fake-key'}});
 const auth=id=>{let q=new URLSearchParams({auth_date:String(Math.floor(Date.now()/1000)),user:JSON.stringify({id})});let data=[...q.entries()].sort(([a],[b])=>a<b?-1:1).map(([k,v])=>k+'='+v).join('\n');q.set('hash',createHmac('sha256',createHmac('sha256','WebAppData').update(token).digest()).update(data).digest('hex'));return q.toString()};
 try{await once(child.stdout,'data');const base='http://127.0.0.1:3393';const post=(route,body={},headers={})=>fetch(base+route,{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(body)});
 assert.equal((await post('/api/pair/create')).status,403);assert.equal((await post('/api/pair/create',{}, {'X-Telegram-Init-Data':auth(999)})).status,403);
 let r=await post('/api/pair/create',{}, {'X-Telegram-Init-Data':auth(12345)});assert.equal(r.status,200);const {code}=await r.json();assert.match(code,/^\d{8}$/);
 r=await post('/api/pair/redeem',{code:'00000000'});assert.equal(r.status,401);r=await post('/api/pair/redeem',{code});assert.equal(r.status,200);const set=r.headers.get('set-cookie');assert.match(set,/HttpOnly/);assert.match(set,/Secure/);assert.match(set,/SameSite=Strict/);let cookie=set.split(';')[0];assert.equal((await post('/api/pair/redeem',{code})).status,401);
 r=await fetch(base+'/api/session',{headers:{Cookie:cookie}});let j=await r.json();assert.equal(j.allowed,true);assert.equal(j.browserAuthenticated,true);assert.equal(j.userId,'12345');assert.equal((await fetch(base+'/api/models',{headers:{Cookie:cookie}})).status,200);assert.equal((await fetch(base+'/api/models')).status,403);
 assert.equal((await post('/api/pair/logout',{}, {Cookie:cookie})).status,200);assert.equal((await fetch(base+'/api/models',{headers:{Cookie:cookie}})).status,403);
 }finally{child.kill()}
});

test('voice worker reuses both loaded model and persistent model cache',async()=>{
 const fs=await import('node:fs/promises'),vm=await import('node:vm');
 const source=(await fs.readFile('voice-worker-entry.js','utf8')).replace(/^import .*;$/gm,'');
 const cached=new Map();let downloads=0,loads=0;
 function instance(){
  let messages=[],wake;let self={location:{href:'https://example.test/voice-worker.js'},fetch:async()=>{downloads++;return new Response('test')},caches:{open:async()=>({match:async u=>cached.has(u)?new Response(cached.get(u)):undefined,put:async(u,r)=>cached.set(u,await r.text())})},postMessage:m=>{messages.push(m);if(m.type==='done'||m.type==='error')wake?.(m)}};
  class MockGapiring{static async load({base}){loads++;for(const p of ['bundle.json','tokenizer.json','voices/f1.bin'])await (await self.fetch(base+p)).text();return new MockGapiring()}async *stream(){yield new Float32Array(24000)}}
  const ctx={self,Gapiring:MockGapiring,wav:a=>new Uint8Array(44+a.length*2),ort:{env:{wasm:{}}},URL,Response,AbortController,Float32Array,Uint8Array,Map,Set,DOMException,Promise};
  vm.runInNewContext(source,ctx);
  return async(id,text)=>{let done=new Promise(resolve=>wake=resolve);self.onmessage({data:{kind:'read',id,text}});let r=await done;assert.equal(r.type,'done');assert(r.audio.byteLength>44);return messages};
 }
 let read=instance();await read(1,'Salom');assert.equal(downloads,3);assert.equal(loads,1);
 await read(2,'Bugun o‘qiymiz');assert.equal(downloads,3);assert.equal(loads,1);
 read=instance();await read(3,'Tushunarli');assert.equal(downloads,3);assert.equal(loads,2);
});

test('German native speech returns valid WAV and rejects unauthenticated hosted use',async(t)=>{
 const fs=await import('node:fs/promises');try{await fs.access('.piper/READY')}catch{t.skip('native Piper unavailable on this platform');return}
 const a=spawn(process.execPath,['server.js'],{env:{...process.env,HOSTED:'0',PORT:'3394'}}),b=spawn(process.execPath,['server.js'],{env:{...process.env,HOSTED:'1',PORT:'3395',TELEGRAM_BOT_TOKEN:'test-only',OWNER_TELEGRAM_ID:'12345'}});
 try{await Promise.all([once(a.stdout,'data'),once(b.stdout,'data')]);const post=(port,text)=>fetch('http://127.0.0.1:'+port+'/api/tts/de',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text})});assert.equal((await post(3395,'Hallo')).status,403);assert.equal((await post(3394,'')).status,400);const r=await post(3394,'Heute gehe ich zur Arbeit.');assert.equal(r.status,200);assert.equal(r.headers.get('content-type'),'audio/wav');const wav=Buffer.from(await r.arrayBuffer());assert.equal(wav.subarray(0,4).toString(),'RIFF');assert.equal(wav.subarray(8,12).toString(),'WAVE');assert(wav.length>10000);await fs.writeFile('/tmp/DeutschCoach-German-Test.wav',wav);console.log('German audio generated: '+wav.length+' bytes')
 }finally{a.kill();b.kill()}
});
