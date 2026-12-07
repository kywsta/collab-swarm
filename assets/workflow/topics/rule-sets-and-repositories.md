# Rule Sets, Code Repositories, Guard, Hooks, and Upkeep

Part of the [workflow contract](../WORKFLOW.md). Covers repository rule sets, multi-repository hubs, and automated guard, hooks, and upkeep checks.

## Code repositories

Some projects keep their knowledge apart from their code. A **hub** repository holds the sources, the backlog and the plans; each application is a Git repository of its own — usually a submodule — with its own remote, default branch, CI and deployment. `repositories:` in `collab-swarm.yml` lists them, and the workflow keeps one board over all of them.

- **One branch name everywhere.** A feature's branch is `<prefix><slug>` in the hub and in every repository its plan names. The hub's branch carries the plan and any document changes; each repository's branch carries that repository's code.
- **The plan says where the work lands.** `plan.yml` lists the repositories the feature touches, each with the `base_sha` its branch was cut from: the review base in that repository, as `implementation_base_sha` is in the hub. A backlog row may name them in a `Repositories` column, so the claim opens their branches at once; the specification adds any it discovers with `npx collab-swarm repos <slug> --open <name>`.
- **A ticket is built in one repository.** It names it with `repository:` whenever the plan lists more than one. Work that genuinely spans two repositories — an endpoint and the screen that calls it — is two tickets, the second depending on the first.
- **Done needs the code merged.** A row is done when its plan is complete on the hub's default branch *and* its branch has merged into the default branch of every repository the plan names. Until then the board shows it awaiting merge, and nothing that depends on it is offered. A merged branch that was later deleted still counts when the default branch's merge commit names it; a squash merge must keep the branch name in its message, or keep the branch until the row shows done.
- **A repository that is not checked out cannot be confirmed.** Merges are read from each repository's own remote, so a checkout without its submodules initialised shows such a row awaiting merge rather than guessing. `npx collab-swarm repos` lists what is checked out.
- **Checks run where the code is.** Each repository has its own `checks:`, run from its own directory. A focus path inside a repository selects it; `--repo <name>` names it outright. Each repository's own CI keeps running its own pipeline and never needs the hub.

`npx collab-swarm repos <slug>` shows where a feature's branch stands in each repository: open with commits not yet merged, merged, missing, or unreadable from here.

## Rule sets

