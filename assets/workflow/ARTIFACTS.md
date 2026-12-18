# Feature plan formats

Use the files in `templates/` as seeds. Replace every placeholder. Keep the documents readable without consulting a schema or decoding identifier tables.

## Package layout

```text
<plans>/<feature-slug>/
├── plan.yml
├── requirements.md
├── specification.md
└── tickets/
    └── <ticket-slug>.md
```

## `plan.yml`

```yaml
schema_version: 1
workflow_version: 1
feature: password-recovery
title: Password recovery
stage: tickets
status: ready
sources_sha: 4be1c0d27a9e
implementation_base_sha: null
created_at: "2026-09-02T00:00:00Z"
updated_at: "2026-09-02T00:00:00Z"
```

Stages are `requirements`, `specification`, `tickets`, `implementation`, `review`, and `complete`. Statuses are `in-progress`, `ready`, `blocked`, and `complete`.

`ready` means the complete plan is waiting for the user's implementation instruction. Set `implementation_base_sha` when implementation starts so a resumed review has a stable Git baseline. It is internal resume state, not something the user approves.

`sources_sha` is the commit whose sources the requirements were written from. `claim` and `plan` set it to the commit the plan starts from; set it again to the current `HEAD` whenever the requirements are written or revised from the sources. `validate` compares it with the default branch and warns when a source the plan cites has changed there since — the plan may be building what is no longer asked for. A plan written before this field existed simply has none, and `validate` asks for it once requirements exist.

