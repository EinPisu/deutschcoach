import { Gapiring, wav } from 'gapiring';
import * as ort from 'onnxruntime-web';
ort.env.wasm.wasmPaths = new URL('/voice-assets/', location.href).href;
ort.env.wasm.numThreads=1;
let modelPromise;
export async function generateUzbek(text, onProgress=()=>{}, signal) {
  if (!modelPromise) {
    modelPromise=Gapiring.load({model:'edge',base:'https://huggingface.co/islomov/gapi-uz-gapiring-v2/resolve/6d66dbee4024c3a04b0ef7c74f035ff06251d758/edge/',threads:1,onProgress:(name,got,total)=>onProgress(total?Math.round(100*got/total)+'% ('+name+')':name)}).catch(e=>{modelPromise=null;throw e});
  }
  const model=await modelPromise;
  if(signal?.aborted) throw new DOMException('To‘xtatildi','AbortError');
  onProgress('Ovoz tayyorlanmoqda…');
  const pcm=await model.speak(text,{voice:'f1',role:'assistant',manner:'warm',signal});
  if(signal?.aborted)throw new DOMException('To‘xtatildi','AbortError');
  return new Blob([wav(pcm)],{type:'audio/wav'});
}
