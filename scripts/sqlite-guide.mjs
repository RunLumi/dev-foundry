// Static parts of the SQLite page: the viewer's frame, and text that reads without JavaScript.
export function sqliteViewer(){
 return `<section class="panel" id="db-viewer" aria-labelledby="db-open-title"><h2 id="db-open-title">Open a SQLite database</h2>
<p>Choose a .db, .sqlite or .sqlite3 file or drop it here, up to 300 MB. If there is a file with the same name ending in <code>-wal</code>, choose both: it holds the latest changes. Nothing is uploaded.</p>
<div class="actions"><label class="har-pick">Choose database<input id="db-file" type="file" multiple disabled></label><button id="db-example" type="button" disabled>Open an example</button></div>
<noscript>The viewer needs JavaScript.</noscript><p class="muted" id="db-status" role="status"></p>
<div id="db-results" hidden><div class="db-heading"><div><h2 id="db-title" tabindex="-1">Database</h2><p class="muted" id="db-facts"></p></div><div class="actions"><button id="db-copy" type="button">Save as one .db</button><button id="db-close" type="button">Close</button></div></div>
<div id="db-notices"></div>
<div class="db-layout"><nav aria-label="Tables"><ul id="db-tables"></ul></nav>
<div id="db-table"><h3 id="db-table-name"></h3>
<div class="db-tools"><label class="field">Find in this table<input id="db-search" type="search" autocomplete="off" spellcheck="false" maxlength="200"></label><button id="db-csv" type="button">Download CSV</button></div>
<div class="table-wrap" id="db-grid"></div>
<div class="db-pager"><p class="muted" id="db-count" role="status"></p><div class="actions"><button id="db-previous" type="button">Previous</button><button id="db-next" type="button">Next</button></div></div>
<section id="db-row" aria-label="Selected row" hidden></section>
<details id="db-structure"><summary>Columns, indexes and CREATE statement</summary><div id="db-structure-body"></div></details></div></div>
<h3>Run SQL on this database</h3><label class="field wide">SQL<textarea id="db-sql" spellcheck="false" maxlength="1000000"></textarea></label>
<div class="actions"><button id="db-run" class="primary" type="button">Run SQL</button><button id="db-cancel" type="button" disabled>Stop</button><button id="db-sql-csv" type="button" hidden>Download result as CSV</button></div>
<p class="muted" id="db-sql-status" role="status"></p><div class="table-wrap" id="db-sql-grid"></div></div></section>
<h2>Try SQL without a file</h2><p>Write the statements that create your tables, then a query.</p>`;
}
export function sqliteGuide(){
 return `<section aria-labelledby="db-wal"><h2 id="db-wal">Why are my newest rows missing?</h2><p>Many apps use write-ahead logging (WAL). SQLite then writes new data to a second file, such as <code>app.db-wal</code>, and moves it into <code>app.db</code> later. If you copy only <code>app.db</code>, it opens without an error but shows older data.</p>
<p>Choose both files here and the finished changes are included, by the same checks SQLite uses. The <code>-shm</code> file is not needed. "Save as one .db" then gives you a single complete file.</p></section>
<section aria-labelledby="db-find"><h2 id="db-find">Where to find the file</h2>
<h3>Android</h3><p>In Android Studio open Device Explorer and go to <code>data/data/your.app.id/databases</code>. This works for apps you can debug. Select the database and its <code>-wal</code> file, right-click and save them.</p>
<h3>iPhone simulator</h3><p>Run <code>xcrun simctl get_app_container booted your.app.id data</code> in Terminal. It prints the folder of the app. Core Data usually keeps its <code>.sqlite</code> file under <code>Library/Application Support</code>.</p>
<h3>Django, Rails, Laravel</h3><p>Look for the path in the database settings of the project. Common names are <code>db.sqlite3</code>, <code>storage/development.sqlite3</code> and <code>database/database.sqlite</code>.</p></section>
<section aria-labelledby="db-errors"><h2 id="db-errors">When a file does not open</h2>
<h3>"File is not a database"</h3><p>The file is encrypted, for example with SQLCipher, or it is something else with a .db ending. The ending alone says nothing: Windows <code>Thumbs.db</code> is not SQLite.</p>
<h3>"No such module"</h3><p>A table uses an extension such as fts5 that this viewer does not have. The other tables still open.</p>
<h3>"Database disk image is malformed"</h3><p>Part of the file is damaged, often because it was copied while a program was writing. Close that program and copy the file again. If it stays, the command <code>sqlite3 app.db ".recover"</code> can save what is readable.</p></section>`;
}
