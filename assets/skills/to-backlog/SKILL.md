---
name: to-backlog
description: Write or update the delivery plan the board reads — milestones, the feature register and the human gates, with every open question recorded in the decision table — from the project's business, product, data, design and API documents, ordered by dependency and cut so every lane has work on day one. Use when a project has no backlog, when product documents land or change, when the register has drifted from what is being built, or when a milestone must be resequenced.
---

# Write the Delivery Plan

One Markdown file is the backlog every human and agent picks from, and Git is the tracker. Its path is `backlog:` in `collab-swarm.yml`. `npx collab-swarm status`, `next` and `claim` parse it, so its tables are a contract: read the [backlog format](BACKLOG-FORMAT.md) before writing, and the [workflow contract](../../workflow/WORKFLOW.md) for what a feature and a gate mean here.

This skill decides **what gets built, in what order, by whom, and what a human must do first**. It never writes feature code, and it never plans one feature in detail — a claimed row goes to `deliver-change`.

**Who does which step.** You do every step, and you write the file yourself: the cut and the order are one judgment, so no writer takes them over. Where the reading of step 1 is more than you will cite, [send readers](../handing-over/SKILL.md#send-readers): one for the documents, and one for the code and the plan that exists. Ask the reader of the documents for each behaviour with its section, and the reader of the code for what is delivered already, with its place. A reconciliation that starts from `impact` reads the changed sections and the rows that cite them, and needs no reader. Each row cites its sections in `Sources`, so open each section before you write the row that cites it, and each place that shows a behaviour as delivered before you leave it out. What the user tells you about lanes, people and capabilities is written into [the handover note](../handing-over/SKILL.md#the-handover-note) `.collab-swarm/handover/backlog.md` in the same turn, when the work will not end in this session.

## 1. Read the ground

Read `collab-swarm.yml` first: `backlog`, `sources`, `lanes`, `plans`, and `repositories` when this is a [hub](../../workflow/WORKFLOW.md#code-repositories) — then each row also says, in a `Repositories` column, which code repositories its work lands in. Then read the sources it names — the business requirements, every product document, the entity relationship document, the design index, the API contract, the domain vocabulary, the decision table. A source marked `owned: true` is a contract this repository defines rather than consumes, which decides whether a gap in it becomes a gate or a row.

Then read what already exists, because a register written against an empty repository invents work that is already done:

```bash
npx collab-swarm status      # the current board, if a backlog is already there
npx collab-swarm packs       # which concerns have skills, which do not
```

Walk the codebase for the surfaces, data and infrastructure already in place, and read the existing backlog when there is one.

When a backlog exists and the sources have changed since, start from what changed rather than from a fresh read:

```bash
npx collab-swarm impact      # changed sections, the rows citing them by state, and changes no row cites
```

It compares with the commit that last touched the backlog; pass `--since <ref>` when the plan was last reconciled earlier. Read every changed section it names before deciding anything about the rows that cite it. A change no row cites is either new work, or a business document the product documents have not absorbed yet: reconcile it into them first — the rows cite those — and ask the user where the two disagree.

Documents the user points at that `sources:` does not declare are read the same way, and then added under `sources:` with a `use:` line, so every plan written later cites them instead of rediscovering them; run `npx collab-swarm sync` after editing the config.

Ask the user only what neither the sources nor the code answer: which lanes exist and who is in them, and any capability they intend that no document describes. A capability with no document is not registered from a conversation — it goes to `new-feature`, which writes the document first.

Done when every behaviour in the sources maps either to something the repository already delivers or to work this pass will register, and the lanes are named.

## 2. Cut the work into features

A row is one **vertical outcome**: something a user can be shown, delivered by one plan, one branch, one pull request. Not a layer (*"the data layer for rewards"*), not an epic (*"rewards"*), not a task (*"add a button"*).

- Merge two rows that would touch the same files for the same behaviour a week apart.
- Split a row whose plan would not fit one focused agent context, or that mixes two outcomes a user would describe separately — usually along the flow, never along the layers.
- Size relatively: `Small`, `Medium`, `Large`. The scale is for ordering and balancing lanes; calendar dates belong to the team, not to this file.
- Give each row a short kebab-case slug naming the outcome. The slug becomes a branch name and a plan directory, so it is chosen once and never renamed.

Enabling work counts as a row when a user-visible outcome depends on it: the shell every screen mounts in, the shared component kit, the pipeline that runs the checks.

Done when every behaviour the sources describe sits in exactly one row, each row names an outcome rather than a layer, and each has a slug, a lane and a size.

## 3. Order by dependency, then cut for parallel work

Draw the real prerequisites first: a screen needs the shell, a purchase needs the balance, a list needs the component kit. An edge is a prerequisite only when the later row cannot be built or demonstrated without the earlier one. Anything softer is sequencing preference, and it costs parallelism — leave it out.

Then arrange the graph so the swarm is never serialised:

1. Group rows into chains that stay inside one domain, and give each chain to a lane, so a lane's rows depend mostly on that lane's own rows.
2. Count the cross-lane edges. Each one is a hand-off someone waits on; move rows between lanes until few remain, and name the survivors explicitly so they get sequenced early in their milestone.
3. Name the files more than one lane will touch — the router, the dependency registry, the shared component directory, the string catalogue — and give each a single owning lane, with a one-line rule for how another lane adds to it.
4. Milestones are demo points along the dependency depth, not fences. Each milestone states in one sentence what can be demonstrated when it ends, and holds rows for **every** lane, so nobody waits for another lane's milestone to finish.

Where a row depends on something a human owes (an account, a contract, a decision), plan around it rather than after it: the row is built against a stand-in and carries one deferred connection ticket. That keeps a slow gate from serialising the graph.

Done when the graph is acyclic, every lane has at least one row it can start on day one of every milestone, cross-lane hand-offs are counted and named, and each shared file has one owning lane.

## 4. Name the human gates and the open questions

A **gate** is work only a human can do: an account, a credential, a signing key, a contract another team owes, a product decision nobody has made. Give each one an identifier (`GATE-<number>`), a title, the person or role who owns it, what it blocks, and the steps that close it. A contract this repository owns (`owned: true` on its source) never becomes a gate: the row that needs the operation is the row that defines it.

A gate's tracker status is load-bearing: `open` hides every row that names it from everyone. So write `open` only where work genuinely cannot start. Where the work can proceed against a stand-in, record the decision to do so in the status cell instead, and let the row carry a deferred ticket for the real connection.

A question the sources leave open is recorded with `to-decision-table`: it becomes a `DECISION-<number>` row in the decision table, with who asked it and who answers, and the rows that wait for it cite that identifier in `Depends on`. The delivery plan itself holds no decisions. Where an existing plan still carries its own decision tables, offer to move them to the decision table, and move them only when the user agrees. Where the team can proceed on a working assumption, record the assumption and what a different answer would change; the question stays open, and the rows stop being blocked by it.

Done when every gate has an owner and a status, every `open` gate genuinely stops the rows that name it, and every open question either carries a working assumption or is named as the reason a row is blocked.

## 5. Write the file

Write `backlog:` following [the backlog format](BACKLOG-FORMAT.md), seeded from [the template](../../workflow/templates/backlog.md) when the file does not exist yet.

Updating an existing plan is a reconciliation, not a rewrite: keep every slug already claimed or done exactly as it is, keep the rows they depend on, and add, resequence or retire the rest. When the sources changed, the impact decides what each reached row needs:

- **Delivered** — the slug stays done. Behaviour that changed is a new row with a new slug, depending on the original; its title says what changes.
- **In progress** — the row stays; its plan is revised by `deliver-change`, which `validate` will point at the change. Name each one and its holder in the report, so they hear it from the plan rather than at review. A row the change makes pointless is the user's call: drop it, or let it finish.
- **Not started** — revise its title, sources, size and dependencies, resequence it, or delete it.

A row whose citation no longer resolves — a document deleted or renamed, a section renumbered — has its `Sources` cell corrected whatever its state, so the next impact can still find it. A slug in the delivery history (`<plans>/HISTORY.md`) is done and never reused for new work; delivered milestones are retired by `compact-history`, not here. A row that turned out to be wrong is deleted with its reason noted in the commit message, not marked with a status column — state is derived from Git. Every row that named it in `Depends on` is updated in the same pass; `validate` reports one left behind.

The plan says **what** is being built and **who waits on whom**. How a feature is planned, implemented, reviewed and completed lives in the workflow contract; restating it here creates a second copy to keep true.

Done when the file holds the milestones, the register and the gate tracker, every open question is a row in the decision table, every claimed and done slug survived unchanged, and nothing in it duplicates the workflow contract.

## 6. Verify and report

```bash
npx collab-swarm status --working-tree  # every row, its state, and why a blocked row is blocked
npx collab-swarm next --working-tree    # what the swarm would be offered first
npx collab-swarm validate
```

`status` is the proof: it reads the file back the way every agent will once it merges. Without `--working-tree` the board reads the backlog on the default branch, so it shows your edits only after they land there. A row missing from its output has a malformed table or sits under no milestone heading; a row blocked for a reason you did not intend has a gate, decision or dependency cell that says more than you meant.

Report in [plain names](../../workflow/WORKFLOW.md#plain-names): the milestones and what each demonstrates, how many rows each lane can start now, the gates that hold work up with what each waits for and who owns it, the questions still to be answered, and the hand-offs between lanes. Ids trail in parentheses; the sentence must still make sense without them.

Done when `status` lists every row in the intended state, `validate` passes, and the user can see what the swarm will pick up next without opening the file.
