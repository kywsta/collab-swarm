# Keep the repository healthy

A rule an agent has to remember is a rule it follows most of the time. In this page you turn the rules a program can check into checks that run by themselves, find what has gone stale while nobody was looking, and keep finished plans from burying the live ones.

| Tool | When it runs | What it catches |
| --- | --- | --- |
| `guard` | Before every commit and push, and on every pull request | A plan that breaks the contract, agent files out of date, a broken link in a document |
| `upkeep` | Every week, before a milestone, after a long pause | Rule sets behind their code, open findings, waiting notes, old dependencies |
| `history` and `compact-history` | When the plans folder grows hard to read | Finished plans that still look like live requirements |

## The guard

```bash
npx collab-swarm guard              # the contract, the agent files and the documents
npx collab-swarm guard --checks     # and your project checks
npx collab-swarm guard --reviews    # and no open document finding that blocks approval
```

The guard answers three questions at once. Does every plan follow the workflow contract? Are the agent files what `sync` would write? Does every document link to something that exists? It exits 1 when one does not hold.

It also holds a complete plan to its own files. A plan that says `complete` while `review.md` has a blocking finding not confirmed, or `verification.md` has a criterion neither passed nor accepted, fails. So the guard stops a commit that marks unfinished work done.

## Git hooks

```bash
npx collab-swarm hooks install
```

| Hook | Runs |
| --- | --- |
| `pre-commit` | The guard |
| `pre-push` | The guard, with your project checks |
| `post-commit` *(when `codeGraph: graphify` is set)* | Non-blocking local Graphify refresh (`graphify update .` or `extract . --code-only`) in this repository or every checked-out hub code repository |
| `post-checkout` *(with `--worktree` and/or `codeGraph: graphify`)* | Initializes submodules and runs `collab-swarm pull --fresh` on new worktrees, and refreshes the local Graphify code graph on branch switches |

- **A person installs them, in one checkout.** `init` and `sync` never do, because a hook lives outside what Git shares, and your project may already use that folder.
- **A hook collab-swarm did not write is never changed.** You get the line to add to it instead. `hooks remove` deletes only its own.
- **Agents are told never to go round a hook**: no `--no-verify`, no edited or removed hook. When the guard is wrong, the agent says so and stops. The guard is repaired, not avoided.

## Upkeep

```text
Look after the repository.
```

```text
What has gone stale?
```

`npx collab-swarm upkeep` lists what has gone stale: the guard's parts, document warnings, open review findings, handover notes and draft comparisons that still wait, rule sets behind their code, plans to compact, missing hooks, local Graphify code-graph readiness and `.gitignore` hygiene (when `codeGraph: graphify` is set or `graphify-out/` exists), the workflow's files in a published package, and your own commands. The `upkeep` skill runs the report and sorts what it finds:

| What it finds | What happens |
| --- | --- |
| A mechanical repair, such as stale agent files | Done now |
| A major upgrade | A feature row, never a silent upgrade |
| A security problem with no fix yet | A question for the owner |
| Anything that changes what the product does | A feature row |

Your stack's own commands go under `upkeep:` in `collab-swarm.yml`. The skill proposes them the first time it runs:

```yaml
upkeep:
  - name: dependencies
    run: npm outdated
    when: package.json
  - name: security
    run: npm audit --audit-level=high
```

An `upkeep:` command that fails means "look at this". It does not fail your build. `upkeep --check` exits 1 when something needs looking after, for a scheduled job that should tell you.

## In the build pipeline

The guard is one line on every pull request, and upkeep one line on a schedule:

```yaml
# .github/workflows/collab-swarm.yml
on:
  pull_request:
  schedule:
    - cron: "0 6 * * 1"   # every Monday morning
jobs:
  guard:
    if: github.event_name == 'pull_request'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
      - run: npm ci
      - run: npx collab-swarm guard --checks
  upkeep:
    if: github.event_name == 'schedule'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
      - run: npm ci
      - run: npx collab-swarm upkeep --check
```

`init` does not write this file for you. Copy it, and change the Node setup to match your project.

## Keep the workflow's files out of your product

The skills, rules and plans are committed, and npm publishes whatever a repository holds unless a `files` list says otherwise. Where your repository is an npm package that can be published, `init`, `doctor` and `upkeep` ask npm what the package would contain, and tell you when the workflow's files are in it. The repair is a `files` list in `package.json`, and it is yours to agree. Other package tools are not asked; `release` looks at what would be published for any of them.

## Compact the history

Every feature leaves a plan behind, and a plan is only worth reading while its feature is being built. A year in, the plans folder holds requirements for features that were later rebuilt, and they still read as true to an agent searching for how something works.

```bash
npx collab-swarm history
```

`history` shows what is ready to compact, what is complete but still owes deferred work, and which milestones are fully delivered. Then:

```text
Compact the project history.
```

`compact-history` judges what the command cannot, and proposes everything in one message:

| It decides | Where it goes |
| --- | --- |
| A specification decision that still constrains the code | A row in the decision table |
| A product fact that no document holds yet | The product requirements |
| A deferred ticket | A new row in the backlog, with the gate it waits for |
| A plan that a later one replaced | A `superseded` row in the history |
| Everything else that is finished | One row in `.docs/changes/HISTORY.md`, with the commit that still holds it |

Nothing is lost: `git show <commit>:.docs/changes/app-shell/specification.md` reads any of it back. Nothing on the board moves: a delivered row in the history is done, exactly as a complete plan was. Nothing is deleted before you agree.

Compact on a branch of its own, named outside the claim prefix, and merge it like any other change. There is no schedule; a project with a dozen plans needs none.

Next: [Recipes and pitfalls](./12-recipes-and-pitfalls.md).
