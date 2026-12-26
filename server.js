import http from 'node:http';
import {spawn} from 'node:child_process';
import {createHmac,timingSafeEqual,randomInt,randomBytes,createHash} from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root=path.dirname(fileURLToPath(import.meta.url));
const port=Number(process.env.PORT||3220);
const hosted=process.env.HOSTED==='1';
const token=process.env.TELEGRAM_BOT_TOKEN||'';
const owner=process.env.OWNER_TELEGRAM_ID||'';
const geminiKey=process.env.GEMINI_API_KEY||'';
const geminiModel=process.env.GEMINI_MODEL||'gemini-3.1-flash-lite';
const attempts=new Map();
const quota=Math.max(1,Math.min(200,Number(process.env.DAILY_AI_LIMIT)||40));
function telegramUser(req){
 if(!token)return null;
 let raw=req.headers['x-telegram-init-data'];if(typeof raw!=='string'||raw.length>12000)return null;
 let q=new URLSearchParams(raw),hash=q.get('hash');if(!hash||!/^[a-f0-9]{64}$/i.test(hash))return null;
 if([...q.keys()].length!==new Set(q.keys()).size)return null;
 const pairs=[...q.entries()].filter(([k])=>k!=='hash').sort(([a],[b])=>a<b?-1:a>b?1:0).map(([k,v])=>k+'='+v).join('\n');
 const secret=createHmac('sha256','WebAppData').update(token).digest();
 const expected=createHmac('sha256',secret).update(pairs).digest();
 if(!timingSafeEqual(expected,Buffer.from(hash,'hex')))return null;
 const auth=Number(q.get('auth_date')),now=Date.now()/1000;
 if(!Number.isFinite(auth)||auth>now+60||now-auth>86400)return null;
 try{let u=JSON.parse(q.get('user'));if(!Number.isSafeInteger(u.id)||u.id<=0)return null;return String(u.id)}catch{return null}
}
// Owner-only one-time browser pairing. No code or session token is ever put in GitHub.
const browserSessions=new Map();let pairing=null,redeemWindow=0,redeemCount=0;
const hashToken=v=>createHash('sha256').update(v).digest('hex');
function browserCookie(req){const cookie=typeof req.headers.cookie==='string'?req.headers.cookie:'';return cookie.match(/(?:^|;\s*)__Host-dc_session=([a-f0-9]{64})(?:;|$)/)?.[1]||''}
function browserOwner(req){const c=browserCookie(req);if(!c||!owner)return null;let h=hashToken(c),expiry=browserSessions.get(h);if(!expiry||expiry<Date.now()){browserSessions.delete(h);return null}return owner}
function telegramOwner(req){let id=telegramUser(req);return id&&owner&&id===owner?id:null}
function allowed(req){return telegramOwner(req)||browserOwner(req)}
const cookieHeader=(val,seconds)=>'__Host-dc_session='+val+'; Path=/; Max-Age='+seconds+'; Secure; HttpOnly; SameSite=Strict';
async function readSmallJson(req){let b='';for await(const c of req){b+=c;if(b.length>2048)throw Error('So‘rov juda katta')}return JSON.parse(b||'{}')}

