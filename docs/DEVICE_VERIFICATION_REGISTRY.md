# TAROT BREAKER — Device Verification Registry

Status: ACTIVE

This file is the durable handoff between conversations and agents. Only explicit human real-device verification may add a PASS.

## Authority rules
- Record an exact commit SHA. Never record only a moving branch name.
- PASS may be added only after the product owner explicitly confirms that exact build was tested on a real device.
- CI PASS is not DEVICE PASS.
- AI/automation must never infer, manufacture, backfill, or upgrade a Device PASS.
- A later regression does not erase history. Add a regression/FAIL record and STOP affected work until repaired.
- A Device PASS for one SHA does not transfer to a later SHA. Any later code change requiring Device Gate needs a new explicit verification.
- Event/checkpoint PASS and integrated-route PASS are separate evidence. One does not imply the other.

## PR contract
A PR that requires real-device verification must contain:

```
DEVICE_GATE_REQUIRED: YES
DEVICE_RESULT: PASS
```

and the exact human-verified runtime commit SHA must already exist in this registry as an explicit human-confirmed PASS. The PR must also declare `DEVICE_RUNTIME_SHA: <40-char SHA>`. Later docs/tests/workflow/scripts evidence-only commits may sit above that runtime SHA only when no production/runtime file changed after it; those evidence commits do not require a new Device PASS.

Foundation/docs/test/CI-only work may use:

```
SCOPE: FOUNDATION
DEVICE_GATE_REQUIRED: NO
```

but FOUNDATION must not modify production/runtime files.

## Record format
Never edit a historical PASS into a different SHA. Append a new row.

### Event verification records
| Event / checkpoint | Commit SHA | Device | Result | Locked observable behavior | Human confirmation | Notes |
|---|---|---|---|---|---|---|
| Alenon Continue — intro incomplete | 660475d30f99aec50fc82930d03af72b4509827d | iOS/iPad ChatGPT in-app browser | PASS | Prologue starts from beginning and reaches playable Alenon; page-exit audio stops | Product owner explicit confirmation in ChatGPT | Audio stop observed with about 2 seconds of host WebView close latency |
| Alenon Continue — intro complete | 660475d30f99aec50fc82930d03af72b4509827d | iOS/iPad ChatGPT in-app browser | PASS | No prologue replay; Shion renders/moves; audio normal | Product owner explicit confirmation in ChatGPT | Exact candidate build |
| Alenon Continue — PAD return | 660475d30f99aec50fc82930d03af72b4509827d | iOS/iPad ChatGPT in-app browser | PASS | Safe PAD-return spawn; movement; no replay, abnormal warp, or PAD retrigger | Product owner explicit confirmation in ChatGPT | Exact candidate build |
| Alenon Continue — PAD return / Shiopon waiting | 660475d30f99aec50fc82930d03af72b4509827d | iOS/iPad ChatGPT in-app browser | PASS | Shiopon absent locally; movement; completed events do not replay; PAD/audio normal | Product owner explicit confirmation in ChatGPT | Exact candidate build |
| Landing Continue — L3 / Shiopon waiting roundtrip | 96edc22bcc4d1f1ae7a988a8726217dfccecd7fa | iOS ChatGPT in-app browser | PASS | Waiting Shiopon is preserved; Landing → Alenon → Landing automatic greeting rejoins Shiopon; Garden roundtrip preserves joined state; Garden return places Shiopon naturally beside Shion; Shiopon meeting does not replay; no companion-location-mismatch | Product owner explicit confirmation in ChatGPT | Exact runtime SHA; player-relative placement verified after prior placement-only device issue |
| Landing Continue — L2 / Devil Memory complete | 96edc22bcc4d1f1ae7a988a8726217dfccecd7fa | iOS ChatGPT in-app browser | PASS | Devil Memory remains suppressed from the completed checkpoint and does not replay during Landing verification | Product owner explicit confirmation in ChatGPT | Exact runtime SHA |
| Landing Continue — L1 / Devil Memory incomplete | 96edc22bcc4d1f1ae7a988a8726217dfccecd7fa | iOS ChatGPT in-app browser | PASS | Landing restores safely from the incomplete Devil Memory checkpoint; Devil Memory remains eligible as intended and the checkpoint behavior showed no device issue | Product owner explicit confirmation in ChatGPT | Exact runtime SHA |
| Garden Continue — G1 / before Shiopon meeting | 96edc22bcc4d1f1ae7a988a8726217dfccecd7fa | iOS ChatGPT in-app browser | PASS | Garden restores before Shiopon meeting; Shiopon meeting remains eligible; Lumiere does not start early; post-meeting follow begins as intended | Product owner explicit confirmation in ChatGPT | Direct Garden Continue is isolated; Garden → Landing exit is intentionally inactive for this checkpoint test |
| Garden Continue — G2 / after Shiopon meeting | 96edc22bcc4d1f1ae7a988a8726217dfccecd7fa | iOS ChatGPT in-app browser | PASS | Shiopon meeting remains suppressed; Shiopon is already joined/following; Lumiere event remains eligible | Product owner explicit confirmation in ChatGPT | Exact runtime SHA; direct Garden Continue checkpoint |
| Garden Continue — G3 / after Lumiere gate | 96edc22bcc4d1f1ae7a988a8726217dfccecd7fa | iOS ChatGPT in-app browser | PASS | Shiopon meeting remains suppressed; Lumiere event remains suppressed; Shiopon restores already joined/following | Product owner explicit confirmation in ChatGPT | Exact runtime SHA; direct Garden Continue checkpoint |

### Integration verification records
| Route / integration | Commit SHA | Device | Result | Verified route behavior | Human confirmation | Notes |
|---|---|---|---|---|---|---|
| Title → Alenon → PAD → Landing → Garden → Landing → Alenon return | 96edc22bcc4d1f1ae7a988a8726217dfccecd7fa | iOS ChatGPT in-app browser | PASS | Ordinary route completes end-to-end with no Loading stall, unintended event replay, missing/unnatural Shiopon follow, Garden return failure, PAD return failure, or companion-location-mismatch | Product owner explicit confirmation in ChatGPT | Exact verified runtime SHA for Phase 2A-5c |
| Title → Alenon → PAD → Landing → Alenon return | 660475d30f99aec50fc82930d03af72b4509827d | iOS/iPad ChatGPT in-app browser | PASS | Ordinary route completes through Alenon return without abnormal replay, placement, movement, screen, or audio behavior | Product owner explicit confirmation in ChatGPT | Exact candidate build |\n| Title → Alenon → PAD → Landing → Alenon return | e4ea07d48ada103db367f74c6f726de086d46455 | iOS/iPad ChatGPT in-app browser | PASS | Ordinary route completes through Alenon return without abnormal replay, placement, movement, screen, or audio behavior | Product owner explicit confirmation in ChatGPT | Exact post-lineage-sync runtime; staged background/map reveal observed and explicitly deferred as a separate loading-presentation issue |

