import {composeTemplate} from '../src/compose-example.mjs';
import {composeVersion} from '../src/compose-schema.mjs';

// [message, what it means, what to do, test case]; ^ marks code. tests/compose.test.mjs checks each message against
// what Docker Compose really printed for that case.
export const messages=[
 ['services.web.ports must be a array','The value should be a list but is a single text.','Put each entry on its own line, after a dash and a space.','portsText'],
 ["additional properties 'db' not allowed",'A key stands where Compose does not know it. Often a service is not indented under ^services:^.','Correct the indentation or the spelling.','serviceBesideServices'],
 ['services.web.imgae false schema','This service key does not exist. Newer versions of Compose say it this way.','Correct the spelling: here it is ^image^.','typoImage'],
 ['services must be a mapping','Nothing usable is below ^services:^, or it holds a list.','Write each service as ^name:^ with its keys indented below.','servicesList'],
 ['services.web must be a mapping','The service has no keys. A missing space after a colon does this too.','Write ^image: nginx^, not ^image:nginx^.','missingSpace'],
 ['service "web" refers to undefined network front','The service uses a network that the file never defines.','Add ^networks:^ at the left edge, with ^front: {}^ below it.','undefinedNetwork'],
 ['service "web" refers to undefined volume data','A name without ^./^ is a named volume, not a folder.','Write ^./data^ for a folder, or define ^data:^ under ^volumes:^.','undefinedVolume'],
 ['service "web" depends on undefined service "db"','The service is missing, misspelled, or starts only with a profile.','Check the name and the profiles of both services.','undefinedDepends'],
 ['has neither an image nor a build context specified','Compose does not know what to run.','Add ^image:^ or ^build:^.','noImage'],
 ['mapping values are not allowed in this context','The line has a second colon with a space, or is indented too far.','Put the value in quotes.','unquotedColon'],
 ['found character that cannot start any token','There is a tab, or a value starts with ^@^.','Use spaces to indent, and quotes around the value.','tab'],
 ['non-string key in services.web.ports[0]: 80','A port pair has a space, as in ^80: 80^.','Write ^"80:80"^ in quotes, without the space.','portMapping'],
 ['the attribute `version` is obsolete','Only a warning. Compose ignores the line.','Delete the ^version:^ line.','versionKey']
];
export function composeGuide(esc){
 const text=s=>esc(s).replace(/\^(.+?)\^/g,'<code>$1</code>');
 const code=s=>'<code>'+esc(s)+'</code>';
 return `<section aria-labelledby="compose-messages"><h2 id="compose-messages">Docker Compose errors and what they mean</h2><p>These are the words of Docker Compose ${esc(composeVersion)}. Older versions may say the same thing differently.</p>
<table class="rule-table compose-table"><thead><tr><th scope="col">Message</th><th scope="col">Meaning</th><th scope="col">What to do</th></tr></thead><tbody>${messages.map(([m,why,fix])=>`<tr><td>${code(m)}</td><td>${text(why)}</td><td>${text(fix)}</td></tr>`).join('')}</tbody></table></section>
<section aria-labelledby="compose-extra"><h2 id="compose-extra">Mistakes that Docker Compose lets through</h2><p>These files pass <code>docker compose config</code> and fail or surprise you later. This page lists them as warnings.</p>
<ul><li>Two services publish the same host port. Only the first one can start.</li><li>A service waits for <code>service_healthy</code>, but the other one has no healthcheck.</li><li>Two volumes are mounted at the same path. Compose keeps only the last one.</li><li><code>restart: sometimes</code> or another policy that Docker does not know.</li><li>A <code>ports</code> list together with <code>network_mode: host</code>. It has no effect.</li></ul></section>
<section aria-labelledby="compose-start"><h2 id="compose-start">A correct file to start from</h2><p>A web service that waits until its database is ready, with data that survives a restart. Set <code>DB_PASSWORD</code> in a <code>.env</code> file next to it.</p><pre>${esc(composeTemplate)}</pre></section>
<section aria-labelledby="compose-local"><h2 id="compose-local">Check it on your own computer too</h2><p>Run <code>docker compose config --quiet</code> in the folder of the file. It prints nothing when the file is fine. It also reads what this page cannot see: your <code>.env</code> file, included files and services extended from other files.</p><p>Neither check starts anything. A file can be correct and still name an image that does not exist or a port that is in use.</p></section>`;
}
