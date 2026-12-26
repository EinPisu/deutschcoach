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
 const bundle=await fs.readFile('voice.js','utf8');
 assert.match(bundle,/ort-wasm-simd-threaded\.mjs/);
 assert.match(bundle,/ort-wasm-simd-threaded\.wasm/);
 assert.doesNotMatch(bundle,/ort-wasm-simd-threaded\.jsep\.(mjs|wasm)/);
});
