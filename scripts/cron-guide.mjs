import {commonSchedules} from '../src/cron.mjs';

// Static part of the cron page: readable without JavaScript, and by search engines.
export function cronGuide(esc) {
  const rows = commonSchedules.map(([name, expression]) => '<tr><td>' + esc(name) + '</td><td><button type="button" data-cron="' + esc(expression) + '" aria-label="' + esc('Explain ' + expression + ', ' + name) + '" disabled>' + esc(expression) + '</button></td></tr>').join('');
  return `<section aria-labelledby="cron-common"><h2 id="cron-common">Common cron schedules</h2><p>Choose an expression to see its next runs.</p><table class="cron-table"><thead><tr><th scope="col">Schedule</th><th scope="col">Expression</th></tr></thead><tbody>${rows}</tbody></table></section>
<section aria-labelledby="cron-fields"><h2 id="cron-fields">What the five fields mean</h2><p>From left to right: minute (0 to 59), hour (0 to 23), day of month (1 to 31), month (1 to 12) and day of week (0 to 7, where 0 and 7 are both Sunday). <code>*</code> is every value, <code>1-5</code> a range, <code>1,15</code> a list, and <code>*/10</code> every tenth value, counted from the start of the field.</p></section>
<section aria-labelledby="cron-traps"><h2 id="cron-traps">Schedules that surprise people</h2>
<h3>Run on the last day of the month</h3><p>Five-field cron has no value for the last day. On Linux, start the job on days 28 to 31 and let it stop unless tomorrow is the 1st. In a crontab each % needs a backslash:</p><pre>55 23 28-31 * * [ "$(date -d tomorrow +\\%d)" = "01" ] &amp;&amp; /path/to/job</pre><p>This uses GNU date, so it does not work as written on macOS.</p>
<h3>Every 7 minutes, or every 5 hours</h3><p><code>*/7</code> in the minute field runs at 0, 7, 14 and so on to 56, then again at 0, only 4 minutes later. Steps are even only when they divide 60 minutes or 24 hours.</p>
<h3>Once at 5 in the morning</h3><p><code>* 5 * * *</code> runs 60 times, every minute from 05:00 to 05:59. For one run write <code>0 5 * * *</code>.</p>
<h3>Friday the 13th</h3><p><code>0 0 13 * 5</code> runs on every 13th and also on every Friday. When both day fields hold plain numbers, one match is enough. A step such as <code>*/2</code> in a day field is different: Linux cron (cronie) then needs both fields to match, Kubernetes only one.</p>
<h3>The wrong time zone</h3><p>A schedule follows the clock of the scheduler, which is often a server set to UTC. The run times on this page are in UTC.</p></section>`;
}