## Legacy baseline
Existing production gameplay contracts VGC-002 through VGC-007 remain governed by `docs/VERIFIED_GAMEPLAY_CONTRACTS.md`. Historical exact device SHAs were not recorded, so this registry does not invent them.

## Phase 2A-6A human device evidence — 2026-10-03

Exact runtime: `2b2302d78c065ca61b680a3990854187ce4f261a`. Source: product owner messages and screenshots in this conversation, 11:32–11:49 JST. iPhone Safari is visible in the Production screenshots; exact OS version and separate iPad coverage are not established. No previous Device PASS is transferred.

| Check | Result | Explicit evidence / limits |
|---|---|---|
| Title with existing unsupported-map save | PASS | Screenshot IMG_7299: preparing message; controller identifies a valid Landing/Garden save as unsupported by this Alenon-only release. |
| Isolated intro incomplete | PARTIAL | Owner observed beginning-of-prologue start. Completion of this session-only fixture was not explicitly confirmed. Production prologue completion below is separate. |
| Isolated intro complete | PASS (no replay) | Owner: opening dialogue absent. Movement was not independently confirmed in this specific reply. |
| Isolated PAD return | PASS | Owner confirmed requested safe return spawn, no opening replay and movement checklist without issue. |
| Isolated PAD return / companion waiting | PASS | Owner confirmed requested return spawn, no opening replay, movement and Shiopon absent in Alenon checklist without issue. |
| Production Title / save / Public Continue | PASS | Private Safari test: IMG_7300 no save; completed authored prologue; IMG_7301 saved checkpoint available; IMG_7302 Public receiver ready. Subsequent owner confirmation covered no replay, movement and PAD roundtrip. Reopening Title is verified; explicit browser refresh at the restored checkpoint is not separately confirmed. |
| Public Continue → Landing → Alenon | PASS | Owner confirmed roundtrip without load stall and movement after return. |
| Garden meeting → Landing waiting → Alenon → Landing greeting/rejoin and audio | PASS (tested route behaviors) | Owner confirmed requested waiting/rejoin and audio checklist, with separately reported pre-existing transient Shiopon rendering defect below. Does not claim flawless companion visuals. |

### Deferred existing defect — LANDING-SHIOPON-TRANSIENT-VISIBILITY

Owner reports Shiopon briefly disappears while walking in Landing; Shion remains visible. More frequent on initial traversal, sometimes recurs. Owner explicitly dates the symptom to the original Landing companion-follow implementation, before this Continue change. Cause and baseline reproduction remain unverified; do not assert an identified root cause or erase previous records. Movement, dialogue and waiting/rejoin were reported functional. Owner agreed to defer this separate rendering fix; no runtime, collision, story, audio or follower changes are included in this evidence update.

### Remaining verification / release status

Overall DEVICE_RESULT remains PENDING. Confirm isolated incomplete fixture reaches playable completion, explicit refresh/re-entry behavior at the Alenon saved checkpoint, applicable iPad viewport coverage and Public failure/manual Title recovery. Automated negative-path coverage is already PASS and is not human Device evidence. No blanket PASS, main merge authorization or production enablement is added.

### Additional explicit human confirmation — 2026-10-03 11:58 JST

Exact runtime remains `2b2302d78c065ca61b680a3990854187ce4f261a`; no runtime change.

| Check | Device / browser | Result | Human evidence |
|---|---|---|---|
| Isolated Public intro incomplete: authored completion, movement, same-tab reload and no opening replay | iPhone / browser not explicitly identified for this fixture (owner corrected device at 11:59 JST) | PASS | Owner explicitly states steps 1–3 completed without issue. Screenshot confirms registered public-continue-alenon-intro-incomplete ready banner and expected initial TOUCH TO BEGIN overlay. This completes the earlier PARTIAL fixture evidence; session-only persistence does not establish Production refresh. |

Owner explicitly corrected the tested device to iPhone at 11:59 JST; IMG_0631 must not be used to infer an iPad test. Separate iPad coverage remains unconfirmed. Earlier Production screenshots establish iPhone Safari coverage. Production restored-checkpoint refresh, Public failure/manual Title recovery, iPad Title UI and intro-complete movement are not inferred from this additional confirmation. Overall DEVICE_RESULT remains PENDING.

### Additional explicit human confirmation — 2026-10-03 12:03 JST

Exact runtime: `2b2302d78c065ca61b680a3990854187ce4f261a`.

| Check | Device | Result | Explicit confirmation / limits |
|---|---|---|---|
| Public invalid entry error / retry / manual Title return | iPhone | PASS | Owner confirmed the supplied `alenon.html?entry=invalid` checklist without issue: Japanese invalid-link explanation; retry does not fall back to normal gameplay; manual Title return works. This confirms this entry-validation failure path only, not human reproduction of every asset/storage failure. |

Public manual error/Title recovery is now confirmed for invalid-entry rejection. Overall DEVICE_RESULT remains PENDING for remaining applicable iPad display/input coverage and Production restored-checkpoint refresh. No runtime change or main merge.

## Phase 2A-6A success-status fix — exact-runtime human verification 2026-10-03 12:26 JST

Runtime SHA: `01afd254e815f01ab9dd2779e072311e2ad6e838`. Owner explicitly confirmed both exact-build checks without issue ("1、2問題なかったよ"). The checklist specified the previous iPad Safari test context; OS version and viewport dimensions were not provided.

| Check | Commit SHA | Device | Result | Human-confirmed observable behavior |
|---|---|---|---|---|
| Production Title Continue success / refresh | 01afd254e815f01ab9dd2779e072311e2ad6e838 | iPad Safari (specified test context) | PASS | From Title Continue, the whole resume status panel and Title link disappear after success; subsequent refresh does not replay the opening dialogue and movement remains available. |
| Public invalid-entry error / manual Title recovery | 01afd254e815f01ab9dd2779e072311e2ad6e838 | iPad Safari (specified test context) | PASS | `entry=invalid` retains its error explanation; manual Title return works. |

### Proportional gate boundary

The success-status fix changes only the status panel visibility in Alenon (7 runtime additions / 1 deletion), plus additive tests and contract text. Independent review confirmed no change to Progress, Journey projection, readiness admission, audio, touch/movement handlers, collision, route, spawn, story or companion behavior. Automated targeted 27/27 and full 293/293 tests passed; the published tree exactly matched reviewed local content.

The selected visual/Continue refresh/error-return smoke checklist is explicitly PASS on this new exact runtime. Prior broader route/fixture evidence for `2b2302d78c065ca61b680a3990854187ce4f261a` remains historical and is NOT relabelled as a new-SHA route PASS; no new full-game retest or flawless companion-visual claim is manufactured. Independent evidence review returned PASS. Overall PR Device Gate is PASS for the reviewed proportional scope and selected checklist. CI and main merge authorization remain separate.

