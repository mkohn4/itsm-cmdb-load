# CMDB sample data loader: runbook for an AI coding agent
Goal: load 12 sample CI CSVs (41 CIs) and 49 relationships into a Salesforce org with CMDB on. The import wizard has no API, so the scripts drive it with a headless browser. Do not try to bypass Lightning Web Security or session checks, and do not turn CMDB on yourself.

## Inputs to confirm with the user
- The `sf` org alias (ask; `sf org list`). If not logged in: `sf org login web --alias <alias>`.
- Never run this on the itsm-trial-base org. CMDB must stay off there.

## Preconditions (check, don't change)
1. `sf api request rest /services/data/v67.0/connect/tenantProvisioningStatus -o <alias>` shows `"status":"PROVISIONED"`.
2. `sf api request rest "/services/data/v67.0/tooling/query?q=SELECT+COUNT()+FROM+CnfgItemTypeDef" -o <alias>` shows a size over 100.
If either fails, stop and tell the user to finish the CMDB step on the One-click Setup page (provision + Salesforce Go Turn On).

## Run
```
cd cmdb-load && npm i playwright-core && npx playwright-core install chromium-headless-shell
export EXE=$(ls -d ~/Library/Caches/ms-playwright/chromium_headless_shell-*/*/chrome-headless-shell | tail -1)
export NODE_PATH=$PWD/node_modules
node load-cmdb.js <alias>            # ~12 min, run in background and wait; exit code 3 = at least one file failed
```
Imports are asynchronous. Wait until CMDB and Service Graph > Administration > CI Imports and Exports shows all 12 files `Completed` (Total = Successful). Re-run a single failed file with `node load-cmdb.js <alias> csv Application.csv`. Imports upsert by name, so re-runs do not duplicate.
Then: `node load-relationships.js <alias>` (about 2 min). It swaps CI names for generated Asset IDs. Confirm Import History shows `CI Relationships  49  49  0  Completed`.

## Expected result
41 CIs (Application "Mobile Banking App" and the Enterprise Service of the same name merge into one) and 49 relationships. A failed row's reason: Import History row > Show actions > Download logs.

## Gotchas
- Never print `sf org open --url-only` output (it contains a session token).
- Relationship CSV must use Asset IDs (AST...) not names; the script handles it.
- If the UI changed and a selector times out, screenshots help; fix the selector rather than working around it.