In a [hub](topics/rule-sets-and-repositories.md#code-repositories), the plan also lists the code repositories the feature touches, each with the commit its branch was cut from:

```yaml
repositories:
  api:
    base_sha: d1d1d44c010e
  participant:
    base_sha: null
```

Names are the keys under `repositories:` in `collab-swarm.yml`. `npx collab-swarm claim` and `npx collab-swarm repos <slug> --open` push the branch and record its base; a base is `null` only until then, and every listed repository needs one from the implementation stage onward. A plan in a single repository omits the key.

## Requirements

`requirements.md` contains:

- feature description and scope;
- the sources read, by path and heading;
- user stories;
- named acceptance criteria;
- the interfaces the feature presents, with design references when a design source is configured;
- the data and integrations it needs, with their contract source;
- quality constraints and open product questions.

Use `None` with a reason when a section genuinely does not apply — a feature with no rendered interface, or none that calls an external service.

## Specification

`specification.md` records the solution shape and relevant decisions, including a test plan expressed as named public boundaries and behaviours. It does not repeat product requirements or invent numeric decision and seam identifiers.

## Ticket

```yaml
---
title: Request a password reset email
status: planned
depends_on: []
skills: [tdd]
---
```

Ticket filenames and dependency values are kebab-case slugs. Ticket statuses are `planned`, `in-progress`, `blocked`, `deferred`, and `done`. The body contains `Outcome`, `Requirements`, `Implementation`, `Tests`, and `Done when` sections; a `deferred` ticket adds `## Deferred` naming the gate it waits for, and a `blocked` ticket adds `## Blocked` naming the decision it needs.

`skills` lists only skills whose role is *implements a ticket*. Run `npx collab-swarm packs` to see them; the validator rejects anything else.

In a [hub](topics/rule-sets-and-repositories.md#code-repositories), `repository: api` names the repository the ticket is built in. It is required when the plan lists more than one, optional when it lists one, and must be one the plan lists.

## Small change

A recorded [small change](topics/small-and-maintenance.md#small-changes) is one file in place of a plan, `<plans>/<change-slug>/change.md`, seeded from `templates/change.md`:

```yaml
---
title: Show a zero price as "Free"
status: in-progress
base_sha: 1a2b3c4d
---
```

Statuses are `in-progress` and `complete`. `base_sha` is the Git SHA recorded before the first code change. In a [hub](topics/rule-sets-and-repositories.md#code-repositories), a change made in a code repository adds `repository: <name>`, and its `base_sha` is that repository's commit. The body contains `What changes`, `Why`, `Acceptance criteria`, `Out of scope`, and `Tests`; `None.` is a complete answer for `Out of scope`. A directory holds a `change.md` or a `plan.yml`, never both. An unrecorded small change writes no file.

## Delivery history

Finished plans are [compacted](topics/small-and-maintenance.md#compacting-history) into one file, `<plans>/HISTORY.md`, seeded from `templates/history.md`. It replaces the directories it lists, so it stays shorter than any one of them:

```markdown
## M1 · Entry

A signed-out visitor can browse and sign in with a PIN; every screen mounts in the tab shell.

| Slug | Title | Status | Completed | Commit | Notes |
| --- | --- | --- | --- | --- | --- |
| `pin-sign-in` | Sign in with a mobile number and PIN | delivered | 2026-09-30 | 3f9c2a1b7d4e | Lockout after five attempts is DECISION-4. |
| `guest-home` | Browse the catalogue before signing in | superseded | 2026-09-12 | 81d0e6c2a9f3 | Replaced by `guest-home-v2`. |
| `wallet-sync` | Sync the wallet in the background | dropped | 2026-08-20 | 5e7b19c0d2a4 | Abandoned at specification; the PRD no longer asks for it. |
```

Tables with a `Slug` and a `Status` column are parsed; column order is free.

- **`Slug`** — the plan or change directory that was removed. A slug is either a live directory or a history row, never both.
- **`Status`** — `delivered`, `superseded` (delivered, then replaced: the notes name the replacement as a backticked slug), or `dropped` (never finished). The first two count as done on the board; `dropped` does not.
- **`Commit`** — the last commit on the default branch that touched the directory. It must hold `<plans>/<slug>/`, and `npx collab-swarm history` reports a row whose commit does not.
- **`Notes`** — one line: what a reader would not guess from the title, where a lasting decision went, what was lifted into the backlog, what replaced it.

Group plan rows under the milestone headings of the backlog, with one sentence per milestone saying what it demonstrated; recorded small changes go under `## Small changes`. Two optional tables record what was retired from the backlog: `## Settled questions` (`Decision`, `Question`, `Answer`, `Recorded in`), which the board reads as answered, and `## Closed gates` (`Gate`, `Owner`, `Closed`, `Notes`), for the reader only.

The history is not a changelog or an event log: one row per compacted directory, written once, and never a record of who did what when.

## Review file

`review.md` holds the findings of a feature's review. It is written by `code-review`, and by each review-role skill that applies, such as `security-review`, when the feature is delivered by the [delivery loop](topics/delivery-loop.md#delivery-loop), because the agent that repairs a finding is not the agent that found it, and a file is how one tells the other.

```markdown
# Review: Password recovery

| Item | Value |
| --- | --- |
| Round | 1 |
| Reviewed | The diff from `implementation_base_sha` to the branch head |

## Findings

| Finding | Axis | Severity | Where | Problem | Status |
| --- | --- | --- | --- | --- | --- |
| Reset link can be used twice | Feature | Blocking | `src/auth/reset.ts`, `consumeToken` | The token is checked and not deleted, so the criterion "Link works once" fails | Open |
| Screen imports the database client | Standards | Advisory | `src/screens/Reset.tsx`, the imports | The rule set keeps data access behind the repository | Open |
```

| Column | What to write |
| --- | --- |
| Finding | A short plain name. It is how the repair and the next round refer to the finding, so it never changes |
| Axis | `Standards` or `Feature` for `code-review`. A review-role skill writes its own: `Security` for `security-review` |
| Severity | `Blocking` or `Advisory`. Only a blocking finding stops the feature |
| Where | The file and the function, hunk or heading |
| Problem | What is wrong and what follows from it, in one or two sentences |
| Status | `Open`; `Repaired`, set by the agent that repaired it; `Confirmed`, set by the next review; or `Dismissed by <name>: <reason>`, set only by a person |

A review that finds nothing still writes the file, with an empty table: a missing file means "not reviewed".

A security finding is written in full only where the team alone can read the repository. Where anyone can read it, the row holds the name, the place and the severity, and says in `Problem` that the path was given to the user: a file that is pushed would tell a stranger how to use the fault before it is repaired. The name says which promise is broken, not how. An exposed secret has no row at all until it is replaced.

## Verification file

`verification.md` holds what happened when the real product was held against each acceptance criterion. It is written by `verify-feature`.

```markdown
# Verification: Password recovery

| Item | Value |
| --- | --- |
| Round | 1 |
| Product run as | `npm run dev`, in the browser at the sign-in page |

## Criteria

| Criterion | How it was checked | Evidence | Result |
| --- | --- | --- | --- |
| **Link works once** | Asked for a reset, opened the link twice | The first visit showed the new password form. The second showed "This link has already been used." | Pass |
| **Email arrives within a minute** | Needs the real mail provider | No agent has its account. A person must send one reset on the staging service and time it | Not checked |
```

| Column | What to write |
| --- | --- |
| Criterion | The criterion's name, exactly as `requirements.md` gives it. One row for each |
| How it was checked | What was done to the running product, or which test was run now |
| Evidence | What was seen: the words on the screen, the line a command printed, the response. One or two sentences |
| Result | `Pass`; `Fail`; `Repaired`, set by the agent that repaired it; `Not checked`, with the reason in the evidence; or `Accepted by <name>`, set only by a person |

## Resolutions file

`resolutions.md` holds specialist consultations for open questions and blocking findings encountered during the [delivery loop](topics/delivery-loop.md#delivery-loop). It is created only when a feature consults specialist sub-agents (`domain-expert`, `user-advocate`, `consistency-checker`, `security-review`).

```markdown
# Resolutions: Password recovery

| Item | Value |
| --- | --- |
| Document sync | Pending |

## Consultations

| Topic | Severity | Specialists | Decision | Status | Target documents |
| --- | --- | --- | --- | --- | --- |
| Reset link lifetime | Non-critical | Domain expert, Security review | Expire reset links after 30 minutes | Resolved | `docs/decisions.md`, `docs/product/sign-in.md` |
| Deleted account retention | Critical | Domain expert, User advocate, Security review | All specialists recommend human decision: Option A (30-day soft delete) vs Option B (immediate purge) | Needs human | `docs/decisions.md` |
```

| Column | What to write |
| --- | --- |
| Topic | A short plain name for the open question or blocking finding |
| Severity | `Non-critical` (resolved by specialists so delivery continues) or `Critical` (all consulted specialists agree human attention is required) |
| Specialists | The responsible specialist sub-agents consulted |
| Decision | The resolution adopted for `Non-critical`, or each specialist's view and proposed options for `Critical` |
| Status | `Resolved` (adopted, pending document sync); `Recorded` (written into the target project documents); `Needs human` (critical, waiting for human confirmation after workable tasks finish); or `Confirmed by <name>` |
| Target documents | The project documents where the finding and resolution must be recorded before completion |

## History and verification

Git records edits to plan artifacts and code. Test commands are reported in the task and, when valuable long-term, in normal project documentation. The workflow does not create approval hashes, revision copies, event logs, attempt leases, traceability matrices, or evidence directories.

`review.md`, `verification.md`, and `resolutions.md` are the three exceptions, and they are kept small on purpose: one table each, written only when a feature is delivered by the loop or a person asks for them. They exist because the loop gives every step to a different agent, and what one agent found has to reach the next one somewhere a program can read.