Deferred LANDING-SHIOPON-TRANSIENT-VISIBILITY remains an open existing defect. No rendering-cause claim or follower repair is included.


## Phase 2A-6C Garden Public Continue — exact-runtime human verification 2026-10-03

Runtime SHA: `2c9189158360d7bffa99b845899607647db230cc`.

| Check | Commit SHA | Device | Result | Human-confirmed observable behavior |
|---|---|---|---|---|
| Public Continue → Star Gate Garden → south exit → PAD Landing | 2c9189158360d7bffa99b845899607647db230cc | Device not restated in this confirmation | PASS | Product owner explicitly confirmed “問題なかった” after testing the exact fixed build. Garden resumed from Continue and the south-edge return successfully transitioned to the PAD landing map. |

### Scope boundary

This PASS covers the reported blocking defect repaired in Phase 2A-6C: a Garden Public Continue session can use the physically reachable south exit and return to Landing. It does not manufacture broader device coverage, OS/browser details, or unrelated route behavior not explicitly confirmed in this check. The runtime fix derives the exit boundary from collision geometry; later commits above the runtime SHA are tests/evidence only.


## Phase 2A-6D Alenon roundtrip / Shiopon history fix — exact-runtime human verification 2026-10-03

Runtime SHA: `579974955e418cccfbcec5dbb38dbcaf2ea95824`.

| Check | Commit SHA | Device | Result | Human-confirmed observable behavior |
|---|---|---|---|---|
| Shiopon complete → Landing → Alenon → reload → Continue | 579974955e418cccfbcec5dbb38dbcaf2ea95824 | Device not restated in this confirmation | PASS | Product owner explicitly confirmed the reported reproduction path is fixed: after reaching Alenon, reload → Title → Continue resumes from Alenon rather than the Landing waiting-Shiopon return state. |
| Alenon roundtrip → Landing → Garden after Shiopon completion | 579974955e418cccfbcec5dbb38dbcaf2ea95824 | Device not restated in this confirmation | PASS | Product owner explicitly confirmed the Shiopon meeting does not replay after the roundtrip. Durable Progress completion history remains authoritative on Garden re-entry. |

### Scope boundary

This PASS covers the exact reported regression and the supplied reproduction path. It does not infer unrelated route, OS/browser, or viewport coverage. Commits above the runtime SHA are tests/evidence only.


## Title menu visual / first-visit preview — exact-runtime human verification 2026-10-03

Runtime SHA: `8e831832fd5e3e9d6a6534e70d0ce0074148162d`.

| Check | Commit SHA | Device | Result | Human-confirmed observable behavior |
|---|---|---|---|---|
| Saved-game Title menu | 8e831832fd5e3e9d6a6534e70d0ce0074148162d | Device not restated in final confirmation | PASS | Product owner confirmed the locked Continue / New Game layout and interaction were without issue. Continue uses the approved blue-silver three-beat heartbeat; New Game confirmation cancel no longer leaves the persistent white focus pill. |
| First-visit Title preview | 8e831832fd5e3e9d6a6534e70d0ce0074148162d | Device not restated in final confirmation | PASS | Product owner confirmed the isolated first-visit view remains on “物語をはじめる / BEGIN” and the antique-gold frame heartbeat is acceptable. The preview is visual-only and does not establish save mutation behavior. |

### Scope boundary

This PASS is limited to the title-menu visual and interaction changes explicitly checked on the exact runtime above. It does not infer unrelated gameplay, route, OS/browser, or viewport coverage. Main merge authorization and CI remain separate.

Evidence note: PR #98 metadata was synchronized after recording this exact-runtime PASS; this note is evidence-only and does not modify runtime content.


## Production Continue prologue-entry regression — exact-runtime human verification 2026-10-03

Runtime SHA: `124f3ac8003fe4384311d37850f3418086dc456a`.

| Check | Commit SHA | Device | Result | Human-confirmed observable behavior |
|---|---|---|---|---|
| Public Continue incomplete Alenon prologue | 124f3ac8003fe4384311d37850f3418086dc456a | Device not restated in confirmation | PASS | Public Continue no longer exposes the developer/manual `TOUCH TO BEGIN` gate; the incomplete Alenon story enters the authored flow automatically. |
| Completed Alenon / PAD resume checkpoints | 124f3ac8003fe4384311d37850f3418086dc456a | Device not restated in confirmation | PASS | Owner confirmed completed-prologue and PAD-return recovery checks without issue; completed story did not replay. |
| Landing arrival / Devil Memory completed recovery | 124f3ac8003fe4384311d37850f3418086dc456a | Device not restated in confirmation | PASS | Owner confirmed both Landing recovery cases without issue; completed Devil Memory remains completed. |
| waiting_at_landing full PAD roundtrip | 124f3ac8003fe4384311d37850f3418086dc456a | Device not restated in confirmation | PASS | Starting with Shiopon waiting at Landing, owner completed PAD → Alenon → PAD return; after disembark the authored return greeting started, completed, Shiopon rejoined, and Garden progression was available. |

### Scope boundary

This PASS covers the exact production-Continue regression and the locked historical recovery contracts explicitly exercised above. The direct `landing-resume-waiting` fixture intentionally restores the waiting state only; the greeting belongs to the authored Alenon PAD roundtrip return. Regression tests added after the runtime SHA are evidence/test-only and do not change runtime behavior. No broader device, OS/browser, viewport, or unrelated gameplay coverage is inferred.


PR #99 gate refresh note — 2026-10-03: metadata now records the exact-runtime device result as PASS. This is evidence-only; runtime content is unchanged.


## PR #130 — Lumiere four-direction hover, exact-runtime product owner verification (2026-10-10)

| Scope | Commit SHA | Device | Result | Human-confirmed observable behavior | Human confirmation | Notes |
|---|---|---|---|---|---|---|
| Star Gate Garden G3 — after Lumiere, four-direction art and restrained floating / hair / hem, editor-free visual inspection | 9e8a85dff39e33e0eb802369228fcab4d512e035 | iPhone testing context; specific OS/browser and model not restated with final reply | PASS | The owner used the immutable exact-runtime preview after the prior direct index link failed, then explicitly said the new version had no problem and requested a merge. This confirms acceptance of that viewed candidate, including the subtle aesthetic and absence of a disruptive verification/editor panel, without specifying every individual angle or navigation operation. | Product owner in ChatGPT: 「問題ないのでmainにマージして」 in direct response to the exact-runtime pinned preview link provided immediately beforehand | Verified preview `docs/lumiere-hover-evidence/lumiere-release-9e8a85d.html?dev=garden-resume-after-lumiere`, pinned to the exact runtime SHA above by 39 source digests and 31 executable inline scripts. Other legacy map/editor scripts are unchanged from main and query-guarded; no full-game/route/low-power/Safari-FPS PASS is inferred. Follow-up commits to branch are registry/docs/tests only. |

### Verification boundary

