# Access review for Model Route Doctor 0.45.0

This is a source review by the publisher. Orca has not endorsed or reviewed this community plugin.

## What the installed plugin can do

Orca runs src/status.mjs as a **trusted-worker** with the operating system permissions of the current user. The two declared capabilities restrict calls to Orca APIs. They do not sandbox Node.js. Inspect the source before approving installation.

| Orca capability | Calls and events | User benefit |
| --- | --- | --- |
| workspace:read | workspace.readContext and workspace.changed | Match records to the current workspace and its terminals. Recheck membership after asynchronous work. |
| agent:read | agents.list and agent.status.changed | Link terminal IDs to agent sessions and refresh the display when status changes. |

Neither capability can be removed without losing its corresponding events and context. The manifest requests no terminal output, terminal input, agent launch, workspace writes, secrets or automation management. The worker updates its own status item and responds to panel requests.

## Data boundaries

- The worker reads and watches the local .model-route-doctor profile for session links, model IDs, history, health, prices, quota, spend, settings and verification records. It compares the installed adapter with the packaged file by hash. Terminal titles, model names and costs can appear on screen. A hashed identifier can still link records. Protect these files and screenshots.
- Sending text explicitly starts a Node worker and the Windows npm installation of OpenCode. It checks the OpenRouter model catalog, probes eligible routes and submits the text to Google or OpenRouter. Prompts may be visible in local process arguments and OpenCode history. Do not submit confidential data. With explicit Google selection, the form accepts a single PNG, JPEG or PDF. A temporary copy is removed after the call. OpenCode may retain history. No model-controlled file or shell actions are enabled. The panel stores language and feedback choices in browser storage and writes a summary to the clipboard only when the user selects Copy report. Review the summary before sharing.
- The optional OpenCode adapter runs separately. It can inspect requests and responses, change routing, read provider authorization for quota checks, make provider requests and write local records. Existing provider terms, quotas and charges apply. See the [adapter notice](README.md#adapter-notice-and-privacy).
- setup.mjs changes adapter files and saves private backups. preflight.mjs invokes OpenCode to check the catalog. record.mjs imports local verification data. These are separate commands. The panel does not run them.

## Residual risk and scope

Full access would allow a compromised worker to do more than the functions reviewed here. The file watcher and local adapter checks depend on Node.js. Moving to a sandboxed panel would require a host-mediated way to read scoped records and observe changes. Recheck the manifest and source on each upgrade. This review covers the shipped source and does not establish runtime confinement or provider security.
