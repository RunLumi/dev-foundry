// Static parts of the memory calculator: the picker's frame, and tables that read without JavaScript.
import {models,computers,modelsReadOn,capacity,fitModel} from '../src/llm-fit.mjs';
const K=1024,option=(value,name,chosen)=>`<option value="${value}"${chosen?' selected':''}>${name}</option>`;
export function llmPicker(){
 const group=(label,kind)=>`<optgroup label="${label}">${computers.filter(c=>c.kind===kind).map(c=>option(c.id,c.name,c.id==='gpu-12gb')).join('')}</optgroup>`;
 return `<section class="panel" id="llm-picker" aria-labelledby="llm-title"><h2 id="llm-title">What runs on your computer?</h2>
<div class="har-filters"><label class="field">Computer or graphics card<select id="llm-computer" disabled>${group('Graphics card','gpu')}${group('Mac (Apple silicon)','mac')}${group('No graphics card','cpu')}</select></label>
<label class="field" id="llm-ram-field">Ordinary memory (RAM)<select id="llm-ram" disabled>${[8,16,32,64,128].map(n=>option(n,n+' GB',n===32)).join('')}</select></label>
<label class="field">Context<select id="llm-context" disabled>${[[4,'short chat'],[8,'chat'],[32,'long documents'],[64,'coding agents'],[128,'large projects'],[256,'']].map(([n,use])=>option(n*K,n+'K tokens'+(use?', '+use:''),n===32)).join('')}</select></label>
<label class="field">Model<select id="llm-model" disabled>${option('','All '+models.length+' models',true)}${models.map(m=>option(m.id,m.name)).join('')}</select></label></div>
<noscript><p>The picker needs JavaScript. The tables below do not.</p></noscript>
<p id="llm-status" role="status"></p><ul id="llm-list"></ul>
<div class="actions"><button id="llm-share" type="button" disabled>Copy link to this answer</button></div><p class="muted" id="llm-share-status" role="status"></p></section>
<h2>Another model: enter its numbers</h2><p>For a model that is not in the list. You find the numbers in the file <code>config.json</code> of the model.</p>`;
}
export function llmGuide(){
 const sizes=[8,12,16,24,32],rooms=sizes.map(gb=>capacity(computers.find(c=>c.id==='gpu-'+gb+'gb')));
 const cell=(m,room)=>{const {best}=fitModel(m,room,8*K);return best?best.file.replace(/^UD-/,'')+(best.verdict==='tight'?' (tight)':''):'no'};
 const fits=models.map(m=>`<tr><th scope="row">${m.name}</th>${rooms.map(r=>`<td>${cell(m,r)}</td>`).join('')}</tr>`).join('');
 const need=(m,t)=>fitModel(m,{fast:0,spare:0},t);
 const q4=m=>m.files.findIndex(f=>/Q4/.test(f[0]));
 const memory=models.map(m=>`<tr><th scope="row">${m.name}</th><td>${(m.files[q4(m)][1]/1e9).toFixed(1)} GB</td>${[8,32,128].map(n=>`<td>${n*K>m.maxContext?'not supported':need(m,n*K).files[q4(m)].neededGiB.toFixed(1)+' GiB'}</td>`).join('')}</tr>`).join('');
 return `<section aria-labelledby="llm-cards"><h2 id="llm-cards">Which models fit in 8, 12, 16, 24 or 32 GB of VRAM?</h2>
<p>The file we suggest for each model on the graphics card alone, with a context of 8K tokens. It is the largest one that leaves 1 GiB free. If that would have fewer than 4 bits, it is the largest one up to 4 bits that still fits. "Tight" means less than 1 GiB is left.</p>
<div class="table-wrap"><table class="llm-table"><thead><tr><th scope="col">Model</th>${sizes.map(s=>`<th scope="col">${s} GB</th>`).join('')}</tr></thead><tbody>${fits}</tbody></table></div></section>
<section aria-labelledby="llm-need"><h2 id="llm-need">How much memory does each model need?</h2>
<p>For the usual 4-bit file. Memory includes the file, the context and working buffers.</p>
<div class="table-wrap"><table class="llm-table"><thead><tr><th scope="col">Model</th><th scope="col">4-bit file</th><th scope="col">8K context</th><th scope="col">32K context</th><th scope="col">128K context</th></tr></thead><tbody>${memory}</tbody></table></div></section>
<section aria-labelledby="llm-choose"><h2 id="llm-choose">Which file should you download?</h2>
<p>The number after Q is roughly the bits kept for each weight. More bits mean a larger file and answers closer to the original model. Q4_K_M is the usual starting point. Take Q5, Q6 or Q8 if it fits, and treat 2-bit and 3-bit files as a last resort: a smaller model at 4 bits is often the better choice.</p>
<h3>Why a long context costs so little on some models</h3>
<p>Older models such as Llama 3.1 and Qwen3 remember every token in every layer. Qwen3.5 and later do so in one layer out of four, and Gemma 4 looks back only about 1,000 tokens, or 512 in its two smallest sizes, in most layers. Calculators that multiply all layers by the context ask for far too much memory for these models.</p>
<h3>If it does not fit</h3>
<p>Try a shorter context first, then a smaller file, then a smaller model. On a PC, llama.cpp can keep part of the model in ordinary RAM. That is much slower, but works better for models with a name like 35B-A3B, which use only a few billion weights for each token.</p>
<h3>On a Mac</h3>
<p>The graphics cores may use only part of the memory. We measured 11.8 GiB on a Mac with 16 GB and use the same share, 74%, for larger ones. For 8 GB we assume two thirds, to be careful. Your Mac may allow less, and open apps need memory too.</p></section>
<section aria-labelledby="llm-method"><h2 id="llm-method">Where the numbers come from</h2>
<p>File sizes and model details were read on ${modelsReadOn} from the GGUF files on Hugging Face. The context memory of 22 of the ${models.length} models matches what llama.cpp 0.7.0 reports for the same files. Qwen4 needs a newer version, so its context memory comes from the source of llama.cpp. Working buffers are set just above the highest value we saw on an Apple M4; other graphics cards can differ. No model was run for this page, so it says nothing about speed.</p>
<p>Not counted: the extra file for image input, a draft model for faster output, and several conversations at once. Other programs, such as vLLM, reserve memory differently.</p></section>`;
}