This human PASS is **limited** to the tested exact-runtime Lumiere visual candidate and the displayed playable G3 scene. It does not certify unrelated Title/Alenon/PAD routes, event replay, saving, iOS/browser version, all four directional cycles, frame rate, or a full regression playthrough. Automated CI and scope audit are separate, mandatory for merge. It does not alter any previously recorded device PASS or authorize changes outside Lumiere visuals.


## PR #141 — Lumiere latest Asset Studio four-direction reupload, product-owner device acceptance (2026-10-10)

| Scope | Commit SHA | Device | Result | Human-confirmed observable behavior | Human confirmation | Notes |
|---|---|---|---|---|---|---|
| Star Gate Garden G3 — latest four-direction replacement sprite and existing hover, standalone editor-free visual preview | 37247552f7885650dfa937a8d2228a7dc0053ad2 | iPhone testing context; device/browser/version not independently restated in this confirmation | PASS | After reporting that the initial direct index URL could not be viewed, the owner was provided the replacement four-direction dedicated preview and responded that it had no problem, instructing the assistant to merge the illustration; then explicitly requested PR #141 to be merged. This confirms acceptance of the displayed candidate only. | Product owner in ChatGPT: 「問題ないのでイラストをマージして」 followed by 「#141をマージして」 after the fixed standalone-preview URL | Exact preview: `docs/lumiere-sprite-replacement-20261010/lumiere-official-3724755.html?dev=garden-resume-after-lumiere`, with embedded `source_sha` equal to this runtime SHA and 40 hashed text sources; latest sprites and manifest from Asset Studio #136/#137/#138/#140. The user did not separately enumerate every angle, cycle, refresh, interaction, browser detail, or route check. |

### Verification boundary

This is a limited product-owner visual acceptance of the exact Lumiere candidate reached through the corrected standalone preview, **not** full device certification of every directional animation frame or the whole game. No new validation of save, audio, Title/Alenon/PAD, mobile frame rate or unrelated events is inferred. The game runtime files (four images and manifest) are unchanged after the recorded runtime SHA; later commits are documentation, tests and temporary tooling/preview files only. Existing historical device records remain unchanged. CI, lineage/scope audit and GitHub merge protections remain mandatory.


## PR #142 — Audio fade timestamp/volume bounds, explicit owner acceptance (2026-10-10)

| Scope | Commit SHA | Device | Result | Human-confirmed observable behavior | Human confirmation | Notes |
|---|---|---|---|---|---|---|
| Standalone candidate BGM smoke: music start; interaction start/end; audio OFF/ON; return from background; repeated controls | 0884d760acb50545818f94c7195dcfe5f32f122d | iPhone test context; device/browser version not independently restated in final reply | PASS | Owner reported all five requested sound-smoke checks passed after receiving the immutable standalone candidate audio test page. Acceptance is for the observed operation and listening checklist, not an instrumentation trace, decibel measurement, or full in-game route | Product owner explicitly replied in ChatGPT: 「問題ない全て合格」 in direct response to PR #142 candidate audio verification checklist | Exact page `docs/audio-fade-20261010/iphone-audio-check.html` from preview SHA `bf735b5c76d0e782b706ef100c8a663e57d9fb65`; it loads `audio.js` and original BGM from exact runtime SHA `0884d760acb50545818f94c7195dcfe5f32f122d`. URL/readability verification run `38050517238` returned page+JS HTTP 200 and MP3 partial content HTTP 206 |

### Scope boundary for PR #142

This is **device acceptance of the standalone BGM fade smoke only**. It does not imply successful full game progression, game dialogue integration, Safari console monitoring, underlying iOS media volume implementation correctness, or other tracks/stages. The test page reports user actions but does not expose an audio-error event recorder. The pre-fix strict volume exception was reproduced and prevented in automated tests, which separately verified valid [0,1] volume writes, cancellation, and visibility handling. Later branch changes following the runtime SHA consist exclusively of tests, fixtures, documentation, and test-only workflow clean-up; no runtime source modifications. All historic device evidence remains unchanged.

## PR #114 Star Gate Stage3 — limited human evidence (2026-10-12)

This section records only what the product owner explicitly observed on a fixed commit. It is **not an overall PR Device PASS**, a normal production route confirmation, or an independently measured audio/BFCache/Save test.

| Event / checkpoint | Commit SHA | Device | Result | Locked observable behavior | Human confirmation | Notes |
|---|---|---|---|---|---|---|
| PR #114 dev checkpoint `?dev=star-gate-full` — startup and complete Star Gate event playthrough after Lumiere CORS repair | 948fed1dbd214af86c2aeadfcdee811dd701217b | iPhone; browser version/OS version not captured | PASS (observed scope only) | Fixed-SHA RawGitHack link loads without previous Canvas `The operation is insecure.` failure; diagnostic screenshot shows `ERROR: none`; product owner then played the same runtime with `returnDebug=1` omitted and reported completing the event without problems | Product owner in ChatGPT on 2026-10-12: "最後まで問題無かったよ" after following same-SHA non-debug link | Direct Stage3 dev fixture begins after Lumiere meeting. Does not verify full initial meeting route; no detailed explicit report for both Aftermath dialogue orders, precise audio cues, Safari background/BFCache, regular Title/Save/Continue, iPad, or separate standard integrated route. Post-tested commit `2ed8492990d264c5e539c1cde46ce151fb054c9e` changes only the new test fixture, not runtime. Overall Device Gate remains PENDING until remaining required checks are human-verified. |

### Additional owner-confirmed Stage3 observations — 2026-10-12

Exact user-played runtime: `948fed1dbd214af86c2aeadfcdee811dd701217b` (RawGitHack `index.html?dev=star-gate-full`, no diagnostics). The owner explicitly supplied the following additional answers in ChatGPT for that exact runtime. These observations apply to the played event flow only. No new runtime code exists after that SHA; later commits affected tests/documentation.

| Check | Device | Result | Human confirmation | Scope limitation |
|---|---|---|---|---|
| BGM transitions, silence during blackout, BGM restoration after return | iPhone (browser version not recorded) | PASS | Owner's explicit response: `音響と暗転=pass` | No separate BFCache/pagehide/pageshow stress or exact fade timing measurement |
| Conversation after return and Lumiere exit | iPhone (browser version not recorded) | PASS | Owner's explicit response: `会話とリュミエール退場=pass` | Does not establish both alternate conversation orders independently tested |
| Player controls restored and Shiopon follow after event | iPhone (browser version not recorded) | PASS | Owner's explicit response: `操作復帰としおぽん追従=pass` | Does not verify Title/Save/Continue or ordinary route beyond dev fixture |

**Release boundary:** these are three explicit human-observed PASS results and may be cited as such. They do **not** certify the full initial Lumiere-meeting route, both alternative dialogue orders, normal Title/Save/Continue, Safari BFCache/retry edge cases, separate iPad coverage, or a production release. Project-wide `DEVICE_RESULT` remains PENDING until the required remaining gate scope is approved and covered. CI/automated checks are separate.

