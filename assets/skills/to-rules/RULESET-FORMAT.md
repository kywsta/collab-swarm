# Rule set format

A rule set is the conventions one repository is built by, kept in the hub that coordinates it. `to-rules` owns the process; this file owns the shapes.

## Layout

```text
.collab-swarm/rules/<name>/
├── STACK.md          # the stack profile
├── rules/
│   └── <concern>.md  # one path-scoped rule per concern
├── skills/           # optional, rarely needed
│   └── <name>-<concern>/SKILL.md
└── research.json     # written by `npx collab-swarm rules <name> --record`, never by hand
```

`<name>` is a repository under `repositories:` in `collab-swarm.yml`, or `root` for the repository holding the configuration. `npx collab-swarm sync` publishes every rule set into each agent target; nothing under `.collab-swarm/rules/` is read by an agent directly.

## Paths are relative to the repository

Every glob in a rule set is written as it would be inside the repository it governs: `app/Http/**`, not `repositories/api/app/Http/**`. Publishing adds the repository's path, renames the rule after it (`api-http-endpoints.md`), and confines a rule with no `paths` to that repository rather than every file in the hub. `validate` reports a glob that repeats the repository's path.

## `STACK.md`

What the repository is built with and what holds everywhere in it. A coordinated repository's profile is published as a rule loaded for its files only; the root's goes into the always-loaded block. It loads with every file it covers, so keep it under about 500 words (`wc -w` of everything but the front matter, table rows included), of which `## Architecture` takes about 250: a line per layer rule, a table row per pattern, a clause of reason per thing not used. Longer rationale belongs in the commit message or a decision record, cited from `## Sources`. When the budget runs out, a cross-cutting invariant keeps its place over a library row: the `Built with` table can drop a library no rule mentions.

```markdown
---
description: Laravel 12 API on PHP 8.4 — thin controllers, actions for the work, Pest feature tests.
---

Laravel 12 on PHP 8.4, served as a JSON API to the dashboard and the apps.

## Built with

| Library or tool | Version | Used for |
| --- | --- | --- |
| `laravel/framework` | ^12.0 | the application |
| `laravel/sanctum` | ^4.0 | token auth for the apps |
| `pestphp/pest` | ^3.0 | feature and unit tests |

## Layout

<The directories that matter, as a short tree, with what lives in each.>

## Architecture

- **Layers:** <the layers, outermost first, and the one direction dependencies point — "routes → actions → models; models import nothing above them". In a front end they are usually folders: say which may import which, including folders at the same rank.>
- **Domain logic lives in:** <where business rules go, and what stays out of them: the framework, the transport, the database>.
- **Patterns in use:**

  | Pattern | Where | The case that earns it |
  | --- | --- | --- |
  | <Strategy> | <`app/Payments/`> | <three payment providers behind one interface> |

- **Not used here:** <a pattern or layer this repository chose to go without, and why — "no repository layer over Eloquent: one database, and the models are the seam". The reason explains; it binds nothing — a convention goes under `Conventions`.>

## Conventions

- <A convention that holds across the repository, or for a concern no glob can select, in this repository's own identifiers.>

## Sources

- <Each external source a rule rests on: title, URL, the version it describes.>
```

`## Sources` lists what the research read outside the repository. A rule that rests on one of them says so in a line, so a later pass can tell a rule copied from the code from a rule adopted from guidance.

`## Architecture` is how the repository is shaped, not a textbook. Every pattern in its table names the case in this repository that earns it — a requirement or decision id is enough to make it checkable — and a pattern with no such case is not listed, however common it is in the stack. Every line is checked against the code before it is written, since review blocks on it: the Layers line lists each exception the code actually has (report scans that read tables directly, one feature importing another), and a `Not used here` line names exactly what is absent, worded narrowly enough that no existing code breaks it ("no cache server", not "no caching", when the code keeps values in memory). `Not used here` is as binding as the table: it is what keeps the next agent from adding the layer this repository decided against. A layered or "clean" architecture is recorded when the code holds to one, or adopted when the user agreed it in step 4 — never assumed from the stack.

### A set written before the code

A set researched from the stack and the technical documents before features exist adds one section at the end of `STACK.md`:

```markdown
## Provisional

Written on <date> from <the technical documents and guidance it read>, before any feature was built. Last checked <date>, against <the features built since>.

- <Each rule, rule invariant or Architecture line still to be checked against real code.>
```

In a provisional set, a rule whose globs match no file yet is expected, and `npx collab-swarm rules` reports the set as provisional rather than behind. Each line leaves the section once a built feature confirms, settles or corrects it, even when packages moved meanwhile; `to-rules` removes the section when it is empty. Until then, `deliver-change` proposes that check when a feature it completes built something the section lists.

## A rule

```markdown
---
paths:
  - "app/Http/**"
  - "routes/api.php"
description: Invariants for HTTP endpoints — validated requests, resources out, one error shape.
origin: research
---

# HTTP endpoints

- <Invariant, as the behaviour to produce, naming this repository's parts.>
- <Invariant.>
- <Invariant.>
```

- **`paths`** — the directories the concern actually owns, relative to the repository. Required: a rule earns its place by being narrow. A concern no glob can select — database access spread across files named for their feature — is not a rule: its invariant goes under `Conventions` in `STACK.md`, which loads for every file of the repository.
- **`origin`** — `research` when `to-rules` wrote it, `team` when a person did, or a person changed one research wrote. A research pass may revise a `research` rule; it proposes a change to a `team` rule and waits for the user's agreement.
- **`description`** — the line a tool shows when it decides whether the rule applies.
- **Three to six invariants.** The ones a reviewer would catch and a newcomer would miss. A rule that restates the framework's documentation costs tokens on every matching file and teaches nothing.

A rule with the same file name as a rule of the repository's baseline pack replaces it — the whole file, so an override carries over every pack invariant that still holds here. That is how a rule set builds on a pack: keep the pack's rules that hold, override the ones this repository does differently, and add what the pack does not cover.

## A skill

Only for a concern whose work has an order — the steps a new queue job, migration or screen always goes through — that a rule cannot hold. Follow [the skill formats](SKILL-FORMATS.md): a concern skill with its checklist, and its rule linking to it as the recipe. Name it after the repository, set `role:` in its front matter when it is not `ticket`, and give it a description, which is the only part every agent reads.

## A pack baseline

A pack's stack description is published after `STACK.md`, under `## Baseline`. Where they disagree — a layout, a library the code does not use, a naming convention — `STACK.md` holds, and says so in a line under `Conventions` naming what it replaces. Its word budget counts only `STACK.md`; when the baseline is long, replace the pack rules that do not hold rather than restating them.

## `research.json`

What the repository depended on when the set was last researched: its manifests, and each package with the version it declared. `npx collab-swarm rules <name> --record` writes it from the repository as it is; `npx collab-swarm rules` compares the two and reports added, removed and major-upgraded packages, and rules whose globs match no file. Record it as the last step of a research pass, and commit it with the rule set.
