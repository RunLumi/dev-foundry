function number(value,min=0,max=1e12){if(value===""||value===null||value===undefined||typeof value==="boolean")throw Error("Expected numeric input");const n=Number(value);if(!Number.isFinite(n)||n<min||n>max)throw Error("Expected a number between "+min+" and "+max);return n}

function whole(value,min,max){const n=number(value,min,max);if(!Number.isInteger(n))throw Error("Expected integer");return n}

function rnd(x,d=4){return Number(x.toFixed(d))}

function cost(v){
 const input=whole(v.input,0,1e9),cached=whole(v.cached,0,1e9),output=whole(v.output,0,1e9),volume=whole(v.requests,0,1e12);
 const rates={input:number(v.inputPrice,0,1e6),cached:number(v.cachedPrice,0,1e6),output:number(v.outputPrice,0,1e6)};
 const parts={input:input*rates.input/1e6,cached:cached*rates.cached/1e6,output:output*rates.output/1e6,other:number(v.otherCost??0,0,1e6)};
 const unit=Object.values(parts).reduce((a,b)=>a+b,0),fixed=number(v.fixedMonthly??0),budget=number(v.budget??0);
 return {usdPerRequest:rnd(unit,8),usdPerMonth:rnd(unit*volume+fixed,2),usdPerYear:rnd((unit*volume+fixed)*12,2),budgetRemainingUSD:budget?rnd(budget-unit*volume-fixed,2):null,budgetRequests:budget&&unit>0?Math.max(0,Math.floor((budget-fixed)/unit)):null,
 breakdown:Object.entries(parts).map(([component,value])=>({component,usdPerRequest:rnd(value,8),monthlyUSD:rnd(value*volume,2)})).concat([{component:"Fixed monthly",usdPerRequest:null,monthlyUSD:rnd(fixed,2)}]),scenarios:[0.5,1,2,5].map(multiplier=>({multiplier,requests:Math.round(volume*multiplier),monthlyUSD:rnd(unit*Math.round(volume*multiplier)+fixed,2)})),assumptions:"Editable input prices, no live provider pricing; fixed monthly costs are assumed constant."}
}

function hardware(v){
 for(const key of ["params","bits","layers","kvHeads","headDim","context","batch","kvBits","overhead","available"])if(v[key]===undefined)throw Error(key+": missing; give every architecture number, or a listed model");
 const params=number(v.params,.001,2000),bits=number(v.bits,1,32),layers=whole(v.layers,1,1024),heads=whole(v.kvHeads,1,1024),dim=whole(v.headDim,1,4096),context=whole(v.context,1,1e7),batch=whole(v.batch,1,1024),kvBits=number(v.kvBits,1,32);
 const overhead=number(v.overhead,0,500)/100,available=number(v.available,0,1e6),reserve=number(v.reserveGiB??0,0,1e6),factor=1+overhead;
 const weights=params*1e9*bits/8/2**30,perToken=2*layers*heads*dim*kvBits/8/2**30,kv=perToken*context*batch,total=(weights+kv)*factor+reserve;
 const maxContext=Math.max(0,Math.floor(((available-reserve)/factor-weights)/(perToken*batch)));
 const maxBatch=Math.max(0,Math.floor(((available-reserve)/factor-weights)/(perToken*context)));
 return {weightsGiB:rnd(weights,3),kvCacheGiB:rnd(kv,3),estimatedTotalGiB:rnd(total,3),fitsEstimate:total<=available,headroomGiB:rnd(available-total,3),maxContextTokensEstimate:maxContext,maxBatchEstimate:maxBatch,bytesPerTokenPerSequence:perToken*2**30,breakdown:[{component:"Weights",GiB:rnd(weights,3)},{component:"KV cache",GiB:rnd(kv,3)},{component:"Runtime overhead",GiB:rnd((weights+kv)*overhead,3)},{component:"Reserved memory",GiB:reserve}],scenarios:[2048,4096,8192,16384,32768,65536,131072,context].filter((x,i,a)=>a.indexOf(x)===i).sort((a,b)=>a-b).map(tokens=>{const need=(weights+perToken*tokens*batch)*factor+reserve;return {tokens,GiB:rnd(need,3),fitsEstimate:need<=available}}),assumptions:"Standard decoder KV cache with uniform layers, explicit quantization and overhead; not a measured runtime benchmark or a guarantee."}
}