### Both Aftermath dialogue orders — owner confirmation 2026-10-12

The product owner explicitly confirmed in ChatGPT, in response to a question specifying both orders, `両方確認済みで問題ない`. This refers to the already verified iPhone Star Gate event runtime `948fed1dbd214af86c2aeadfcdee811dd701217b`, accessed as `?dev=star-gate-full` at a fixed RawGitHack SHA.

| Check | Device | Result | Explicit evidence / limits |
|---|---|---|---|
| Aftermath: talk Shiopon then Lumiere | iPhone (previous test context) | PASS | Owner explicitly confirms both orders completed without issue; separate screenshot/log not provided |
| Aftermath: talk Lumiere then Shiopon | iPhone (previous test context) | PASS | Owner explicitly confirms both orders completed without issue; separate screenshot/log not provided |

This closes the **dialogue-order** checkpoint only. Normal non-dev initial meeting route, browser visibility/BFCache transitions, Title/Save/Continue, and any other independent release requirements remain unverified. No overall DEVICE_RESULT PASS or production authorization is inferred.

### PR #114 iPhone background-return regression — 2026-10-12

User-reported exact test context: fixed RawGitHack PR #114 development fixture `?dev=star-gate-full`, with runtime `948fed1dbd214af86c2aeadfcdee811dd701217b` (later commits contain only test/doc changes). The owner reported: `イベント中にホームに戻ると一度最初からになるよ。星門を調べるに戻る ただし星門を調べるの選択肢はでない`.

| Check | Device | Result | Human-observed behavior | Scope/uncertainty |
|---|---|---|---|---|
| Active Stage3 → iPhone Home → return to browser → recover gate interaction | iPhone, browser/OS version not restated | **FAIL** | Scene appears back at the gate investigation starting point, but the "星門を調べる" choice does not appear; player may be unable to restart the event | Exact lifecycle sequence (BFCache restore vs page reload vs in-game interruption) not yet captured; normal non-dev route not established |

Source inspection: `star-gate-interaction.js` subscribes to `tarot-breaker:stage3-session-ended` and unconditionally sets `completed=true; armed=false; hidePrompt()`. For dev harness `progressReady()` returns `!completed`, meaning interruption also consumes the only attempt until reload. This is a **plausible lockout mechanism**, not proof of the precise Safari trigger. `stage3-dev-bootstrap.js` uses only in-memory journey/fixture state and is not an ordinary production Save/Continue test.

**Gate status:** STOP for lifecycle recovery; earlier exact-SHA PASS records for played uninterrupted event/individual audio/dialogue remain historical and valid for those observations only. Do not declare overall Device PASS or release main. Correct source/trigger through a separate reviewed candidate, then obtain new exact-runtime human test evidence.

## PR #150 iPhone Home-return retry — owner confirmation (2026-10-12)

Exact fixed candidate runtime: `5b89db82209c1e1a1a14bc628c68982883d1adae`, `index.html?dev=star-gate-full` (RawGitHack). On this presented fixed link, the product owner explicitly reported: `「星門を調べる」が表示される 再度プレイして最後までイベントをプレイ出来る`.

| Check | Device | Result | Human-observed scope | Limits |
|---|---|---|---|---|
| Stage3 interrupted by iPhone Home/background → return → reapproach → inspect choice appears → fresh attempt completes entire event | iPhone (Safari test context, browser/OS build not independently logged) | **PASS** | Previously missing `星門を調べる` is now displayed and the player successfully replays Stage3 through its ending | No claim about BFCache/page reload mechanism, repeated multi-phase interruption stress, rejected autoplay, injected failed recovery, normal non-dev initial meeting route, or independent Astra audit |

Earlier FAIL on prior runtime remains historical and must not be erased. This new exact-SHA report is scoped PASS for Home-return recovery and successful replay. The overall PR #114 Device Gate and main merge remain separately gated; do not generalize into blanket release PASS.

## PR #150 audit-STOP repair — exact-runtime owner acceptance (2026-10-13)

Runtime: `88c61140763f24aac41eceb8ab1e9d5bb2ddb531`, fixed RawGitHack `index.html?dev=star-gate-full` supplied in the immediately preceding reply. The owner replied: `実機確認した。何も問題なかった。次に進んでほしい`.

| Scope | Runtime SHA | Device | Result | Human-confirmed scope and boundary |
|---|---|---|---|---|
| PR150 repaired Stage3 Home return, reapproach, explicit retry and completion, as requested in the supplied fixed-link smoke | 88c61140763f24aac41eceb8ab1e9d5bb2ddb531 | iPhone testing context; browser/OS/model not independently restated | PASS | Owner accepted the tested candidate with no observed problem after receiving the fixed-SHA link and Home-return → reapproach → retry → finish instructions. No individual multi-phase timing trace, injected image/decode failure, rejected autoplay, BFCache/reload mechanism, normal non-dev Lumiere-meeting route, or full-game certification is inferred. |

This closes the **isolated PR150 device repair gate** and permits the next requested technical integration into PR114. The broader PR114 release/integration device gate, production enablement and main merge are separate. Only evidence/documentation may be added above this runtime without invalidating its executable-code equivalence. Existing historical FAIL/PASS entries remain intact.


## PR #151 Lumiere -> Star Gate local handoff — owner acceptance (2026-10-13)

| Scope | Runtime SHA | Device | Result | Human confirmation |
|---|---|---|---|---|
| Isolated dev=star-gate-from-lumiere: actual initial Lumiere meeting -> gate -> entire event; active Stage3 -> Home -> same page -> leave/reapproach -> explicit retry -> finish without replaying initial meeting | 90fc05ea00c92406366e1d18b3ea34ae02282d29 | iPhone test context; model/browser/OS version not independently captured | PASS | Owner first stated 「初回会話→星門→完走は問題ない」 and then explicitly confirmed 「1−4は問題ない。」 in response to the Home/same-page/reapproach/retry/finish checklist (20:55 JST). |

The prior reload observation was ambiguous and is not evidence of durable Save, BFCache mechanism, or cross-reload story retention. This PASS closes the specified local handoff and Home-retry Device Gate for PR151 only. No full Title-to-Garden non-dev route, injected failure, all-phase interruption stress, production activation, main merge or release authorization is inferred. Earlier historical records remain intact. Evidence-only follow-up commits do not change tested runtime.

## PR #152 regular Garden Star Gate integration — owner-confirmed iPhone observations (2026-10-13)

Exact tested candidate: `f3b861098fa573f5b02ae60b3b02af8f0769fa3e`; RawGitHack normal root `index.html` without any `?dev=` parameter. The owner responded in ChatGPT **「1ー4問題なくプレイできたよ」** to the four-item checklist supplied immediately beforehand. Prior dev-only tests and the earlier failed normal inner-light candidate are separate historical evidence. Source: direct human observation, not CI or an AI-run device.

