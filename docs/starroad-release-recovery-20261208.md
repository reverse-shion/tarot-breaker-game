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

## Release preparation (before any merge)

1. Freeze the final accepted runtime SHA after all fixes and owner test; record main/base, source tree and asset manifest. Keep that SHA reachable via a retained ref/tag; no tag or production write yet. Record the production URL/origin, deployment ID and previous production SHA at approval time. Preview origins do not share production localStorage.
2. Preserve the new registry/checkpoint/event vocabulary and Progress v1 validator, handoff, Continue and required runtime/assets as an inseparable compatibility set. Verify content-based cache versions of the four shared scripts at every live HTML reference. Include dependent bridges in delivery checks; no mixed cached old/new script set.
3. In disposable local browser contexts only, validate the seven synthetic records above, check raw bytes on read, restored map/spawn/history/companion, no duplicate rescue/ending, map roundtrip and failed storage. Recheck existing old-format saves. Never seed or reset an owner's/user's real save.
4. Before release, prepare a compatible recovery build from the exact accepted new runtime, with only the incident-specific patch/reversion of unrelated functionality. Run full regression, independent review, and the applicable device gate. This build is NOT yet available or tested; if no new incident is known, retain the accepted runtime as the source of forward recovery, not as proof of a separately tested fallback.

## Incident response after an approved release

- Halt additional deployments. Record exact deployed SHA, browser/origin, observed symptoms and affected save shapes; do not request clearing website data or New Game.
- If assets/cache are inconsistent, restore the coherent accepted new-runtime deployment with its versioned references on the SAME production origin and check HTTP delivery and Continue. A preview link is diagnostic only, not a migration.
- If gameplay code is faulty, forward-fix from the new save-compatible runtime, preserving the new checkpoint/event history; validate in disposable storage. If a rollback of a gameplay subsystem is necessary, retain new save compatibility and required content; no blind revert to old main.
- If a compatible build cannot yet be safely delivered, keep original Progress bytes untouched and provide a maintenance/error message only via a reviewed, approved change. Do not silently drop event IDs, force a checkpoint rewrite, or downgrade version. Any explicit migration/export/import requires a separate reviewed design, owner approval, non-destructive backup and readback verification.
- If a wrong old deployment is already live, do not tell players to start over. Restore compatible code at the same origin after approval; old main's read-only invalid verdict is not evidence of data loss. If bytes were overwritten, recovery is not guaranteed.
- Do not claim recovery complete until real deployment identity, cache consistency, exact-SHA device evidence and unaffected older saves are confirmed. Main changes/publication are separately approved.

## Final acceptance boundary

After audio and WebKit investigations and all runtime changes are complete, use one fixed-SHA owner session: Garden → Starroad → battle BGM → victory music → map BGM → ending → title Continue. Confirm rescue/ending history and no transient Caritas, no unintended replay. Existing rescued save cannot replay the battle; use a separate disposable browser profile / approved ordinary route with an unrescued Garden save, never erase the owner's existing save. Do not ask for repeated full runs while candidate is still changing. A separate independent reviewer must return PASS/STOP based on exact candidate evidence. This plan does not waive any gate.