The workflow above knows nothing about the stack. What a repository is written in, the conventions it has settled on, and the way its libraries are actually used live in its **rule set**: a stack profile and path-scoped rules, kept in `.collab-swarm/rules/<name>/` — one per repository a [hub](#code-repositories) coordinates, and `root` for this one.

- **Not before the stack.** While the project is writing its product requirements, no rule set is researched: there is no stack to research. A repository's stack is **decided** once a technical document `sources:` names or the user names it, or the repository has a manifest; `npx collab-swarm rules` reports a repository with no manifest as having no stack yet. Once it is decided, `to-rules` may write a provisional set from the technical documents and official guidance, checked line by line against the features built after it. `deliver-change` proposes it before planning a feature in a repository with none.
- **Architecture included.** `STACK.md` records the layers and the direction of their imports, where domain logic lives, each design pattern in use with the case that earns it, and what the repository goes without. Specifications design within it and name each pattern or layer a feature adds, with its case; review reports design that is over- or under-built against it.
- **A new seam is the unit of design.** A **seam** is a place built so behaviour can vary by substitution, recognised by its role rather than its syntax: an abstraction other code implements or a provider other code overrides to change what happens; a layer; a registry of handlers; or a setting or flag that selects between behaviours the code implements. Not seams: data types (records, unions, sealed classes, generated classes), constant holders, functions and callbacks passed as arguments, props or constructor parameters that configure what a component renders or pass data through, and module splits. A new seam needs a second real case, now or in a planned feature, or the rule set listing that pattern for the same case — including a layer rule it serves, such as an interface that keeps shared code from importing a feature. A stand-in for local runs (a log mailer, a laptop renderer) is a second case; a test double is not, except for a port to time or external I/O, which the rule set may list for that reason. **Where state lives** — a store, a context or provider, the URL, browser storage — is a convention of the rule set: a new kind is a departure. A **departure** is anything a feature does that the rule set — its profile, its rules, or the pack baseline under them — says otherwise; the specification records each one, agreed by the user, under `Departures from the rule set`. A small change makes no departure and adds no seam; one that would is planned instead.
- **Researched, not assumed.** `to-rules` reads the repository — its manifests and exact versions, its tooling, the instructions it already carries, and features built end to end — and the official guidance for those versions, then proposes the rules and writes the ones the user agrees. Where best practice and the code disagree, the user decides.
- **Researched again as the code grows.** `npx collab-swarm rules` compares each repository with what its last research recorded, and reports packages added, removed or moved a major version, and rules whose globs match no file. That is the signal to run `to-rules` again.
- **Scoped to its repository.** Globs are written relative to the repository; publishing adds its path, so a session started in the hub loads a repository's rules only for that repository's files.
- **Packs are optional baselines.** None is attached by default. Where a pack exists for a stack (`npx collab-swarm add flutter --repo participant`), its skills and rules are the set's starting point, and a rule of the same name in the set replaces the pack's.
- **Who wrote a rule is recorded.** A rule's `origin` is `research` or `team`; a later research pass revises its own rules and proposes, never makes, a change to the team's.

Everything is vendored into every agent's directory by `sync`, so the same concern is built the same way by every developer and every agent. A repository with no rule set is not broken — `implement` falls back to TDD and the code already present — but nothing pins its conventions down, so each agent decides afresh how it builds an endpoint or a screen. Research the set once the second feature repeats the first one's decisions.

## Guard, hooks and upkeep

A rule an agent has to remember is a rule it follows most of the time. Three commands turn the rules a program can check into something that is checked.

| Command | What it holds | When it runs |
| --- | --- | --- |
| `npx collab-swarm guard` | Every plan follows this contract; the agent files are what `sync` would write; no document links to a file, a heading or an identifier that is not there. With `--checks`, also the project checks; with `--reviews`, also that no open document finding blocks approval | Before a commit and a push, from the hooks; on every pull request, from the build pipeline |
| `npx collab-swarm hooks install` | Writes two Git hooks into this checkout: `pre-commit` runs the guard, `pre-push` runs it with the project checks | Once in each checkout, by a person |
| `npx collab-swarm upkeep` | What has gone stale while nobody was looking: the guard's parts, document warnings, open review findings, rule sets behind their code, plans to compact, missing hooks, the workflow's files in a published package, and the project's own `upkeep:` commands | On a schedule, before a milestone, after a long pause |

`validate` also holds a complete plan to its own files: a plan that says `complete` while its `review.md` has a blocking finding not confirmed, or its `verification.md` has a criterion neither passed nor accepted, does not validate.

- **Hooks are never installed for you.** `init` and `sync` do not write them: a hook lives in one checkout, outside what Git shares, and a project may already use that directory. A hook file this program did not write is never changed.
- **A hook is not skipped.** Never pass `--no-verify`, edit a hook, or remove one to get a commit through. When the guard is wrong, say so and stop: the guard is repaired, not avoided.
- **`upkeep:` commands report, they do not fail a build.** A command that exits with an error means "look at this".
- **The workflow's files stay out of the product.** The skills, the rules, the guides and the plans are committed, and a package tool may publish whatever the repository holds. Where the repository is an npm package that can be published, `init`, `doctor` and `upkeep` ask npm what the package would contain and say so when these files are in it. The repair is a `files` list in `package.json`, and it is the user's to agree: it decides what the product's users receive. Other package tools are not asked; `release` looks at what would be published for any of them.

```yaml
upkeep:
  - name: dependencies
    run: npm outdated
    when: package.json
  - name: security
    run: npm audit --audit-level=high
```

The `upkeep` skill sorts what the report finds into what can be done now and what needs a decision. It never upgrades a major version and never changes what the product does: those get a feature row.
