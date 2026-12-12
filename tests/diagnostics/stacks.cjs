"use strict";
// Linux only: if a navigation is still pending after `ms`, dump native stacks
// of the WebKit processes. Headless Playwright WebKit runs the WPE port, whose
// process names start with "WPE" and do not contain "webkit".
const { execFileSync, spawn } = require("node:child_process");
exports.watchStall = (label, ms) => {
  if (process.platform !== "linux") return () => {};
  const timer = setTimeout(() => {
    let list = "";
    try { list = execFileSync("ps", ["-eo", "pid=,args="], { encoding: "utf8" }); } catch (_) {}
    for (const line of list.split("\n").filter(l => /WPE|WebKit\w*Process|MiniBrowser/.test(l))) {
      const pid = line.trim().split(/\s+/)[0];
      console.log("STALL", label, line.trim().slice(0, 200));
      spawn("sudo", ["-n", "gdb", "-p", pid, "-batch", "-ex", "thread apply all bt"], { stdio: "inherit" })
        .on("error", e => console.log("STALL gdb unavailable", e.message));
    }
  }, ms);
  return () => clearTimeout(timer);
};
