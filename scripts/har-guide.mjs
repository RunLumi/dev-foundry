// Static parts of the HAR page: the viewer's frame, and text that reads without JavaScript.
const option=([value,name])=>`<option value="${value}">${name}</option>`;
export function harViewer(){
 const kinds=[['all','All requests'],['failed','Failed or no response'],['redirect','Redirects'],['fetch','XHR and fetch'],['document','Documents'],['script','Scripts'],['stylesheet','Styles'],['image','Images'],['font','Fonts'],['media','Audio and video'],['other','Other']];
 const orders=[['start','Start time'],['slow','Slowest first'],['large','Largest first']];
 return `<section class="panel" id="har-viewer" aria-labelledby="har-open-title"><h2 id="har-open-title">Open a HAR file</h2>
<p>Choose a file or drop it here, up to 100 MB. It is read on your device and never uploaded.</p>
<div class="actions"><label class="har-pick">Choose HAR file<input id="har-file" type="file" accept=".har,.json,application/json" disabled></label><button id="har-example" type="button" disabled>Open an example</button></div>
<noscript>The viewer needs JavaScript.</noscript><p class="muted" id="har-status" role="status"></p>
<div id="har-results" hidden><h2 id="har-title" tabindex="-1">Requests</h2><div class="facts" id="har-summary"></div>
<div class="har-filters"><label class="field">Find in addresses<input id="har-search" type="search" autocomplete="off" spellcheck="false" maxlength="200"></label><label class="field">Show<select id="har-show">${kinds.map(option).join('')}</select></label><label class="field">Order<select id="har-sort">${orders.map(option).join('')}</select></label></div>
<label class="har-check"><input id="har-reveal" type="checkbox">Show hidden values (cookies, tokens, query values, bodies)</label>
<div class="har-count"><p class="muted" id="har-count" role="status"></p><p class="muted har-legend"><span><i class="har-setup"></i>Before sending</span> <span><i class="har-wait"></i>Waiting for the server</span> <span><i class="har-receive"></i>Downloading</span></p></div>
<ul id="har-list"></ul><button id="har-more" type="button" hidden>Show more</button>
<h3>Share it without your cookies</h3><p>The cleaned copy keeps the list, timing, sizes and status codes. It leaves out cookies, tokens, query values and every body.</p>
<div class="actions"><button id="har-clean" class="primary" type="button">Download cleaned HAR</button><button id="har-close" type="button">Close file</button></div><p class="muted" id="har-clean-status" role="status"></p></div></section>
<h2>Get a JSON report instead</h2><p>For scripts and tickets: paste a capture of up to 1 MB. The report holds percentiles, phases and hosts, without paths or values.</p>`;
}
export function harGuide(){
 return `<section aria-labelledby="har-save"><h2 id="har-save">How to save a HAR file</h2><p>Open the developer tools first, choose the Network panel, then repeat the problem. Only requests made while the panel is open are recorded.</p>
<h3>Chrome and Edge</h3><p>Click the export button (a down arrow) at the top of the Network panel. The normal export is "sanitized": it leaves out the Cookie, Set-Cookie and Authorization headers. To include them, first turn on "Allow to generate HAR with sensitive data" in the settings of the developer tools, under Preferences, Network.</p>
<h3>Firefox</h3><p>Right-click any request and choose Save All As HAR.</p>
<h3>Safari</h3><p>In Web Inspector, open the Network tab and click Export.</p></section>
<section aria-labelledby="har-read"><h2 id="har-read">How to read it</h2>
<h3>The page is slow</h3><p>Order by "Slowest first". A long wait means the server took its time to answer. A long download means a large file or a slow connection. A long time before sending often means the browser held the request back because too many were running, or had to connect first.</p>
<h3>Something fails</h3><p>Show "Failed or no response" and start with the earliest one, because later failures often follow from it. 401 and 403 are about sign-in and permission, 404 is a wrong address, and 500 or higher is a fault on the server.</p>
<h3>A request has no status</h3><p>The browser got no answer it could use. Common causes are an ad blocker, a cancelled request, a lost connection or a cross-origin (CORS) rule.</p>
<h3>A size is unknown</h3><p>Some browsers do not record it, and requests to other sites may hide it. Unknown is not zero.</p></section>
<section aria-labelledby="har-safe"><h2 id="har-safe">Is it safe to share a HAR file?</h2><p>Not as it is. A HAR file can hold session cookies, sign-in tokens, form entries and whole responses. Whoever has a valid session cookie may be able to use your account. If you already sent one, sign out of that site, which usually ends the session.</p>
<p>The cleaned copy on this page is built from a short list of harmless fields, and everything else is left out:</p>
<ul><li>Cookies, and the value of every header that is not on the list</li><li>All query values and everything after # in addresses</li><li>Parts of addresses that do not read like words or short numbers, such as tokens, long IDs and mail addresses</li><li>All request and response bodies, page titles and server IP addresses</li></ul>
<p>Host names, readable parts of paths, the names of headers and query fields, the browser version and times stay. A customer name or a short ID in a path stays too, so read the list before you send the copy.</p></section>`;
}
