"use strict";
// Diagnostic only. Local HTTP server holds the first actual manifest response,
// or returns 503. No fetch replacement, no network interception of local traffic.
const assert = require("node:assert/strict");
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const {webkit} = require("playwright");
const root = process.cwd();
const target = "/assets/sprites/lumiere/lumiere_sprite_manifest.json";
const types={".html":"text/html",".js":"application/javascript",".css":"text/css",".json":"application/json",".webp":"image/webp",".png":"image/png",".svg":"image/svg+xml",".mp3":"audio/mpeg",".ogg":"audio/ogg",".wav":"audio/wav",".woff2":"font/woff2"};
const log=(event,detail={})=>console.log("NATIVE MANIFEST "+JSON.stringify({event,wall:Date.now(),...detail}));
const listen=async server=>{await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",resolve);});return "http://127.0.0.1:"+server.address().port;};
const close=server=>new Promise(resolve=>{server.close(resolve);server.closeAllConnections?.();});
(async()=>{
 const proxy=http.createServer((req,res)=>{log("proxy-denied",{url:req.url});res.writeHead(403);res.end();});
 proxy.on("connect",(req,socket)=>socket.end("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n"));
 const proxyUrl=await listen(proxy);
 let browser;
 try{
  browser=await webkit.launch({headless:true,proxy:{server:proxyUrl,bypass:"127.0.0.1"}});
  for(const mode of ["reload-in-flight","settled","active-503"]){
   let firstResolve,releaseResolve,seen=0;
   const first=new Promise(resolve=>firstResolve=resolve);
   const release=new Promise(resolve=>releaseResolve=resolve);
   let firstPending=false;
   const server=http.createServer(async(req,res)=>{
    try{
     const pathname=decodeURIComponent(new URL(req.url,"http://127.0.0.1").pathname);
     const file=path.resolve(root,"."+pathname);
     if(!file.startsWith(root+path.sep)){res.writeHead(403);res.end();return;}
     if(pathname===target){
      const id=++seen;
      log("server-request",{mode,id,pathname});
      if(mode==="active-503"){res.writeHead(503,{"Content-Type":"text/plain","Cache-Control":"no-store"});res.end("diagnostic 503");return;}
      if(id===1){
       firstPending=true;
       firstResolve();
       if(mode==="reload-in-flight")await release;
       firstPending=false;
      }
      log("server-release",{mode,id,destroyed:res.destroyed});
      if(res.destroyed)return;
     }
     const stat=fs.statSync(file);
     if(!stat.isFile()){res.writeHead(404);res.end();return;}
     let start=0,end=stat.size-1,status=200;
     const range=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
     const headers={"Content-Type":types[path.extname(file)]||"application/octet-stream","Accept-Ranges":"bytes","Cache-Control":"no-store"};
     if(range){start=Number(range[1]);end=range[2]?Math.min(Number(range[2]),end):end;if(start>end){res.writeHead(416,{"Content-Range":"bytes */"+stat.size});res.end();return;}status=206;headers["Content-Range"]="bytes "+start+"-"+end+"/"+stat.size;}
     headers["Content-Length"]=end-start+1;
     res.writeHead(status,headers);
     if(req.method==="HEAD"){res.end();return;}
     const stream=fs.createReadStream(file,{start,end});
     res.on("close",()=>stream.destroy());
     stream.on("error",()=>res.destroy());
     stream.pipe(res);
    }catch(e){if(!res.headersSent){res.writeHead(404);res.end();}else res.destroy();}
   });
   const base=await listen(server);
   const context=await browser.newContext({viewport:{width:393,height:852},isMobile:true,hasTouch:true});
   try{
    const page=await context.newPage();
    const errors=[];
    page.on("pageerror",e=>{errors.push(e.message);log("pageerror",{mode,message:e.message,stack:e.stack});});
    page.on("requestfailed",r=>{if(r.url().includes(target))log("requestfailed",{mode,url:r.url(),failure:r.failure()});});
    page.on("response",r=>{if(r.url().includes(target))log("response",{mode,status:r.status()});});
    const state=()=>page.evaluate(()=>({ready:document.body.classList.contains("scene-ready"),failed:document.body.classList.contains("scene-load-error"),hidden:document.getElementById("load-error")?.hidden,visible:!!document.getElementById("load-error")?.getClientRects().length,bootError:window.__lastGardenBootError||null}));
    const terminal=()=>page.waitForFunction(()=>document.body?.classList.contains("scene-ready")||document.body?.classList.contains("scene-load-error"),{},{timeout:75000});
    await page.goto(base+"/index.html",{waitUntil:"domcontentloaded"});
    if(mode==="reload-in-flight"){
     let timer;
     try{await Promise.race([first,new Promise((_,reject)=>timer=setTimeout(()=>reject(Error("first manifest not requested")),30000))]);}finally{clearTimeout(timer);}
     assert(firstPending,"first HTTP response must still be held");
     log("reload-while-pending",{mode,firstPending});
     const reload=page.reload({waitUntil:"domcontentloaded",timeout:30000});
     // Keep the old response held until new document commit or a bounded
     // release; do not intercept the browser's request or override its result.
     const releaseTimer=setTimeout(releaseResolve,3000);
     try{await reload;}finally{clearTimeout(releaseTimer);releaseResolve();}
     await terminal();
     const actual=await state();
     assert.equal(actual.ready,true);assert.equal(actual.hidden,true);assert.equal(actual.visible,false);assert.equal(actual.bootError,null);
     assert(seen>=2,"new document must request manifest");
     log("RESULT",{mode,actual,errors,seen});
    }else if(mode==="settled"){
     await terminal();assert.equal((await state()).ready,true);
     await page.reload({waitUntil:"domcontentloaded",timeout:30000});await terminal();
     const actual=await state();assert.equal(actual.ready,true);assert.equal(actual.hidden,true);assert.equal(actual.visible,false);assert.equal(actual.bootError,null);
     assert(seen>=2);log("RESULT",{mode,actual,errors,seen});
    }else{
     await terminal();const actual=await state();
     assert.equal(actual.ready,false);assert.equal(actual.failed,true);assert.equal(actual.hidden,false);
     assert.match(actual.bootError||"",/リュミエール設定を読み込めません/);
     log("RESULT",{mode,actual,errors,seen});
    }
   }finally{releaseResolve();await context.close();await close(server);}
  }
 }finally{await browser?.close();await close(proxy);}
})().catch(e=>{console.error(e);process.exitCode=1;});
