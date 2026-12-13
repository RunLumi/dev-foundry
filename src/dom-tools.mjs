export async function runDom(id,v){
 if(id==='mermaid-editor'||id==='architecture-designer'){
  if(v.source.length>12000||/^\s*---|%%\s*\{|<|https?:\/\//m.test(v.source))throw Error('Use bounded plain Mermaid syntax without directives, HTML or external URLs.');
  const {default:mermaid}=await import('mermaid');mermaid.initialize({startOnLoad:false,securityLevel:'strict',flowchart:{htmlLabels:false},maxTextSize:12000,maxEdges:200});
  const {svg}=await mermaid.render('lumi-diagram-'+Date.now(),v.source);
  return {svg,source:v.source};
 }
 if(id==='svg-inspector'){
  if(v.svg.length>100000)throw Error('SVG too large');
  const doc=new DOMParser().parseFromString(v.svg,'image/svg+xml');
  if(doc.querySelector('parsererror')||doc.documentElement.localName!=='svg')throw Error('Invalid SVG');
  return {elements:doc.getElementsByTagName('*').length,viewBox:doc.documentElement.getAttribute('viewBox'),originalBytes:new TextEncoder().encode(v.svg).length,cleanedSVG:v.svg.replace(/<!--[\s\S]*?-->/g,'').replace(/>\s+</g,'><'),warning:'Not sanitized; inspect before reuse.'};
 }
 if(id==='css-animation'){
  const distance=Number(v.distance),duration=Number(v.duration),easing=v.easing;
  if(!Number.isFinite(distance)||Math.abs(distance)>200||!Number.isFinite(duration)||duration<100||duration>10000||!['linear','ease','ease-in','ease-out','ease-in-out'].includes(easing))throw Error('Use distance ±200, duration 100–10000 and a standard easing.');
  return {distance,duration,easing,css:'@keyframes demo { from { transform: translateX(0); } to { transform: translateX('+distance+'px); } }\n.demo { animation: demo '+duration+'ms '+easing+' infinite alternate; }'};
 }
 throw Error('Unknown visual tool');
}