| Route / check | Runtime SHA | Device | Result | Explicitly confirmed | Unverified boundary |
|---|---|---|---|---|---|
| PR #152 normal Garden Star Gate (the four prescribed checks) | f3b861098fa573f5b02ae60b3b02af8f0769fa3e | iPhone Safari test context; exact model, OS/browser versions not independently logged | **PASS (specified four checks)** | (1) Normal-route inner light fits the gate after the 230.86px two-pass overwrite correction; (2) event plays from the Lumiere conversation through completion; (3) after completion, Continue does not replay the event and the corrupted gate remains; (4) movement, Shiopon following and audio have no observed issues | Does not independently verify Garden↔Landing↔Garden roundtrip after completion, unfinished-event reload/Continue and same-page Home interruption in the **new public route**, both Aftermath talk orders on this SHA, repeated BFCache/background stress, every audio cue/time measurement, iPad, main/public deployment, or injected failure scenarios |

The two-pass inner-light correction was tested on this exact SHA, and GitHub Actions Validate #1762 returned 506/506 PASS. This CI observation is distinct from the four human device observations above. The owner approved **only this scope**; preserve other required release/integration gates as pending. The event candidate is still not main-merged or published.

## PR #114 integrated public Star Gate — additional owner-confirmed iPhone checks (2026-10-14)

Exact tested candidate: `f4909bc17a2568101e277c2a8fb08b692c7d71f8`, regular root `index.html` (no `?dev`). This is the PR #152→#114 integration merge itself. The product owner was given the fixed-SHA link with three explicit final integration checks and responded **「1−3問題ない 次に進んで」**. This evidence is a direct user report, not an AI screenshot inspection or CI inference.

| Scenario on integrated normal route | Runtime SHA | Device | Result | Human-observed scope / limits |
|---|---|---|---|---|
| (1) After completed event, Garden → Landing → Garden | f4909bc17a2568101e277c2a8fb08b692c7d71f8 | iPhone Safari test context; exact model/OS not independently recorded | **PASS** | Return to Garden without incorrect restored gate/companion/departure state, or movement/BGM problem, per the exact checklist owner accepted. Does not verify other routes beyond this roundtrip |
| (2) Before full event completion, reload → Title → Continue → explicit re-investigation | f4909bc17a2568101e277c2a8fb08b692c7d71f8 | iPhone Safari test context | **PASS** | From the Lumiere-completed but Star Gate-not-yet-completed state, reloading/reopening and Continue permits safe gate investigation and retry. Does not establish precisely which Safari lifecycle pathway took place |
| (3) During normal-route Stage3, iPhone Home/background → same-page return → leave/reapproach → explicit retry → finish | f4909bc17a2568101e277c2a8fb08b692c7d71f8 | iPhone Safari test context | **PASS** | Safe control release and deliberate retry through completion, no observed lockout or unintentional auto-replay on the checklist. No independent BFCache/pagehide trace or repeated stress testing |

An earlier four-item **human-confirmed PASS** for `f3b861098fa573f5b02ae60b3b02af8f0769fa3e` covers normal aperture fit, Lumiere→Star Gate full event, completed Continue persistence, movement/Shiopon following/audio. The integrated commit `f4909bc17a2568101e277c2a8fb08b692c7d71f8` changes **only this registry** relative to that exact runtime: GitHub compare returned one changed documentation file and no production changes. The new three checks above were additionally human-confirmed on the integration commit itself.

**Device Gate for specified normal-route acceptance checklist: PASS on `f4909bc17a2568101e277c2a8fb08b692c7d71f8`.** This is not approval to merge PR #114 into main or to publish. Unmeasured Safari-specific lifecycle diagnostics, injected failure handling, older save migrations outside tested scope, iPad, and production-domain deployments remain outside the evidenced scope. Prior failures and historical checks are preserved.

## PR #153 Shiopon address correction — human iPhone confirmation (2026-10-14 JST)

| Check | Runtime commit SHA | Device | Result | Human confirmation and scope |
|---|---|---|---|---|
| In `shioponMeet`, Shiopon addresses present-day Shion as 「シオンさん」 (not 「シオンさま」); Lumiere's distinct 「シオン様」 remains unchanged | 8c2554ec45c6f71ccf2993ed55ce75220c2ba2bd | iPhone test context (exact iOS/browser build not independently recorded) | **PASS — owner confirmed** | Product owner opened the fixed RawGitHack `index.html?dev=garden-resume-before-shiopon` link at this exact SHA, after being asked to confirm the three Shiopon occurrences, and replied 「問題ないのでmainにマージして」. This is an explicit acceptance of the supplied limited test, not evidence of unrelated scenes or a full fresh Title-to-Garden run |

Only `dialogue.js`'s three Shiopon text literals changed in production code. Existing approved speaker lines, Lumiere's 「シオン様」, event order, audio, progression, and Save/Continue code remain untouched. The PR additionally updates the dialogue tests and adds the historical original `dialogue.js` as a separate immutable Lumiere preview fixture, so past preview digests remain authentic. CI and human-device results are independent. This entry authorizes PR #153's **specific dialogue-correction device gate**, not unrelated story, map, lifecycle or broader platform claims.

Release gate note: the first CI run on the evidence-registration commit read the previous pull-request body snapshot (PENDING / old runtime SHA), so it correctly rejected the stale Device Registry claim. The PR's authoritative standalone metadata has now been updated to `DEVICE_RUNTIME_SHA: 8c2554ec45c6f71ccf2993ed55ce75220c2ba2bd` and `DEVICE_RESULT: PASS`; the next CI run must verify the fresh metadata, exact evidence and unchanged game runtime. This documentation-only note makes no additional gameplay or device claim.

## Gate H — direct-runtime limited owner confirmation (recorded 2026-10-18 UTC)

| Event / checkpoint | Commit SHA | Device | Result | Locked observable behavior | Human confirmation | Notes |
|---|---|---|---|---|---|---|
| H direct delivery: official Continue to Garden | 5a3499a6343a30885e042353e8fa921a63adc5c7 | Physical device / Safari acceptance context; exact device model and OS/browser versions not specified in this confirmation | PASS — limited scenario only | Official Continue reaches Garden; Shion and Shiopon display; game is operable | Product owner explicitly confirms the exact H runtime and these observations in “Gate H証拠登録・Gate R最終準備” | Existing QA-B save retained; no re-seeding or initialization claimed. This is not an integrated-route, failure-path, or recovery PASS |
| H scoped integration: restored Garden to east B passage, Star Sand route already known | 5a3499a6343a30885e042353e8fa921a63adc5c7 | iPad Safari; model and OS/browser versions not specified | PASS — owner-approved IC-002 limited route | Normal movement crosses the authored B passage; no incorrect blockade, progress stall or abnormal transition | Product owner explicitly confirms the route on 2026-10-18 in “Gate R最終受入・実行指示” | H device acceptance for the agreed scope is complete. No repeat test required; no inference about untested failure paths or recovery |

