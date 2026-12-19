# Model Route Doctor

See which model answered an OpenCode task, compare it with the requested model and check how often it got a verifiable answer right. Open **Models** in Orca's right sidebar. [По-русски](README.ru.md)

**0.44.0** · Orca 1.4.248+ · tested on Windows with OpenCode and OpenRouter. The dashboard uses local records. Installing the panel alone does not connect a provider.

[Orca directory](https://orca.dev/plugins/4work40-art/model-route-doctor) · [Download 0.44.0](https://github.com/4work40-art/model-route-doctor/releases/tag/v0.44.0)

## 0.44.0 · Optional text routing

Open Models → Auto. On Windows this needs the npm OpenCode CLI and a connected OpenRouter or Google account. Confirm the Google project is on Free Tier before running `node setup.mjs google-free --confirmed-free-tier` (24 hours). Stop using this confirmation if billing changes. Explicit Send runs OpenCode and submits plain text to a provider. Do not include secrets. Process arguments and OpenCode history can retain the prompt. Probes consume quota. No file tools in the form. [Access review](PERMISSIONS.md).

Quality shows local scores, slowdown warnings and comparison deltas when evidence exists. Run `node auto.mjs --verify-three` only if you want to spend quota on 18 test tasks plus probes. Image and PDF suggestions describe catalog support only. The separate CLI can perform local actions and use encrypted Windows session storage. Inspect the scripts before running them.

![Which model answered? Check routes, costs and verified results.](assets/cover.png)

## Inside Models

Example sessions and one local benchmark. Timing varies by provider and load.

![Auto answers an inventory question with Gemini](assets/sessions.png)

![Requested and responding models in History](assets/history.png)

![Six tasks across three modes in Quality](assets/quality.png)

## Features introduced in 0.43.0

The panel now prepares terminal matches while a route is being resolved. It shows new results sooner and keeps quality calculations off the main view. Check payment totals or inventory calculations, compare recent outcomes by task, and see why a suggestion is unavailable. Suggestions depend on your own verified results.

## Install or upgrade

Run `orca plugin install 4work40-art/model-route-doctor --ref v0.44.0` and review permissions before approving. To connect OpenCode or upgrade its adapter, download the matching ZIP. The panel and adapter update separately. Restart OpenCode after updating the adapter. Existing processes can still use the previous version.

Extract the archive and run commands in that folder. Use a separate Orca profile to avoid replacing your existing plugin. Open Models → Set up. For guided installation use node setup.mjs --en instead of copying the adapter manually. Stop OpenCode and check the displayed location before confirming. Backups remain under .mrd-backups in your OpenCode config. Keep them private. Use node setup.mjs rollback --en to restore the previous file or remove a first install. Local modifications block rollback. The panel never writes configuration.

Prices in the panel describe the last catalog check. Cached IDs are used only for display during startup. The adapter checks requests independently. Run node preflight.mjs before use. No billing change is required. Code and tool checks require a trusted local runner. Run node verify42.mjs for their checks and setup tests.

## First run

1. In a test profile run `orca plugin install .`. Review the requested access and repeat with the exact approval fingerprint Orca displays. An earlier build with this ID shares its settings and may be replaced.
2. **Read the adapter notice below before connecting OpenCode.** Use the extracted release folder. Back up your OpenCode configuration. With OpenCode stopped, put adapter.mjs in the OpenCode config's plugins directory under the name model-route-doctor.js. The default is ~/.config/opencode/plugins. Use only one copy. To keep your existing routes untouched, use a separate OpenCode configuration.
3. Run `node preflight.mjs` from this release in your OpenCode environment. If needed append the absolute path to the OpenCode executable. Stop on errors. This checks the installed file and verifies current zero prices against fresh OpenRouter data. Prices can change. Start OpenCode in a new Orca terminal with your own OpenRouter account. Pick a currently free model, check its provider pricing and send `Calculate 15% of 4280. Only number.` Expect 642. This consumes quota. Never enter an API key into the panel.
4. Open Models → Quality. Look for a Math result. Sessions shows matched terminals in the current workspace. History compares requested and responding IDs. If the SDK does not identify a live session, a recent terminal record may be shown with a label. It expires after a day. Closing a terminal does not erase profile-wide quality results.

## What counts

The local checker recognizes exact reply, arithmetic, percentage, stock, sum and sorting templates. Try `Inventory: 38 x 24 - 83. Only number.` or `Sum amounts: 249, 135, 73, 42. Only number.` Only supported completed free answers with reported zero cost count. An OK probe or HTTP 200 alone never proves correctness. Unsupported wording, tool calls and ambiguous responses can leave a gap. No grading of arbitrary code or prose.

Quality covers up to 30 days. The score combines a conservative accuracy estimate (70%), service availability (15%), speed (10%) and recency (5%). A single correct answer can still score low. Response timing excludes some startup overhead. The status bar does not infer focus. Hidden panels can update late.

## Adapter notice and privacy

The trusted worker runs with your OS user's permissions. It reads workspace, terminal and agent metadata and local files. It does not request terminal transcripts. No analytics or developer server. The optional **active routing adapter** changes the OpenCode model catalog and can reject unsupported requests. It inspects prompts and streamed replies locally. It uses the configured provider for inference, checks pricing and queries OpenRouter quota using the existing credential. Explicit free routes are preferred. The automatic router can select a different model. Additional fallback for explicitly selected models requires MRD_ENABLE_FALLBACK=1. Existing billing and routing settings can affect behavior. Do not rely on a catalog label as a spending cap. If a mixed catalog appears, stop and check adapter loading and pricing before sending a request. This release is intended for a dedicated free profile.

Local files under ~/.model-route-doctor may include hashes of identifiers, timestamps, model IDs, costs, quota, history, settings and verdicts. No prompt or answer text is needed in the rating record. Use the same MRD_PROFILE_ID for Orca and OpenCode if separating records. Restart both after changes. A detected adapter file is not proof it loaded.

## Remove or troubleshoot

If no result appears, verify the profile, plugin filename, provider, exact wording and reported cost. Check for a 429 and wait for the provider reset. Stop OpenCode, remove only the adapter you installed, restore your backup, restart OpenCode and uninstall the panel in Orca. Local history survives uninstall. Delete only the dedicated profile if you want to erase its records.

Run `node checks.mjs`, `orca plugin validate .` and `orca plugin test .` from the tagged source. Report issues without transcripts, credentials or session IDs. MIT license.

## Quality and local receipts

Choose a task in Quality. Suggestions require five recent checks, 60% accuracy, current free prices and successful recent health. A drop of at least 40 percentage points across two consecutive sets of five suppresses suggestions. Costs and time saved are estimates based on your inputs and successful checks, up to 100 per model and category. The report includes only aggregate counts and fixed choices. Copy and share manually. Feedback selection stays local where storage is available.

Pipe JSON from your trusted test runner to node record.mjs on stdin. Never trust a model's own verdict. Use sessionKey (64 hex characters from the adapter record filename), timestamp, model, ms, clientCost 0, boundary PASS, completed true. For kind code supply total, passed, skipped 0 and exit. For kind tools supply calls 1, tool read, authorized true, expectedHash and observedHash (SHA-256). One receipt per response. Only direct zero-cost OpenRouter responses qualify. The local runner is a trust boundary. The plugin does not execute generated code or grant tools. Run node verify43.mjs for regression checks.
