// Subnet arithmetic for IPv4 and IPv6: one network, the ranges already used in it, and room for new subnets.
// Addresses are BigInt. No DOM, no dependencies, no network access.
const MAX_RANGES=2000,MAX_NEEDS=500,MAX_OVERLAPS=500,MAX_ROWS=2000;
// Rules for IPv4 subnets, read in the documentation of each provider on 2026-12-25.
export const providers={
 standard:{name:'Any network',first:1,last:1,largest:0,smallest:32},
 aws:{name:'AWS',first:4,last:1,largest:16,smallest:28},
 azure:{name:'Azure',first:4,last:1,largest:2,smallest:29},
 gcp:{name:'Google Cloud',first:2,last:2,largest:4,smallest:29},
 oracle:{name:'Oracle Cloud',first:2,last:1,largest:16,smallest:30}
};
const sizeOf=(bits,prefix)=>1n<<BigInt(bits-prefix);
const plural=(n,one,many=one+'s')=>(typeof n==='number'?n.toLocaleString('en-US'):n)+' '+(n===1?one:many);

function parse4(text){
 const parts=text.split('.');
 if(parts.length!==4||parts.some(p=>!/^(0|[1-9]\d{0,2})$/.test(p)||Number(p)>255))return null;
 return parts.reduce((v,p)=>v*256n+BigInt(p),0n);
}
function parse6(text){
 if(text.length>60)return null;
 text=text.replace(/%[\w.-]+$/,'');
 const tail=text.lastIndexOf(':');
 if(tail<0)return null;
 if(text.includes('.')){
  const v4=parse4(text.slice(tail+1));if(v4===null)return null;
  text=text.slice(0,tail+1)+(v4>>16n).toString(16)+':'+(v4&0xffffn).toString(16);
 }
 const halves=text.split('::');if(halves.length>2)return null;
 const groups=s=>s===''?[]:s.split(':');
 const left=groups(halves[0]),right=halves.length===2?groups(halves[1]):[];
 if([...left,...right].some(g=>!/^[0-9a-f]{1,4}$/i.test(g)))return null;
 const missing=8-left.length-right.length;
 if(halves.length===1?missing!==0:missing<1)return null;
 return [...left,...Array(missing).fill('0'),...right].reduce((v,g)=>v*65536n+BigInt('0x'+g),0n);
}
export function parseAddress(text){
 const v4=parse4(text);if(v4!==null)return {bits:32,value:v4};
 const v6=parse6(text);return v6===null?null:{bits:128,value:v6};
}
export function formatAddress(value,bits){
 if(bits===32)return [24n,16n,8n,0n].map(s=>(value>>s)&255n).join('.');
 const g=Array.from({length:8},(_,i)=>Number((value>>BigInt(112-16*i))&0xffffn));
 let at=-1,length=1;
 for(let i=0;i<8;i++){let j=i;while(j<8&&g[j]===0)j++;if(j-i>length){at=i;length=j-i}if(j>i)i=j}
 const hex=a=>a.map(x=>x.toString(16)).join(':');
 return at<0?hex(g):hex(g.slice(0,at))+'::'+hex(g.slice(at+length));
}
// A netmask such as 255.255.255.0 as a prefix length, or null.
function maskPrefix(text){const v=parse4(text);if(v===null)return null;const host=(1n<<32n)-1n-v;return (host&(host+1n))===0n?32-(host===0n?0:host.toString(2).length):null}
function wildcardPrefix(text){const v=parse4(text);return v===null||(v&(v+1n))!==0n?null:32-(v===0n?0:v.toString(2).length)}
function block(address,prefix,host=false){
 const size=sizeOf(address.bits,prefix),start=address.value/size*size;
 return {bits:address.bits,start,end:start+size-1n,prefix,moved:start!==address.value,host};
}
function parseBlock(text){
 const slash=text.indexOf('/');if(slash<0)return null;
 const address=parseAddress(text.slice(0,slash)),rest=text.slice(slash+1);if(!address)return null;
 if(address.bits===32&&rest.includes('.')){const p=maskPrefix(rest);return p===null?null:block(address,p)}
 return /^\d{1,3}$/.test(rest)&&Number(rest)<=address.bits?block(address,Number(rest)):null;
}
function parseRange(from,to){
 const a=parseAddress(from),b=parseAddress(to);
 if(!a||!b||a.bits!==b.bits||a.value>b.value)return null;
 const blocks=rangeToBlocks(a.value,b.value,a.bits);
 return {bits:a.bits,start:a.value,end:b.value,prefix:blocks.length===1?blocks[0].prefix:null,moved:false};
}
// The fewest blocks that cover exactly the addresses from start to end.
export function rangeToBlocks(start,end,bits){
 const out=[];
 while(start<=end){
  let prefix=bits,size=1n;
  while(prefix>0&&start%(size*2n)===0n&&start+size*2n-1n<=end){size*=2n;prefix--}
  out.push({start,prefix});start+=size;
 }
 return out;
}
const cidr=(start,prefix,bits)=>formatAddress(start,bits)+'/'+prefix;
const show=r=>r.prefix===null?formatAddress(r.start,r.bits)+' - '+formatAddress(r.end,r.bits):cidr(r.start,r.prefix,r.bits);
const amount=(n,bits)=>bits===32?Number(n):String(n);
const total=r=>r.end-r.start+1n;

