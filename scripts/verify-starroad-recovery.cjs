"use strict";
// Provisional recovery reference only. No deployment, browser storage, or live AI.
// Run: node scripts/verify-starroad-recovery.cjs
// Requires local Git history containing the exact old main and candidate SHAs.
const OLD = "790996ae4a03825433f489b6136e42d767570c1a";
const RUNTIME = "d51f10acd5213df413d0ba698aab5638282a1387";
const FILES = ["route-registry.js", "progress.js", "progress-resume.js", "public-continue.js"];
function load(read) {
  const modules = {};
  for (const path of FILES) {
    const m = {exports:{}};
    new Function("module", "require", read(path))(m, p => {
      const key = p.replace(/^\.\//, "");
      if (!Object.hasOwn(modules,key)) throw Error("unexpected dependency: " + p);
      return modules[key];
    });
    modules[path] = m.exports;
  }
  return modules;
}
function verify(candidate, legacy) {
  const history = ["alenon_prologue","landing_devil_memory","garden_shiopon_meet","garden_lumiere_gate","garden_star_gate_anomaly","garden_star_sand_route_known"];
  const rescued = [...history,"hoshisuna_caritas_rescued"];
  const ended = [...rescued,"hoshisuna_demo_ending_reached"];
  const fixtures = [
    ["alenon","intro",[],"not_joined",null,"alenon.html"],
    ["star_country_landing","pad_ground",history.slice(0,2),"not_joined",null,"star-country-landing.html"],
    ["star_gate_garden","south_gate",history,"joined_with_shion",null,"index.html"],
    ["star_gate_garden","east_gate",history,"joined_with_shion","unknown-spawn","index.html"],
    ["hoshisuna","west_entrance",history,"joined_with_shion","unknown-map","hoshisuna-main.html"],
    ["hoshisuna","west_entrance",rescued,"joined_with_shion","unknown-map","hoshisuna-main.html"],
    ["hoshisuna","cave_approach",ended,"joined_with_shion","unknown-map","hoshisuna-main.html"],
    ["star_gate_garden","east_gate",ended,"joined_with_shion","unknown-spawn","index.html"],
    ["star_gate_garden","south_gate",ended,"joined_with_shion","unknown-event","index.html"]
  ];
  const rows = [];
  const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  for(const [mapId,spawnId,completedEvents,companion,reason,entryFile] of fixtures) {
    const state={version:1,checkpoint:{mapId,spawnId},completedEvents,companion};
    const original=JSON.stringify(state);
    let bytes=original,writes=0;
    const key="tarot-breaker:progress-v1";
    const storage={
      getItem(k){if(k!==key)throw Error("unexpected key");return bytes;},
      setItem(k,v){if(k!==key)throw Error("unexpected key");writes++;bytes=v;},
      removeItem(k){if(k!==key)throw Error("unexpected key");writes++;bytes=null;}
    };
    const check=mods=>{
      const saved=mods["progress.js"].createProgress({storage}).load();
      const next=mods["public-continue.js"].assess(saved);
      return {saved,next};
    };
    const before=check(candidate), old=check(legacy), after=check(candidate);
    const label=mapId+"/"+spawnId+"/"+completedEvents.length;
    const ok=before.saved.status==="valid"&&after.saved.status==="valid"&&
      equal(before.saved.state,state)&&equal(after.saved.state,state)&&
      before.next.ok&&after.next.ok&&after.next.url==="./"+entryFile+"?entry=continue"&&
      equal(before,after)&&old.saved.status===(reason?"invalid":"valid")&&
      (reason?old.saved.reason===reason:old.next.ok)&&writes===0&&bytes===original;
    if(!ok)throw Error("Recovery mismatch: "+label+" "+JSON.stringify({before,old,after,writes}));
    rows.push({label,legacy:old.saved.status,reason:old.saved.reason||null,recovery:after.saved.status,writes,bytesUnchanged:true});
  }
  return rows;
}
if(typeof module==="object"&&module.exports)module.exports={load,verify,OLD,RUNTIME,FILES};
if(typeof require==="function"&&require.main===module){
  const {execFileSync}=require("node:child_process");
  const fs=require("node:fs"),path=require("node:path");
  const root=path.resolve(__dirname,"..");
  const at=(ref,file)=>execFileSync("git",["show",ref+":"+file],{cwd:root,encoding:"utf8"});
  const candidate=load(file=>{
    const current=fs.readFileSync(path.join(root,file),"utf8");
    if(current!==at(RUNTIME,file))throw Error("Runtime module changed: "+file);
    return current;
  });
  const result=verify(candidate,load(file=>at(OLD,file)));
  console.table(result);
  console.log("RECOVERY READ-ONLY PASS "+result.length+"/"+result.length);
}
