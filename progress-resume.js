/* Phase 2A-5a: dormant resume foundation. No production page imports this module. */
(function (root, factory) {
  const common = typeof module === "object" && module.exports;
  const api = factory(common ? require("./route-registry.js") : root.TarotRouteRegistry,
    common ? require("./progress.js") : root.TarotProgressCore);
  if (common) module.exports = api;
  else root.TarotProgressResume = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (registry, core) {
  "use strict";
  const plain = value => value !== null && typeof value === "object" && !Array.isArray(value) &&
    (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
  const copy = value => JSON.parse(JSON.stringify(value));
  function freeze(value) {
    if (value && typeof value === "object") {
      Object.values(value).forEach(freeze);
      Object.freeze(value);
    }
    return value;
  }
  const result = value => freeze(copy(value));
  const fail = reason => result({ ok: false, reason });
  const validate = state => core.validateRecord(state);
  function resolveContinue(loadResult) {
    try {
      if (!plain(loadResult) || loadResult.status !== "valid") return fail("save-not-valid");
      const checked = validate(loadResult.state);
      if (!checked.ok) return fail(checked.reason);
      const state = checked.value;
      return result({ ok: true, context: { entryKind: "continue", ...state.checkpoint,
        entryFile: registry.maps[state.checkpoint.mapId].entryFile,
        completedEvents: state.completedEvents, companion: state.companion } });
    } catch (_) { return fail("validation-unavailable"); }
  }
  return Object.freeze({ ...core.arrivalHandoff, resolveContinue });
});