const looksLikeAddress=t=>/\d{1,5}(\.\d{1,5}){3}/.test(t)||/^\d{1,5}(\.\d{1,5}){1,2}\/\d/.test(t)||/^[0-9a-f:]{0,60}::?[0-9a-f:]{0,60}\/\d/i.test(t);
const keywords=/^(cidr|cidr_?blocks?|cidrs|address_?prefix(es)?|address_?space|ip_?cidr_?range|ipv[46]_?cidr_?blocks?|subnets?|via|-|–|to|:|\|)$/i;
const lowOctet=/^(255|254|252|248|240|224|192|128)\./,maskWord=/^(net_?mask|genmask|mask|subnet-?mask|prefix|prefix_?len(gth)?|bits)$/i;
const hexMask=t=>/^0x[0-9a-f]{8}$/i.test(t)?formatAddress(BigInt(t),32):t;
const netmask=t=>t&&lowOctet.test(t)?maskPrefix(t):null;
// Terraform: a cidrsubnet() with plain values is calculated, anything else is reported by the caller.
const evaluate=line=>line.replace(/cidrsubnet\(\s{0,20}"([^"]{1,60})"\s{0,20},\s{0,20}(\d{1,3})\s{0,20},\s{0,20}(\d{1,15})\s{0,20}\)/g,(whole,base,bits,number)=>{
 const b=parseBlock(base),prefix=b?b.prefix+Number(bits):0;
 return !b||prefix>b.bits||BigInt(number)>=1n<<BigInt(bits)?whole:`"${cidr(b.start+BigInt(number)*sizeOf(b.bits,prefix),prefix,b.bits)}"`;
});
// A range built from variables cannot be read at all; a variable beside plain ranges only hides a part.
const built=line=>/cidrsubnets?\s{0,20}\(|cidrhost\s{0,20}\(/.test(line)||/[\d.]\$\{|\}[./]\d|\}\.\$\{/.test(line);
const variable=line=>/(?:cidr\w{0,40}|subnets|address_?prefix(?:es)?|address_?space)"?\s{0,20}[:=]/i.test(line)&&/\b(?:var|local|each|module|data|count|aws_\w{1,60}|azurerm_\w{1,60}|google_\w{1,60})\.[a-z_]|!(?:Ref|Sub|Select|GetAtt|Cidr)\b|Fn::/i.test(line)&&!/\.ids?\b|_ids?\b/.test(line);
const quads=text=>text.match(/(?<![\w.])(?:\d{1,3}\.){3}\d{1,3}(?![\w.])/g)?.length??0;
// 10.0.4.*, 10.0.4.x/24 and 10.5.*.* as blocks. An x needs all four places, because 1.2.x is usually a version.
const stars=line=>line.replace(/(?<![\w.])(\d{1,3}(?:\.\d{1,3}){0,2})((?:\.[*xX]){1,3})(?:\/\d{1,2})?(?![\w.*])/g,(all,known,rest)=>{
 const parts=known.split('.');if(/x/i.test(rest)&&parts.length+rest.length/2!==4)return all;
 return [...parts,'0','0','0'].slice(0,4).join('.')+'/'+8*parts.length;
});
// Shortened networks, as in "netstat -rn" on a Mac: 10.0.1/24, 10/8, or 10.0.2 at the start of a route.
function shortened(t,first,next,after){
 const m=/^(\d{1,3}(?:\.\d{1,3}){0,2})(?:\/(\d{1,2}))?$/.exec(t);if(!m)return null;
 const parts=m[1].split('.'),address=parseAddress([...parts,'0','0','0'].slice(0,4).join('.'));if(!address)return null;
 const route=first&&(/^link#/.test(next??'')||(parseAddress((next??'').replace(/%.*/,''))&&/^U[A-Za-z]*$/.test(after??'')));
 const prefix=m[2]!==undefined?Number(m[2]):8*parts.length;
 if(m[2]===undefined?!route:prefix>32||(parts.length<3&&prefix>8*parts.length)||(parts.length===1&&!route&&!(first&&prefix===8)))return null;
 const r=block(address,prefix);return r.moved?null:r;
}
// Finds the ranges in pasted text: plain lists, Terraform, JSON of the cloud command lines, route tables, masks and "a - b".
// Whatever is not certain is said in the notes: a range that is missed would make used space look free.
export function readRanges(text){
 const entries=[],unread=[],guesses=[],moved=[],formulas=[];
 let besides=0,defaults=0,comments=0;
 String(text).split(/\r\n|\r|\n/).forEach((raw,index)=>{
  const line=index+1,comment=/^\s*(#|\/\/)/.test(raw),known=evaluate(raw);
  if(!comment&&built(known)){formulas.push(line);return}
  if(!comment&&variable(known))formulas.push(line);
  const plain=stars(known.replace(/\\[nrt]/g,' ').replace(/[–—‒―]/g,'-'));
  const tokens=plain.split(/[\s,;"'`“”‘’«»•·*()[\]{}<>=|+&]+/).map(t=>t.length>100?t:t.replace(/[.:]+$/,m=>m==='::'?m:'').replace(/^:(?!:)/,'')).filter(Boolean);
  if(!tokens.length)return;
  const words=[],found=[],single=[];let neighbours=false,lastSingle=-9,seen=0;
  for(let i=0;i<tokens.length;i++){
   let t=tokens[i];
   if(t.length>100){if(/\d\.\d{1,3}\.\d/.test(t.slice(0,2000))){unread.push({line,text:t.slice(0,40)});seen=Infinity}continue} // No address is so long, and the patterns below stay quick.
   const next=tokens[i+1],after=tokens[i+2],tag=/^([a-z][\w-]*):(\d.*)$/i.exec(t);
   if(tag&&!parseBlock(t)&&!parseAddress(t)){words.push(tag[1]);t=tag[2]}
   seen+=quads(t);
   let r=parseBlock(t),used=1;
   if(!r&&!parseAddress(t)){
    const ends=t.split('-'),from=parseAddress(ends[0]);
    if(ends.length===2&&from){
     // 10.0.4.10-20 counts in the last place.
     const to=from.bits===32&&/^\d{1,3}$/.test(ends[1])?ends[0].replace(/\d+$/,ends[1]):ends[1];
     r=parseRange(ends[0],to);if(!r){unread.push({line,text:t});continue}
    }
    if(!r){r=shortened(t,i===0,next,after);if(r)guesses.push(`Line ${line}: ${t} was read as ${show(r)}.`)}
    if(!r){
     // An address with something attached, such as web-10.0.1.0/24 or ip6:2001:db8::/48.
     const inside=/(?:^|[^\d.])((?:\d{1,3}\.){3}\d{1,3}(?:\/\d{1,2})?)(?![\d./])/.exec(t)?.[1];
     const six=/^[a-z][\w-]*:(.+)$/i.exec(t)?.[1];
     const part=inside&&(parseBlock(inside)||parseAddress(inside))?inside:six&&(parseBlock(six)||parseAddress(six)?.bits===128)?six:null;
     if(part&&/^v$/i.test(t.slice(0,-part.length)))continue; // A version, such as v1.2.3.4.
     const around=part?t.replace(part,' '):'';
     if(part&&(/ -?\d|\d-? /.test(around)||/(\d{1,3}\.){3}/.test(around))){unread.push({line,text:t});continue}
     if(part){const rest=t.replace(part,'').replace(/^[-:/_@]+|[-:/_@]+$/g,'');if(rest)words.push(rest);t=part;r=parseBlock(t)}
    }
   }
   const address=r?null:parseAddress(t);
   if(address){
    const single4=address.bits===32;
    if(/^(-|–|to)$/i.test(next??'')&&parseAddress(after??'')){r=parseRange(t,after);used=3;if(!r){unread.push({line,text:t+' - '+after});seen+=quads(after);i+=2;continue}}
    else if(/^\/\d{1,3}$/.test(next??'')){r=parseBlock(t+next);used=2;if(!r){unread.push({line,text:t+' '+next});i++;continue}}
    else if(maskWord.test(next??'')&&after!==undefined&&(r=parseBlock(t+'/'+hexMask(after))))used=3;
    else if(single4&&netmask(next)!==null){r=block(address,netmask(next));used=2}
    // "route -n" writes destination, gateway, mask.
    else if(single4&&i===0&&next&&parse4(next)!==null&&netmask(after)!==null){r=block(address,netmask(after));used=3}
    else if(single4&&/^0\./.test(next??'')&&next!=='0.0.0.0'&&wildcardPrefix(next)!==null){r=block(address,wildcardPrefix(next));used=2}
    else if(single4&&next&&parse4(next)!==null&&/^(range|pool|excluded-address)$/i.test(tokens[i-1]??'')&&parseRange(t,next)){r=parseRange(t,next);used=2;guesses.push(`Line ${line}: ${t} ${next} was read as a range from the first to the second address.`)}
    else if(single4&&/^\d{1,2}$/.test(next??'')&&Number(next)>=1&&Number(next)<32&&address.value%sizeOf(32,Number(next))===0n&&address.value){r=block(address,Number(next));used=2;guesses.push(`Line ${line}: ${t} ${next} was read as ${show(r)}.`)}
    if(!r&&single4&&/^\d{1,2}$/.test(next??'')&&Number(next)>=8&&Number(next)<32)guesses.push(`Line ${line}: ${t} was read as one address, although ${next} follows. If that is its size, write ${t}/${next}.`);
    if(used>1&&r)seen+=quads(tokens.slice(i+1,i+used).join(' '));
    if(!r){
     if(single4&&netmask(t)!==null&&address.value>=0xf0000000n){guesses.push(`Line ${line}: ${t} is a mask without an address in front of it and was left out.`);continue}
     if(i-lastSingle===1)neighbours=true;lastSingle=i;
     single.push({...block(address,address.bits),host:true,text:t});continue;
    }
   }
   if(r){found.push({...r,text:tokens.slice(i,i+used).join(' ')});i+=used-1}
   else if(looksLikeAddress(t))unread.push({line,text:t.slice(0,60)});
   else if(!keywords.test(t))words.push(t);
  }
  if(!comment&&seen<quads(plain))guesses.push(`Line ${line}: ${plural(quads(plain)-seen,'address was','addresses were')} not read. Write one range on each line.`);
  if(!found.length&&!single.length&&words.some((w,k)=>/^prefix_?len(gth)?$/i.test(w)&&/^\d{1,3}$/.test(words[k+1]??'')))guesses.push(`Line ${line}: the size stands apart from its address, so the address counts alone. Write them together, such as 10.0.4.5/24.`);
  if(comment){comments+=found.length||single.length;return}
  const label=words.join(' ').slice(0,60);
  // In a route such as "10.0.1.0/24 via 10.0.0.1" the single address is a gateway, not a range in use.
  if(found.length)besides+=single.length;
  else if(neighbours)guesses.push(`Line ${line}: the addresses side by side were read as single addresses. For a range write "first - last".`);
  else if(single.length&&words.some(w=>/^(start|end|first|last|from|until)([-_]?(ip|addr(ess)?))?$/i.test(w)))guesses.push(`Line ${line}: ${single.map(s=>s.text).join(', ')||label} was read as a single address. For a range write "first - last" on one line.`);
  else for(const s of single)if(s.bits===32&&s.start&&s.start%256n===0n)guesses.push(`Line ${line}: ${s.text} has no size, so it counts as one address. Write it as ${s.text}/24, for example.`);
  for(const r of found.length?found:single){
   if(r.start===0n&&(r.prefix===0||r.host)){defaults++;continue}
   if(r.moved)moved.push(`${r.text} as ${show(r)} (line ${line})`);
   entries.push({...r,line,label});
   if(entries.length>MAX_RANGES)throw Error(`More than ${MAX_RANGES.toLocaleString('en-US')} ranges. Check them in parts.`);
  }
 });
 const notes=[];
 if(formulas.length)notes.push(`${formulas.length===1?'Line':'Lines'} ${formulas.slice(0,20).join(', ')}${formulas.length>20?' and more':''} ${formulas.length===1?'holds':'hold'} a variable or formula that this page cannot calculate. What ${formulas.length===1?'it stands':'they stand'} for is missing here: write it as numbers.`);
 if(unread.length)notes.push(`Not a valid address or range, left out: ${unread.slice(0,20).map(u=>`"${u.text}" (line ${u.line})`).join(', ')}${unread.length>20?` and ${unread.length-20} more`:''}.`);
 notes.push(...guesses.slice(0,8));
 if(guesses.length>8)notes.push(`${guesses.length-8} more lines were read in a similar way. Check the list of ranges that were read.`);
 if(moved.length)notes.push(`Not the start of a block, so the whole block was taken: ${moved.slice(0,5).join('; ')}${moved.length>5?` and ${moved.length-5} more`:''}.`);
 if(besides)notes.push(`${plural(besides,'single address','single addresses')} beside a range on the same line, such as a gateway, ${besides===1?'was':'were'} left out.`);
 if(defaults)notes.push(`${plural(defaults,'default route')} (0.0.0.0/0 or ::/0) ${defaults===1?'was':'were'} left out: it does not say which addresses are in use.`);
 if(comments)notes.push(`${plural(comments,'range')} on lines that start with # or // ${comments===1?'was':'were'} left out.`);
 return {entries,notes};
}

// Addresses a host can use in an IPv4 subnet, or null if the provider does not allow the size.
export function usable(prefix,provider='standard'){
 const p=providers[provider],size=2**(32-prefix);
 if(prefix<p.largest||prefix>p.smallest)return null;
 if(provider==='standard'&&prefix>=31)return size;
 return Math.max(0,size-p.first-p.last);
}
function readNeeds(text,bits,provider){
 const needs=[],rule=providers[provider];
 String(text).split(/\r\n|\r|\n/).forEach((raw,index)=>{
  const line=raw.trim();if(!line||/^(#|\/\/)/.test(line))return;
  const at=`New subnets, line ${index+1}`;
  const tokens=line.replace(/(\d),(?=\d{3}(?!\d))/g,'$1').split(/[\s,;:=]+/).filter(Boolean);
  let prefix=null,hosts=null,times=1;const words=[];
  for(const t of tokens){
   let m;
   if((m=/^\/(\d{1,3})$/.exec(t))){if(prefix!==null)throw Error(at+': write one size on each line');prefix=Number(m[1])}
   else if((m=/^(?:[x*×](\d{1,6})|(\d{1,6})[x*×])$/i.exec(t)))times=Number(m[1]??m[2]);
   else if(/^\d{1,12}$/.test(t)){if(hosts!==null)throw Error(at+': write one number of hosts on each line');hosts=Number(t)}
   else if(!/^(hosts?|ips?|addresses|instances|pods|vms?)$/i.test(t))words.push(t);
  }
  if((prefix===null)===(hosts===null))throw Error(at+': write a size such as "/26" or a number such as "200 hosts"');
  if(times<1)throw Error(at+': the number of copies must be 1 or more');
  let problem='';
  if(prefix!==null){
   if(prefix>bits)throw Error(`${at}: /${prefix} does not exist in IPv${bits===32?4:6}`);
   if(bits===32&&prefix<rule.largest)problem=`${rule.name} allows no subnet larger than /${rule.largest}`;
   if(bits===32&&prefix>rule.smallest)problem=`${rule.name} allows no subnet smaller than /${rule.smallest}`;
  }else if(bits===128)prefix=64;
  else{
   if(hosts<1)throw Error(at+': the number of hosts must be 1 or more');
   for(let p=rule.smallest;p>=rule.largest;p--)if(usable(p,provider)>=hosts){prefix=p;break}
   if(prefix===null)problem=provider==='standard'?'IPv4 has no block with so many addresses':`The largest subnet of ${rule.name}, /${rule.largest}, is too small`;
  }
  const label=words.join(' ').slice(0,60);
  for(let i=1;i<=times;i++){
   needs.push({label:times>1?(label||'subnet')+'-'+i:label,hosts,prefix,problem});
   if(needs.length>MAX_NEEDS)throw Error(`More than ${MAX_NEEDS} new subnets. Plan them in parts.`);
  }
 });
 return needs;
}
function mergeRanges(ranges){
 const out=[];
 for(const r of [...ranges].sort((a,b)=>a.start<b.start?-1:a.start>b.start?1:0)){
  const last=out.at(-1);
  if(last&&r.start<=last.end+1n){if(r.end>last.end)out[out.length-1]={start:last.start,end:r.end}}
  else out.push({start:r.start,end:r.end});
 }
 return out;
}
function gaps(network,merged){
 const out=[];let at=network.start;
 for(const r of merged){
  if(r.end<network.start||r.start>network.end)continue;
  if(r.start>at)out.push({start:at,end:r.start-1n});
  if(r.end+1n>at)at=r.end+1n;
 }
 if(at<=network.end)out.push({start:at,end:network.end});
 return out;
}
// Places the largest subnets first, each in the smallest free block that holds it. Blocks are powers of two, so
// this order finds a place for every subnet whenever one exists.
function place(needs,free){
 const byPrefix=new Map();
 for(const b of free){if(!byPrefix.has(b.prefix))byPrefix.set(b.prefix,[]);byPrefix.get(b.prefix).push(b.start)}
 return bits=>{
  const spots=needs.map(()=>null);
  const order=needs.map((n,i)=>i).filter(i=>!needs[i].problem).sort((a,b)=>needs[a].prefix-needs[b].prefix||a-b);
  for(const i of order){
   const want=needs[i].prefix;let from=want;
   while(from>=0&&!byPrefix.get(from)?.length)from--;
   if(from<0)continue;
   const start=byPrefix.get(from).shift();
   for(let p=from+1;p<=want;p++)byPrefix.set(p,[start+sizeOf(bits,p)]);
   spots[i]=start;
  }
  const rest=[...byPrefix].flatMap(([prefix,starts])=>starts.map(start=>({start,prefix}))).sort((a,b)=>a.start<b.start?-1:1);
  return {spots,rest};
 };
}
function findOverlaps(entries){
 const sorted=entries.map((e,i)=>({...e,i})).sort((a,b)=>a.bits-b.bits||(a.start<b.start?-1:a.start>b.start?1:a.end>b.end?-1:a.end<b.end?1:a.i-b.i));
 const pairs=[],involved=new Set(),guests=new Set(),repeated=new Set();let count=0;
 const everywhere=e=>['127.0.0.0/8','169.254.0.0/16','224.0.0.0/4','255.255.255.255/32','fe80::/64','ff00::/8'].includes(show(e));
 for(let i=0;i<sorted.length;i++)for(let j=i+1;j<sorted.length;j++){
  const a=sorted[i],b=sorted[j];
  if(b.bits!==a.bits||b.start>a.end)break;
  // A host or gateway inside its own subnet is no conflict, and every network interface repeats the local ranges.
  if(b.start===b.end&&a.end>a.start){guests.add(b.i);continue}
  if(a.start===b.start&&a.end===b.end&&(a.host||b.host||everywhere(a))){if(a.host||b.host)repeated.add(b.i);continue}
  count++;involved.add(a.i).add(b.i);
  if(pairs.length<MAX_OVERLAPS)pairs.push([a,b]);
 }
 return {count,involved,pairs,guests:guests.size,repeated:repeated.size};
}
const kinds=[
 [32,'0.0.0.0/8','"This network", not for hosts'],[32,'10.0.0.0/8','Private (RFC 1918)'],[32,'172.16.0.0/12','Private (RFC 1918)'],[32,'192.168.0.0/16','Private (RFC 1918)'],
 [32,'100.64.0.0/10','Shared by carriers (CGNAT)'],[32,'127.0.0.0/8','Loopback'],[32,'169.254.0.0/16','Link-local'],[32,'192.0.2.0/24','Documentation'],[32,'198.51.100.0/24','Documentation'],[32,'203.0.113.0/24','Documentation'],
 [32,'198.18.0.0/15','Benchmark tests'],[32,'224.0.0.0/4','Multicast'],[32,'240.0.0.0/4','Reserved'],
 [128,'::1/128','Loopback'],[128,'fc00::/7','Private (unique local)'],[128,'fe80::/10','Link-local'],[128,'ff00::/8','Multicast'],[128,'2001:db8::/32','Documentation'],[128,'3fff::/20','Documentation']
].map(([bits,text,name])=>({...parseBlock(text),bits,name}));
function kindOf(n){
 const touching=kinds.filter(k=>k.bits===n.bits&&k.start<=n.end&&k.end>=n.start);
 const around=touching.find(k=>k.start<=n.start&&k.end>=n.end);
 if(around)return around.name;
 if(touching.length)return 'Mixed: contains special ranges';
 return n.bits===32?'Public':n.start>>125n===1n&&n.end>>125n===1n?'Public (global unicast)':'Not assigned for general use';
}
function position(r,n){
 if(r.bits!==n.bits||r.end<n.start||r.start>n.end)return 'outside';
 if(r.start===n.start&&r.end===n.end)return 'the whole network';
 if(r.start>=n.start&&r.end<=n.end)return 'inside';
 return r.start<=n.start&&r.end>=n.end?'covers the network':'partly inside';
}
const name=e=>(e.label?e.label+', ':'')+'line '+e.line;

export function parseNetwork(text){
 text=String(text??'').trim();
 if(text.length>200)throw Error('Enter one network, such as 10.0.0.0/16');
 const compact=text.replace(/\s*(?:[-–]|\bto\b)\s*/i,'-');
 let network=parseBlock(text);
 if(!network){const parts=compact.split(/[-–]/);if(parts.length===2){network=parseRange(parts[0],parts[1]);if(!network&&parseAddress(parts[0])&&parseAddress(parts[1]))throw Error('The range must go from a lower to a higher address of the same version')}}
 if(!network){const parts=text.split(/\s+/),a=parseAddress(parts[0]),p=parts.length===2?maskPrefix(parts[1]):null;if(a?.bits===32&&p!==null)network=block(a,p)}
 if(network)return network;
 if(parseAddress(text))throw Error('Add the size after the address, such as '+text+(text.includes(':')?'/64':'/24'));
 throw Error('Expected a network such as 10.0.0.0/16, 2001:db8::/48 or 10.0.0.5-10.0.0.20');
}
function describe(n,provider){
 const v4=n.bits===32,single=n.prefix!==null,rule=providers[provider];
 const hosts=v4&&single?usable(n.prefix,provider):null;
 const plain=v4&&single&&(provider!=='standard'||n.prefix<31);
 const at=x=>formatAddress(x,n.bits);
 const all={
  network:at(n.start),broadcast:v4&&single?at(n.end):null,mask:v4&&single?at((1n<<32n)-sizeOf(32,n.prefix)):null,
  addresses:amount(total(n),n.bits),usableHosts:hosts,
  firstUsable:hosts===null?null:at(n.start+(plain?BigInt(rule.first):0n)),lastUsable:hosts===null?null:at(n.end-(plain?BigInt(rule.last):0n)),
  prefix:n.prefix,wildcard:v4&&single?at(sizeOf(32,n.prefix)-1n):null,lastAddress:at(n.end),type:kindOf(n)
 };
 return Object.fromEntries(Object.entries(all).filter(([,value])=>value!==null));
}
function sizeTable(free,network,provider){
 if(!free.length)return [];
 const v4=network.bits===32,rule=providers[provider],rows=[];
 const top=free.reduce((m,b)=>Math.min(m,b.prefix),network.bits);
 const until=v4?Math.min(30,rule.smallest):Math.max(64,Math.min(128,top));
 for(let p=v4?Math.max(top,rule.largest):top;p<=until;p+=v4?1:4-p%4){
  const holding=free.filter(b=>b.prefix<=p);if(!holding.length)continue;
  const count=holding.reduce((n,b)=>n+(1n<<BigInt(p-b.prefix)),0n);
  rows.push({size:'/'+p,firstFree:cidr(holding[0].start,p,network.bits),howMany:amount(count,network.bits),...(v4?{usableHosts:usable(p,provider)}:{})});
 }
 return rows;
}
function percent(part,whole){
 const t=Number(part*10000n/whole)/100;
 return part>0n&&t===0?'less than 0.01%':part<whole&&t===100?'more than 99.99%':t+'%';
}

export function subnetReport(input){
 const provider=input.provider||'standard';
 if(!Object.hasOwn(providers,provider))throw Error('Unknown provider. Use one of: '+Object.keys(providers).join(', '));
 const text=String(input.cidr??'').trim(),read=readRanges(input.used??''),{entries}=read;
 const wants=String(input.needed??'').trim()!=='';
 if(!text&&!entries.length)throw Error('Enter a network such as 10.0.0.0/16, or paste ranges to compare');
 if(!text&&wants)throw Error('Enter the network in which the new subnets should fit');
 const warnings=[...read.notes],overlap=findOverlaps(entries);
 const overlaps=overlap.pairs.map(([a,b])=>{
  const same=a.start===b.start&&a.end===b.end,inside=b.end<=a.end,end=b.end<a.end?b.end:a.end;
  return {first:show(a),firstFrom:name(a),how:same?'is the same as':inside?'contains':'overlaps partly with',second:show(b),secondFrom:name(b),sharedAddresses:amount(end-b.start+1n,a.bits)};
 });
 const summary=[];
 if(entries.length>1)summary.push(overlap.count?`${plural(overlap.count,'overlap')} among ${plural(entries.length,'range')}.`:`No overlaps among ${plural(entries.length,'range')}.`);
 let facts={},rest={},map=null;
 if(text){
  const network=parseNetwork(text),bits=network.bits,v4=bits===32;
  facts=describe(network,provider);
  if(network.moved)warnings.push(`${text} is an address inside the network. The network itself is ${show(network)}.`);
  if(v4&&network.prefix!==null&&facts.usableHosts===undefined&&!entries.length&&!wants)warnings.push(`${providers[provider].name} allows subnets from /${providers[provider].largest} to /${providers[provider].smallest}, so /${network.prefix} cannot be one subnet there.`);
  if(!v4&&provider!=='standard')warnings.push(`The rules of ${providers[provider].name} are applied to IPv4 only. For IPv6, cloud subnets are usually exactly /64.`);
  const placed=entries.map(e=>({...e,position:position(e,network)}));
  const outside=placed.filter(e=>e.position==='outside'),partly=placed.filter(e=>e.position==='partly inside'),whole=placed.filter(e=>e.position==='the whole network'||e.position==='covers the network');
  if(outside.length)warnings.push(`${plural(outside.length,'range is','ranges are')} outside ${show(network)}: ${outside.slice(0,5).map(e=>show(e)+' ('+name(e)+')').join('; ')}${outside.length>5?' and more':''}.`);
  if(partly.length)warnings.push(`${plural(partly.length,'range lies','ranges lie')} only partly in ${show(network)}: ${partly.slice(0,5).map(e=>show(e)+' ('+name(e)+')').join('; ')}.`);
  if(whole.length)warnings.push(`${show(whole[0])} (${name(whole[0])}) takes up the whole network, so nothing is free. If it is the network itself, delete that line.`);
  const inside=mergeRanges(placed.filter(e=>e.bits===bits));
  const needs=readNeeds(input.needed??'',bits,provider);
  const before=gaps(network,inside).flatMap(g=>rangeToBlocks(g.start,g.end,bits));
  const {spots,rest:after}=place(needs,before)(bits);
  const freeCount=after.reduce((n,b)=>n+sizeOf(bits,b.prefix),0n);
  const newSubnets=needs.map((n,i)=>{
   const start=spots[i],fits=start!==null;
   return {name:n.label,asked:n.hosts===null?'/'+n.prefix:plural(n.hosts,'host'),subnet:fits?cidr(start,n.prefix,bits):null,...(v4?{usableHosts:fits?usable(n.prefix,provider):null}:{}),addresses:fits?formatAddress(start,bits)+' - '+formatAddress(start+sizeOf(bits,n.prefix)-1n,bits):null,result:fits?'fits':n.problem||`No free block of size /${n.prefix} is left`};
  });
  const fit=spots.filter(s=>s!==null).length;
  if(needs.length)summary.push(fit===needs.length?(fit===1?'The new subnet fits.':fit===2?'Both new subnets fit.':`All ${fit} new subnets fit.`):`${needs.length-fit} of ${plural(needs.length,'new subnet')} ${needs.length-fit===1?'does':'do'} not fit.`);
  if(needs.some(n=>n.hosts!==null)&&!v4)warnings.push('IPv6 subnets for hosts are /64, whatever the number of hosts.');
  if(entries.length||needs.length)summary.push(freeCount?`${percent(freeCount,total(network))} of ${show(network)} is ${needs.length?'still ':''}free.`:`Nothing is free in ${show(network)}.`);
  else if(facts.usableHosts!==undefined)summary.push(`${show(network)} has ${plural(facts.addresses,'address','addresses')}, ${facts.usableHosts===facts.addresses?'all':facts.usableHosts.toLocaleString('en-US')} for hosts: ${facts.firstUsable} to ${facts.lastUsable}.`);
  else summary.push(`${show(network)} goes from ${facts.network} to ${facts.lastAddress}.`);
  const small=v4?after.filter(b=>b.prefix>providers[provider].smallest).length:0;
  if(small)warnings.push(`${plural(small,'free block is','free blocks are')} smaller than /${providers[provider].smallest}, the smallest subnet ${providers[provider].name} allows.`);
  if(after.length>MAX_ROWS)warnings.push(`The list of free blocks stops at ${MAX_ROWS.toLocaleString('en-US')} of ${after.length.toLocaleString('en-US')}.`);
  const own=network.prefix===null?rangeToBlocks(network.start,network.end,bits):[];
  facts={...facts,...(entries.length||needs.length?{freeAddresses:amount(freeCount,bits),freeBlocks:after.length}:{})};
  rest={
   ...(own.length?{rangeAsCidr:own.map(b=>({cidr:cidr(b.start,b.prefix,bits),addresses:amount(sizeOf(bits,b.prefix),bits)}))}:{}),
   newSubnets,overlaps,
   freeSpace:entries.length||needs.length?after.slice(0,MAX_ROWS).map(b=>({cidr:cidr(b.start,b.prefix,bits),addresses:formatAddress(b.start,bits)+' - '+formatAddress(b.start+sizeOf(bits,b.prefix)-1n,bits),...(v4?{usableHosts:usable(b.prefix,provider)}:{})})):[],
   nextFreeBySize:sizeTable(after,network,provider),
   ranges:placed.map((e,i)=>({range:show(e),name:e.label,line:e.line,position:e.position,addresses:amount(total(e),e.bits),overlaps:overlap.involved.has(i)}))
  };
  if(input.picture&&(entries.length||needs.length))map=drawing(network,inside,overlap,entries,needs,spots);
 }else{
  if(entries.length===1)summary.push('One range was read. Paste at least two to compare them.');
  rest={overlaps,ranges:entries.map((e,i)=>({range:show(e),name:e.label,line:e.line,addresses:amount(total(e),e.bits),overlaps:overlap.involved.has(i)}))};
 }
 if(entries.length>1){
  const merged=[32,128].flatMap(bits=>mergeRanges(entries.filter(e=>e.bits===bits)).flatMap(r=>rangeToBlocks(r.start,r.end,bits).map(b=>({cidr:cidr(b.start,b.prefix,bits),addresses:amount(sizeOf(bits,b.prefix),bits)}))));
  if(merged.length<entries.length)rest={...rest,shortestList:merged};
 }
 if(overlap.count>MAX_OVERLAPS)warnings.push(`The first ${MAX_OVERLAPS} of ${overlap.count.toLocaleString('en-US')} overlaps are listed.`);
 if(overlap.repeated)warnings.push(`${plural(overlap.repeated,'single address is','single addresses are')} listed more than once.`);
 if(overlap.guests)warnings.push(`${plural(overlap.guests,'single address lies','single addresses lie')} inside another range. ${overlap.guests===1?'It does':'They do'} not count as ${overlap.guests===1?'an overlap':'overlaps'}.`);
 const tidy=rows=>rows.map(row=>Object.fromEntries(Object.entries(row).filter(([,value])=>value!==null)));
 rest=Object.fromEntries(Object.entries(rest).map(([key,rows])=>[key,tidy(rows)]));
 return {summary:summary.join(' '),...facts,...(entries.length?{rangesRead:entries.length,overlapCount:overlap.count}:{}),warnings,...rest,...(map?{map}:{})};
}
// Parts of the network for the picture, in shares of 1.
function drawing(network,used,overlap,entries,needs,spots){
 const size=Number(total(network)),share=(start,end)=>{
  const a=start<network.start?network.start:start,b=end>network.end?network.end:end;
  return a>b?null:{from:Number(a-network.start)/size,width:Number(b-a+1n)/size};
 };
 const clash=mergeRanges(overlap.pairs.filter(([a])=>a.bits===network.bits).map(([a,b])=>({start:b.start,end:a.end<b.end?a.end:b.end})));
 const part=(kind,start,end)=>{const s=share(start,end);return s?[{kind,...s}]:[]};
 return [...used.flatMap(r=>part('used',r.start,r.end)),...clash.flatMap(r=>part('overlap',r.start,r.end)),...spots.flatMap((s,i)=>s===null?[]:part('new',s,s+sizeOf(network.bits,needs[i].prefix)-1n))];
}
