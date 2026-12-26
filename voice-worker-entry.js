import {Gapiring,wav} from 'gapiring';
import * as ort from 'onnxruntime-web';
const edgeBase='https://huggingface.co/islomov/gapi-uz-gapiring-v2/resolve/6d66dbee4024c3a04b0ef7c74f035ff06251d758/edge/';
const nanoBase='https://huggingface.co/islomov/gapi-uz-gapiring-nano-v1/resolve/282963328c2974c1348d0cf5c5ce21ba431c3103/';
const files=new Set(['bundle.json','tokenizer.json','text_conditioner_int8.onnx','flow_lm_main_int8.onnx','flow_lm_flow_int8.onnx','mimi_decoder_int8.onnx','voices/f1.bin','voices/m1.bin','nano.onnx','nano.json']);
const cacheName='dc-gapiring-edge-6d66dbee-v1';
ort.env.wasm.wasmPaths=new URL('/voice-assets/',self.location.href).href;
ort.env.wasm.numThreads=1;
let modelPromise=null,modelReady=false,activeId=null,cache=null,cacheWrites=[],cachedReads=new Set(),tail=Promise.resolve();
const tasks=new Map();
const reply=(id,type,data={})=>self.postMessage({id,type,...data});
const networkFetch=self.fetch.bind(self);
// Only cache the pinned public model assets. No user text or AI credentials are cached.
self.fetch=async (input,init)=>{
 const u=typeof input==='string'?input:input instanceof URL?input.href:input?.url;
 const prefix=typeof u==='string'?[edgeBase,nanoBase].find(p=>u.startsWith(p)):null;const name=prefix?u.substring(prefix.length):'';
 if(!files.has(name)||!cache)return networkFetch(input,init);
 try{const saved=await cache.match(u);if(saved){cachedReads.add(name);reply(activeId,'status',{text:'Saqlangan model: '+name});return saved}}catch{}
 reply(activeId,'status',{text:'Birinchi yuklash: '+name});
 const r=await networkFetch(input,init);
 if(r.ok){const write=cache.put(u,r.clone()).catch(()=>{});cacheWrites.push(write)}
 return r;
};
async function getModel(id,mode){
 if(modelReady){reply(id,'status',{text:'Model tayyor. Yangi matn o‘qilmoqda…'});return modelPromise}
 if(!modelPromise){
  modelPromise=(async()=>{
    try{cache=await self.caches?.open(cacheName)}catch{}
    reply(id,'status',{text:cache?'Saqlangan ovoz modeli tekshirilmoqda…':'Ovoz modeli yuklanmoqda; bu qurilmada saqlash imkoniyati cheklangan.'});
    const model=await Gapiring.load({model:mode,base:mode==='nano'?nanoBase:edgeBase,threads:1,onProgress:(file,got,total)=>reply(activeId,'status',{text:(cachedReads.has(file)?'Xotiradan o‘qilmoqda: ':'Internetdan yuklanmoqda: ')+(total?Math.round(100*got/total)+'% ':'')+file})});
    // Let the streaming cache writes finish so the next page open can use them.
    await Promise.allSettled(cacheWrites);cacheWrites=[];modelReady=true;return model;
  })().catch(e=>{modelPromise=null;modelReady=false;throw e})
 }
 return modelPromise
}
self.onmessage=e=>{
 const m=e.data||{};
 if(m.kind==='cancel'){tasks.get(m.id)?.abort();return}
 if(m.kind!=='read'||typeof m.text!=='string')return;
 const ctrl=new AbortController();tasks.set(m.id,ctrl);
 tail=tail.catch(()=>{}).then(async()=>{
  if(ctrl.signal.aborted){tasks.delete(m.id);return}activeId=m.id;
  try{
   const mode=m.mode==='nano'?'nano':'edge';const model=await getModel(m.id,mode);
   if(ctrl.signal.aborted)return;
   const parts=[];let n=0,last=0;
   reply(m.id,'status',{text:'Mahiru ovozi tayyorlanmoqda…'});
   for await(const pcm of model.stream(m.text,mode==='nano'?{signal:ctrl.signal}:{voice:'f1',role:'assistant',manner:'warm',signal:ctrl.signal})){
    if(ctrl.signal.aborted)return;parts.push(pcm);n+=pcm.length;
    if(n-last>=48000){last=n;reply(m.id,'status',{text:'Ovoz tayyorlanmoqda: '+Math.floor(n/24000)+' soniya audio yaratildi.'})}
   }
   if(ctrl.signal.aborted)return;
   const audio=new Float32Array(n);let off=0;for(const p of parts){audio.set(p,off);off+=p.length}
   const out=wav(audio);self.postMessage({id:m.id,type:'done',audio:out.buffer},[out.buffer])
  }catch(err){if(!ctrl.signal.aborted)reply(m.id,'error',{text:String(err.message||err)})}
  finally{tasks.delete(m.id);activeId=null}
 })
};
