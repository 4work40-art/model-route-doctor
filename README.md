# Model Route Doctor for Orca

[![Which model answered? Open Models in Orca](assets/cover.png)](https://orca.dev/plugins/4work40-art/model-route-doctor/)

[Find it in Orca](https://orca.dev/plugins/4work40-art/model-route-doctor/) · [Download 0.45.0](https://github.com/4work40-art/model-route-doctor/releases/download/v0.45.0/Model-Route-Doctor-0.45.0.zip) · [Инструкция на русском](README.ru.md) · [Permissions](PERMISSIONS.md)

When you select Auto in OpenCode, which model actually answers? Open **Models** in the right sidebar of Orca to trace a request, check reported costs and compare verified results before choosing a model for your next task.

## Start here

1. In Orca 1.4.248 or later, find **Model Route Doctor** by **4work40-art** in the plugin directory. Check the version. If the directory still shows an earlier build, use the ZIP above or the versioned install command below.
2. Review the permissions. This trusted Node.js worker runs with your user account's access. It reads agent and workspace context. Installing it does not connect provider accounts.
3. Open **Models → Sessions**. To record new routes, connect the OpenCode adapter as described below, restart OpenCode and complete a small task in a linked terminal. If nothing appears, check the active profile and adapter location.
4. For a separate request, expand **Auto**. On Windows, configure the npm OpenCode CLI and Google or OpenRouter. Check pricing and quota, enter a redacted task, choose Auto or a provider, then send it. Existing Orca chats keep their own settings.

## Three ways to use Models

### Check a stock calculation

Try “65 boxes of 12 units, 19 damaged. How many usable units remain? Return only the integer.” Check for **761** and the responding model. The elapsed time includes preparation and probes.

![Inventory example with 761 usable units in 28.4 seconds](assets/sessions.png)

### Trace an invoice lookup

Try “TX92 paid, AC71 overdue, BX80 pending. Return only the overdue ID.” Expect **AC71**. Find the attempt in **History** by session and time. Compare the requested route with the responder. An unknown cost is not a zero charge.

![Auto selected Nemotron Lightning to extract AC71](assets/history.png)

### Compare models on the same work

In **Quality**, compare similar tasks over the same period. Check sample size and correctness first, then elapsed time and quota use. All three modes got six answers right in this local comparison. The chart shows total times. These illustrations summarize example runs. Timings vary and the live interface may look different.

![Six tasks per mode with totals of 88.0, 94.1 and 158.5 seconds](assets/quality.png)

## What's new in 0.45.0

- Auto considers OpenRouter quota. Fewer than two requests remaining excludes that route. Stale quota is marked unknown.
- Complex tasks give more weight to your accuracy history once five relevant checks are available.
- Select Google explicitly to attach one PNG, JPEG or PDF up to 768 KiB. Try extracting a shipment ID from a redacted packing slip and compare it with the original.
- Confirm your project is on Free Tier in Google AI Studio before running `node setup.mjs google-free --confirmed-free-tier` from the extracted folder. Confirmation lasts 24 hours. Stop using it if billing changes.

**Privacy.** Sending shares your input with the provider. Probes use quota. Process arguments and OpenCode history may retain data. Leave out credentials and sensitive documents. The form does not enable model-controlled file operations.


## Install or upgrade

Run `orca plugin install 4work40-art/model-route-doctor --ref v0.45.0` and review permissions before approving. To connect OpenCode or upgrade its adapter, download the matching ZIP. The panel and adapter update separately. Restart OpenCode after updating the adapter. Existing processes can still use the previous version.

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
