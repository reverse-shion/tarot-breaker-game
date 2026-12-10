# Starroad historical diagnostic workflow retirement — 2026-12-10 JST

Status: owner-authorized preparation only; **P0 HOLD, no merge or publication**. Baseline main 790996ae4a03825433f489b6136e42d767570c1a; tested runtime 6368bbcb8398ac363da71d8c4b60177b0f776af3; pre-retirement head d47812b86ce17de3364c539cec1297e322bb77a9. Owner decision [PR comment](https://github.com/reverse-shion/tarot-breaker-game/pull/247#issuecomment-7587336304). Claude conditionally accepted removal after HEAD save verification, evidence preservation, required-check verification and retained recovery ref; not final independent PASS.

## Retained sources and evidence

- Archive branch `archive/starroad-diagnostic-workflows-20261210` pinned at d47812b86ce17de3364c539cec1297e322bb77a9; all four original workflows and their commit history remain retrievable. Do not delete this branch or historic Actions runs.
- Diagnostic PR #248 and recovery ref `recovery/starroad-progress-v1-candidate-20261209` retained; latter exact 21e7cae6abdb6384f8999bf811b72de43a999c79, test-only, never deploy.
- Removed from the release candidate only: `.github/workflows/starroad-navigation-trace.yml`, `.github/workflows/starroad-webkit-control.yml`, `.github/workflows/starroad-webkit-concurrent-control.yml`, `.github/workflows/starroad-webkit-environment-control.yml`. Control/concurrent/environment use historical checkout; navigation-trace's diagnostic job enforces old fixed tree. These are not current candidate regression tests.
- New `.github/workflows/starroad-progress-recovery.yml` retains original fixed recovery tests and adds actual PR HEAD 9-case check. [Run 48520310886](https://github.com/reverse-shion/tarot-breaker-game/actions/runs/48520310886): HEAD 9/9, fixed recovery 702/702, browser read-only 9/9. No other workflow or guard changed. No CI failure is relabeled as success.
- 27 original artifacts from runs 48265362295, 48400241155, 48171343576, 48449756789, 48469090152, 48427288273, 48427288281, 48427288364 downloaded, ZIP CRC and API SHA256 matched. Combined local archive TAROT_BREAKER_diagnostic_archive_20261210.zip, 38,049,319 bytes, SHA256 b1a8ce96a810ecb3930565bee2b0ba62bf34a2a0684b2d47e9e191336d98a4ab; contains individual originals and SHA256SUMS.txt. Delivered to owner. Not a complete export of all historical CI console logs or subsequent duplicate runs. Original Actions run history retained.
- Notion permanent attachments: original four in [development record](https://app.notion.com/p/432bbc921656815c9a0ccff27a4d3589), eight [environment/pagehide artifacts](https://app.notion.com/p/432bbc921656819c9d9ad4f60f3d6e4c), two of four [final manifest artifacts](https://app.notion.com/p/432bbc921656816b8c7edf653d5a69f0); two rate-limited, remaining archived locally. Full combined ZIP not uploaded to Notion; owner download/backup recommended.

## Required checks

Active ruleset 23875772 applies to default branch and requires only Event Safety / Main Merge Gate (strict, no bypass). Branch GET main reports legacy protection enabled:false, enforcement_level:off, contexts:[], checks:[]; protected:true from ruleset. Direct legacy administrator protection/status-check endpoints return 403, so full admin-only details not independently accessible. No rule changes. Required check remains mandatory; if unexpected protection blocks merge, STOP rather than bypass.

## Residual risk

Owner authorized preparation with unresolved intermittent manifest error. Four bounded macOS trials 4/4 passed, manifest 24/24 HTTP200, no pageerror; one collision request cancellation / console TypeError. No root cause or elimination claim. Owner exact runtime device 13/13 PASS, not all old saves or deployment. On actual incident stop further releases and follow forward-recovery plan; never deploy old main or pre-cache-fix fixture. Independent final reviewer must assess actual diff and CI; final explicit owner release approval still required.
