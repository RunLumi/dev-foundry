import {compareOpenAPI} from '../src/openapi.mjs';
import {parse} from 'yaml';
import {exampleBefore, exampleAfter} from '../src/openapi-example.mjs';

// What each finding of the example means for a client. The findings themselves come from the engine.
const effects = {
  'Operation removed': 'Calls to this address fail.',
  'Enum value removed': 'A client that filters by shipped is refused.',
  'Property newly required': 'Clients that leave currency out are refused.',
  'Schema type changed': 'Code that adds up totals as numbers gets text.',
  'Optional parameter added': 'Clients that do not send it keep working.',
  'Property added': 'Clients that ignore unknown fields keep working.',
};
export function exampleFindings() {
  return compareOpenAPI({before: parse(exampleBefore), after: parse(exampleAfter)}).changes.map(c => {
    const effect = Object.entries(effects).find(([start]) => c.reason.startsWith(start));
    if (!effect) throw Error('No explanation for: ' + c.reason);
    return {...c, effect: effect[1]};
  });
}

// [change, in a request, in a response]. Every row is checked against the engine in tests/openapi-rules.test.mjs.
export const rules = [
  ['New required property', 'breaking', 'addition'],
  ['New optional property', 'addition', 'addition'],
  ['Optional property becomes required', 'breaking', 'compatible'],
  ['Required property becomes optional', 'compatible', 'breaking'],
  ['Required property removed', 'review', 'breaking'],
  ['Optional property removed', 'review', 'review'],
  ['Type changed, such as string to integer', 'breaking', 'breaking'],
  ['Type widened from integer to number', 'compatible', 'breaking'],
  ['Value may now be null', 'compatible', 'breaking'],
  ['Enum value removed', 'breaking', 'compatible'],
  ['Enum value added', 'compatible', 'breaking'],
  ['Maximum length lowered', 'breaking', 'compatible'],
];
const swaggerTerms = [
  ['host, basePath, schemes', 'Server address'],
  ['consumes, produces', 'Media types of requests and responses'],
  ['in: body', 'Request body'],
  ['in: formData', 'Fields of a form body'],
  ['collectionFormat', 'How a list is written in a parameter'],
  ['x-nullable', 'Whether a value may be null'],
];
const words = {breaking: 'Breaking', review: 'Review', addition: 'Safe', compatible: 'Safe'};

export function openapiGuide(esc) {
  const verdict = v => '<td' + (v === 'breaking' ? ' class="breaking"' : '') + '>' + words[v] + '</td>';
  const table = (head, body) => '<table class="rule-table"><thead><tr>' + head.map(h => '<th scope="col">' + h + '</th>').join('') + '</tr></thead><tbody>' + body + '</tbody></table>';
  const found = exampleFindings().map(c => '<tr><td>' + esc(c.operation.replace(/^\w+/, m => m.toUpperCase())) + '</td>' + verdict(c.severity) + '<td>' + esc(c.reason.replace(/:.*/, '') + '. ' + c.effect) + '</td></tr>').join('');
  const rows = rules.map(([name, request, response]) => '<tr><td>' + esc(name) + '</td>' + verdict(request) + verdict(response) + '</tr>').join('');
  return `<section aria-labelledby="openapi-example"><h2 id="openapi-example">What the example finds</h2><p>The form starts with two versions of a small orders API. Comparing them gives four breaking changes and two safe ones.</p>${table(['Operation', 'Result', 'Change and effect'], found)}</section>
<section aria-labelledby="openapi-rules"><h2 id="openapi-rules">Which OpenAPI changes are breaking?</h2><p>It depends on the direction. A request breaks when the server accepts less than before. A response breaks when it can hold something the old contract ruled out, or no longer guarantees something it promised.</p>${table(['Change', 'In a request', 'In a response'], rows)}<p>If the new request schema sets <code>additionalProperties: false</code>, a removed property is breaking instead.</p>
<h3>Changes to operations</h3><p>Breaking: an operation is removed, a parameter or request body becomes required, a success status such as 200 is removed, or a media type that a request or a successful response used is removed. For review: a parameter is removed, a path parameter is renamed, or the security requirements, servers or operation ID change. Safe: a new optional parameter, or a new operation unless an existing path with a parameter already matches it.</p></section>
<section aria-labelledby="openapi-review"><h2 id="openapi-review">When the answer is “review”</h2><p>Some changes cannot be settled from the two files alone. Schemas that use <code>allOf</code>, <code>oneOf</code> or <code>anyOf</code>, changed patterns and formats, and external references are listed for review.</p><p>A property marked <code>readOnly</code> in a request, or <code>writeOnly</code> in a response, is also left for review.</p></section>
<section aria-labelledby="openapi-swagger"><h2 id="openapi-swagger">Comparing Swagger 2.0 files</h2><p>Paste two Swagger 2.0 files as they are. No conversion is needed, and the same rules apply. You can also put a Swagger 2.0 file on one side and an OpenAPI 3 file on the other, to check that a migration did not change the API.</p>${table(['In Swagger 2.0', 'Compared as'], swaggerTerms.map(([from, to]) => '<tr><td><code>' + from.split(', ').map(esc).join('</code>, <code>') + '</code></td><td>' + esc(to) + '</td></tr>').join(''))}<p>If only one file states its media types, or a path prefix moves between <code>basePath</code> and the paths, the change is listed for review. A comparison across versions is never reported as clean, because the two formats cannot say exactly the same things.</p></section>`;
}