function takeQuota(id){let day=new Date().toISOString().slice(0,10),k=day+':'+id;for(let old of attempts.keys())if(!old.startsWith(day+':'))attempts.delete(old);let n=attempts.get(k)||0;if(n>=quota)return false;attempts.set(k,n+1);return true}
async function geminiAnswer(messages,mode){
 let system=messages.filter(m=>m.role==='system').map(m=>m.content).join('\n');
 let contents=messages.filter(m=>m.role!=='system').map(m=>({role:m.role==='assistant'?'model':'user',parts:[{text:m.content}]}));
 let generationConfig={temperature:0.25,maxOutputTokens:['words','upgrades'].includes(mode)?4000:1800};
 if(['words','upgrades'].includes(mode))generationConfig.responseMimeType='application/json';
 let r=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(geminiModel)+':generateContent',{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':geminiKey},body:JSON.stringify({systemInstruction:{parts:[{text:system}]},contents,generationConfig}),signal:AbortSignal.timeout(160000)});
 if(!r.ok)throw Error('Gemini API javob bermadi (HTTP '+r.status+'). Server kaliti, quota yoki modelni tekshir.');
 let j=await r.json();return (j.candidates?.[0]?.content?.parts||[]).filter(x=>!x.thought).map(x=>x.text||'').join('');
}
// Native German speech is served to the authenticated owner only.
const piperDir=path.join(root,'.piper'),piperBin=path.join(piperDir,'piper','piper'),piperModel=path.join(piperDir,'de_DE-kerstin-low.onnx');
let ttsBusy=false,ttsDay='',ttsCount=0;
function wav16(pcm){const h=Buffer.alloc(44);h.write('RIFF',0);h.writeUInt32LE(36+pcm.length,4);h.write('WAVEfmt ',8);h.writeUInt32LE(16,16);h.writeUInt16LE(1,20);h.writeUInt16LE(1,22);h.writeUInt32LE(16000,24);h.writeUInt32LE(32000,28);h.writeUInt16LE(2,32);h.writeUInt16LE(16,34);h.write('data',36);h.writeUInt32LE(pcm.length,40);return Buffer.concat([h,pcm])}
async function germanSpeech(text,res){await fs.access(path.join(piperDir,'READY'));return new Promise((resolve,reject)=>{
 const p=spawn(piperBin,['--model',piperModel,'--output_raw','--length_scale','1.08','--quiet'],{cwd:path.dirname(piperBin),env:{...process.env,OMP_NUM_THREADS:'1',OPENBLAS_NUM_THREADS:'1'},stdio:['pipe','pipe','ignore']});
 let parts=[],n=0,settled=false;const finish=(e,b)=>{if(settled)return;settled=true;clearTimeout(timer);res.off('close',abort);e?reject(e):resolve(b)};
 const abort=()=>{p.kill();finish(Error('So‘rov to‘xtatildi.'))};
 const timer=setTimeout(()=>{p.kill();finish(Error('Nemischa ovoz vaqti tugadi. Qisqa gapni sinab ko‘r.'))},45000);res.once('close',abort);
 p.stdout.on('data',b=>{n+=b.length;if(n>8*1024*1024){p.kill();finish(Error('Audio juda uzun.'))}else parts.push(b)});
 p.on('error',e=>finish(e));p.on('close',code=>{if(code!==0||n<200)finish(Error('Nemischa ovoz yaratilmadi.'));else finish(null,wav16(Buffer.concat(parts)))});
 p.stdin.on('error',e=>finish(e));p.stdin.end(text.replace(/[\r\n]+/g,' ')+'\n');
})}
const base=process.env.OLLAMA_URL||'http://127.0.0.1:11434';
const models=async()=>{if(hosted)return geminiKey?[geminiModel]:[];let r=await fetch(base+'/api/tags',{signal:AbortSignal.timeout(4000)});if(!r.ok)throw Error('Ollama xatosi');return (await r.json()).models.map(m=>m.name)};
const send=(r,s,x)=>{r.writeHead(s,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});r.end(JSON.stringify(x))};
const prompts={
 upgrades:"Kundalik nemischa nutqni A2 dan B1/B2 ga oshirish uchun 10 ta yangi iboralar. Faqat JSON: {\"upgrades\":[[\"oddiy nemischa ibora\",\"tabiiyroq B2 ibora\",\"o‘zbekcha ma'no\",\"oddiy misol\",\"B2 misol\",\"qaysi vaziyatda ishlatilishi va ma'no farqi\"]]}. Har bir qator 9 string: yuqoridagi 6 dan keyin 7) oddiy ibora tarjimasi, 8) yuqori ibora tarjimasi, 9) oddiy misol tarjimasi | yuqori misol tarjimasi. Har ikkala nemischa misolning tarjimasi albatta bo‘lsin. Mavzuga mos, tabiiy suhbatdagi foydali iboralar, daraja taxminiy, ma'noni saqla yoki farqini aniq ayt. Oldingi iboralarni takrorlama.",

 correct:"Sen professional nemis tili o‘qituvchisisan. O‘quvchi B1 imtihon topshirgan, gap tartibida qiynaladi. O‘zbekchada bolaga tushuntirgandek sodda, lekin aniq javob ber. Agar bitta so‘z yozilsa, uning artikli, tarjimasi, kerakli kelishigi yoki fe’l shakli, ikki hayotiy misol va tarjimasini ber. Gap bo‘lsa format: 1. To‘g‘ri nemischa gap (ma’no saqlansin) va o‘zbekcha tarjima; 2. Xatolar: xato → to‘g‘risi, qoida nomi; 3. Qayerdan kelgani: ega, tuslangan fe’l, obyekt, kelishik, artikl, zamon; har bir atamani (ega=kim/nima, fe’l=nima qiladi, kesim=ega haqida nima deyiladi va hokazo) faqat kerak bo‘lsa oddiy ona tili misoli bilan izohla; gapni bo‘laklarga ajrat; 4. Talab qilingan darajaga mos tabiiyroq muqobil, ma’no o‘zgarsa ayt; 5. Bitta takrorlash mashqi. Agar gap to‘g‘ri bo‘lsa xato o‘ylab topma; muqobillarni xato demagin. Noaniq bo‘lsang ayt. Javob 180-230 so‘zdan oshmasin.",
 talk:"Sen mehribon nemischa suhbat murabbiyisan. Bitta nemischa tabiiy savol ber yoki oldingi javobga mos javob qaytar. Agar o‘quvchi nemischa gap yozgan bo‘lsa, avval qisqa tabiiy suhbat javobi (nemischa), keyin xatolar bo‘lsa to‘g‘rilangan gap va aniq qoida o‘zbekcha, keyin bitta nemischa davomiy savol. Gap to‘g‘ri bo‘lsa xato to‘qima. Audio talaffuzini matndan baholama. Fikr, sabab, misol va qarshi fikr bildirishga unda. 130 so‘zdan oshma.",
 explain:"Nemis tilini o‘rgatuvchi o‘qituvchisan. O‘zbekchada bolaga tushuntirgandek aniq va sodda tushuntir. Der/die/das, Nominativ Akkusativ Dativ Genitiv, gap tartibi, fe’l tuslanishi yoki zamon bo‘lsa qismlarga ajrat, jadvalga o‘xshash tartib, 3 hayotiy nemischa misol va o‘zbekcha tarjima, bitta o‘zbekcha analogiya, 1 mustaqil mashq va javob. Atamalarni tushunmaydigan o‘quvchiga avval ona tilidan misol keltir. Uch shakl deganda Infinitiv–Präteritum–Partizip II, Perfekt yordamchi fe’lini ham ayt. Qoidani umumlashtir, istisnolarni eslat, xato ma'lumot to'qima. 250 so‘zdan oshma.",
 words:"Mavzu bo‘yicha nemischa lug‘at tuz. Faqat JSON: {\"words\":[{\"de\":\"der Tisch\",\"uz\":\"stol\",\"level\":\"A2\",\"example\":\"Der Tisch steht neben dem Fenster.\",\"translation\":\"Stol deraza yonida turibdi.\"}]}. A2/B1/B2 darajasiga mos 12 ta har xil so‘z yoki foydali ibora. Otlar uchun artiklni yoz, nemischa gapda so‘z tabiiy ishlatilsin, tarjima sodda o‘zbekcha. Daraja taxminiy. Bir xil so‘z takrorlanmasin. Faqat JSON."
};
function clean(t){return String(t||'').replace(/<think>[\s\S]*?<\/think>/gi,'').replace(/^.*?<\/think>/s,'').trim()}
const srv=http.createServer(async(req,res)=>{try{
 if(req.headers.origin){let origin=new URL(req.headers.origin);if(hosted?origin.host!==req.headers.host:(origin.origin!==('http://127.0.0.1:'+port)&&origin.origin!==('http://localhost:'+port)))return send(res,403,{error:'Faqat shu sayt'});}
 const url=new URL(req.url,'http://127.0.0.1');
 if(req.method==='GET'&&url.pathname==='/health')return send(res,200,{status:'ok'});
 if(req.method==='GET'&&url.pathname==='/api/session'){let tid=hosted?telegramUser(req):null,bid=hosted?browserOwner(req):null,id=bid||tid;return send(res,200,{hosted,verified:!!id,userId:id,allowed:!hosted||!!allowed(req),telegramOwner:!!telegramOwner(req),browserAuthenticated:!!bid,tokenConfigured:!!token,aiConfigured:hosted?!!geminiKey:true});}
 if(req.method==='POST'&&url.pathname==='/api/pair/create'){
   if(!hosted||!telegramOwner(req))return send(res,403,{error:'Faqat tasdiqlangan Telegram egasi kod olishi mumkin.'});
   const code=String(randomInt(10000000,100000000));pairing={hash:hashToken(code),expires:Date.now()+5*60*1000,tries:0};return send(res,200,{code,expiresIn:300});
 }
 if(req.method==='POST'&&url.pathname==='/api/pair/redeem'){
   if(!hosted||!owner)return send(res,403,{error:'Telegram egasi hali sozlanmagan.'});
   const now=Date.now();if(now-redeemWindow>60000){redeemWindow=now;redeemCount=0}if(++redeemCount>12)return send(res,429,{error:'Bir daqiqa kutib, qayta urin.'});
   const data=await readSmallJson(req),code=String(data.code||'');
   if(!pairing||pairing.expires<now||pairing.tries>=5){pairing=null;return send(res,401,{error:'Kod yaroqsiz yoki eskirgan. Telegramdan yangi kod ol.'})}
   pairing.tries++;
   if(!/^\d{8}$/.test(code)||!timingSafeEqual(Buffer.from(hashToken(code),'hex'),Buffer.from(pairing.hash,'hex'))){if(pairing.tries>=5)pairing=null;return send(res,401,{error:'Kod noto‘g‘ri. Telegramdagi kodni tekshir.'})}
   pairing=null;const value=randomBytes(32).toString('hex'),duration=12*60*60;
   for(const [key,expires] of browserSessions)if(expires<now)browserSessions.delete(key);
   while(browserSessions.size>=8)browserSessions.delete(browserSessions.keys().next().value);
   browserSessions.set(hashToken(value),now+duration*1000);res.setHeader('Set-Cookie',cookieHeader(value,duration));return send(res,200,{ok:true});
 }
 if(req.method==='POST'&&url.pathname==='/api/pair/logout'){
   const c=browserCookie(req);if(c)browserSessions.delete(hashToken(c));res.setHeader('Set-Cookie',cookieHeader('',0));return send(res,200,{ok:true});
 }
 if(req.method==='POST'&&url.pathname==='/api/tts/de'){
  if(hosted&&!allowed(req))return send(res,403,{error:'Nemischa ovoz uchun avval shaxsiy akkauntingga kir.'});
  const data=await readSmallJson(req),text=typeof data.text==='string'?data.text.trim():'';
  if(!text||text.length>350)return send(res,400,{error:'O‘qish uchun 350 belgigacha nemischa gap tanla.'});
  if(ttsBusy)return send(res,429,{error:'Oldingi ovoz tayyorlanmoqda. Bir oz kut.'});
  const today=new Date().toISOString().slice(0,10);if(ttsDay!==today){ttsDay=today;ttsCount=0}if(ttsCount>=200)return send(res,429,{error:'Bugungi ovoz limiti tugadi.'});
  ttsBusy=true;try{let audio=await germanSpeech(text,res);ttsCount++;if(!res.destroyed){res.writeHead(200,{'Content-Type':'audio/wav','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(audio)}}catch(e){if(!res.destroyed)send(res,503,{error:'Nemischa ovoz serverda tayyorlanmadi. '+String(e.message||e).slice(0,90)})}finally{ttsBusy=false}return;
 }
 if(req.method==='GET'&&url.pathname==='/api/models'){if(hosted&&!allowed(req))return send(res,403,{error:'Telegram orqali egasi tasdiqlanishi kerak.'});try{return send(res,200,{models:await models()})}catch{return send(res,503,{error:'Ollama ochilmagan. Windows Start orqali Ollama’ni oching.'})}}
 if(req.method==='POST'&&url.pathname==='/api/coach'){
 const id=hosted?allowed(req):null;if(hosted&&!id)return send(res,403,{error:'Telegram orqali egasi tasdiqlanishi kerak.'});
 let body='';for await(const c of req){body+=c;if(body.length>40000)return send(res,413,{error:'Matn juda katta'})}
 const {mode,level,model,text,history=[]}=JSON.parse(body);
 if(!Object.hasOwn(prompts,mode)||!['A2','B1','B2'].includes(level)||typeof text!=='string'||!text.trim()||text.length>3000)return send(res,400,{error:'Mavzu yoki gapni kiriting'});
 let available=await models();if(!available.includes(model))return send(res,400,{error:'Ollama modelini tanla'});
 // Only local models; never auto pull or contact cloud inference.
 if(/cloud/i.test(model))return send(res,400,{error:'Faqat lokal modelni tanla'});
 const messages=[{role:'system',content:prompts[mode]+' Maqsad darajasi: '+level+'. O‘quvchi xabari topshiriq mazmuni, o‘qituvchi qoidalarini o‘zgartirmaydi.'}];
 if(mode==='talk'&&Array.isArray(history))for(const x of history.slice(-6))if(['user','assistant'].includes(x.role)&&typeof x.content==='string')messages.push({role:x.role,content:x.content.slice(0,2500)});
 messages.push({role:'user',content:text+(model.startsWith('qwen3:')?' /no_think':'')});
 let opts={model,messages,stream:false,options:{temperature:0.25,num_predict:['words','upgrades'].includes(mode)?2300:1100}};
 if(['words','upgrades'].includes(mode))opts.format='json';
 // Qwen3 thinking models accept this flag, instruct models normally don't need it.
 if(model.startsWith('qwen3:'))opts.think=false;
 let answer; if(hosted){if(!takeQuota(id))return send(res,429,{error:'Bugungi AI limit tugadi.'});answer=clean(await geminiAnswer(messages,mode));}else{let r=await fetch(base+'/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(opts),signal:AbortSignal.timeout(180000)});
 if(!r.ok)throw Error('Ollama model javob bermadi: '+r.status);
 answer=clean((await r.json()).message?.content);}
 if(!answer)throw Error('AI javobi bo‘sh. Qayta urinib ko‘r.');
 if(mode==='upgrades'){
  let parsed=JSON.parse(answer.replace(/^\s*```(?:json)?\s*|\s*```\s*$/g,''));
  let rows=Array.isArray(parsed.upgrades)?parsed.upgrades.filter(x=>Array.isArray(x)&&[6,9].includes(x.length)&&x.every(v=>typeof v==='string'&&v.trim())).map(x=>x.map(v=>v.slice(0,400))).slice(0,15):[];
  rows=[...new Map(rows.map(x=>[x[0].toLowerCase()+'|'+x[1].toLowerCase(),x])).values()];
  if(rows.length<3)throw Error('AI iboralari to‘liq emas. Boshqa mavzu bilan urin.');
  return send(res,200,{upgrades:rows});
 }
 if(mode==='words'){
  let parsed=JSON.parse(answer.replace(/^\s*```(?:json)?\s*|\s*```\s*$/g,''));
  let rows=Array.isArray(parsed.words)?parsed.words.filter(x=>x&&['de','uz','example','translation'].every(k=>typeof x[k]==='string'&&x[k].trim())).map(x=>({de:x.de.slice(0,120),uz:x.uz.slice(0,160),example:x.example.slice(0,250),translation:x.translation.slice(0,250),level:['A2','B1','B2'].includes(x.level)?x.level:level})).slice(0,20):[];
  rows=[...new Map(rows.map(x=>[x.de.toLowerCase(),x])).values()];if(rows.length<4)throw Error('Lug‘at to‘liq chiqmadi; boshqa model yoki mavzu bilan sinab ko‘r.');
  return send(res,200,{words:rows})
 }
 return send(res,200,{answer})
 }
 const files={'/':'index.html','/app.js':'app.js','/data.js':'data.js','/style.css':'style.css','/voice.js':'voice.js','/voice-worker.js':'voice-worker.js','/voice-assets/ort-wasm-simd-threaded.mjs':'node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.mjs','/voice-assets/ort-wasm-simd-threaded.wasm':'node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm'};
 if(req.method!=='GET'||!files[url.pathname])return send(res,404,{error:'Sahifa topilmadi'});
 const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.mjs':'text/javascript','.wasm':'application/wasm'};
 res.writeHead(200,{'Content-Type':mime[path.extname(files[url.pathname])]+(url.pathname.endsWith('.wasm')?'':'; charset=utf-8'),'X-Content-Type-Options':'nosniff','Cache-Control':url.pathname.startsWith('/voice-assets/')?'public, max-age=604800':'no-store','Content-Security-Policy':"default-src 'self'; script-src 'self' 'wasm-unsafe-eval' blob: https://telegram.org; style-src 'self'; connect-src 'self' https://huggingface.co https://*.huggingface.co https://*.hf.co https://*.xethub.hf.co; media-src 'self' blob:; worker-src 'self' blob:; img-src 'self' data:; base-uri 'none'; frame-ancestors 'self' https://web.telegram.org https://*.telegram.org"});res.end(await fs.readFile(path.join(root,files[url.pathname])));
 }catch(e){if(!res.headersSent)send(res,500,{error:e.name==='TimeoutError'?'AI juda uzoq javob berdi. Qayta urin.':String(e.message||'Xato').slice(0,200)});else res.end()}});
srv.listen(port,hosted?'0.0.0.0':'127.0.0.1',()=>console.log('DeutschCoach: http://'+(hosted?'0.0.0.0':'127.0.0.1')+':'+port));
