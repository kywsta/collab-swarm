---
name: to-rules
description: Research and write the rule set one repository is built by — its stack profile, its architecture and the patterns it uses, and path-scoped rules, from its own code, its technical documents and best practice for the exact versions it uses — or bring an existing set up to date. Use when a repository's stack is decided but it has no rule set, when `npx collab-swarm rules` reports one behind its code, when a provisional set's first feature is complete, when a framework or library becomes load-bearing, or when the same review finding keeps returning.
---

# Research the Rule Set

Write down what one repository is built by, so every agent working in it follows the same conventions instead of its own priors. Read the [workflow contract](../../workflow/WORKFLOW.md), the [rule set format](RULESET-FORMAT.md), and `writing-for-agents` before writing anything.

A rule set is written from evidence: what the code already does, what the project's technical documents decided, and what the official guidance says for the versions in its lockfile. A rule that would still be true pasted into another project restates documentation and costs tokens on every matching file; a rule that names this repository's parts is the whole value. The exception is guidance for these exact versions that agents trained on older ones get wrong — a framework's new idiom, a removed API — which earns a line. The set is meant to be researched again as the repository grows — each pass starts from what the last one recorded.

**Not before the stack is decided.** While the project is still writing its product requirements, there is nothing to research: no versions, no layout, no code. A repository's stack is [decided](../../workflow/WORKFLOW.md#rule-sets) once a technical document or the user names it, or the repository has a manifest. Until then, say that nothing decides it yet and what would — a technical document naming the stack, or the user naming it now — and stop. When the user names it in reply, continue in the new mode with their words as the technical document: quote them, dated, under `## Sources`, and take versions from the majors they named.

## 1. Choose the repository and read where it stands

Name the repository from `repositories:` in `collab-swarm.yml`, or `root` for this one. When the user did not say which, run `npx collab-swarm rules` and propose the one most behind.

```bash
npx collab-swarm rules <name>
```

Its verdict says where the set stands: **no stack yet** (no manifest — check the technical documents before stopping), **no rule set** or **pack baseline only** (a first pass, in the new or built mode by the list below), **written, but the research was never recorded** (a first pass when there is no `STACK.md` yet, keeping the rules already there; otherwise a revisit), **behind the repository** (a revisit in the built mode, with what moved since the last one: packages added, removed or moved a major version, and rules whose globs match no file), or **provisional** (checking it, with what moved since). Read the existing set under `.collab-swarm/rules/<name>/`. When the repository has a baseline pack (`packs:` under it), read that pack's rules too: the set builds on them and overrides one only by writing a rule of the same file name.

Pick the **mode** from what the repository holds:

