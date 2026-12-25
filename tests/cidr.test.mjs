import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {subnetReport,readRanges,usable,parseAddress,formatAddress,rangeToBlocks} from '../src/cidr.mjs';
import {definitions} from '../src/mcp-protocol.mjs';
import {catalog} from '../src/registry.mjs';
const python=JSON.parse(await readFile(new URL('./fixtures/cidr-python.json',import.meta.url),'utf8'));
const read=text=>readRanges(text).entries.map(e=>formatAddress(e.start,e.bits)+(e.prefix===null?'-'+formatAddress(e.end,e.bits):'/'+e.prefix));

test('100 random networks agree with Python',()=>{for(const f of python.facts){const r=subnetReport({cidr:f.cidr});assert.equal(r.network,f.network,f.cidr);assert.equal(r.lastAddress,f.last,f.cidr);assert.equal(String(r.addresses),f.addresses,f.cidr);if(f.mask)assert.equal(r.mask,f.mask)}});
test('40 random address ranges become the same blocks as in Python',()=>{for(const f of python.ranges){const r=subnetReport({cidr:f.first+' - '+f.last}),got=r.rangeAsCidr?.map(b=>b.cidr)??[r.network+'/'+r.prefix];assert.deepEqual(got,f.blocks)}});
test('overlaps, free space and shortest lists agree with Python for 40 plans',()=>{for(const p of python.plans){const r=subnetReport({cidr:p.network,used:p.used.join('\n')});assert.equal(r.overlapCount,p.overlaps);assert.deepEqual(r.freeSpace.map(b=>b.cidr),p.free);assert.deepEqual(r.shortestList?.map(b=>b.cidr)??[...p.used].sort(),r.shortestList?p.merged:[...p.merged].sort())}});

test('new subnets are aligned, free and placed whenever a place exists',()=>{
 let state=7;const random=n=>{state=(state*1103515245+12345)%2147483648;return Math.floor(state/65536)%n};
 // Tries every place for every subnet in a /27. Slow and simple on purpose.
 const possible=(taken,sizes)=>{if(!sizes.length)return true;const [size,...rest]=sizes;for(let at=0;at<32;at+=size){if(taken.slice(at,at+size).some(Boolean))continue;const next=[...taken];next.fill(true,at,at+size);if(possible(next,rest))return true}return false};
 let full=0;
 for(let round=0;round<400;round++){
  const taken=Array(32).fill(false),used=[];
  for(let i=random(4);i>0;i--){const prefix=29+random(4),size=2**(32-prefix),at=random(32/size)*size;used.push('10.0.0.'+at+'/'+prefix);taken.fill(true,at,at+size)}
  const wants=Array.from({length:1+random(4)},()=>28+random(4));
  const r=subnetReport({cidr:'10.0.0.0/27',used:used.join('\n'),needed:wants.map(p=>'/'+p).join('\n')});
  const all=r.newSubnets.every(s=>s.result==='fits');
  assert.equal(all,possible(taken,wants.map(p=>2**(32-p))),JSON.stringify({used,wants}));
  if(!all)full++;
  const now=[...taken];
  r.newSubnets.forEach((s,i)=>{if(!s.subnet)return;const [address,prefix]=s.subnet.split('/'),at=Number(address.split('.')[3]),size=2**(32-prefix);assert.equal(Number(prefix),wants[i]);assert.equal(at%size,0);assert.ok(!now.slice(at,at+size).some(Boolean));now.fill(true,at,at+size)});
  assert.equal(r.freeAddresses,now.filter(x=>!x).length);
 }
 assert.ok(full>50&&full<350);
});

