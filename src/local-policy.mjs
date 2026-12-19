function selectCachePath(request,origin,paths,scenarios){
 const {method,origin:requestOrigin,pathname,query}=request;
 if(method!=="GET"||requestOrigin!==origin||!pathname.startsWith("/dev-tools/")||!paths.has(pathname))return null;
 if(!query.length)return pathname;
 if(query.length!==1||query[0][0]!=="scenario")return null;
 return scenarios[pathname]?.includes(query[0][1])?pathname:null;
}

function publicPath(relative){
 if(typeof relative!=="string"||!relative||relative.startsWith("/")||relative.split("/").some(x=>x===".."||x==="."||!x)||!/^[-a-zA-Z0-9_./]+$/.test(relative))throw Error("Invalid asset path");
 if(relative==="index.html")return "/dev-tools/";
 if(relative.endsWith("/index.html"))return "/dev-tools/"+relative.slice(0,-10);
 return "/dev-tools/"+relative;
}
export {selectCachePath,publicPath};
