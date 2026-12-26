---
name: code-review
description: Review a Git diff in parallel across repository standards and feature contract.
disable-model-invocation: true
---

# Two-Axis Code Review

Review one fixed diff:

- **Standards:** does the change follow repository and architecture rules?
- **Feature:** does it deliver the requirements, specification, and tickets?

Both axes run as parallel read-only sub-agents so one concern does not mask the other: launch two read-only exploration agents in a single message, one per axis, and wait for both reports. When the host has no sub-agent facility, run the two passes yourself in sequence and keep the findings separate. Read the shared [review and completion contract](../../workflow/topics/delivery-loop.md#review-and-completion). This skill reports findings and does not repair them.

## 1. Fix the diff

For a feature plan, use `implementation_base_sha` from `plan.yml`. For a small change, use `base_sha` from its `change.md`, or the base `small-change` recorded in the conversation. In standalone use, use the ref supplied by the user or the feature branch's merge base. Review committed and tracked working-tree changes with `git diff <base>`, list commits with `git log <base>..HEAD --oneline`, and include untracked files reported by `git status --short`.

In a [hub](../../workflow/topics/rule-sets-and-repositories.md#code-repositories), a feature's diff is several: the hub's from `implementation_base_sha`, and each repository's from the `base_sha` its entry in `plan.yml` records, read with `git -C <path>` against that repository's feature branch. Both reviewers inspect all of them, and every finding names its repository. A recorded small change with a `repository:` is reviewed in that repository from its `base_sha`.

Confirm the base resolves and the diff is non-empty.

Done when both reviewers will inspect the same complete diff.

## 2. Load the feature contract

Use the matching `requirements.md`, `specification.md`, and ticket files. For a small change, use its `change.md`, or the contract the user confirmed in the conversation: its acceptance criteria are the requirements and its out-of-scope list bounds the diff. For a refactoring, use the candidate the user agreed to from `refactor`, with the criterion that behaviour is unchanged: any change in what the product does is a blocking finding. If neither exists, use the issue or specification the user supplied. Skip the Feature axis only when no contract can be found, and state that limitation.

Done when the requested behaviour and scope are explicit.

## 3. Load standards

Read the root instruction file (`AGENTS.md` or `CLAUDE.md`), the rule set's stack profile with its `## Architecture` section, the rule files installed for this repository, contributor guidance, documented coding standards, and the domain vocabulary and the decision table, architecture decisions included, when they exist. Also use these Fowler-style smell heuristics as judgement calls, with repository rules taking precedence:

- **Mysterious Name:** a name hides its purpose.
- **Duplicated Code:** the same logic shape occurs more than once.
- **Feature Envy:** behaviour reaches into another object's data more than its own.
- **Data Clumps:** the same fields repeatedly travel together.
- **Primitive Obsession:** a primitive stands in for a domain concept.
- **Repeated Switches:** the same conditional dispatch repeats.
- **Shotgun Surgery:** one change requires scattered edits.
- **Divergent Change:** one module changes for unrelated reasons.
- **Speculative Generality:** abstractions serve no current requirement.
- **Message Chains:** callers navigate through collaborator internals.
- **Middle Man:** a type mainly delegates without adding policy.
- **Refused Bequest:** inheritance supplies behaviour the subtype rejects.

Check the design both ways against the specification — or a small change's contract, which decides no seam and no departure — and the rule set's architecture, with the pack baseline under it:

- **Over-built:** a new [seam](../../workflow/topics/rule-sets-and-repositories.md#rule-sets) — a place built so behaviour can vary by substitution — with a single case (a test double is not a second one) that the rule set does not list for that case; something the rule set lists under `Not used here`; an import the diff adds that points against the layers. Judge a seam by its role, not its syntax: data types, unions, generated classes, constant holders, callbacks, and props or constructor parameters that configure what is rendered are not seams. A seam the specification did not decide and the handback did not name is advisory too, as unrecorded.
- **Under-built:** a pattern or convention the rule set lists for the same case, done another way; a scenario the specification gave a pattern for, built without it; dispatch over the same variants repeated in several places where the rule set lists a pattern for it; a near copy of an existing module for a new variant, where generalising the original was the plain form.

Judge only lines the diff adds; code it moves unchanged is not new. Before raising a rule-set finding, look at two or three places the existing code does the same thing: where the existing code already does otherwise on that point — an exception its layers do not state, a slot the base code left for exactly this, a rule the code consistently breaks — the finding is a correction to the rule set, not to the diff.

Skip findings a passing formatter or analyzer already enforces.

Done when both documented rules and relevant design smells are available to the Standards reviewer.

## 4. Run parallel read-only reviews

The Standards reviewer receives the fixed diff, untracked files, commit list, standards sources, and smell list. It reports every documented-rule violation, over- or under-built design, and relevant smell with file and hunk. An import the diff adds against the layers, or a pattern the rule set excludes, is blocking when the rule set describes the existing code accurately on that point and the specification does not decide it — under `Departures from the rule set` or explicitly elsewhere; a small change decides none; otherwise it is advisory, with the rule-set correction it calls for. The rest is advisory unless a rule says otherwise.

The Feature reviewer receives the same diff plus requirements, specification, and tickets — or the small change's contract. It reports missing or partial behaviour, work outside scope, incorrect implementation, and missing tests or required states. It also flags [slop patterns](../review-implementation/SLOP-CHECKLIST.md#the-seven-slop-patterns) as blocking when present: hollow or skeletal UI omitting required fields or controls, hardcoded placeholder asset paths or no-op handlers, cross-layer schema or field mismatches, and theatrical tests that mock away the real boundary or assert only trivial mounting. When `mockups:` is configured and the diff impacts the UI, it also checks UI changes against the aligned mockups and flags any unresolved contradiction between mockups and domain documentation as blocking. It cites descriptive headings or criterion names rather than workflow ids.

Each reviewer proposes `blocking` or `advisory` severity and stays under 400 words.

Done when both independent reports are returned, or the missing Feature contract is explicitly reported.

## 5. Aggregate

Keep findings under `Standards` and `Feature`. Use:

```text
[blocking|advisory] Short title
Source: <rule, requirement name, specification section, or ticket title>
Location: <file and hunk>
Impact: <consequence>
```

When the feature is delivered by the [delivery loop](../../workflow/topics/delivery-loop.md#delivery-loop), or the user asks for the review as a file, also write the findings to `review.md` in the plan directory, in the [review file format](../../workflow/ARTIFACTS.md#review-file): the loop reads that file to decide whether a repair, a second review or the verification comes next. On a second round, set each finding marked `Repaired` to `Confirmed` or back to `Open`, and never repair one yourself. A review-role skill that applies, such as `security-review`, adds its findings to the same file under its own axis.

Write `Source` and `Impact` in [plain names](../../workflow/topics/plain-names.md#plain-names): the rule, criterion, or heading as written, never a register id alone. End with counts by severity. The implementation owner classifies disputed findings, repairs blocking findings, reruns affected checks, and requests re-review.
