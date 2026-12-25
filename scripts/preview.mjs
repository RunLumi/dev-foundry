// Draws the picture that chat apps and social sites show beside a shared link (1200 x 630).
// The build makes one for each page from its title and description, so a picture can never be out of date.
import * as fontkit from 'fontkit';
import sharp from 'sharp';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const font=fontkit.openSync(fileURLToPath(new URL('../src/fonts/geist-latin.woff2',import.meta.url)));
const logo=(await readFile(new URL('../src/lumi-logo.svg',import.meta.url),'utf8')).replace(/<\/?svg[^>]*>/g,'');
// fontkit cannot vary the weight of a woff2 font, so the outline is drawn thicker: `stroke` and `space` in font units.
const regular={stroke:0,space:0},bold={stroke:44,space:16};
const LEFT=72,WIDTH=1056,colors={paper:'#f4f0e8',navy:'#102a43',blue:'#006093',slate:'#5e6677'};

function run(text){
 for(const char of text)if(!font.hasGlyphForCodePoint(char.codePointAt(0)))throw Error('The preview font cannot draw "'+char+'" in: '+text);
 return font.layout(text);
}
const measure=(text,face,size)=>(run(text).advanceWidth+face.space*[...text].length)*size/font.unitsPerEm;
function draw(text,face,size,x,y,color){
 let at=0;const {glyphs,positions}=run(text);
 const paths=glyphs.map((glyph,i)=>{const path='<path transform="translate('+(at+positions[i].xOffset)+' 0)" d="'+glyph.path.toSVG()+'"/>';at+=positions[i].xAdvance+face.space;return path});
 const scale=size/font.unitsPerEm;
 return '<g fill="'+color+'" stroke="'+color+'" stroke-width="'+face.stroke+'" stroke-linejoin="round" transform="translate('+x+' '+y+') scale('+scale+' '+-scale+')">'+paths.join('')+'</g>';
}
function wrap(text,face,size){
 const lines=[];
 for(const word of text.split(/\s+/).filter(Boolean)){
  const longer=lines.length?lines.at(-1)+' '+word:word;
  if(lines.length&&measure(longer,face,size)<=WIDTH)lines[lines.length-1]=longer;else lines.push(word);
 }
 return lines;
}
const fits=(lines,face,size,most)=>lines.length<=most&&lines.every(line=>measure(line,face,size)<=WIDTH);
/** The largest size at which the text fits, so that a short name fills the picture. */
function largest(text,face,sizes,most){
 for(const size of sizes){const lines=wrap(text,face,size);if(fits(lines,face,size,most))return {size,lines}}
 throw Error('Too long for a preview picture: '+text);
}
/** Keeps whole words and ends with an ellipsis when the text needs more lines. */
function shorten(text,face,size,most){
 const words=text.split(/\s+/);let lines=wrap(text,face,size);
 while(!fits(lines,face,size,most)&&words.length>1){words.pop();lines=wrap(words.join(' ').replace(/[,.;:]$/,'')+'…',face,size)}
 return {size,lines};
}
export function splitTitle(title){
 const [,name,detail]=title.match(/^(.+?)(?:: |(?<=\?) )(.+)$/)||[,title,''];
 return [name,detail];
}
const TOP=150,BOTTOM=514;
/** Sizes and lines of a picture. The name is as large as the rest of the text leaves room for. */
export function layoutPreview({title,description}){
 const [name,detail]=splitTitle(title),height=({size,lines},leading)=>size*leading*lines.length;
 const below={detail:detail?largest(detail,bold,[52,46,40],1):{size:0,lines:[]},description:shorten(description,regular,36,3)};
 for(const size of [112,100,88,76,64]){
  const lines=wrap(name,bold,size);if(!fits(lines,bold,size,2))continue;
  const layout={name:{size,lines},...below};
  const bottom=TOP+height(layout.name,1.06)+(detail?14+height(layout.detail,1.2):0)+24+height(layout.description,1.34);
  if(bottom<=BOTTOM)return {...layout,bottom};
 }
 throw Error('Too long for a preview picture: '+title);
}
export async function drawPreview({title,description,category='Developer tools'}){
 const {name,detail,description:text}=layoutPreview({title,description}),parts=[];let y=TOP;
 const block=({size,lines},face,color,leading)=>{for(const line of lines){parts.push(draw(line,face,size,LEFT,y+size*.82,color));y+=size*leading}};
 block(name,bold,colors.navy,1.06);
 if(detail.lines.length){y+=14;block(detail,bold,colors.blue,1.2)}
 y+=24;block(text,regular,colors.slate,1.34);
 const end=(words,face,size,line,color)=>draw(words,face,size,LEFT+WIDTH-measure(words,face,size),line,color);
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><rect width="1200" height="630" fill="'+colors.paper+'"/>'
  +'<g transform="translate(62 44) scale(.13)">'+logo+'</g>'+draw('Lumi Dev',bold,34,136,88,colors.navy)+end(category,regular,28,87,colors.slate)
  +parts.join('')+'<rect y="542" width="1200" height="88" fill="'+colors.navy+'"/>'
  +draw('Free. No account. Your input stays on your device.',bold,28,LEFT,596,'#ffffff')+end('runlumi.app/dev-tools',regular,28,596,'#ffffff')+'</svg>';
 return sharp(Buffer.from(svg)).png({palette:true,colours:64,effort:7}).toBuffer();
}