test('usable hosts follow the documentation of each provider',()=>{
 assert.deepEqual(['standard','aws','azure','gcp','oracle'].map(p=>usable(24,p)),[254,251,251,252,253]);
 assert.deepEqual([usable(28,'aws'),usable(29,'aws'),usable(15,'aws'),usable(29,'azure'),usable(30,'azure'),usable(29,'gcp'),usable(30,'oracle')],[11,null,null,3,null,4,1]);
 assert.deepEqual([usable(30),usable(31),usable(32)],[2,2,1]);
 const aws=subnetReport({cidr:'10.0.1.0/24',provider:'aws'});assert.deepEqual([aws.firstUsable,aws.lastUsable],['10.0.1.4','10.0.1.254']);
 const google=subnetReport({cidr:'10.1.2.0/24',provider:'gcp'});assert.deepEqual([google.firstUsable,google.lastUsable],['10.1.2.2','10.1.2.253']);
});
test('a number of hosts picks the smallest subnet that is large enough',()=>{
 const ask=(needed,provider,cidr='10.0.0.0/8')=>subnetReport({cidr,provider,needed}).newSubnets[0];
 assert.equal(ask('251 hosts','aws').subnet,'10.0.0.0/24');assert.equal(ask('252 hosts','aws').subnet,'10.0.0.0/23');assert.equal(ask('254','standard').subnet,'10.0.0.0/24');
 assert.equal(ask('1 host','aws').subnet,'10.0.0.0/28');assert.match(ask('100,000 hosts','aws').result,/too small/);assert.match(ask('/30','aws').result,/no subnet smaller than \/28/);
 assert.equal(ask('app 5 hosts','standard','2001:db8::/48').subnet,'2001:db8::/64');
 const three=subnetReport({cidr:'10.0.0.0/22',needed:'/24 x3 private'}).newSubnets;assert.deepEqual(three.map(s=>s.name+' '+s.subnet),['private-1 10.0.0.0/24','private-2 10.0.1.0/24','private-3 10.0.2.0/24']);
 for(const bad of ['web','/24 /25','/33','0 hosts','/24 200 hosts','/28 x1000','/28 x0'])assert.throws(()=>subnetReport({cidr:'10.0.0.0/16',needed:bad}),/New subnets, line 1|More than 500/);
});

