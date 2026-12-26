let worker, seq=0, pending=new Map();
function getWorker(){
 if(worker)return worker;
 worker=new Worker('/voice-worker.js',{type:'module'});
 worker.onmessage=e=>{
  const m=e.data||{},job=pending.get(m.id);if(!job)return;
  if(m.type==='status')job.progress(m.text);
  if(m.type==='done'){pending.delete(m.id);job.clean();job.resolve(new Blob([m.audio],{type:'audio/wav'}))}
  if(m.type==='error'){pending.delete(m.id);job.clean();job.reject(Error(m.text))}
 };
 worker.onerror=e=>{
  for(const [id,job] of pending){job.clean();job.reject(Error(e.message||'Ovoz ishchisi to‘xtadi.'))}
  pending.clear();worker?.terminate();worker=null;
 };
 return worker
}
export function generateUzbek(text,progress=()=>{},signal){
 return new Promise((resolve,reject)=>{
  if(signal?.aborted)return reject(new DOMException('To‘xtatildi','AbortError'));
  const w=getWorker(),id=++seq;
  function abort(){pending.delete(id);w.postMessage({kind:'cancel',id});clean();reject(new DOMException('To‘xtatildi','AbortError'))}
  function clean(){signal?.removeEventListener('abort',abort)}
  pending.set(id,{resolve,reject,progress,clean});signal?.addEventListener('abort',abort,{once:true});
  w.postMessage({kind:'read',id,text})
 })
}