- **Checking a provisional set** — `STACK.md` has a `## Provisional` section. This mode wins whenever the section exists. Check each line it lists against the features built since, as step 2 says.
- **New** — the stack is decided, but no feature is built end to end yet: a scaffold, a placeholder, configuration. The technical documents and the official guidance are the main evidence, and the set is written as [provisional](RULESET-FORMAT.md#a-set-written-before-the-code).
- **Built** — at least one feature is built end to end. The code is the main evidence.

Done when the repository, its directory, its baseline, the mode, and the scope of this pass — everything, or only what moved — are known.

## 2. Read the repository

Work in the repository's own directory. Read, in order:

1. The dependency manifests and lockfiles: the exact versions in use.
2. The build, format, lint, analysis and test configuration, and the CI pipeline: what the repository already enforces mechanically, which a rule must not repeat.
3. The instructions it already carries. Agent files — `AGENTS.md`, `CLAUDE.md`, `.cursor/rules`, framework guidelines such as Laravel Boost's — and the `use:` line of every source in `collab-swarm.yml` are loaded already: align with them, and never copy them into the set. A contributor section of the README ("how a feature is added") is not loaded: a rule may restate its invariants, one line each, citing the section by name rather than by link, since the rule is published elsewhere — refer to skills by name too. Where the code breaks a README invariant, that is a question for step 4, like any other two ways; only an invariant the research wrote itself is narrowed to fit the code.
4. The technical documents `sources:` names — the architecture, the stack, the non-functional requirements — and the decisions register in the backlog file: what the project decided before or beside the code.
5. The code: two or three features built end to end — all of them, when there are fewer — followed through every layer they touch. In the new mode, read the scaffold.

Record, for each load-bearing library: what this repository uses it for, which directories it lives in, and the convention the code holds it to that the library does not require. Where the code does one thing two ways, the newer is the way the most recently built features use (`git log` on their files); when recent features use both, that is a question for step 4 — which one new code follows.

Record the **architecture** the code holds to. Test each claim with a search before writing it down, and every rule invariant too: one existing code breaks is narrowed until it holds, or written as binding new code only and said so.

- the layers, the direction their imports point, and any stated exception;
- where the business rules live and what stays out of them;
- each design pattern in use, with the case in this repository that earns it — judged by the [seam](../../workflow/WORKFLOW.md#rule-sets) rule: two implementations, one and a stand-in for local runs, a port to time or external I/O, or a layer rule it serves. An abstraction with one implementation and none of these is not listed: name it in the proposal as a candidate to inline when it is an exception, or as a convention to keep or retire when the code does it consistently;
- where state lives — stores, contexts or providers, the URL, browser storage — and which kind each concern uses;
- what the code goes without: a layer or pattern the stack often has and this repository does not.

In the new mode, take each of these from the technical documents. Where they do not decide one — the layers or the layout, say — write "not decided yet: the first feature settles it" rather than inventing it, and scope rules by kind of file (`src/**/*.test.ts`) until the layout exists.

**Checking a provisional set.** For each line its `## Provisional` section lists — each invariant of a listed rule separately — look at the features built since:

- **confirmed** — a feature does it this way, or, for a `Not used here` line, built what it needed without it: drop it from the list; the line stands.
- **settled** — it said "not decided yet" and a feature decided it: write what the feature did, and drop it.
- **contradicted** — the features do it another way: rewrite the line to what the code does, or put it to the user in step 4 when a technical document or the user decided it.
- **not reached** — no feature has touched it yet: it stays listed, by name.

Also bring `Built with` up to date with what moved. Update the section's checked line, and remove the section once nothing is left in it.

On a revisit, read only what moved, plus the files the dead rules were meant to cover.

Done when every load-bearing library is named with its version, purpose, directories and convention, the architecture is written down with its evidence, and at least two features (or all there are) have been traced through every layer — or, in the new mode, the technical documents have been read for every Architecture line.

## 3. Research best practice for these versions

For each load-bearing framework and library, read its official documentation for the version in the lockfile — or the manifest's range, when there is no lockfile yet, saying so — from the library's versioned docs where it keeps them, since its front page may describe a newer major, and the upgrade guide or release notes for any major version that moved since the last pass. Prefer primary sources — the project's own docs, its maintainers' guidance, the configuration of its own linters — over articles and summaries. Note each source with its title, URL and the version it describes.

Read the stack's own guidance on structure too — the framework's recommended layout, and the architecture its maintainers document; a library that prescribes none leaves the layout to the code and the technical documents — and weigh it against the size of this repository. A pattern or layer earns a place for a case this repository has or its technical documents commit to, not for the cases a larger project might have; record the rest under `Not used here` rather than as a rule.

Sort what you find against the code:

- **Already done here** — the rule records this repository's own form of it.
- **Not done, and harmless to start** — a candidate rule for new code.
- **Contradicts what the code does** — a question for the user, never a rule decided here: adopt it for new code, keep the current convention, or plan a migration. When a technical document or a decision already chose against the guidance, follow it and cite it; there is nothing to ask.
- **The code does it two ways**, or **a technical document decides it and the code does otherwise** — a question too: which one new code follows.

When the session has no web access, or the user asks to skip it, say so, research from the repository alone, and mark the set so the next pass completes it.

Done when every candidate rule has evidence from the code, a cited source, or both, and every conflict is written down as a question.

## 4. Propose the set

Present it in one message before writing anything, in [plain names](../../workflow/WORKFLOW.md#plain-names), shorter than the set it proposes — evidence as the search or file that shows it, not the search output:

- the stack profile, in a few lines, and the architecture: layers, where domain logic lives, the patterns with the case each serves, and what is not used here;
- each rule to add, change or retire: its concern, the directories it covers, its invariants in a line, and its evidence;
- each conflict — between best practice and the code, or between two ways the code does one thing — with the options;
- in the new mode, what stays provisional, and each Architecture line the documents left undecided;
- when checking a provisional set, only the settled and contradicted lines, and what stays listed; confirmed lines are reported, not asked about;
- any skill worth writing, and why a rule cannot hold it — usually none.

A rule whose `origin` is `team` is shown with the change proposed and left as it is unless the user agrees. Ask about anything the code leaves genuinely ambiguous; ask nothing the code answers.

Done when the user has agreed the architecture, the rules, the answer to every conflict, and any skill.

## 5. Write it

Write `.collab-swarm/rules/<name>/` following the [rule set format](RULESET-FORMAT.md): `STACK.md` with its `## Architecture` section, one rule per concern with `origin: research`, and a skill only where step 4 agreed one. In the new mode, end `STACK.md` with its `## Provisional` section, listing every rule and Architecture line no code shows yet. Globs are relative to the repository. Retire a rule by deleting its file, and say why in the commit message.

Done when every agreed rule and the profile are written, and nothing that was not agreed is.

## 6. Verify and record

```bash
npx collab-swarm sync                 # publish the set into every agent target
npx collab-swarm validate             # origins known, globs not doubled, no name clashes
npx collab-swarm steps --rules        # each rule, and the steps it governs
npx collab-swarm rules <name>         # no rule matching no file, except the provisional ones it lists
npx collab-swarm rules <name> --record
```

`--record` notes what the repository depends on now, so the next `npx collab-swarm rules` reports only what moves after this pass. Run it last, once everything above passes.

Report, in [plain names](../../workflow/WORKFLOW.md#plain-names), the architecture and the conventions the set now holds and where each applies, what is still provisional, what was adopted from guidance and its source, the conflicts and how the user settled them, what was left for a later pass, and the commands run. Commit the rule set, its `research.json` and the published files together.

Done when the set is published, every command above passes, the research is recorded, and the user knows what changed.