The owner identifies the tested origin as `https://curly-space-happiness-69xx76qrr6wjc55r4-8766.app.github.dev` and confirms the H fixed-tree local HTTP comparison passed for 198 target files. The delivery result is owner-reported evidence, not a new agent-run measurement. Exact execution time and detailed device versions were not supplied; the date above is the evidence-registration date.

Scope excludes direct verification of all Safari-received bytes, cache behavior, storage/write/readback failures, New Game failures, additional H reload/roundtrip checks, and R recovery/return compatibility. Earlier QA-A and QA-B scoped observations remain attached to their original provenance and are not rewritten as H PASS records.

**H acceptance PASS for the owner-approved limited scope; overall PR #167 DEVICE_RESULT remains PENDING until the agreed R/return acceptance and final evidence consolidation. Gate R is pending; RELEASE HOLD remains in force.** The exact runtime SHA remains H even when documentation-only evidence commits are added above it. This record authorizes neither merge nor publication and does not discharge other applicable release conditions.


## PR #154 east passage B-line — normal-route owner checks (2026-10-15)

Candidate tested runtime: `587ed2e16b6e484993a54aca53a8eb4384188f39`. The developer supplied the immutable [normal-entry game URL](https://raw.githack.com/reverse-shion/tarot-breaker-game/587ed2e16b6e484993a54aca53a8eb4384188f39/index.html) with three numbered checks, and the product owner replied **「問題なかったよ」**. This was in an iPhone device verification conversation; the exact iOS version, browser engine and device model were not independently restated or instrumented. This is a human report about the supplied checklist, **not** an agent-run browser test or proof of unlisted actions.

| Explicitly requested check | Result from owner | Evidence limits |
|---|---|---|
| 1. Before the Star Gate event, the photographed east B passage is blocked and Shion's warning appears | **PASS — scoped owner report** | Confirms tested opening state and placement; does not independently establish every intermediate stage or repeated push/tap behavior |
| 2. After Future Shion and the complete Aftermath, the same east passage is open and traversable | **PASS — scoped owner report** | Confirms the complete normal-run before/after transition; no claim about failed completion, failed storage or mid-Aftermath reload |
| 3. After reload and Continue, the passage remains open | **PASS — scoped owner report** | Confirms the requested durable recovery outcome; not a separate evidence of Garden → Landing → Garden roundtrip |

Automated CI at the exact runtime `587ed2e16b6e484993a54aca53a8eb4384188f39`: [Validate #38742867459](https://github.com/reverse-shion/tarot-breaker-game/actions/runs/38742867459), **518/518 PASS, 0 failed, 0 skipped**. GitHub compare with the previously reviewed `861d92d23ed5f231bab06c19b2ddbfbb1c5b0f3e` returned **no changed files** after rolling back the unsuccessful checkpoint experiment. Any later docs-only commit does not change this tested executable runtime.

**Device gate status: scoped normal-route checks 1–3 PASS; overall PR #154 integration / release gate remains PENDING.** Unverified on this SHA: post-Lumiere/pre-decision lock separately, repeated joystick/tap close-and-resume, failure/interruption recovery, east passage after Garden ↔ Landing roundtrip, old-save migration on real iPhone, and an isolated segment checkpoint. The product owner did not explicitly grant main-merge/public-release approval in the response above. Preserve the reviewed B-line coordinates `(1398,740) → (1398,844)`, all historical record entries, and `DEVICE_RESULT: PENDING` in PR metadata until the applicable final gates are actually met.


## PR #154 east passage B-line — completed Garden ↔ Landing roundtrip (2026-10-15)

Owner supplied confirmation **「問題ないので次に進めて」** directly in reply to the single specified check **「イベント完了後に庭園 → 離着陸場 → 庭園と移動し、戻っても東側通路が開放されたままか」**. The most recently supplied game link was the immutable normal-route `587ed2e16b6e484993a54aca53a8eb4384188f39/index.html` used in this PR's iPhone testing context.

| Check | Fixed runtime SHA | Result | Evidence boundary |
|---|---|---|---|
| After completed Star Gate/Aftermath, Garden → Landing → Garden and B-line remains open after return | `587ed2e16b6e484993a54aca53a8eb4384188f39` | **PASS — human-reported single scenario** | Does not certify repeated joystick/tap contact, mid-event cancellation/reload, failed storage, old-save migration, general audio/visual gameplay regression or iPad |

This supplements, but does not replace, the already recorded normal-route 3-item human report (pre-event warning/closure; after-final-Aftermath opening; reload/Continue keeps passage open). **Combined evidence: four specifically asked normal-route checks confirmed by owner at one unchanged executable runtime**, plus 518/518 automated regression on that code. No inference of full Device Gate or author permission to merge main; historical preview-source/independent-checkpoint gap remains outside the observed tests. PR `DEVICE_RESULT: PENDING` and Draft status stay in place until the remaining specific release criteria and merge authorization are satisfied.


## Gate H/R — final owner-confirmed limited acceptance (2026-10-18)

Source: product owner's explicit final acceptance in this conversation. Same QA-B Safari environment, iPad Safari context; exact device model and OS/browser versions and individual operation times were not supplied. Origin: `https://curly-space-happiness-69xx76qrr6wjc55r4-8766.app.github.dev`. These are human observations, not agent-run device tests. The earlier pending entries above describe their historical state and remain unchanged.

| Route / checkpoint | Exact runtime SHA | Device result | Explicit human-observed scope |
|---|---|---|---|
| H official Continue and authored east B route | 5a3499a6343a30885e042353e8fa921a63adc5c7 | PASS — agreed limited acceptance | Official Continue reaches Garden; with Star Sand route known, normal movement crosses east passage B without incorrect blockade, progress stall or abnormal transition. Shion and Shiopon display normally and game is operable. Earlier H checks are consolidated, not rerun or transferred from QA-A/B. |
| R Continue, reload and ordinary-save roundtrip with existing QA-B save | 9c70f3b32e2e9c1d494e9e3d160939df6b5c60df | PASS — agreed limited recovery acceptance | Existing save -> official Continue -> Garden; Safari reload -> Continue restores; Garden <-> Landing roundtrip and normal saving succeed. No new seed, deletion, initialization or New Game is part of acceptance. |
| H return after R normal saving | 5a3499a6343a30885e042353e8fa921a63adc5c7 | PASS — agreed return compatibility | After ordinary saving on R, delivery returns to fixed H and official Continue reaches Garden; Shion and Shiopon display normally and game is operable. This closes the agreed H -> R -> H acceptance sequence. |

Delivery evidence: owner reports final `H_READY`, H local HTTP target comparison **198/198, mismatches 0**. Earlier fixed-H 198-target comparison remains separate delivery evidence. These measurements cover the enumerated local HTTP targets, not every Safari-received byte, browser cache, or a production Pages deployment. Exact server PID/root/time are retained in the owner's operational plan/logs; no unprovided values are invented here.

**PR #167 H and PR #169 R: DEVICE_RESULT PASS for the owner-approved limited acceptance scope.** Old-format saves without the new ID were not tested on the device in this final sequence; existing 507-case R Node regression evidence covers old/new save logic, not real-device persistence. Phase B 537-case Node evidence is separate from H's 536-case regression and from device evidence. No independent storage-byte readback, injected storage/readback/New Game failures, Private Browsing/ITP, all Safari response bytes/cache, or production Pages deployment PASS is claimed. These limitations were retained under the owner's approved acceptance scope; no device evidence is manufactured.

The owner approved the limited IC-002 applicability scope before execution. Unchanged historical Lumiere/Stage3/trigger observations and automated preservation evidence are reused only with their original provenance; their PASS is not relabeled as exact-H device testing. Historical QA-A/B records are preserved. Runtime code remains immutable; later documentation-only evidence commits do not change H/R.

R is a retained save-compatible recovery candidate, not the normal gameplay integration target. Device acceptance is complete for the stated existing-save/return scope; production recovery, cache/deployment verification and incident-specific deployment approval remain separate. **RELEASE HOLD: no main merge or production publication is authorized by this record.**

## PR #247 — Starroad Continue / Garden roundtrip, limited owner-confirmed Safari acceptance (2026-12-08 JST)

Exact verified runtime: `75b34acc2c96c17b9bf40b7e88bac0228622f2d3`. Source: product owner's explicit report in ChatGPT after the fixed-SHA B link and four-item Safari checklist: 「75b34acをSafariで実機確認。操作、庭園帰還、星砂への再入場、マップBGMの全4項目に問題なし。」 Device: real device / Safari; hardware model and OS/browser version not separately supplied.

| Route / checkpoint | Exact runtime SHA | Device result | Explicit human-observed scope |
|---|---|---|---|
| B: normal Continue, Starroad → Garden → Starroad | 75b34acc2c96c17b9bf40b7e88bac0228622f2d3 | PASS — limited four-item human acceptance | Normal operation, Garden return, Starroad re-entry, and map BGM all confirmed without issue on Safari. |
| B: post-ending Continue initial Caritas presentation | 75b34acc2c96c17b9bf40b7e88bac0228622f2d3 | PASS — limited human observation | Earlier report after this exact candidate link: 「残像は無かったよ」. No transient Caritas afterimage observed. Browser/device not independently specified for that report. |

These records confirm the stated device behavior only. No claim of exact-SHA Safari battle BGM audibility, victory music, full-game isolated/integrated device PASS, independent review, or production delivery PASS. Historical Chrome battle BGM and ending observations remain attached to the earlier tested candidate. Automated 701/701 regression and Chromium integration success are separate evidence; WebKit automation failures remain recorded and unresolved. The exact-SHA device evidence closes the reported Safari roundtrip/map-audio checks, not the entire Device Gate. PR remains Draft, overall device result pending, and main merge/publication prohibited pending remaining gates and explicit final approval. No production/runtime changes are included in this evidence-only commit.

### Additional explicit Safari audio acceptance — 2026-12-08 JST

| Route / checkpoint | Exact runtime SHA | Device result | Explicit human-observed scope |
|---|---|---|---|
| A: isolated Caritas encounter, battle start | 75b34acc2c96c17b9bf40b7e88bac0228622f2d3 | PASS — limited human audio observation | Product owner explicitly reported: 「75b34acの専用AをSafariで確認。戦闘BGMは正常に聞こえた。」 |

Safari real-device observation; hardware/OS version not separately supplied. This closes the requested isolated battle BGM audibility check. It does not establish exact-runtime ordinary-route B battle BGM audibility, victory/fade/return audio, or the cause of the earlier B silence. The previously recorded exact-runtime B Safari operation/Garden return/Starroad re-entry/map BGM and afterimage observations remain valid for their stated scope. Automated WebKit return failures and independent review remain unresolved; no overall Device Gate PASS, main merge or production publication is authorized. Runtime is unchanged.


## PR #247 — Starroad initial demo final isolated and integrated Device Gate (2026-12-10 JST)

Exact tested runtime: `6368bbcb8398ac363da71d8c4b60177b0f776af3`. Human product owner explicitly confirmed all 13 requested checks PASS in ChatGPT at 21:56 JST, using the fixed A/B preview URLs. Integrated B: Safari private tab, official New Game through the normal route. Device model, OS and Safari version not restated; A's device/browser not independently identified beyond the owner checklist context. Source: [owner report](https://github.com/reverse-shion/tarot-breaker-game/pull/247#issuecomment-7586755474), [owner clarification](https://github.com/reverse-shion/tarot-breaker-game/pull/247#issuecomment-7587157122). Exact HTML delivery was separately confirmed by [run 48520486001](https://github.com/reverse-shion/tarot-breaker-game/actions/runs/48520486001); delivery is not a device test.

| Check | Result | Explicit owner-observed scope |
|---|---|---|
| A isolated encounter | PASS | Battle BGM audible. |
| B ordinary entry | PASS | Safari private tab, start from beginning through official Title. |
| Garden east B passage to Starroad | PASS | Normal route traversable. |
| Starroad reload / Continue | PASS | Restored successfully. |
| Starroad return to Garden | PASS | Returned successfully. |
| Garden re-entry to Starroad | PASS | Re-entry and map BGM normal. |
| B ordinary battle | PASS | Battle BGM audible. |
| Special attack / rescue | PASS | Expected sequence normal. |
| Victory music | PASS | Audible. |
| Map BGM after victory | PASS | Restored. |
| Cave approach / ending | PASS | Ending sequence normal. |
| Title Continue after rescue/ending | PASS | Rescued state restored. |
| Initial frame / replay suppression | PASS | No Caritas flash, rebattle or blessing replay. |

Owner clarified the initially reported Lumiere concern: the save was after the completed Lumiere conversation but before the Star Gate investigation, with the normal pre-anomaly gate. Continue returned to the Garden entrance checkpoint; Lumiere was present and his completed conversation did not repeat. This is consistent with separate garden_lumiere_gate and garden_star_gate_anomaly completion facts. After a fresh full event and reload, Lumiere was absent as expected. The original suspected post-aftermath lingering NPC is withdrawn; whether the inspect prompt reappeared on that initial intermediate checkpoint was not separately verified. No runtime fix or new device retest claimed.

**DEVICE_RESULT: PASS for the 13 specified isolated/integration device checks on the exact runtime above.** No blanket coverage of all old saves, browser versions, interruption cases, or production deployment; no cause established for historical B silence or intermittent manifest pageerror. The residual manifest risk requires explicit owner acceptance before release, and independent final review and CI gates remain separate. Latest pre-evidence candidate be21e1f7bbb219cb8c2f5776816a32d3f2fbb90c has only docs/tests/workflows above the tested runtime. Historical device records retained without modification. No main merge, production publication, tag/deployment, or live AI communication authorized.
