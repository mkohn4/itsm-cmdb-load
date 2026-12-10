# CMDB sample data loader (browser-driven; no public API exists)
Loads the 12 sample CI CSVs and ~49 relationships into an org that already has CMDB turned on (CMDB Go page done, tenant provisioned). Proven on trial8 (2026-11-27): 12/12 imports, 41 CIs, 49/49 relationships.
Never run on itsm-trial-base without asking (CMDB stays off there).

    export EXE=~/Library/Caches/ms-playwright/chromium_headless_shell-*/chrome-headless-shell-mac-arm64/chrome-headless-shell
    node load-cmdb.js <alias>            # ~12 min; starts one import per csv/*.csv (async, 1-2 min each)
    # wait until Import History shows all Completed, then:
    node load-relationships.js <alias>   # relationships.csv uses CI names; script swaps in Asset IDs

Needs: authenticated `sf` alias, `playwright-core` (NODE_PATH), CI types looked up by DisplayName per org.
Notes: imports upsert by name, so the Application "Mobile Banking App" and the Enterprise Service of the same name become ONE CI (41 CIs, not 42). Relationship CSV format: `Source CI,Relationship Type,Target CI`, where types are the Direct names (Depends On, Hosted On, Runs On, Connected To, ...) and CIs are Asset IDs (AST...), not names.
Failures: Import History row > Show actions > Download logs.