test('pasted text of common tools is read',()=>{
 assert.deepEqual(read('10.0.1.0/24\tsubnet-0a1b2c\n10.0.2.0/24\tsubnet-9f'),['10.0.1.0/24','10.0.2.0/24']);
 assert.deepEqual(read('10.0.1.0/24\t10.0.2.0/24\t10.0.3.0/24'),['10.0.1.0/24','10.0.2.0/24','10.0.3.0/24']);
 assert.deepEqual(read('{"Subnets":[\n{ "CidrBlock": "10.0.1.0/24",\n "AvailableIpAddressCount": 250, "VpcId": "vpc-1" }]}'),['10.0.1.0/24']);
 assert.deepEqual(read('  cidr_block = "10.0.1.0/24"\n  private_subnets = ["10.0.2.0/24", "10.0.3.0/24"]'),['10.0.1.0/24','10.0.2.0/24','10.0.3.0/24']);
 assert.deepEqual(read('default via 192.168.1.1 dev eth0\n10.8.0.0/24 via 10.0.0.1 dev tun0 src 10.8.0.2'),['192.168.1.1/32','10.8.0.0/24']);
 assert.deepEqual(read('0.0.0.0 0.0.0.0 192.168.1.1 192.168.1.20 25\n192.168.1.0 255.255.255.0 On-link 192.168.1.20 281'),['192.168.1.1/32','192.168.1.20/32','192.168.1.0/24']);
 assert.deepEqual(read('10.0.1.0 0.0.0.0 255.255.255.0 U 0 0 0 eth0'),['10.0.1.0/24']);
 assert.deepEqual(read('network 10.0.0.0 0.0.0.255 area 0\n10.0.8.0/255.255.248.0\nweb:10.1.0.0/24'),['10.0.0.0/24','10.0.8.0/21','10.1.0.0/24']);
 assert.deepEqual(read('10.0.0.5-10.0.0.9 pool\n10.0.0.16 - 10.0.0.31\n2001:db8::1 to 2001:db8::4'),['10.0.0.5-10.0.0.9','10.0.0.16/28','2001:db8::1-2001:db8::4']);
 assert.equal(readRanges('10.0.1.0/24 # web tier').entries[0].label,'# web tier');
 assert.equal(readRanges('"name": "web", "cidr_block": "10.0.1.0/24"').entries[0].label,'name web');
});
test('what is left out is always said',()=>{
 const notes=text=>readRanges(text).notes.join('\n');
 assert.match(notes('10.0.300.0/24'),/Not a valid address or range, left out: "10.0.300.0\/24" \(line 1\)/);assert.match(notes('10.0.1.0/33'),/Not a valid/);assert.match(notes('10.0.0.9-10.0.0.1'),/Not a valid/);assert.match(notes('010.001.0.0/16'),/Not a valid/);assert.match(notes('10.0/16'),/10.0\/16 was read as 10.0.0.0\/16/);
 assert.match(notes('0.0.0.0/0 igw'),/1 default route/);assert.match(notes('# 10.0.0.0/24 old'),/1 range on lines that start with #/);
 assert.match(notes('10.0.1.7/24'),/10.0.1.7\/24 as 10.0.1.0\/24/);assert.match(notes('10.8.0.0/24 via 10.0.0.1'),/1 single address beside a range/);
 assert.equal(notes('web 1.2.3 2026-12-25 12:30:45 0a:1b:2c:3d:4e:5f\nplain text'),'');
});
test('text attached to a range, separate sizes and shortened networks are read',()=>{
 for(const [text,want] of [
  ['web-10.0.1.0/24','10.0.1.0/24'],['**10.0.4.0/24**','10.0.4.0/24'],['* 10.0.2.0/24','10.0.2.0/24'],['\u201c10.0.4.0/24\u201d','10.0.4.0/24'],['\u202210.0.9.0/24','10.0.9.0/24'],['vpc/10.0.7.0/24','10.0.7.0/24'],['ip6:2001:db8:2::/48','2001:db8:2::/48'],
  ['10.0.4.*','10.0.4.0/24'],['10.0.5.x lab','10.0.5.0/24'],['10.5.*.*','10.5.0.0/16'],['10.0.0.0 /22 k8s','10.0.0.0/22'],['db,10.0.4.0,22','10.0.4.0/22'],['{"address":"10.0.4.0","prefixLength":22}','10.0.4.0/22'],
  ['range 10.0.0.10 10.0.0.200;','10.0.0.10-10.0.0.200'],['ip dhcp excluded-address 10.0.0.1 10.0.0.99','10.0.0.1-10.0.0.99'],['permit ip host 10.0.0.5 10.0.1.0 255.255.255.0','10.0.1.0/24'],
  ['10.0.1/24          link#14   UCS  en0','10.0.1.0/24'],['10.0.2   link#14   UCS  en0','10.0.2.0/24'],['10.5     10.0.1.9  UGSc en0','10.5.0.0/16'],['10/8     10.0.1.9  UGSc','10.0.0.0/8'],
  ['inet 10.0.0.5 netmask 255.255.255.0 broadcast 10.0.0.255','10.0.0.0/24'],['inet 10.0.0.5 netmask 0xffffff00 broadcast 10.0.0.255','10.0.0.0/24'],['inet 10.0.0.5/24 brd 10.0.0.255 scope global eth0','10.0.0.0/24'],
  ['10.0.4.10-20','10.0.4.10-10.0.4.20'],['10.0.4.1-254','10.0.4.1-10.0.4.254'],['10.0.12.5\u201410.0.12.9','10.0.12.5-10.0.12.9'],['pool:10.0.0.5-10.0.0.20','10.0.0.5-10.0.0.20'],['10.0.4.x/24','10.0.4.0/24'],['10.0.4.*/24','10.0.4.0/24'],['10.*.*.*','10.0.0.0/8'],['10.*','10.0.0.0/8'],['nginx 0/1 Pending 0 5d 10.0.9.7','10.0.9.7/32'],['172.16/12','172.16.0.0/12'],
  ['cidr_block = cidrsubnet("10.0.0.0/16", 8, 1)','10.0.1.0/24'],['Name = "${var.env}-a", cidr_block = "10.0.3.0/24"','10.0.3.0/24']
 ])assert.deepEqual(read(text),[want],text);
 assert.deepEqual(read('3 10.0.0.1\n12/25 party\n1/2 cup'),['10.0.0.1/32']);
});
test('a doubtful line is never silent',()=>{
 assert.deepEqual(read('10.0.1.0/24+10.0.3.0/24 & 10.0.5.0/24\\n10.0.6.0/24'),['10.0.1.0/24','10.0.3.0/24','10.0.5.0/24','10.0.6.0/24']);
 assert.deepEqual(read('cidr_blocks = concat(["10.0.1.0/24"], var.extra)'),['10.0.1.0/24']);
 for(const quiet of ['name,start,end','leased from office','interface GigabitEthernet 0/1','version 1.2.x','image v1.2.3.4','subnet_id = aws_subnet.main.id','10.0.1.0/24 web','web,10.0.1.0/24,eu-west-1a,251','10.0.0.5-10.0.0.9 pool','10.0.0.0 255.255.255.0','- 10.0.1.0/24 # web'])assert.deepEqual(readRanges(quiet).notes,[],quiet);
 for(const [text,why] of [
  ['pool-a,10.0.0.10,10.0.0.200',/side by side/],['start-ip 10.0.0.10',/For a range write/],['10.0.4.0',/has no size/],['db,10.0.4.0,22',/was read as 10.0.4.0\/22/],['range 10.0.0.10 10.0.0.200',/read as a range/],
  ['10.0.1.0/24-10.0.3.0/24',/Not a valid/],['private_subnets = var.private_subnets',/variable or formula/],['cidr_block = element(var.x, 0)',/variable or formula/],['cidr_blocks = concat(["10.0.1.0/24"], var.extra)',/variable or formula/],['CidrBlock: !Ref VpcCidr',/variable or formula/],
  ['10.0.4.5,24',/although 24 follows/],['PrefixLength : 24',/size stands apart/],['Subnet Mask . . . . : 255.255.255.0',/mask without an address/],['cidr_block = cidrsubnet(var.vpc_cidr, 8, 1)',/variable or formula/],['cidr_block = "10.0.${count.index}.0/24"',/variable or formula/],['cidr_block = var.main',/variable or formula/],['cidrsubnet("10.0.0.0/16", 8, 256)',/variable or formula/],
  ['x'.repeat(90)+'-10.0.0.0/24-'+'y'.repeat(30),/Not a valid/]
 ])assert.match(readRanges(text).notes.join(' '),why,text);
 const r=subnetReport({cidr:'10.0.0.0/8',used:Array.from({length:30},(_,i)=>'10.0.'+i+'.5/24').join('\n')+'\n10.0.300.0/24'});assert.match(r.warnings[0],/10.0.300.0/);assert.ok(r.warnings.length<5);
});
test('hosts and gateways inside their subnet are not overlaps',()=>{
 const count=used=>subnetReport({cidr:'10.0.0.0/8',used}).overlapCount;
 assert.equal(count('default via 10.0.0.1 dev eth0\n10.0.0.0/24 dev eth0 src 10.0.0.5'),0);
 assert.equal(count('"Subnet": "10.1.0.0/16",\n"Gateway": "10.1.0.1"\n"IPv4Address": "10.1.0.2/16",'),1,'an interface address with its prefix names the block again');
 assert.equal(count('10.0.1.1/32 link#14\n10.0.1.1 router'),0);
 assert.equal(count('169.254.10.0/30 tunnel-a\n169.254.10.0/30 tunnel-b'),1);assert.equal(count('169.254.10.0/29 a\n169.254.10.0/30 b'),1);assert.match(subnetReport({cidr:'10.0.0.0/8',used:'10.0.0.7\n10.0.0.7'}).warnings.join(' '),/listed more than once/);
 assert.equal(count('10.0.0.0 255.255.255.0 On-link 10.0.0.20 281\n10.0.0.20 255.255.255.255 On-link 10.0.0.20 281\n10.0.0.255 255.255.255.255 On-link 10.0.0.20 281\n224.0.0.0 240.0.0.0 On-link 127.0.0.1 331\n224.0.0.0 240.0.0.0 On-link 10.0.0.20 281'),0);
 assert.match(subnetReport({cidr:'10.0.0.0/8',used:'10.0.0.0/24\n10.0.0.7'}).warnings.join(' '),/1 single address lies inside another range/);
});
test('position in the network and mixed IP versions',()=>{
 const r=subnetReport({cidr:'10.0.0.0/16',used:'10.0.0.0/8\n10.0.0.0/16\n10.0.5.0/24\n10.1.0.0/24\n9.255.255.0-10.0.0.255\n2001:db8::/32'});
 assert.deepEqual(r.ranges.map(x=>x.position),['covers the network','the whole network','inside','outside','partly inside','outside']);
 assert.equal(r.freeAddresses,0);assert.match(r.summary,/Nothing is free/);assert.match(r.warnings.join(' '),/takes up the whole network/);
});
test('ranges alone can be compared, and every overlap names both lines',()=>{
 const r=subnetReport({cidr:'',used:'10.0.0.0/16 office\n10.0.8.0/21 cloud\n10.0.8.0/21 copy'});
 assert.equal(r.overlapCount,3);assert.equal(r.network,undefined);assert.deepEqual(r.overlaps.map(o=>o.how),['contains','contains','is the same as']);
 assert.equal(r.overlaps[2].firstFrom,'cloud, line 2');assert.equal(r.overlaps[2].secondFrom,'copy, line 3');
});
test('everything except private ranges',()=>{
 const r=subnetReport({cidr:'0.0.0.0/0',used:'10.0.0.0/8\n172.16.0.0/12\n192.168.0.0/16'});
 assert.equal(r.freeAddresses,2**32-2**24-2**20-2**16);assert.equal(r.freeSpace[0].cidr,'0.0.0.0/5');assert.ok(!r.freeSpace.some(b=>b.cidr.startsWith('10.')));
});
test('addresses: valid and invalid forms',()=>{
 const again=t=>{const a=parseAddress(t);return a&&formatAddress(a.value,a.bits)};
 assert.equal(again('2001:DB8:0:0:1:0:0:1'),'2001:db8::1:0:0:1');assert.equal(again('::'),'::');assert.equal(again('1:0:2:3:4:5:6:7'),'1:0:2:3:4:5:6:7');assert.equal(again('fe80::1%en0'),'fe80::1');assert.equal(again('64:ff9b::192.0.2.1'),'64:ff9b::c000:201');
 for(const bad of ['1.2.3','1.2.3.256','1:2:3','1::2::3','12345::','g::1','1:2:3:4:5:6:7:8:9','1:2:3:4:5:6:7::8',''])assert.equal(parseAddress(bad),null,bad);
 for(const [bad,why] of [['10.0.0.1',/10.0.0.1\/24/],['2001:db8::1',/\/64/],['invalid',/Expected a network/],['10.0.0.0/33',/Expected a network/],['10.0.0.9-10.0.0.1',/lower to a higher/],['10.0.0.0 255.0.255.0',/Expected a network/]])assert.throws(()=>subnetReport({cidr:bad}),why);
 assert.equal(subnetReport({cidr:'192.168.1.7 255.255.255.0'}).network,'192.168.1.0');
 assert.throws(()=>subnetReport({cidr:'10.0.0.0/24',provider:'constructor'}),/Unknown provider/);
});
test('large input stays quick and bounded',()=>{
 const many=Array.from({length:2000},(_,i)=>'2001:db8::'+(i*7919).toString(16).replace(/^(.*)(.{4})$/,'$1:$2')+'/128').join('\n');
 const start=performance.now(),r=subnetReport({cidr:'2001:db8::/32',used:many,needed:Array(500).fill('/120').join('\n')});
 assert.ok(performance.now()-start<4000);assert.ok(r.freeSpace.length<=2000);assert.ok(JSON.stringify(r).length<1000000);
 assert.equal(subnetReport({cidr:'10.0.0.0/8',used:Array(2000).fill('10.0.0.0/9').join('\n')}).overlapCount,1999000);
 assert.throws(()=>readRanges(Array(2001).fill('10.0.0.0/24').join('\n')),/More than 2,000/);
 const odd=performance.now();for(const text of [':'.repeat(900000),'1'.repeat(900000),'1.'.repeat(400000),'-'.repeat(900000),'a:'.repeat(400000),'/'.repeat(900000),'cidr'.repeat(240000),'cidr'+' '.repeat(900000),'cidr=aws_'+'a'.repeat(900000),'cidrsubnet("'.repeat(80000),'${'.repeat(450000),'1.1.'.repeat(240000),'.'.repeat(900000)+'x',':'.repeat(900000)+'x','1.x'.repeat(300000),'10.0.0.1 '.repeat(1500),'a'.repeat(900000)+':1'])readRanges(text);assert.ok(performance.now()-odd<3000);
});
test('agents see the optional arguments and no example ranges as defaults',()=>{const {inputSchema}=definitions(catalog).find(t=>t.name==='cidr-calculator');assert.deepEqual(inputSchema.required,['cidr']);assert.deepEqual(inputSchema.properties.provider.enum,['standard','aws','azure','gcp','oracle']);assert.equal(Object.hasOwn(inputSchema.properties.used,'default'),false);assert.equal(subnetReport({cidr:'10.0.0.0/24',used:'10.0.0.0/25'}).map,undefined)});
