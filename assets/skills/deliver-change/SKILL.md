---
name: deliver-change
description: Plan, implement, or resume a feature from requirements through review. Use when asked to plan, build, or resume a feature.
---

# Deliver Feature

Coordinate one feature through requirements, specification, tickets, implementation, and review. Read the [workflow contract](../../workflow/topics/feature-planning.md) and [artifact formats](../../workflow/ARTIFACTS.md). This skill owns `plan.yml` and ticket statuses; stage skills own their document content.

## 1. Open the plan

Read `collab-swarm.yml` for the plans directory, the sources, the check commands, and any `repositories:` — when it lists code repositories, this is a [hub](../../workflow/topics/rule-sets-and-repositories.md#code-repositories): the plan lives here and the code lands in those repositories. Search that directory for the same feature outcome.

Resume a matching open plan, including a lone `plan.yml` at stage `requirements` left by `npx collab-swarm claim`. Otherwise create `<plans>/<feature-slug>/` from the shared templates. Use a readable kebab-case slug, not a sequence number.

A plan is written from the sources, so a request whose behaviour no source describes goes to `new-feature` first, which interviews the user, writes the product, design and API documents, and registers the feature. A request that changes behaviour a source already describes is planned here. A request that fits one ticket and the user did not ask to plan — a fix, a tweak, a copy or configuration change — goes to `small-change` instead.

Run `npx collab-swarm validate` before resuming an existing plan. When it warns that sources the plan cites changed on the default branch since its `sources_sha`, the plan is out of date: merge the default branch, return the plan to the requirements stage, and revise it from the changed sections — the specification and tickets too, reopening as `planned` any `done` ticket whose behaviour changed. Tell the user what changed and what it moved before continuing; when the change makes the feature pointless, stop and ask whether to drop it.

Done when one package owns the feature and its current stage is known.

## 2. Check the rule set

Run `npx collab-swarm rules` for each repository the feature will touch — in a hub, the ones its register row names; otherwise `root`. A repository reported with **no rule set** or **pack baseline only** will be built from each agent's own priors; so will one reported with **no stack yet** whose stack a technical document has since [decided](../../workflow/topics/rule-sets-and-repositories.md#rule-sets). Propose running [`to-rules`](../to-rules/SKILL.md) for it before planning, since the specification decides its patterns against that set. Plan anyway when the user declines, and say in the presented plan that the repository has no rule set.

Say nothing when every set is current, provisional, or has no decided stack. A set reported behind its code, or written but never recorded, exists: mention it in one line, and it does not hold up planning.

Done when every repository the feature touches has a rule set or no decided stack, or the user has chosen to plan without one.

## 3. Build the complete plan

Run all planning stages in one pass:

1. Use [`to-requirements`](../to-requirements/SKILL.md) to write `requirements.md` from the configured sources and applicable project constraints, then set `sources_sha` in `plan.yml` to the current `HEAD`: the commit whose sources it read.
2. Use [`to-spec`](../to-spec/SKILL.md) to write `specification.md` from the requirements and current codebase.
3. Use [`to-tickets`](../to-tickets/SKILL.md) to write descriptive vertical tickets.
4. In a hub, make `plan.yml` list every repository the specification puts work in. Add one the claim did not open with `npx collab-swarm repos <slug> --open <name>`, which pushes its branch and records its base.
5. Set the plan to `stage: tickets` and `status: ready`, validate it, and present the plan by feature outcome, interfaces, data, approach, ticket order, risks, and open questions, in [plain names](../../workflow/topics/plain-names.md#plain-names): document headings, the question a decision asks, what a gate waits for and who owns it, milestone names, ticket titles.

Stop when a required source is missing or contradictory. Continue through local technical choices that the specification can safely own.

Done when the user can judge the whole plan without opening a register: every sentence still says what it means with its ids removed, and no internal workflow state is shown.

## 4. Respect the requested boundary

When the user asked only to plan, stop after presenting the complete plan. Start implementation when the request already includes delivery or the user says to implement or proceed.

Because `plan.yml`, `requirements.md`, `specification.md`, and tickets hold the full state on disk, **Planning → Implementation** and **Implementation → Review** are clean context boundaries: in a long interactive session, suggest `/compact` or a fresh session at those boundaries (and after large tickets) rather than letting context fill up mid-ticket. Never compact mid-ticket while partial edits or failing tests are active.

Before code changes, record the current Git SHA as `implementation_base_sha`, then set `stage: implementation` and `status: in-progress`. In a hub, also run `npx collab-swarm repos <slug> --open`, so every repository the plan lists has its branch and a `base_sha`; validation refuses the implementation stage without them.

Done when either the plan is ready for the user or implementation has a stable review base.

## 5. Implement tickets

Select the next ticket whose named dependencies are `done`. Mark it `in-progress`, use [`implement`](../implement/SKILL.md), then mark it `done` only after its behaviour and checks pass. Add any seam its handback names to the specification's `Architecture and domain`, with its case, so review judges it against a decision. In a hub, a ticket is built in its `repository`, on the feature's branch there; plan and status changes are committed in the hub.

Mark a ticket `blocked` only after consulting the responsible specialist sub-agents (`domain-expert`, `user-advocate`, `consistency-checker`, `security-review`) and confirming that all consulted specialists agree a critical finding needs human attention; record the finding and specialist options in `resolutions.md` (`Status: Needs human`) and under `## Blocked`, then continue with every other workable ticket and report to the user once all workable tasks are done. For non-critical questions or findings, adopt the specialists' resolution, record it in `resolutions.md` (`Status: Resolved`), and continue without stopping. Mark a ticket `deferred` with a `## Deferred` section when it waits on an external gate the feature can ship without, such as an API another team owes; deferred tickets do not block review. A contract this repository owns (`owned: true`) is never such a gate — the operation it lacks is this feature's work.

Work sequentially in the current checkout by default. Use separate branches or worktrees only when the user or repository policy requests them, or when genuinely independent tickets justify the coordination cost.

Done when every ticket is done or deferred, or a concrete user decision blocks the feature.

## 6. Review and finish

Set `stage: review`. Run [`code-review`](../code-review/SKILL.md) over the full diff from `implementation_base_sha` — in a hub, over each repository's diff from its own `base_sha` as well. Then run every skill an installed pack provides whose role is *reviews one surface*, for the surfaces the diff touched — `npx collab-swarm packs` lists them with their roles. Fix every blocking finding and repeat affected checks and reviews.

Run the full [project checks](../../workflow/topics/delivery-loop.md#project-checks) with `npx collab-swarm check`. Record any specialist findings and resolutions from `resolutions.md` into their respective project documents (decision table, review records, and affected domain, product, architecture, or design documents) and mark `Document sync: Done` before completion. Synchronise affected domain, architecture, routing, and design documentation when the delivered change altered those contracts. When `mockups:` is configured and the delivered change impacts the UI, ensure UI mockup alignment is settled with [`align-mockups`](../align-mockups/SKILL.md) (HTML/CSS/JS mockups updated on user approval, or manual Figma updates reported — never edit Figma files). When the feature added a pattern or layer to a repository, or built something its `STACK.md` lists under `## Provisional`, name `to-rules` for that repository as the follow-up in the report: its set should now record what this feature built. A source marked `owned: true` is part of the deliverable rather than documentation about it: its file carries every operation or surface this feature added before the plan is complete.

Set `stage: complete` and `status: complete`. Report, in [plain names](../../workflow/topics/plain-names.md#plain-names), the delivered behaviour, specialist findings and resolutions taken (with updated documents), tests and checks, review outcome, advisory follow-ups, deferred tickets with what each waits for and who owns it, and any critical decision or merge/deployment action still owned by the user. In a hub that includes one merge request per repository the plan lists, beside the hub's own: the row shows done only once every one of them has merged, and `npx collab-swarm repos <slug>` says which are still open.

Done when the feature is implemented, reviewed, verified, documented, and accurately reported.
