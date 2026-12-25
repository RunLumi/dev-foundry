// Shows the report of the subnet calculator. All pasted text is written as text, never as HTML.
export const cidrTitles={newSubnets:'New subnets',overlaps:'Overlaps',freeSpace:'Free space',nextFreeBySize:'Next free block of each size',ranges:'Ranges that were read',shortestList:'The same ranges as the shortest list',rangeAsCidr:'The range as CIDR blocks'};
export const cidrHeadings={asked:'Asked for',subnet:'Subnet',usableHosts:'Usable hosts',addresses:'Addresses',result:'Result',name:'Name',first:'Range',firstFrom:'From',how:'Relation',second:'Other range',secondFrom:'From',sharedAddresses:'Shared addresses',cidr:'CIDR',size:'Size',firstFree:'First free',howMany:'How many fit',range:'Range',line:'Line',position:'Position',overlaps:'Overlaps'};
export const listColumn={newSubnets:'subnet',freeSpace:'cidr',shortestList:'cidr',rangeAsCidr:'cidr'};
const legend=[['used','In use'],['overlap','Used twice'],['new','New'],['free','Free']];
export function cidrMap(map,node){
 const box=node('figure');box.className='cidr-map';
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
 svg.setAttribute('viewBox','0 0 1000 40');svg.setAttribute('preserveAspectRatio','none');svg.setAttribute('aria-hidden','true');
 for(const part of map){
  // A tiny block still gets a visible line.
  const rect=document.createElementNS(ns,'rect'),width=Math.max(3,part.width*1000);
  rect.setAttribute('x',String(Math.min(1000-width,part.from*1000)));rect.setAttribute('width',String(width));
  rect.setAttribute('y','0');rect.setAttribute('height','40');rect.setAttribute('class','cidr-'+part.kind);svg.append(rect);
 }
 const caption=node('figcaption');
 for(const [kind,text] of legend){if(kind!=='free'&&!map.some(p=>p.kind===kind))continue;const item=node('span',text);item.className='cidr-key cidr-key-'+kind;caption.append(item)}
 box.append(svg,caption);return box;
}
