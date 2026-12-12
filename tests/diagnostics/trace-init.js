// Observation only. Times every pagehide/visibilitychange listener and native
// media call without changing arguments, return values, order or exceptions.
(() => {
  if (location.hostname !== "127.0.0.1") return;
  let seq = 0;
  // A leaving page's console output can be lost. Keep what happens while hiding
  // in sessionStorage and print it from the next document.
  const KEY = "tb-diagnostic-trace";
  try {
    for (const line of JSON.parse(sessionStorage.getItem(KEY) || "[]")) console.log("TBTRACE " + line);
    sessionStorage.removeItem(KEY);
  } catch (_) {}
  const log = (event, extra = {}) => {
    const line = JSON.stringify({ event, seq: ++seq, path: location.pathname + location.search,
      wall: Date.now(), t: Math.round(performance.now()), ...extra });
    if (!window.__tbHiding) return console.log("TBTRACE " + line);
    try {
      sessionStorage.setItem(KEY, JSON.stringify([...JSON.parse(sessionStorage.getItem(KEY) || "[]"), line]));
    } catch (_) {}
  };
  const media = m => ({ src: (m.currentSrc || m.src || "").split("/").pop(), paused: m.paused,
    muted: m.muted, readyState: m.readyState, networkState: m.networkState });
  const timed = (name, info, run) => {
    log(name + ":start", info());
    try { return run(); } finally { log(name + ":end"); }
  };
  const add = EventTarget.prototype.addEventListener;
  // First listeners: bracket the whole dispatch.
  add.call(window, "pagehide", () => { window.__tbHiding = true; log("dispatch:pagehide"); });
  add.call(document, "visibilitychange", () => log("dispatch:visibility", { state: document.visibilityState }));
  EventTarget.prototype.addEventListener = function (type, fn, options) {
    if ((type !== "pagehide" && type !== "visibilitychange") || typeof fn !== "function")
      return add.call(this, type, fn, options);
    const owner = (document.currentScript?.src || "inline").split("/").pop().split("?")[0];
    return add.call(this, type, function (e) {
      return timed("handler", () => ({ type, owner }), () => fn.call(this, e));
    }, options);
  };
  for (const name of ["play", "pause", "load"]) {
    const original = HTMLMediaElement.prototype[name];
    HTMLMediaElement.prototype[name] = function (...args) {
      return timed("media." + name, () => media(this), () => Reflect.apply(original, this, args));
    };
  }
  for (const name of ["muted", "volume", "currentTime"]) {
    const d = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, name);
    Object.defineProperty(HTMLMediaElement.prototype, name, { ...d, set(value) {
      // volume/currentTime change every frame during fades; only trace while hiding.
      if (name !== "muted" && !window.__tbHiding) return d.set.call(this, value);
      return timed("media.set." + name, () => ({ ...media(this), value }), () => d.set.call(this, value));
    } });
  }
  log("init");
})();
