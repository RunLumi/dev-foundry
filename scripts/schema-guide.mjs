// [Python's jsonschema, Ajv, meaning, what to do, case]; ` marks code.
// tests/schema.test.mjs holds both messages to what the programs really said (tests/fixtures/schema-*.json).
export const messages=[
 ["'email' is a required property","must have required property 'email'",'The entry is missing, or its name is spelled differently.','Add it. The line in question is the object that lacks it, not the missing entry.','required'],
 ["'42' is not of type 'integer'",'must be integer','The value is of another type. A number in quotes is text.','Write `42` instead of `"42"`.','type'],
 ["Additional properties are not allowed ('nmae' was unexpected)",'must NOT have additional properties','The schema lists all allowed names, and this one is not among them.','Correct the name, or add it to `properties` in the schema.','extra'],
 ["'Paid' is not one of ['open', 'paid']",'must be equal to one of the allowed values','The value is not in the list `enum`. Capital letters count.','Use a value from the list, letter for letter.','enum'],
 ["'1067' does not match '^[0-9]{5}$'",'must match pattern "^[0-9]{5}$"','The text does not have the form that the schema asks for.','Without `^` at the start and `$` at the end, a pattern fits anywhere in the text.','pattern'],
 ['7 is not valid under any of the given schemas','must match a schema in anyOf','None of several allowed forms fits. The message does not say which one came close.','Look for the form you meant and check the data against that one alone.','anyOf'],
 ["5 is valid under each of {'type': 'number'}, {'type': 'integer'}",'must match exactly one schema in oneOf','More than one form fits, and `oneOf` allows only one.','Use `anyOf`, or make the forms exclude each other with `const` or `required`.','oneOf'],
 ["Unevaluated properties are not allowed ('b' was unexpected)",'must NOT have unevaluated properties','No part of the schema names this entry, also not the parts under `allOf`.','Correct the name, or add it to one of the parts.','unevaluated'],
 ["'cvc' is a dependency of 'card'",'must have property cvc when property card is present','One entry needs another one.','Add the second, or remove the first.','dependent']
];
export const pythonCheck=`python3 -c 'import json, sys
from jsonschema.validators import validator_for
schema, data = (json.load(open(name)) for name in sys.argv[1:])
V = validator_for(schema)
for e in V(schema, format_checker=V.FORMAT_CHECKER).iter_errors(data): print(e.json_path, e.message)' schema.json data.json`;
export function schemaGuide(esc){
 const text=s=>esc(s).replace(/`(.+?)`/g,'<code>$1</code>'),code=s=>'<code>'+esc(s)+'</code>';
 return `<section aria-labelledby="schema-messages"><h2 id="schema-messages">JSON Schema error messages and what they mean</h2><p>The first line is what Python (jsonschema) prints, the second what JavaScript programs built on Ajv print.</p>
<table class="rule-table yaml-messages"><thead><tr><th scope="col">Message</th><th scope="col">Meaning</th><th scope="col">What to do</th></tr></thead><tbody>${messages.map(([py,ajv,why,fix])=>`<tr><td>${code(py)}<br>${code(ajv)}</td><td>${text(why)}</td><td>${text(fix)}</td></tr>`).join('')}</tbody></table></section>
<section aria-labelledby="schema-silent"><h2 id="schema-silent">Mistakes in a schema that no error shows</h2><p>A validator ignores what it does not know. A schema with these mistakes is accepted and then lets wrong data through. This page warns about each of them, and explains the last one when it refuses your data.</p><ul>
<li>A misspelled keyword, such as <code>propertees</code> or <code>requried</code>.</li>
<li>A rule for another type: <code>"type": "string"</code> with <code>"minimum": 3</code>. For text it is <code>minLength</code>.</li>
<li>Entries written beside <code>properties</code> instead of inside it.</li>
<li>A name in <code>required</code> that is spelled differently in <code>properties</code>.</li>
<li><code>nullable</code>, which belongs to OpenAPI 3.0. JSON Schema writes <code>"type": ["string", "null"]</code>.</li>
<li><code>"additionalProperties": false</code> in one part of an <code>allOf</code>. It does not see the names in the other parts and refuses them. Since 2019-09 there is <code>unevaluatedProperties</code> for this.</li></ul></section>
<section aria-labelledby="schema-drafts"><h2 id="schema-drafts">What changed between the drafts</h2><p>The line <code>"$schema"</code> says which rules a schema is written for. Without it, each program picks its own.</p>
<table class="rule-table schema-drafts"><thead><tr><th scope="col">Older</th><th scope="col">Newer</th><th scope="col">Since</th></tr></thead><tbody>
<tr><td><code>"minimum": 0, "exclusiveMinimum": true</code></td><td><code>"exclusiveMinimum": 0</code></td><td>draft-06</td></tr>
<tr><td><code>id</code></td><td><code>$id</code></td><td>draft-06</td></tr>
<tr><td><code>definitions</code></td><td><code>$defs</code></td><td>2019-09</td></tr>
<tr><td><code>dependencies</code></td><td><code>dependentRequired</code>, <code>dependentSchemas</code></td><td>2019-09</td></tr>
<tr><td>Keywords next to <code>$ref</code> are ignored</td><td>They count</td><td>2019-09</td></tr>
<tr><td><code>"items": [ … ]</code> with <code>additionalItems</code></td><td><code>prefixItems</code> with <code>items</code></td><td>2020-12</td></tr></tbody></table></section>
<section aria-labelledby="schema-differ"><h2 id="schema-differ">Where validators disagree</h2><ul>
<li><strong>Formats.</strong> By the standard, <code>"format": "date-time"</code> is only a note unless a program decides to check it. Ajv needs the package ajv-formats, and Python’s jsonschema checks no format unless the program asks for it, and then still leaves out some, such as date-time, until more packages are installed. This page checks the usual ones, such as date-time, email and uuid, and says so when it does not know one.</li>
<li><strong>Keywords next to <code>$ref</code> in draft-07.</strong> The standard ignores them, and so does this page. Ajv 8 applies them.</li>
<li><strong>Decimal steps.</strong> 0.3 is a multiple of 0.1 here. Ajv and Python’s jsonschema say no, because computers store 0.1 slightly off.</li></ul>
<p>Other files are not loaded: a <code>$ref</code> to a web address or another file is listed as not checked. To check on your own computer with Python:</p><pre>${esc(pythonCheck)}</pre><p>To find mistakes in the YAML or JSON itself, there is a <a href="/dev-tools/json-yaml-converter/">YAML and JSON validator</a>. For Docker Compose files there is a <a href="/dev-tools/docker-compose-visualizer/">Compose validator</a>, which has the schema built in.</p></section>`;
}