function simulate(v){
 const base=number(v.rps,0,1e7),hitRate=number(v.hit,0,100)/100,p=number(v.failure,0,100)/100,retries=whole(v.retries,0,8),capacity=number(v.capacity,0,1e7),steps=whole(v.steps,1,900),limit=number(v.queueLimit??100000,0,1e9),burstStart=whole(v.burstStart??0,0,900),burstDuration=whole(v.burstDuration??0,0,900),burstMult=number(v.burstMultiplier??1,1,100),outageStart=whole(v.outageStart??0,0,900),outageDuration=whole(v.outageDuration??0,0,900),outageCapacity=number(v.outageCapacityPercent??0,0,100)/100;
 let q=[],pending=0,retryNext=[],incomingTotal=0,cacheTotal=0,successTotal=0,failTotal=0,dropTotal=0,attemptTotal=0,peak=0;const timeline=[];
 function enqueue(count,attempt){if(count<=0)return 0;const accepted=Math.min(count,Math.max(0,limit-pending));if(accepted>0){q.push({count:accepted,attempt});pending+=accepted}return count-accepted}
 for(let t=0;t<steps;t++){
  const burst=t>=burstStart&&t<burstStart+burstDuration, outage=t>=outageStart&&t<outageStart+outageDuration;
  const incoming=base*(burst?burstMult:1),cached=incoming*hitRate;incomingTotal+=incoming;cacheTotal+=cached;
  let dropped=0,success=0,failed=0,attempts=0,remaining=capacity*(outage?outageCapacity:1);const serviceCapacity=remaining;
  for(const x of retryNext)dropped+=enqueue(x.count,x.attempt);retryNext=[];dropped+=enqueue(incoming-cached,0);
  while(remaining>1e-9&&q.length){
   const x=q[0],served=Math.min(remaining,x.count);x.count-=served;pending-=served;remaining-=served;attempts+=served;
   if(x.count<=1e-9)q.shift();
   const bad=served*p;success+=served-bad;if(x.attempt<retries){if(bad>1e-9)retryNext.push({count:bad,attempt:x.attempt+1})}else failed+=bad;
  }
  if(Math.abs(pending)<1e-8)pending=0;
  const scheduled=retryNext.reduce((s,x)=>s+x.count,0),backlog=pending+scheduled;
  peak=Math.max(peak,backlog);successTotal+=success;failTotal+=failed;dropTotal+=dropped;attemptTotal+=attempts;
  timeline.push({second:t+1,incoming:rnd(incoming),capacity:rnd(serviceCapacity),attempts:rnd(attempts),cacheHits:rnd(cached),success:rnd(success),terminalFailures:rnd(failed),dropped:rnd(dropped),queue:rnd(pending),scheduledRetries:rnd(scheduled),backlog:rnd(backlog)});
 }
 const outstanding=pending+retryNext.reduce((s,x)=>s+x.count,0),completed=cacheTotal+successTotal,accounted=completed+failTotal+dropTotal+outstanding;
 return {incomingRequests:rnd(incomingTotal),completedRequests:rnd(completed),terminalFailures:rnd(failTotal),droppedRequests:rnd(dropTotal),finalBacklog:rnd(outstanding),peakBacklog:rnd(peak),downstreamAttempts:rnd(attemptTotal),attemptsPerCacheMiss:incomingTotal>cacheTotal?rnd(attemptTotal/(incomingTotal-cacheTotal)):null,completedPercent:incomingTotal?rnd(100*completed/incomingTotal,2):null,conservationError:rnd(incomingTotal-accounted,7),timeline,assumptions:"One-second expected-value cohorts; retries enter the next tick, FIFO queue admits retries before new misses. Queue limit is applied before service. Independent fixed failure probability. No stochastic latency or production guarantee."}
}
export {cost,hardware,simulate};
