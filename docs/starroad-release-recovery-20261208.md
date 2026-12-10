# Starroad release recovery — PR #247

Status: planned / NOT DEPLOYED. Owner approval required for all production changes. No rollback, save migration, or release is authorized by this document.

## Compatibility evidence

Compared actual `route-registry.js`, `progress.js`, `progress-resume.js`, `public-continue.js` from pre-release main `790996ae4a03825433f489b6136e42d767570c1a` and candidate `18ef8b45a71eee9702fc78756c0e9a7aa4b686f2` in isolated memory storage using synthetic records. Both read-only load/assess operations performed zero writes and preserved input bytes. This is not a real-device, production recovery, or browser-storage test.

| Record | Old main | Candidate |
|---|---|---|
| Garden south_gate, existing history | valid | valid |
| Garden east_gate | unknown-spawn | valid |
| hoshisuna west_entrance | unknown-map | valid |
| hoshisuna rescued | unknown-map | valid |
| hoshisuna cave_approach, ending complete | unknown-map | valid |
| Garden east_gate, rescued and ending complete | unknown-spawn | valid |
| Garden south_gate with new event IDs | unknown-event | valid |

Candidate Continue assesses all seven as available, routing to Garden or Starroad as appropriate. New event IDs: `hoshisuna_caritas_rescued`, `hoshisuna_demo_ending_reached`. Progress schema version remains 1. The four module contents are unchanged by the subsequent cache and title edits; only script references/title changed. A read-only load preserving bytes does NOT guarantee that deliberate New Game or other old runtime paths preserve them.

## Deployment prohibitions (2026-12-10 independent review)

- The historical recovery fixture `21e7cae6abdb6384f8999bf811b72de43a999c79` is **TEST ONLY — NEVER DEPLOY**. It predates cache fix `6368bbcb8398ac363da71d8c4b60177b0f776af3`; deployment can restore stale URL references and mixed cached scripts.
- Never revert production to `790996ae4a03825433f489b6136e42d767570c1a`: it cannot read some new map/spawn/event records. Old-runtime New Game can reset the save. Never direct players to New Game or clear storage as a recovery procedure.
- Only the exact accepted runtime or a separately reviewed, tested and approved forward fix derived from it may be delivered. After device PASS and final acceptance, retain the accepted SHA under a release tag/ref; tag creation and production actions require owner approval. The historical fixture branch `recovery/starroad-progress-v1-candidate-20261209` must remain reachable for CI; never use it as a deployment source.
- No incident-specific recovery build has been produced; production recovery has not been exercised.

## Release preparation (before any merge)

1. Freeze the final accepted runtime SHA after all fixes and owner test; record main/base, source tree and asset manifest. Keep that SHA reachable via a retained ref/tag; no tag or production write yet. Record the production URL/origin, deployment ID and previous production SHA at approval time. Preview origins do not share production localStorage.
2. Preserve the new registry/checkpoint/event vocabulary and Progress v1 validator, handoff, Continue and required runtime/assets as an inseparable compatibility set. Verify content-based cache versions for all 13 covered modules and every live HTML or nested JS loader reference (30 references in accepted-candidate cache audit): route-registry.js, progress.js, progress-resume.js, public-continue.js, garden-dev-bootstrap.js, stage3-dev-bootstrap.js, garden-progress-observer.js, garden-east-passage.js, star-gate-public-bootstrap.js, garden-resume.js, garden-public-continue.js, garden-public-bootstrap.js, dev-checkpoints.js. Verify actual delivery bytes and cache versions; run mixed-cache and reference-hash tests. No mixed cached old/new script set.
3. In disposable local browser contexts only, validate the nine recovery fixtures (seven above plus Alenon intro and Landing pad_ground), and require the actual PR HEAD save modules to pass the same nine read-only fixtures against fixed legacy main. Preserve the fixed historical recovery comparison and its full 702-test suite. Check raw bytes on read, restored map/spawn/history/companion, no duplicate rescue/ending, map roundtrip and failed storage. Recheck existing old-format saves. Never seed or reset an owner's/user's real save.
4. Before release, prepare a compatible recovery build from the exact accepted new runtime, with only the incident-specific patch/reversion of unrelated functionality. Run full regression, independent review, and the applicable device gate. This build is NOT yet available or tested; if no new incident is known, retain the accepted runtime as the source of forward recovery, not as proof of a separately tested fallback.

## Incident response after an approved release

- Halt additional deployments. Record exact deployed SHA, browser/origin, observed symptoms and affected save shapes; do not request clearing website data or New Game.
- If assets/cache are inconsistent, restore the coherent accepted new-runtime deployment with its versioned references on the SAME production origin and check HTTP delivery and Continue. A preview link is diagnostic only, not a migration.
- If gameplay code is faulty, forward-fix from the new save-compatible runtime, preserving the new checkpoint/event history; validate in disposable storage. If a rollback of a gameplay subsystem is necessary, retain new save compatibility and required content; no blind revert to old main.
- If a compatible build cannot yet be safely delivered, keep original Progress bytes untouched and provide a maintenance/error message only via a reviewed, approved change. Do not silently drop event IDs, force a checkpoint rewrite, or downgrade version. Any explicit migration/export/import requires a separate reviewed design, owner approval, non-destructive backup and readback verification.
- If a wrong old deployment is already live, do not tell players to start over. Restore compatible code at the same origin after approval; old main's read-only invalid verdict is not evidence of data loss. If bytes were overwritten, recovery is not guaranteed.
- Do not claim recovery complete until real deployment identity, cache consistency, exact-SHA device evidence and unaffected older saves are confirmed. Main changes/publication are separately approved.

## Final acceptance boundary

After conditional independent approval and all runtime changes are complete, verify the exact runtime delivery URLs before device testing; use an isolated battle preview for audible BGM, then one fixed-SHA Safari private-tab owner session: official New Game → Garden → B route → Starroad → reload → title Continue → Garden return → B re-entry → battle BGM → victory music → map BGM → ending → title Continue. Keep the private tab open until complete, never erase an existing save. Stop on audio loss or load error; record screen, mute switch/volume, device, OS and browser. Browser transport success is not audible device evidence. Confirm rescue/ending history and no transient Caritas, no unintended replay. Existing rescued save cannot replay the battle; use a separate disposable browser profile / approved ordinary route with an unrescued Garden save, never erase the owner's existing save. Do not ask for repeated full runs while candidate is still changing. A separate independent reviewer must return PASS/STOP based on exact candidate evidence. This plan does not waive any gate.
