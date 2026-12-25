# Expected values from Python's ipaddress module, which shares no code with src/cidr.mjs.
import ipaddress as ip,json,random,sys
random.seed(20261225)
def net(v,lo,hi,base=None):
    n=ip.ip_network(base) if base else None
    bits=32 if v==4 else 128
    p=random.randint(lo,hi)
    if n: a=int(n.network_address)+random.randrange(n.num_addresses)
    else: a=random.getrandbits(bits)
    cls=ip.IPv4Address if v==4 else ip.IPv6Address
    return cls(a),p,ip.ip_network((a,p),strict=False)
facts=[]
for v,lo,hi in [(4,0,32)]*50+[(6,0,128)]*50:
    a,p,n=net(v,lo,hi)
    facts.append(dict(cidr=f'{a.exploded if v==6 and p%2 else a}/{p}',network=str(n.network_address),last=str(n.broadcast_address),mask=str(n.netmask) if v==4 else None,addresses=str(n.num_addresses)))
plans=[]
for k in range(40):
    v=4 if k%2==0 else 6
    base='10.20.0.0/16' if v==4 else '2001:db8:7::/48'
    used=[net(v,18,30,base)[2] if v==4 else net(v,50,68,base)[2] for _ in range(random.randint(1,25))]
    free=[ip.ip_network(base)]
    for u in used:
        nxt=[]
        for f in free:
            if not f.overlaps(u): nxt.append(f)
            elif u.supernet_of(f): pass
            else: nxt+=list(f.address_exclude(u))
        free=nxt
    pairs=sum(used[i].overlaps(used[j]) for i in range(len(used)) for j in range(i))
    plans.append(dict(network=base,used=[str(u) for u in used],overlaps=pairs,free=[str(f) for f in ip.collapse_addresses(free)],merged=[str(f) for f in ip.collapse_addresses(used)]))
ranges=[]
for k in range(40):
    cls=ip.IPv4Address if k%2==0 else ip.IPv6Address
    a=random.getrandbits(32 if k%2==0 else 128)
    b=min(a+random.getrandbits(random.randint(1,20 if k%2==0 else 80)),2**(32 if k%2==0 else 128)-1)
    ranges.append(dict(first=str(cls(a)),last=str(cls(b)),blocks=[str(n) for n in ip.summarize_address_range(cls(a),cls(b))]))
json.dump(dict(source='Python '+sys.version.split()[0]+' ipaddress, seed 20261225',facts=facts,plans=plans,ranges=ranges),open('tests/fixtures/cidr-python.json','w'),indent=1)
