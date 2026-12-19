const PREFIX='lumi-dev-offline-v1-';
const button=document.querySelector('#offline-toggle'),status=document.querySelector('#offline-status');
const supported=!!(window.isSecureContext&&'serviceWorker' in navigator&&'caches' in window);
const ownRegistration=async()=>{const r=await navigator.serviceWorker.getRegistration('/dev-tools/');return r&&new URL(r.scope).pathname==='/dev-tools/'?r:null};
let busy=false;
async function refresh(){
 if(!supported){button.hidden=true;status.textContent='Offline pack requires a supported secure browser.';return}
 try{const reg=await ownRegistration();button.textContent=reg?'Remove offline pack':'Download offline pack';status.textContent=reg?.active?'Offline pack enabled. Updates activate after old tabs close.':reg?'Offline setup registered; remove it to retry if installation failed.':'Optional: save public tool pages and assets for offline use.';button.disabled=busy}catch{status.textContent='Offline storage unavailable.';button.disabled=true}
}
async function waitInstalled(reg){
 const w=reg.installing||reg.waiting||reg.active;if(!w)throw Error('No worker');
 if(w.state==='activated'||w.state==='installed')return;
 await new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>{w.removeEventListener('statechange',changed);reject(Error('Offline download is still pending. Check storage and connection.'))},120000);
  function changed(){if(['installed','activated','redundant'].includes(w.state)){clearTimeout(timer);w.removeEventListener('statechange',changed);w.state==='redundant'?reject(Error('Offline installation failed integrity or storage checks.')):resolve()}}
  w.addEventListener('statechange',changed);changed();
 });
}
if(button&&status){
 button.addEventListener('click',async()=>{
  if(busy||!supported)return;busy=true;button.disabled=true;
  try{
   const old=await ownRegistration();
   if(old){await old.unregister();for(const name of await caches.keys())if(name.startsWith(PREFIX))await caches.delete(name);status.textContent='Offline pack removed. Reload to end current worker control.';button.textContent='Download offline pack';}
   else{
    const response=await fetch('/dev-tools/offline-release.json',{credentials:'omit',cache:'no-store'});if(!response.ok)throw Error('Release metadata unavailable');
    const info=await response.json();if(!Number.isFinite(info.bytes)||info.bytes<1||info.bytes>60*1024*1024)throw Error('Invalid offline pack');
    if(!window.confirm('Download approximately '+Math.ceil(info.bytes/1024/1024)+' MiB of public Lumi Dev assets? No tool inputs are saved.')){status.textContent='Offline download cancelled.';return}
    status.textContent='Downloading and verifying offline assets…';
    const reg=await navigator.serviceWorker.register('/dev-tools/sw.js',{scope:'/dev-tools/',updateViaCache:'none'});await waitInstalled(reg);
    status.textContent='Offline assets installed. Reload after activation to use offline.';button.textContent='Remove offline pack';
   }
  }catch(e){status.textContent='Offline setup: '+String(e.message||e);try{button.textContent=await ownRegistration()?'Remove offline pack':'Download offline pack'}catch{}}
  finally{busy=false;button.disabled=false;}
 });
 void refresh();
}
