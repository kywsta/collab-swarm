# Plan the backlog and claim work

Two people and four agent sessions on one repository will, by default, plan the same feature twice and find out at merge time. In this page you write the delivery plan, read the board, claim a row so nobody else takes it, and keep the plan true when the requirements change.

## How the board works

| Question | The answer, from Git |
| --- | --- |
| What is there to do? | The rows of the delivery plan, a Markdown table in your repository |
| Who is working on what? | A claim is a pushed branch. The Git server settles a race, and the loser is offered the next row |
| What is done? | A row whose plan is complete on the default branch. Merging the pull request is what marks it done |
| What is blocked? | Worked out, never declared: a row waiting on an unfinished row, an open gate, or an unanswered question is offered to nobody |

There is no second tracker to keep in step. Everyone, and every agent in every tool, sees the same board after one fetch.

## Write the delivery plan

```text
Turn the product requirements into a delivery plan.
```

`to-backlog` reads your documents and writes `docs/delivery-plan.md` (the `backlog:` path in `collab-swarm.yml`): milestones, the feature register, the human gates, and the open questions in the decision table. It orders rows by dependency, and cuts them so every person has work on the first day.

You can also write the table by hand. Columns are matched by their header name, so name and order them as you like. Only `Slug` and `Title` are required.

```markdown
### MILESTONE-1 · Entry

| Slug | Title | Sources | Owner | Size | Depends on |
| --- | --- | --- | --- | --- | --- |
| `pin-sign-in` | Sign in with a mobile number and PIN | docs/product-requirements/sign-in.md | Developer 1 | Medium | `app-shell`, GATE-2 |
| `voucher-redeem` | Redeem a voucher at checkout | docs/product-requirements/vouchers.md | Developer 1 | Large | DECISION-1, GATE-1 |
```

`Depends on` mixes three kinds of blocker, and the board frees each one differently:

| Blocker | What it is | Freed when |
| --- | --- | --- |
| A slug, such as `app-shell` | Another feature | Its plan is complete on the default branch |
| `GATE-<number>` | Something a person outside the code must provide: an account, a credential, a contract another team owes | The gate's status stops saying `open` |
| `DECISION-<number>` | A question in the decision table | It has an answer, **or** a working assumption |

The last line matters: a slow answer never holds planning hostage. Record a working assumption, and the row is free to plan on it.

## Read the board and claim a row

```text
What's next?
```

`whats-next` reads the board, proposes the best unclaimed rows, and claims the one you pick. The same board is a command:

```console
$ npx collab-swarm status

Delivery board · 2026-09-16 · MILESTONE-0 Foundation · 1 done · 1 in progress · 3 available · 1 blocked

In progress
- design-kit · Developer 2 · stage requirements (in-progress) · Amara · origin/feat/design-kit · last commit 2 days ago

Done: app-shell

Next up
1. password-recovery — Reset a forgotten PIN by email · MILESTONE-1 Entry · Developer 1 · Small · unblocks 0
2. guest-prices — Show list prices to a signed-out visitor · MILESTONE-1 Entry · Developer 2 · Small · rides on the answer to DECISION-2 (Should a guest see prices before signing in?)
Claim one: npx collab-swarm claim <slug>
```

| Command | What it does |
| --- | --- |
| `npx collab-swarm status` | The whole board: done, in progress, available, blocked |
| `npx collab-swarm next --lane "Developer 2"` | The best unclaimed rows for one person |
| `npx collab-swarm claim password-recovery` | Pushes `feat/password-recovery` with a plan skeleton |
| `npx collab-swarm pull` | Brings this checkout up to the default branch, where no work is in the way (`--fresh` also sets up a new worktree and its submodules) |

Proposals are ranked by the earliest milestone, then your lane, then how many rows the work unblocks, then size.

The board reads the backlog and the decisions from the remote's default branch, where claims are cut from. So every checkout sees the same board, however far behind it is. To check a draft of the backlog before it merges, add `--working-tree`.

## A feature nobody has written down

A capability that no document describes does not get a row invented for it. Ask for it the way you would ask a colleague:

```text
We need customers to be able to gift a voucher.
```

`new-feature` shapes it first. It looks at what the code already does, interviews you until the behaviour is settled, writes it into the product, data, design and API documents, and only then registers the rows that deliver it.

A change to behaviour a document already describes skips all of this. "Move the voucher field above the total" goes straight to a plan, or to a [small change](./07-smaller-work.md#make-a-small-change).

## When the requirements change

Requirements move after the backlog is cut. Every row cites its sources, and every plan records the commit its requirements were read from, so the work a change reaches is found, not remembered.

```bash
npx collab-swarm impact
```

`impact` compares the documents with the last time the delivery plan was committed, and sorts every row the changes reach:

| The row | What happens to it |
| --- | --- |
| Delivered | It stays done. The changed behaviour is a new row that depends on it |
| In progress | Its plan is revised by the person who holds it. `validate` warns on their branch once a source it cites has moved |
| Not started | It is reworked, moved or retired outright |
| No row cites the change | It is new work, or a document the others must absorb first |

A row's `Sources` cell is matched however it is written: a path, a file name or a document number, followed by a section number, an `#anchor` or a quoted heading. A row whose own section changed is told apart from a row that only cites the same document.

You do not need to read the report yourself:

```text
The business requirements changed. Update the delivery plan.
```

`to-backlog` starts from the same list, proposes the changes, and makes the ones you agree to.

Next: [Deliver a feature](./06-deliver-a-feature.md).
