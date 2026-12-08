"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),crypto=require("node:crypto");
const root=path.join(__dirname,"..");
const names=["route-registry.js","progress.js","progress-resume.js","public-continue.js"];
const expected={"index.html":names,"alenon.html":names,"star-country-landing.html":names,"hoshisuna-main.html":names.slice(0,2)};
function liveHtml(dir){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>{
 if(e.isDirectory()&&![".git","node_modules","docs","assets"].includes(e.name))return liveHtml(path.join(dir,e.name));
 return e.isFile()&&/\.html?$/i.test(e.name)?[path.join(dir,e.name)]:[];
});}
test("live HTML references use content-derived versions for the four shared Progress modules",()=>{
 const versions=Object.fromEntries(names.map(n=>{const b=fs.readFileSync(path.join(root,n));return [n,crypto.createHash("sha1").update("blob "+b.length+"\0").update(b).digest("hex").slice(0,12)];}));
 const seen={};
 for(const file of liveHtml(root)){
  const found=[];
  const html=fs.readFileSync(file,"utf8");
  for(const m of html.matchAll(/<script\b[^>]*\bsrc\s*=\s*["']([^"']+)["'][^>]*>/gi)){
   const [pathname,query=""]=m[1].split("?");
   const name=pathname.split("/").pop();
   if(!names.includes(name))continue;
   found.push(name);
   assert.equal(new URLSearchParams(query).get("v"),versions[name],path.relative(root,file)+": "+name);
  }
  if(found.length)seen[path.relative(root,file).replaceAll(path.sep,"/")]=found.sort();
 }
 assert.deepEqual(seen,Object.fromEntries(Object.entries(expected).map(([k,v])=>[k,[...v].sort()])));
});
