// A made-up shop visit. Every "demo-secret" value is invented and shows what the cleaned copy leaves out.
const at=ms=>new Date(Date.UTC(2026,0,5,9,0,0)+ms).toISOString();
const header=(name,value)=>({name,value});
function request(start,[blocked,dns,connect,ssl,send,wait,receive],method,url,status,type,mimeType,bytes,more={}){
 const sum=[blocked,dns,connect,send,wait,receive].filter(x=>x>0).reduce((a,b)=>a+b,0);
 return {startedDateTime:at(start),time:sum,_resourceType:type,pageref:'page_1',
  request:{method,url,httpVersion:'h2',headers:[header('accept','*/*'),header('cookie','session=demo-secret-session'),...(more.requestHeaders||[])],queryString:[],cookies:[{name:'session',value:'demo-secret-session'}],headersSize:-1,bodySize:more.post?more.post.length:0,...(more.post?{postData:{mimeType:'application/json',text:more.post}}:{})},
  response:{status,statusText:'',httpVersion:'h2',headers:[header('content-type',mimeType),...(more.responseHeaders||[])],cookies:[],content:{size:bytes,mimeType,...(more.body?{text:more.body}:{})},redirectURL:more.redirect||'',headersSize:-1,bodySize:-1,_transferSize:bytes,...(more.error?{_error:more.error}:{})},
  cache:{},timings:{blocked,dns,connect,ssl,send,wait,receive}};
}
const bearer=header('authorization','Bearer demo-secret-token');
export const exampleHar={log:{version:'1.2',creator:{name:'Lumi Dev example',version:'1'},pages:[{startedDateTime:at(0),id:'page_1',title:'https://shop.example/cart',pageTimings:{onContentLoad:610,onLoad:1980}}],entries:[
 request(0,[2,18,41,24,0.4,62,1],'GET','http://shop.example/cart',301,'document','text/html',310,{redirect:'https://shop.example/cart?ref=demo-secret-campaign',responseHeaders:[header('location','https://shop.example/cart?ref=demo-secret-campaign')]}),
 request(126,[1,0,38,22,0.3,184,22],'GET','https://shop.example/cart?ref=demo-secret-campaign',200,'document','text/html; charset=utf-8',18240,{responseHeaders:[header('set-cookie','session=demo-secret-session; HttpOnly'),header('cache-control','no-store')],body:'<!doctype html><title>Cart of demo-secret-name</title>'}),
 request(380,[3,-1,-1,-1,0.2,24,9],'GET','https://shop.example/assets/app.css',200,'stylesheet','text/css',24100,{responseHeaders:[header('cache-control','public, max-age=31536000')]}),
 request(382,[4,-1,-1,-1,0.2,31,118],'GET','https://shop.example/assets/app.js',200,'script','text/javascript',412800,{responseHeaders:[header('cache-control','public, max-age=31536000')]}),
 request(560,[2,21,44,26,0.3,1240,6],'GET','https://api.shop.example/v1/cart?token=demo-secret-token&currency=EUR',200,'fetch','application/json',1920,{requestHeaders:[bearer],body:'{"customer":"demo-secret-name","items":3}'}),
 request(566,[70,-1,-1,-1,0.3,48,1],'GET','https://api.shop.example/v1/me',401,'fetch','application/json',240,{requestHeaders:[bearer],body:'{"error":"token expired"}'}),
 request(590,[1,16,39,23,0.2,71,340],'GET','https://images.shop.example/products/trail-shoe.jpg',200,'image','image/jpeg',684000),
 request(604,[1,0,0,0,0,0,0],'POST','https://stats.example/collect',0,'fetch','',0,{post:'{"visitor":"demo-secret-visitor"}',error:'net::ERR_BLOCKED_BY_CLIENT'}),
 request(1842,[1,-1,-1,-1,0.4,96,2],'POST','https://api.shop.example/v1/checkout',503,'fetch','application/json',180,{requestHeaders:[bearer],responseHeaders:[header('retry-after','30')],post:'{"card":"demo-secret-card"}',body:'{"error":"try again later"}'}),
]}};
