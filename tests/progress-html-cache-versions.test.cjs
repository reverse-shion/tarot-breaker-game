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


// Keep the original four-module test above. Also cover changed Garden modules
// and transitive document.write loaders, including explicit dev-only entry paths.
const nestedNames=[...names,"garden-dev-bootstrap.js","stage3-dev-bootstrap.js","garden-progress-observer.js","garden-east-passage.js","star-gate-public-bootstrap.js","garden-resume.js","garden-public-continue.js","garden-public-bootstrap.js","dev-checkpoints.js"];
const nestedExpected={
 "index.html":[...names,"garden-dev-bootstrap.js","stage3-dev-bootstrap.js","garden-progress-observer.js","garden-east-passage.js","star-gate-public-bootstrap.js"],
 "alenon.html":[...names,"dev-checkpoints.js"],
 "star-country-landing.html":[...names,"dev-checkpoints.js"],
 "hoshisuna-main.html":[...names.slice(0,2),"dev-checkpoints.js"],
 "hoshisuna-ending-dev.html":["dev-checkpoints.js"],
 "garden-dev-bootstrap.js":["dev-checkpoints.js","progress-resume.js","garden-resume.js","garden-resume.js","garden-public-continue.js","garden-public-bootstrap.js"],
 "stage3-dev-bootstrap.js":["dev-checkpoints.js"]
};
function blobVersion(name){
 const b=fs.readFileSync(path.join(root,name));
 return crypto.createHash("sha1").update("blob "+b.length+"\0").update(b).digest("hex").slice(0,12);
}
function scriptRefs(file){
 const source=fs.readFileSync(file,"utf8");
 return [...source.matchAll(/<script\b[^>]*\bsrc\s*=\s*["']([^"']+)["'][^>]*>/gi)].map(m=>{
  const url=new URL(m[1],"https://cache-test.invalid/"+path.relative(root,file).replaceAll(path.sep,"/"));
  return {name:url.pathname.split("/").pop(),url};
 }).filter(x=>nestedNames.includes(x.name));
}
test("all live HTML and root JS loader references use exact content hashes, including both Garden resume branches",()=>{
 const files=[...liveHtml(root),...fs.readdirSync(root,{withFileTypes:true}).filter(e=>e.isFile()&&e.name.endsWith(".js")).map(e=>path.join(root,e.name))];
 const seen={};
 for(const file of files){
  const refs=scriptRefs(file);
  if(!refs.length)continue;
  const relative=path.relative(root,file).replaceAll(path.sep,"/");
  seen[relative]=refs.map(x=>x.name).sort();
  for(const {name,url} of refs)assert.equal(url.searchParams.get("v"),blobVersion(name),relative+": "+name);
 }
 assert.deepEqual(seen,Object.fromEntries(Object.entries(nestedExpected).map(([k,v])=>[k,[...v].sort()])));
});
test("old versioned URL cache cannot serve old Garden bridge or checkpoint modules to updated loaders",()=>{
 // Exact old URLs from the pre-fix candidate; includes the old-main shared
 // versions identified by the independent reviewer. A warmed URL-keyed cache
 // must miss these stale entries when the updated document requests a module.
 const staleRefs=[["dev-checkpoints.js","phase-2a-5c-1"],["progress-resume.js","phase-2a-6c-garden"],["garden-resume.js","phase-2a-6c-garden"],["garden-public-continue.js","phase-2a-6c-garden"],["garden-public-bootstrap.js","phase-2a-6c-garden"],["garden-resume.js","phase-2a-5c-1"],["dev-checkpoints.js","stage3-v192"],["garden-dev-bootstrap.js","phase-2a-5c-1"],["stage3-dev-bootstrap.js","stage3-v192"],["star-gate-public-bootstrap.js","public-v1"],["garden-progress-observer.js","phase-2a-5c-transit-1"],["garden-east-passage.js","20261015-b1"],["dev-checkpoints.js","20261001-alenon-resume"],["dev-checkpoints.js","20261003-landing-resume"],["dev-checkpoints.js","hoshisuna-ending-only-3"],["dev-checkpoints.js","hoshisuna-ending-only-3"]];
 const cache=new Map(staleRefs.map(([name,v])=>["https://cache-test.invalid/"+name+"?v="+v,"OLD "+name]));
 for(const relative of Object.keys(nestedExpected)){
  for(const {name,url} of scriptRefs(path.join(root,relative))){
   assert.equal(cache.has(url.href),false,relative+": stale cache hit for "+name);
  }
 }
});
