# Work across repositories

Some programmes keep their knowledge apart from their code. One repository, the **hub**, holds the documents, the backlog and the plans. Each app is a repository of its own, usually a Git submodule, with its own remote, default branch, build pipeline and deployment. In this page you set up a hub, claim a feature that spans two repositories, and learn when such a feature counts as done.

If all your code is in one repository, skip this page.

## The shape of a hub

```mermaid
flowchart TD
    HUB["Hub repository<br/>documents, backlog, plans"]
    API["api repository<br/>its own branch, checks and pipeline"]
    APP["participant repository<br/>its own branch, checks and pipeline"]
    HUB -- "submodule" --> API
    HUB -- "submodule" --> APP
    HUB -- "one board over all of them" --> BOARD["npx collab-swarm status"]
```

| Lives in the hub | Lives in each code repository |
| --- | --- |
| The business and product requirements, the decision table | The code |
| The delivery plan and the board | Its own default branch, such as `develop` |
| Every feature's plan | Its own checks, run from its own folder |
| The rule set for each repository | Its own build pipeline, which never needs the hub |

## Set it up

Install collab-swarm in the hub, not in the code repositories. `init` finds the submodules and asks whether this is a hub:

```text
Found 2 submodules: repositories/api (develop), repositories/participant (develop).
Is this a hub — sources and plans here, code in the submodules? Coordinate them as its code repositories?
```

Say yes, and each one is listed in `collab-swarm.yml` with the default branch its remote advertises and the checks its own stack suggests:

```yaml
repositories:
  api:
    path: repositories/api
    defaultBranch: develop
    checks:
      - { name: format, run: "vendor/bin/pint", ci: "vendor/bin/pint --test" }
      - { name: test, run: "php artisan test", focus: "php artisan test {path}" }
  participant:
    path: repositories/participant
    defaultBranch: develop
    checks:
      - { name: test, run: "flutter test", focus: "flutter test {path}" }
```

Check each repository's commands as you did on the [setup page](./01-set-up.md#make-the-checks-run). Then research a rule set for each one:

```text
Research the rule set for api.
```

## Claim a feature in several repositories

A row says where its code lands, in a `Repositories` column of the delivery plan. A claim then opens the same branch name everywhere:

```console
$ npx collab-swarm claim check-in-gate
✓ Claimed "check-in-gate" on origin/feat/check-in-gate with .docs/changes/check-in-gate/plan.yml.
  · api: opened origin/feat/check-in-gate from develop
  · participant: opened origin/feat/check-in-gate from develop
```

| Rule | What it means |
| --- | --- |
| **One branch name everywhere** | The hub's branch carries the plan and any document changes; each repository's branch carries its code |
| **The plan records where each branch started** | That commit is the review base in that repository |
| **A ticket is built in one repository** | An endpoint and the screen that calls it are two tickets, the second depending on the first |
| **The specification may add a repository** | `npx collab-swarm repos check-in-gate --open dashboard` opens the branch there too |

## Run checks where the code is

```bash
npx collab-swarm check                         # the hub's checks, then each repository's, each in its own folder
npx collab-swarm check --repo api              # only the api repository's checks
npx collab-swarm check --focus repositories/api/tests/Feature/CheckInTest.php   # only that test, in api
```

A repository that is not checked out is skipped, and the output says so.

## When a feature is done

A row is done when its plan is complete on the hub's default branch **and** its branch has merged in every repository the plan names. Until then the board shows it as awaiting merge, and nothing that depends on it is offered:

```text
awaiting merge: api merged, participant (2 commits not yet in develop)
```

```bash
npx collab-swarm repos                  # each repository, and whether it is checked out here
npx collab-swarm repos check-in-gate    # where one feature's branch stands in each
npx collab-swarm pull                   # bring the hub and its repositories up to their default branches
npx collab-swarm pull --fresh           # also initialize missing submodules and update a fresh worktree
```

Three cases catch people out:

- **A deleted branch still counts** when the merge commit on the default branch names it.
- **A squash merge must keep the branch name in its message**, or keep the branch until the row shows done.
- **A repository that is not checked out cannot be confirmed**, so the row stays awaiting merge. Initialise the submodules.

## What the delivery loop does in a hub

A hub's feature is one pull request in each code repository, so the delivery loop ends at the complete plan and says so. Open and merge the pull requests in each repository the way that repository works.

Next: [Keep the repository healthy](./11-keep-it-healthy.md).
