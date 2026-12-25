import {providers,usable} from '../src/cidr.mjs';
const cell=n=>n===null?'not allowed':n.toLocaleString('en-US');
const sizes=[16,18,20,21,22,23,24,25,26,27,28,29,30];
// Static part of the subnet page: readable without JavaScript, and by search engines.
export function cidrGuide(){
 const names=['standard','aws','azure','gcp','oracle'];
 const mask=p=>[0,1,2,3].map(i=>{const bits=Math.max(0,Math.min(8,p-8*i));return 256-2**(8-bits)}).join('.');
 return `<section aria-labelledby="cidr-sizes"><h2 id="cidr-sizes">Subnet sizes and usable hosts</h2><p>Every cloud keeps some addresses of each subnet for itself, so a small subnet holds fewer machines than the usual formula says.</p>
<div class="table-wrap cidr-sizes"><table><thead><tr><th scope="col">Size</th><th scope="col">Mask</th><th scope="col">Addresses</th>${names.map(n=>`<th scope="col">${n==='standard'?'Usual rule':providers[n].name}</th>`).join('')}</tr></thead><tbody>${sizes.map(p=>`<tr><th scope="row">/${p}</th><td>${mask(p)}</td><td>${(2**(32-p)).toLocaleString('en-US')}</td>${names.map(n=>`<td>${cell(usable(p,n))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
<p>AWS and Azure keep the first four addresses and the last one. Google Cloud keeps the first two and the last two of a primary range. Oracle keeps the first two and the last one. Read in the documentation of <a href="https://docs.aws.amazon.com/vpc/latest/userguide/subnet-sizing.html">AWS</a>, <a href="https://learn.microsoft.com/en-us/azure/virtual-network/virtual-networks-faq">Azure</a>, <a href="https://cloud.google.com/vpc/docs/subnets">Google Cloud</a> and <a href="https://docs.oracle.com/en-us/iaas/Content/Network/Concepts/overview.htm">Oracle</a> on 25 December 2026.</p></section>
<section aria-labelledby="cidr-overlap"><h2 id="cidr-overlap">When do two CIDR ranges overlap?</h2><p>Two blocks overlap only when one lies inside the other. <code>10.0.4.0/22</code> runs from 10.0.4.0 to 10.0.7.255, so it contains <code>10.0.6.0/24</code>, although the two look different. Overlapping subnets are refused within one cloud network, and two networks whose ranges overlap cannot be connected by ordinary VPC or VNet peering.</p>
<p>To compare ranges without a network, leave the first field empty and paste them all into the list.</p></section>
<section aria-labelledby="cidr-list"><h2 id="cidr-list">Get the list of ranges you already use</h2><p>Paste the output as it is. The page reads the ranges and keeps the rest of the line as a name.</p>
<h3>AWS</h3><pre>aws ec2 describe-subnets --filters Name=vpc-id,Values=VPC_ID --query "Subnets[].[CidrBlock,SubnetId]" --output text</pre>
<h3>Azure</h3><pre>az network vnet subnet list --resource-group GROUP --vnet-name VNET --query "[].[addressPrefix || join(' ', addressPrefixes), name]" --output tsv</pre>
<h3>Google Cloud</h3><pre>gcloud compute networks subnets list --network=NETWORK --format=json</pre><p>This includes the secondary ranges, which Kubernetes clusters often use.</p>
<h3>Docker on Linux or a Mac</h3><pre>docker network inspect $(docker network ls -q) | grep Subnet</pre>
<p>Terraform files, <code>ip route</code> on Linux, <code>netstat -rn</code> on a Mac and <code>route print</code> on Windows work too. A default route is left out. Terraform variables cannot be read: the page names the lines it had to skip.</p></section>
<section aria-labelledby="cidr-except"><h2 id="cidr-except">Everything except some ranges</h2><p>To list all addresses but a few, for example for <code>AllowedIPs</code> in WireGuard, enter <code>0.0.0.0/0</code> as the network and the ranges to leave out as ranges in use. “Free space” is then the list you need, and “Copy list” copies it with commas.</p></section>`;
}
