---
name: to-spec
description: Turn feature requirements into a technical specification and test plan.
disable-model-invocation: true
---

# Write Feature Specification

Read the [workflow contract](../../workflow/topics/feature-planning.md#specification), [specification format](SPEC-FORMAT.md), `requirements.md`, the relevant source contracts, and the current code and tests.

## 1. Verify the requirements

Confirm that the feature description, stories, acceptance criteria, interfaces, operations, and open questions are coherent. Return unresolved product behaviour to [`to-requirements`](../to-requirements/SKILL.md).

Done when technical design can proceed without guessing product intent.

## 2. Design the implementation

**Locate affected modules with the code graph first.** When a repository has `graphify-out/graph.json`, run `graphify explain "<symbol>"` and `graphify path "<from>" "<to>"` (passing `--graph <repository-path>/graphify-out/graph.json` in a hub; see [local code graph](../../workflow/topics/code-graph.md)) to locate affected modules, callers, and cross-repository touchpoints before opening those files directly. For text searches, use `rg` or `grep --exclude-dir=graphify-out`.

Prefer the deep modules and boundaries the codebase already has over new ones. Read the rule set of each repository the feature touches — its `STACK.md` and the rules for the directories it will change — and design within its layers and its patterns. Before following a rule, look at two or three places the existing code already does what it governs: where the existing code already does otherwise on that point — consistently, or by a slot the code left for exactly this — follow the code and list the mismatch as a correction to the rule set, rather than building the first instance of a rule nobody follows. Read the relevant concern skills of the installed packs before deciding a concern they own — `npx collab-swarm packs` lists them — so the specification and the implementation use the same vocabulary.

For an operation the requirements recorded as missing, map the types and the deterministic stand-in to the shape the feature will build against, including its error cases.

In a [hub](../../workflow/topics/rule-sets-and-repositories.md#code-repositories), read the code of each repository the feature may touch, and decide which of them it does touch. Name them under `Architecture and domain`, with what each one gains, and report them to `deliver-change`, which records them in `plan.yml`. A contract crossing two of them — the endpoint one serves and another calls — is designed once, here, for both sides.

Decide only relevant concerns: domain rules and interfaces, data and integration mapping, the dependency graph and lifetimes, state and concurrency, failure behaviour, interface composition and interaction, security, observability, performance, accessibility, localization, compatibility, migration, and rollback.

Consult [`codebase-design`](../codebase-design/SKILL.md) as a reference when a public interface remains genuinely unsettled; it is a vocabulary, not a stage. Where more than one architecture meets the requirements, and the feature crosses modules or repositories, offer [competing drafts](../competing-drafts/SKILL.md) before you decide, and before you draw an architecture of your own: two or three drafters each draw `Architecture and domain` alone, a judge that drew none of them compares the drafts, and the user chooses. Start it only on the user's yes. In a run without a person, do not start it: decide, and say in your report that the architecture was not compared. Use descriptive headings and names; do not create decision or seam numbers.

Then review the feature's **scenarios** for structure the plain form handles badly: one behaviour with several variants today (payment providers, notification channels), the same conditional dispatch repeated across modules, an object with a lifecycle of states, a slow or failing collaborator to isolate. For each:

- Use the pattern or convention the rule set lists for that case — the same case, not one that merely looks like it — including the shapes its rules fix, such as how a refusal is returned. Where it lists a port for time or I/O, a new collaborator of that kind takes the same form.
- Add a new [seam](../../workflow/topics/rule-sets-and-repositories.md#rule-sets) — a place built so behaviour can vary by substitution: an abstraction others implement or override, a layer, a registry, a setting or flag that selects between behaviours — only when the requirements give it a second real case now, or name one coming in a planned feature. A test double is not a second case. A case that may come one day gets the plain form, and the specification says what would justify the seam later.
- Do nothing the rule set says otherwise — a `Not used here` line, a layer rule, a rule's invariant — unless the feature genuinely needs it. Then it is a [departure](../../workflow/topics/rule-sets-and-repositories.md#rule-sets): write it under `Departures from the rule set` as a question for the user, whose answer becomes a change to the rule set.

Record under `Architecture and domain` each seam the feature adds, with the case that earns it; each module other modules will import; each seam it considered and left out, with what would justify it later; and `Departures from the rule set`, or "None". A new entry in a pattern the rule set lists — another job handler, another table owner — is not an addition: list it in a line as within the rule set.

Done when implementation requires no important unrecorded technical choice, every seam the feature adds is named with the case that earns it, and every departure is a question for the user.

## 3. Define the test plan

Name the public boundary, observable behaviour, and test level for each important behaviour. Prefer feature or module interfaces that survive internal refactoring. State any behaviour that needs manual evidence, and why it cannot be executed.

Done when TDD can start at clear public boundaries and every acceptance criterion is covered by the plan as a whole.

## 4. Hand back

Write `<plans>/<feature-slug>/specification.md`. Report readiness to `deliver-change`; it records the plan stage. Run `npx collab-swarm validate`.

Done when the specification validates and is concrete enough to split into vertical tickets.
