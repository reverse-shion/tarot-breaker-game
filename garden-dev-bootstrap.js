/* Loads Phase 2A-5c dev-only dependencies during HTML parsing.
 * Normal Garden routes do not load checkpoint/resume modules.
 */
(function () {
  "use strict";
  const params = new URLSearchParams(location.search);
  const id = params.get("dev") || "";
  const from = params.get("from");
  const landingTransit = from === "landing" && /^landing-resume-(arrival|memory-complete|waiting)$/.test(id);
  const gardenResume = !params.has("from") && /^garden-resume-(before-shiopon|after-shiopon|after-lumiere)$/.test(id);
  const publicGardenResume = (params.getAll("entry").length === 1 && params.get("entry") === "continue" &&
    !params.has("from") && !params.has("dev")) || location.search === "?from=hoshisuna";
  if (!landingTransit && !gardenResume && !publicGardenResume) return;
  if (landingTransit || gardenResume)
    document.write('<script src="./dev-checkpoints.js?v=136efcc115fa"><\/script>');
  document.write('<script src="./progress-resume.js?v=cd142d4d0c37"><\/script>');
  if (publicGardenResume) {
    document.write('<script src="./garden-resume.js?v=fbcced2904cf"><\/script>');
    document.write('<script src="./garden-public-continue.js?v=4964fad12a73"><\/script>');
    document.write('<script src="./garden-public-bootstrap.js?v=6a096796b594"><\/script>');
  } else {
    document.write(gardenResume
      ? '<script src="./garden-resume.js?v=fbcced2904cf"><\/script>'
      : '<script src="./landing-resume.js?v=phase-2a-5c-2"><\/script>');
  }
})();
