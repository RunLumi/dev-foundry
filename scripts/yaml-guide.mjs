// [message of PyYAML, message of libyaml as used by Ruby and others, meaning, what to do, case]; ^ marks code.
// tests/yaml.test.mjs holds both messages to what the programs really said (tests/fixtures/yaml-*.json).
export const messages=[
 ['mapping values are not allowed here','mapping values are not allowed in this context','There is a second colon with a space on the line, or the line is indented below a key that already has a value.','Put the value in quotes: ^title: "Error: disk full"^. Or move the line to the left.','secondColon'],
 ["could not find expected ':'","could not find expected ':'",'A line has no ^key: value^ form. Often the space after the colon is missing.','Write ^port: 80^, not ^port:80^.','missingSpace'],
 ["found character '\\t' that cannot start any token",'found character that cannot start any token','There is a tab in the indentation.','Use spaces only. Most editors can convert tabs.','tab'],
 ["found character '@' that cannot start any token",'found character that cannot start any token','A value starts with ^@^, ^%^ or a backtick.','Put it in quotes: ^user: "@ada"^.','at'],
 ["expected <block end>, but found '<scalar>'",'did not find expected key','Text goes on after a closing quote, often because of an apostrophe.','Write ^"don\'t"^, or ^\'don\'\'t\'^ with two apostrophes.','apostrophe'],
 ["expected <block end>, but found '-'",'did not find expected key','A list item stands among keys.','Give the list a key of its own and indent the items below it.','listUnderKeys'],
 ["expected <block end>, but found '<block mapping start>'",'did not find expected key','A key is not in the same column as the other keys of its block.','Line it up with them.','shallowKey'],
 ['found unexpected end of stream','found unexpected end of stream','A quote is opened and never closed. The line in the message can be far below it.','Look for a line on which a quote is opened but not closed.','openQuote'],
 ["expected ',' or ']', but got ':'","did not find expected ',' or ']'",'A ^[^ is not closed.','Add the missing ^]^.','openBracket'],
 ['found unknown escape character \'d\'','found unknown escape character','A backslash in double quotes, as in a Windows path.','Use single quotes: ^\'C:\\data\'^.','windowsPath']
];
// [what is written, what it is in YAML 1.2, what to write]; the third column of the table comes from PyYAML's recorded answer.
export const surprises=[
 ['NO','the text NO','"NO"'],['on','the text on','"on" or true'],['1.10','the number 1.1','"1.10"'],['12:30','the text 12:30','"12:30"'],
 ['007','the number 7','"007"'],['0755','the number 755','"0755"'],['1e3','the number 1000','"1e3" or 1000'],['2026-01-02','the text 2026-01-02','"2026-01-02"']
];
export const pythonCheck=`python3 -c 'import sys, yaml; list(yaml.safe_load_all(open(sys.argv[1])))' file.yaml`;
export function yamlGuide(esc,recorded){
 const text=s=>esc(s).replace(/\^(.+?)\^/g,'<code>$1</code>'),code=s=>'<code>'+esc(s)+'</code>';
 const old=word=>{const [type,value]=recorded.words[word];return type==='bool'?value:type==='str'?'the text '+value:type==='date'?'a date':'the number '+value};
 return `<section aria-labelledby="yaml-messages"><h2 id="yaml-messages">YAML error messages and what they mean</h2><p>The first line is what Python (PyYAML) prints, the second what Ruby and other programs built on libyaml print.</p>
<table class="rule-table yaml-messages"><thead><tr><th scope="col">Message</th><th scope="col">Meaning</th><th scope="col">What to do</th></tr></thead><tbody>${messages.map(([py,lib,why,fix])=>`<tr><td>${code(py)}${lib===py?'':'<br>'+code(lib)}</td><td>${text(why)}</td><td>${text(fix)}</td></tr>`).join('')}</tbody></table></section>
<section aria-labelledby="yaml-surprises"><h2 id="yaml-surprises">Valid YAML that means something else</h2><p>There are two generations of YAML. Version 1.2 is from 2009, but PyYAML, and with it Ansible, still follows most of version 1.1. The same word can be text in one program and a number in another. Quotes settle it.</p>
<table class="rule-table yaml-surprises"><thead><tr><th scope="col">Written</th><th scope="col">YAML 1.2</th><th scope="col">PyYAML</th><th scope="col">Write</th></tr></thead><tbody>${surprises.map(([word,now,fix])=>`<tr><td>${code(word)}</td><td>${esc(now)}</td><td>${esc(old(word))}</td><td>${code(fix)}</td></tr>`).join('')}</tbody></table>
<p>Two more that no parser reports: <code>channel: #orders</code> is an empty value, because <code>#</code> starts a comment, and a key that appears twice silently replaces the first one in many programs.</p></section>
<section aria-labelledby="yaml-convert"><h2 id="yaml-convert">From YAML to JSON and back</h2><ul><li>Anchors (<code>&amp;name</code>, <code>*name</code>) and merge keys (<code>&lt;&lt;</code>) are written out in full.</li><li>Long numbers keep all their digits, and keys keep their order.</li><li>JSON has no comments, so they are lost. To keep them, choose “Tidy YAML”.</li><li>A file with several documents, separated by <code>---</code>, becomes one JSON list.</li><li>In the YAML made from JSON, text that an older program would take for a number, a date or true and false is in quotes.</li></ul></section>
<section aria-labelledby="yaml-local"><h2 id="yaml-local">What this page does not check</h2><p>It checks the YAML itself, not whether a program knows your keys. For that, use the program: <code>kubectl apply --dry-run=server -f file.yaml</code> for Kubernetes, <code>ansible-playbook --syntax-check</code> for Ansible. For Docker Compose there is a <a href="/dev-tools/docker-compose-visualizer/">Compose validator</a> here, and for your own rules a <a href="/dev-tools/json-schema-validator/">JSON Schema validator</a> that takes the JSON from this page.</p><p>To check a file with Python on your own computer:</p><pre>${esc(pythonCheck)}</pre></section>`;
}
