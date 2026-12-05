# Rule sets and packs

The workflow knows nothing about your stack. What each repository is written in, the conventions its code has settled on, and how its libraries are really used go in its **rule set**. In this page you research one, see how it keeps design from being over-built or under-built, and decide whether a pack is worth adding as a starting point.

## Why a rule set

Without one, each agent decides again how to build an endpoint or a screen, from its own habits. A rule set pins the decision down once, from your own code, so every developer and every agent builds the same concern the same way.

| | No rule set | A rule set |
| --- | --- | --- |
| How an agent builds an endpoint | The way it built the last one it remembers | The way this repository builds them, with the file to copy |
| What review reports | Only what breaks | Also design that does not match the repository: too much, or too little |
| What a new library costs | Every agent finds it alone | One rule, loaded only for the files it governs |

A repository with no rule set still works. Research one once the second feature repeats the first one's decisions.

## Research a rule set

```text
Research the rule set for this repository.
```

```text
Research the rule set for api.
```

`to-rules` reads the repository (its manifests and the exact versions in its lockfile, its build, lint and test settings, the agent instructions it already has, and two or three features built end to end) and then the official guidance for those versions. It proposes a stack profile and one rule per concern, each with its evidence. Where best practice and the code disagree, it asks you. It writes only what you agree to:

```text
.collab-swarm/rules/api/
├── STACK.md                  # what it is built with, its architecture and patterns, the conventions everywhere
├── rules/
│   ├── http-endpoints.md     # loaded for app/Http/**, routes/api.php
│   └── queue-jobs.md         # loaded for app/Jobs/**
└── research.json             # what the repository depended on when it was researched
```

The folder is `root` for this repository, or one folder for each repository a [hub](./10-work-across-repositories.md) coordinates. Globs are written relative to that repository. `sync` adds its path and publishes the set into every agent's folder, so a session started in a hub loads the api rules only while it touches the api files.

`doctor` reports a set that has fallen behind its code. `validate` reports a glob that repeats the repository's path, and two sources that publish the same rule or skill.

## What makes a rule worth loading

**A good rule names your code**: the form request every endpoint validates through, the action class that holds the work. A rule that says "validate your input" restates the framework's documentation, costs tokens on every matching file, and teaches nothing.

Each rule records who wrote it: `origin: research` or `origin: team`. A later research pass revises its own rules and only proposes changes to yours.

## The architecture, and how much of it

`STACK.md` records how the repository is shaped: its layers and which way imports point, where the business rules live, each design pattern in use with the case that earns it ("Strategy for payment providers: there are three"), and what the repository goes without ("no repository layer over the database library").

The key word is **seam**: a place built so behaviour can vary by substitution, such as an interface others implement, a layer, a registry, or a setting that selects between behaviours. A new seam needs a second real case, now or in a planned feature. A test double is not a second case.

| Stage | What it does with the architecture |
| --- | --- |
| `to-spec` | Uses the rule set's pattern where it lists one, adds a seam only for a second real case, and puts anything the rule set says otherwise to you under *Departures from the rule set*, before any code |
| `implement` | Builds what the specification decided. A seam with one case is never added |
| `code-review` | Reports design that is **over-built** (a seam with one case, an import against the layers) or **under-built** (the rule set's pattern done another way). Where the rule set describes the code wrongly, the finding corrects the rule set |

So you see every departure from your conventions as a question in the plan, not as a surprise in the diff.

## Before the code exists

Nothing is researched while the stack is undecided: there are no versions to read. Once a technical document or you name the stack, `to-rules` can write a **provisional** set from the documents and the official guidance, so the first feature follows agreed conventions instead of setting them by accident. Where the documents leave a choice open, it writes "not decided yet" rather than inventing one.

`deliver-change` checks before planning: a repository the feature touches with a decided stack and no rule set gets `to-rules` proposed first.

## Research it again as the code grows

```console
$ npx collab-swarm rules

Rule sets · .collab-swarm/rules/
- api · repositories/api · behind the repository · 6 rules (5 research, 1 team) · stack profile · researched 2026-10-20
    added since: composer:spatie/laravel-permission
    major upgrades: composer:laravel/framework ^11.0 → ^12.0
- dashboard · repositories/dashboard · no rule set — agents build from their own priors
```

`rules` compares each repository with what its last research recorded, and reports packages added, removed or moved a major version, and rules that match no file. That is the signal to say *"Research the rule set for api again"*. The same finding coming back in review is another signal.

## Packs: an optional starting point

None is added by default. A pack is a rule set somebody already wrote for a whole stack: concern skills, path-scoped rules, the architecture they assume, and suggested checks. Where one fits, it is the baseline your rule set builds on. A rule in your set with the same file name replaces the pack's; everything else adds to it.

```bash
npx collab-swarm pack list                       # the packs shipped with this version
npx collab-swarm add flutter                     # a baseline for this repository
npx collab-swarm add flutter --repo participant  # a baseline for one repository of a hub
```

A pack asks about the places every team chooses differently, such as which push notification service you use, and installs itself around your answers. The answers are kept in `collab-swarm.yml`, so a teammate's `sync` gets the same files without being asked. In a hub each repository keeps its own answers, so two apps on the same stack may answer differently. A skill that a new answer rules out is removed from every agent's folder. To change an answer later:

```bash
npx collab-swarm pack options flutter
```

To check what a pack added:

```bash
npx collab-swarm packs                 # what each installed pack contributes
npx collab-swarm steps --rules         # each rule, and every step it governs
```

## Write your own pack

To share one stack's conventions across several projects, make a pack:

```bash
npx collab-swarm pack new go
```

A pack is a folder with a manifest, a `skills/` folder and an optional `rules/` folder. Each skill has a role, and the role decides how it is reached:

| Role | Reached by |
| --- | --- |
| `ticket` | A ticket's `skills` list. The only role a ticket may name |
| `router` | `implement`, once for each test-first slice, to choose the smallest set of concern skills |
| `review` | `deliver-change`, at feature review |
| `stage`, `coordinator`, `reference` | The workflow itself, the user, or a skill that needs its vocabulary |

[`docs/PACKS.md`](../PACKS.md) covers options, conditions and the stack declaration, and [`examples/pack-example`](../../examples/pack-example) is a working pack.

Next: [Work across repositories](./10-work-across-repositories.md).
