import fs from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.dirname(fileURLToPath(import.meta.url)),dir=path.join(root,'.piper');
if(process.platform!=='linux'||process.arch!=='x64'||process.env.PIPER_DISABLE==='1'){console.log('German server TTS: Linux x64 only.');process.exit(0)}
const assets=[
 ['piper.tar.gz','https://github.com/rhasspy/piper/releases/download/2023.11.14-2/piper_linux_x86_64.tar.gz','a50cb45f355b7af1f6d758c1b360717877ba0a398cc8cbe6d2a7a3a26e225992'],
 ['de_DE-kerstin-low.onnx','https://huggingface.co/rhasspy/piper-voices/resolve/6992629d6fdfcf57cbf19cae34e747a532a390f6/de/de_DE/kerstin/low/de_DE-kerstin-low.onnx','d352a7641892cebf2903859af94e9ba81a141110215fe3943bcda7f7da401b7a'],
 ['de_DE-kerstin-low.onnx.json','https://huggingface.co/rhasspy/piper-voices/resolve/6992629d6fdfcf57cbf19cae34e747a532a390f6/de/de_DE/kerstin/low/de_DE-kerstin-low.onnx.json','56e708556b7b9b7a53c4f8957e021421e69f11a600962bba554cffbe72cf2d47']
];
async function digest(p){const h=createHash('sha256');for await(const chunk of createReadStream(p))h.update(chunk);return h.digest('hex')}
async function ensure([name,url,sha]){let dst=path.join(dir,name);try{if(await digest(dst)===sha)return}catch{}let tmp=dst+'.part';execFileSync('curl',['-fL','--retry','2','--max-time','180','--output',tmp,url],{stdio:'inherit',timeout:210000});if(await digest(tmp)!==sha){await fs.rm(tmp,{force:true});throw Error('Digest mismatch: '+name)}await fs.rename(tmp,dst)}
try{await fs.mkdir(dir,{recursive:true});for(const a of assets)await ensure(a);execFileSync('tar',['-xzf',path.join(dir,'piper.tar.gz'),'-C',dir],{stdio:'inherit'});await fs.access(path.join(dir,'piper','piper'));await fs.writeFile(path.join(dir,'READY'),'Piper 2023.11.14-2 | Kerstin low\n');console.log('German server TTS ready (Piper Kerstin).')}
catch(e){await fs.rm(path.join(dir,'READY'),{force:true}).catch(()=>{});console.warn('German server TTS could not install:',e.message,'The study application remains available.')}
