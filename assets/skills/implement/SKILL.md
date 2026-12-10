---
name: implement
description: Implement one in-progress ticket test-first with focused project checks.
disable-model-invocation: true
---

# Implement Ticket

Implement one ticket. `deliver-change` owns ticket status and feature-level review. Read the [workflow contract](../../workflow/topics/feature-planning.md#implementation), the ticket, requirements, specification, and the project's domain vocabulary when it has one.

## 1. Fix the outcome

Confirm the ticket is `in-progress`, its dependencies are `done`, and its named requirements, specification constraints, public test boundaries, and skills are clear. If a product decision is missing, return to `deliver-change`.

When `mockups:` is configured in `collab-swarm.yml` **and** this ticket impacts the UI, check the relevant HTML/CSS/JS mockup files (`kind: html`) or Figma frames (`kind: figma`) against the requirements and domain documentation. If you find a contradiction during implementation, do not guess which side wins (the conflict may be mockup inconsistency or outdated domain documentation): pause and run [`align-mockups`](../align-mockups/SKILL.md) to report it, ask the user to align both sides, and apply approved domain doc and/or HTML/CSS/JS mockup updates (agents never edit Figma files). Skip mockup alignment for tickets with no UI impact.

In a [hub](../../workflow/topics/rule-sets-and-repositories.md#code-repositories), the ticket's `repository` — or the plan's only one — is where the code goes. Work in that repository's directory from `collab-swarm.yml`, on the feature's branch: `git -C <path> switch <prefix><slug>` picks up the branch the claim opened. Its conventions, packs and instruction files are the ones that apply.

Done when the ticket has one concrete outcome and no unresolved prerequisite.

## 2. Build in red-green slices

Use [`tdd`](../tdd/SKILL.md) for each changed behaviour. Before editing a concern, read the skill that owns it: the ticket's `skills` list is the plan, and `npx collab-swarm packs` names the rest if the diff reaches a concern the ticket did not anticipate.

When an installed pack provides a router — a skill whose role is *routes a ticket to its concerns* — use it once per slice to select the smallest applicable set, rather than reading every concern skill the pack ships. Accumulate the completion checks the selected skills name; this skill owns running them. Run the smallest relevant test after each slice. Change annotated sources before regenerating their outputs.

Build the structure the specification decided, in the form the repository's rule set uses. What adds no new [seam](../../workflow/topics/rule-sets-and-repositories.md#rule-sets) is yours to choose: a function, a data type, a component or widget prop, a module split the way the rule set splits others, a branch per variant while the branches stay short. A seam the specification did not decide is yours too when it already has a second real case in this feature, or the rule set lists that pattern for the same case — name it in the handback. Once branches over the same variants grow long or repeat in a second place, that is such a case: take the rule set's pattern for it; when it lists none, keep the branches and raise the seam with `deliver-change`. A seam with a single case is never added, and a [departure](../../workflow/topics/rule-sets-and-repositories.md#rule-sets) from the rule set goes back to `deliver-change` to update the specification.

Documentation, generated output, mechanical configuration, and visual-only token changes may skip a new failing test when the ticket records why and another check demonstrates correctness.

Done when the ticket's behaviour is observable through the specification's public test boundaries and all focused tests pass.

## 3. Verify the ticket

Run the [project checks](../../workflow/topics/delivery-loop.md#project-checks):

```bash
npx collab-swarm check --compact --focus <ticket test path>
```

`--compact` prints one summary line when checks pass and trims huge logs on failure so passing test runs do not flood the context; omit it whenever you need the full output. It runs the project's configured commands in order and validates the plan. In a hub, a test path inside the repository runs that repository's checks from its own directory; `--repo <name> --focus <path relative to it>` says the same thing outright. Commit the code in that repository, on the feature's branch. Then inspect the diff for unrelated changes, hand-edited generated files, secrets, and missed documentation.

Done when the ticket is production-ready, focused, and green.

## 4. Hand back

Summarise, in [plain names](../../workflow/topics/plain-names.md#plain-names), the behaviour implemented, the files or modules affected, the tests and checks run, and any advisory follow-up; cite requirements by criterion name and sources by heading. Do not create an evidence package or modify plan status.

Done when `deliver-change` can mark the ticket done without reconstructing what changed.
