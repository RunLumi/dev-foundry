// Writes the list of browser tools in README.md from the registry: npm run readme:tools
import {readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {catalog} from '../src/registry.mjs';

const start='<!-- tools:start -->',end='<!-- tools:end -->';

export function toolList(tools=catalog){
 const groups=new Map();
 for(const tool of tools)groups.set(tool.category,[...(groups.get(tool.category)??[]),tool]);
 return [...groups].map(([category,list])=>'**'+category+':** '+list.map(t=>'['+t.title+'](https://runlumi.app/dev-tools/'+t.id+'/)').join(' · ')).join('\n\n');
}

export function listedBlock(readme){
 const from=readme.indexOf(start),to=readme.indexOf(end);
 if(from<0||to<from)throw Error('README.md has no tool list markers');
 return readme.slice(from+start.length,to).trim();
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const file=fileURLToPath(new URL('../README.md',import.meta.url));
 const readme=(await readFile(file,'utf8')).replace(/\r\n/g,'\n');
 listedBlock(readme);
 await writeFile(file,readme.slice(0,readme.indexOf(start)+start.length)+'\n'+toolList()+'\n'+readme.slice(readme.indexOf(end)));
 console.log('Listed '+catalog.length+' tools in README.md');
}
