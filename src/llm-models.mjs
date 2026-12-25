// Public facts about open models, read on 2026-12-25 from the GGUF headers and file lists on Hugging Face.
// files: [quantization, bytes held in memory, bytes of a lookup table that llama.cpp reads from disk on demand].
// kv.full: key and value numbers stored per token by layers that keep the whole context.
// kv.window: [tokens kept, numbers per token] of layers that only look back a fixed distance.
// kv.state: bytes of layers whose memory does not grow with the context.
export const modelsReadOn='2026-12-25';
export const models=[
  {id:'qwen4-35b-a3b',name:'Qwen4 35B-A3B',params:35,maxContext:1048576,repo:'unsloth/Qwen4-35B-A3B-GGUF',revision:'3260a77d6f04',kv:{full:12800,state:65863680},files:[['UD-Q2_K_XL',16161538144,11520258240],['UD-Q3_K_XL',19360743520,11520258240],['UD-Q4_K_M',23664328800,11520258240],['UD-Q5_K_M',27017822816,15360344256],['UD-Q6_K',29186981984,21760487616],['Q8_0',38232743776,21760487616]]},
  {id:'qwen3.8-27b',name:'Qwen3.8 27B',params:27,maxContext:262144,repo:'unsloth/Qwen3.8-27B-GGUF',revision:'4af51b3542f7',kv:{full:32768,state:156893184},files:[['UD-Q2_K_XL',9948666784],['UD-Q3_K_XL',13146393504],['UD-Q4_K_M',16564259744],['UD-Q5_K_M',19870878624],['UD-Q6_K',21980441504],['Q8_0',29047086048]]},
  {id:'qwen3.6-35b-a3b',name:'Qwen3.6 35B-A3B',params:35,maxContext:262144,repo:'unsloth/Qwen3.6-35B-A3B-GGUF',revision:'a483e9e6cbd5',kv:{full:10240,state:65863680},files:[['UD-Q2_K_XL',12290628576],['UD-Q3_K_M',16600710112],['UD-Q4_K_M',22134528992],['UD-Q5_K_M',26456194016],['UD-Q6_K',29308320736],['Q8_0',36903140320]]},
  {id:'qwen3.5-9b',name:'Qwen3.5 9B',params:9,maxContext:262144,repo:'unsloth/Qwen3.5-9B-GGUF',revision:'3885219b6810',kv:{full:16384,state:52690944},files:[['UD-Q2_K_XL',4121781472],['Q3_K_M',4673643744],['Q4_K_M',5680522464],['Q5_K_M',6577841376],['Q6_K',7458301152],['Q8_0',9527502048]]},
  {id:'qwen3.5-4b',name:'Qwen3.5 4B',params:4,maxContext:262144,repo:'unsloth/Qwen3.5-4B-GGUF',revision:'e87f176479d0',kv:{full:16384,state:52690944},files:[['UD-Q2_K_XL',1940825248],['Q3_K_M',2293388448],['Q4_K_M',2740937888],['Q5_K_M',3143656608],['Q6_K',3525956768],['Q8_0',4482403488]]},
  {id:'qwen3.5-2b',name:'Qwen3.5 2B',params:2,maxContext:262144,repo:'unsloth/Qwen3.5-2B-GGUF',revision:'f6d5376be1ed',kv:{full:6144,state:20201472},files:[['UD-Q2_K_XL',966533376],['Q3_K_M',1107149056],['Q4_K_M',1280835840],['Q5_K_M',1435238656],['Q6_K',1574961408],['Q8_0',2012012800]]},
  {id:'gemma-4-31b',name:'Gemma 4 31B',params:31,maxContext:262144,repo:'unsloth/gemma-4-31B-it-GGUF',revision:'c1ac76e99d55',kv:{full:40960,window:[1536,409600]},files:[['UD-Q2_K_XL',11774991296],['Q3_K_M',14736608192],['Q4_K_M',18323733440],['Q5_K_M',21658401728],['Q6_K',25201486784],['Q8_0',32635677632]]},
  {id:'gemma-4-26b-a4b',name:'Gemma 4 26B-A4B',params:26,maxContext:262144,repo:'unsloth/gemma-4-26B-A4B-it-GGUF',revision:'c099eb48e663',kv:{full:10240,window:[1536,102400]},files:[['UD-Q2_K_XL',10546934240],['UD-Q3_K_M',12728497888],['UD-Q4_K_M',16947541728],['UD-Q5_K_M',21150365408],['UD-Q6_K',23172478688],['Q8_0',26859861728]]},
  {id:'gemma-4-12b',name:'Gemma 4 12B',params:12,maxContext:262144,repo:'unsloth/gemma-4-12b-it-GGUF',revision:'fc034cfff751',kv:{full:8192,window:[1536,163840]},files:[['UD-Q2_K_XL',4661419840],['Q3_K_M',5693872960],['Q4_K_M',7121861440],['Q5_K_M',8413576000],['Q6_K',9786022720],['Q8_0',12669647680]]},
  {id:'gemma-4-e4b',name:'Gemma 4 E4B',params:7.5,maxContext:131072,repo:'unsloth/gemma-4-E4B-it-GGUF',revision:'bfc15c382204',kv:{full:8192,window:[1024,20480]},files:[['UD-Q2_K_XL',3757419648],['Q3_K_M',4058137728],['Q4_K_M',4977171584],['Q5_K_M',5481798784],['Q6_K',7074929792],['Q8_0',8192953472]]},
  {id:'gemma-4-e2b',name:'Gemma 4 E2B',params:4.6,maxContext:131072,repo:'unsloth/gemma-4-E2B-it-GGUF',revision:'0314792d7f1f',kv:{full:3072,window:[1024,6144]},files:[['UD-Q2_K_XL',2403614816],['Q3_K_M',2536786016],['Q4_K_M',3106738272],['Q5_K_M',3356037216],['Q6_K',4501721184],['Q8_0',5048352864]]},
  {id:'muse-glimmer-1.5-30b',name:'Muse Glimmer 1.5 30B',params:30,maxContext:1048576,repo:'unsloth/Muse-Glimmer-1.5-30B-GGUF',revision:'3fd47b689ebd',kv:{full:6656,window:[2560,19968]},files:[['UD-Q2_K_XL',12439331104],['UD-Q3_K_XL',14115152160],['UD-Q4_K_XL',15686273120],['UD-Q5_K_M',19194299168],['UD-Q6_K_XL',26245435936],['Q8_0',29612982336]]},
  {id:'gpt-oss-20b',name:'gpt-oss 20B',params:21,maxContext:131072,repo:'unsloth/gpt-oss-20b-GGUF',revision:'d449b42d93e1',kv:{full:12288,window:[768,12288]},files:[['Q4_K_M',11624759488],['Q8_0',12109567168]]},
  {id:'gpt-oss-120b',name:'gpt-oss 120B',params:117,maxContext:131072,repo:'unsloth/gpt-oss-120b-GGUF',revision:'ff1a82da6ad4',kv:{full:18432,window:[768,18432]},files:[['Q4_K_M',62768723552],['Q8_0',63387347520]]},
  {id:'ornith-1.5-35b-a3b',name:'Ornith 1.5 35B-A3B',params:35,maxContext:262144,repo:'ornith-ai/Ornith-1.5-35B-A3B-GGUF',revision:'12393612fd4f',kv:{full:10240,state:65863680},files:[['Q4_K_M',21713463040],['Q5_K_M',25347532544],['Q6_K',29208731392],['Q8_0',37802149280]]},
  {id:'ornith-1.5-9b',name:'Ornith 1.5 9B',params:9,maxContext:262144,repo:'ornith-ai/Ornith-1.5-9B-GGUF',revision:'abdd624b12eb',kv:{full:16384,state:52690944},files:[['Q4_K_M',5780090816],['Q5_K_M',6642544576],['Q6_K',7558901696],['Q8_0',9786060384]]},
  {id:'lfm2.5-24b-a2b',name:'LFM2.5 24B-A2B',params:24,maxContext:131072,repo:'unsloth/LFM2.5-24B-A2B-GGUF',revision:'aacc77834f6a',kv:{full:10240,state:491520},files:[['UD-Q2_K_XL',8042561760],['UD-Q3_K_XL',10947100928],['UD-Q4_K_XL',14876901632],['UD-Q5_K_XL',17918820608],['UD-Q6_K_XL',21861204224],['Q8_0',25493733344]]},
  {id:'qwen3-coder-30b-a3b',name:'Qwen3 Coder 30B-A3B',params:30.5,maxContext:262144,repo:'unsloth/Qwen3-Coder-30B-A3B-Instruct-GGUF',revision:'b17cb02dd882',kv:{full:49152},files:[['UD-Q2_K_XL',11788590240],['Q3_K_M',14711850144],['Q4_K_M',18556689568],['Q5_K_M',21725584544],['Q6_K',25092535456],['Q8_0',32483935392]]},
  {id:'qwen3-14b',name:'Qwen3 14B',params:14.8,maxContext:40960,repo:'unsloth/Qwen3-14B-GGUF',revision:'a04a82c4739b',kv:{full:81920},files:[['UD-Q2_K_XL',6067584384],['Q3_K_M',7321313664],['Q4_K_M',9001753984],['Q5_K_M',10514570624],['Q6_K',12121938304],['Q8_0',15698534784]]},
  {id:'qwen3-8b',name:'Qwen3 8B',params:8.2,maxContext:40960,repo:'unsloth/Qwen3-8B-GGUF',revision:'a6adef130ffb',kv:{full:73728},files:[['UD-Q2_K_XL',3501975360],['Q3_K_M',4124161856],['Q4_K_M',5027784512],['Q5_K_M',5851113280],['Q6_K',6725900096],['Q8_0',8709519168]]},
  {id:'llama-3.3-70b',name:'Llama 3.3 70B',params:70.6,maxContext:131072,repo:'unsloth/Llama-3.3-70B-Instruct-GGUF',revision:'8f14c5c5d06f',kv:{full:163840},files:[['UD-Q2_K_XL',26966739552],['Q3_K_M',34267499104],['Q4_K_M',42520398432],['Q5_K_M',49949821536],['Q6_K',57888148288],['Q8_0',74975054240]]},
  {id:'llama-3.1-8b',name:'Llama 3.1 8B',params:8,maxContext:131072,repo:'unsloth/Llama-3.1-8B-Instruct-GGUF',revision:'600b0020115f',kv:{full:65536},files:[['UD-Q2_K_XL',3388769664],['Q3_K_M',4018922880],['Q4_K_M',4920739200],['Q5_K_M',5732992384],['Q6_K',6596011392]]},
  {id:'llama-3.2-3b',name:'Llama 3.2 3B',params:3.2,maxContext:131072,repo:'unsloth/Llama-3.2-3B-Instruct-GGUF',revision:'e7d0997e49c9',kv:{full:57344},files:[['UD-Q2_K_XL',1403380160],['Q3_K_M',1687159232],['Q4_K_M',2019377600],['Q5_K_M',2322153920],['Q6_K',2643853760],['Q8_0',3421898816]]}
];
// A Mac lets its graphics cores use part of the memory: 74% on the 16 GB Mac we measured (M4, 12,713 MB).
const mac=gb=>({id:'mac-'+gb+'gb',kind:'mac',memoryGiB:gb,name:'Mac with '+gb+' GB'});
const card=(gb,cards)=>({id:'gpu-'+gb+'gb',kind:'gpu',memoryGiB:gb,name:gb+' GB'+(cards?': '+cards:'')});
const pc=gb=>({id:'pc-'+gb+'gb',kind:'cpu',memoryGiB:gb,name:'PC with '+gb+' GB, no graphics card'});
export const computers=[
 ...[8,16,18,24,32,36,48,64,96,128,256,512].map(mac),
 card(6),card(8,'RTX 4060, 5060, 3070, RX 7600'),card(10,'RTX 3080'),card(12,'RTX 3060, 4070, 5070, Arc B580'),
 card(16,'RTX 4080, 5070 Ti, 5080, RX 9070 XT'),card(24,'RTX 3090, 4090, RX 7900 XTX'),card(32,'RTX 5090'),card(48),card(96,'RTX PRO 6000'),
 ...[8,16,32,64,128].map(pc)
];
