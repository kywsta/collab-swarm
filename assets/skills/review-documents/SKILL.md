---
name: review-documents
description: Run audit and three independent read-only checkers over project documents before approval. Use when asked to review documents.
---

# Review the Documents

A document is judged by someone who did not write it. This skill coordinates that review: one program and three checkers read the documents, and every finding ends as a repair, a row in the decision table, or a dismissal the owner gave a reason for.

| Checker | The question it answers | Its brief |
| --- | --- | --- |
| Consistency checker | Do the documents agree with each other and with the decisions in force? | [CONSISTENCY-CHECKER.md](CONSISTENCY-CHECKER.md) |
| User advocate | Can every user group get through every journey as it is written? | [USER-ADVOCATE.md](USER-ADVOCATE.md) |
| Domain expert | Built exactly as written, would this reach the goals it promises in the real world? | [DOMAIN-EXPERT.md](DOMAIN-EXPERT.md) |
| Mockup checker *(only when `mockups:` is configured and the scope impacts the UI)* | Do the UI mockups (`html` or `figma`) agree with the domain documentation? | [MOCKUP-CHECKER.md](../align-mockups/MOCKUP-CHECKER.md) |

```mermaid
flowchart TD
    SCOPE["1. Fix the scope and the team settings"]
    AUDIT["2. Run the audit"]
    CHECK["3. Run the three checkers"]
    MERGE["4. Verify and merge the findings"]
    REPAIR["5. Present, then repair with approval"]
    AGAIN["6. Check again"]
    REPORT["7. Report"]

    SCOPE -- "a list of files" --> AUDIT
    AUDIT -- "mechanical findings" --> CHECK
    CHECK -- "three reports" --> MERGE
    MERGE -- "one record" --> REPAIR
    REPAIR -- "changed sections" --> AGAIN
    AGAIN -- "new findings, at most three rounds" --> MERGE
    AGAIN -- "every checker passes" --> REPORT
```

**The checkers are independent.** Each one runs as a read-only sub-agent with a fresh context: it receives its brief and the paths to read, and nothing of this conversation. Launch all three in a single message and wait for the three reports. Where the tool has named sub-agents, use `consistency-checker`, `user-advocate` and `domain-expert`; otherwise give a general read-only sub-agent the brief file as its instructions. When the host has no sub-agent facility, run the three passes yourself one after another, reread the documents from disk for each, and say in the report that the checks were not independent.

**This skill decides nothing about the product.** It never changes a document without an approved change list, and it never settles a finding that needs a decision. Read the [findings format](FINDINGS-FORMAT.md) and [how the documents connect](../../workflow/DOCUMENTS.md) before starting.

## 1. Fix the scope and the team settings

Read `collab-swarm.yml`: `sources:` for the documents, `team:` for what the checkers need to know, and `mockups:` for any configured UI mockups (`html` or `figma`). Note whether this scope impacts the UI: only UI-impacting scopes run the conditional `mockup-checker` pass.

Name the scope as a list of files. A review of everything is a list of scopes, one product area at a time, each with the shared documents every area depends on:

| The request | The scope |
| --- | --- |
| "Review this document" | That file, and the sections of other documents it links to |
| "Review the check-in area" | The area's business and product requirements, the entities it uses, the decisions that apply to it |
| "Review the documents", for a large project | One scope per product area, in the order the delivery plan builds them. Finish one before starting the next |

Keep one scope to what a checker can read with care in one sitting: about 3,000 lines of documents, the shared ones included. Each checker reads the whole scope, so a review costs three full readings. Tell the user the number of scopes before starting a review of everything.

Then check the team settings. Ask the user for whatever is missing, one question at a time, write the answers to `collab-swarm.yml`, and run `npx collab-swarm sync`:

```yaml
team:
  domainExpert:
    field: Teaching English as a foreign language to children and adults
    evidence:
      - docs/reference/**/*.md
  userAdvocate:
    users:
      - docs/business-requirements/**/*.md
```

| Setting | The question to ask | When the user has none |
| --- | --- | --- |
| `domainExpert.field` | "What must this product be good at in the real world, in one sentence?" | The domain expert cannot run. Say so in the report |
| `domainExpert.evidence` | "Which documents hold the research or the rules of that field this project relies on?" | Leave it empty. The expert then judges from general knowledge of the field and marks every finding as such |
| `userAdvocate.users` | "Which document describes the user groups?" | The user advocate reads the business requirements, and reports `Blocked` when no group is described anywhere |

Done when the scope is a list of file paths, and the field, the evidence and the user-group documents are recorded or the user has said there are none.

## 2. Run the audit

```bash
npx collab-swarm audit
```

The audit finds what a program can find: a link to a file or a heading that does not exist, an identifier defined twice, an identifier cited and never defined, a business requirement no product requirement mentions, a decision in force that names no document, and a document too long to hold in one reading. Each line it prints becomes a finding with the checker `Audit`. A problem line is `Blocks approval`; a point to look at is `Should fix`.

Do not repair them yet. They go into the same change list as everything else.

Done when the audit has run on the documents as they are on disk, and every line it printed is listed as a finding.

## 3. Run the three checkers

Give each checker:

- its brief file;
- the scope, as file paths;
- the path of the decision table and of the domain vocabulary, when the project has them. When the decisions are kept somewhere else, name that file and every section of it that holds decisions, not only the first ones;
- its team settings: the field and the evidence paths for the domain expert, the user-group paths for the user advocate;
- the audit's output, so it does not report the same thing;
- the findings already dismissed for this scope, from the review record, so it does not raise them again.

Do not give a checker this conversation, your own opinion of the documents, or another checker's findings. A checker that was told what to find will find it.

Each checker returns a verdict, a coverage list and its findings, as the [findings format](FINDINGS-FORMAT.md#what-a-checker-returns) says. A report without a coverage list is rerun: a `Pass` that does not say what was read is not a pass.

**Conditional UI mockup check:** When `mockups:` is configured in `collab-swarm.yml` **and** this scope impacts the UI, also launch `mockup-checker` (brief: [`../align-mockups/MOCKUP-CHECKER.md`](../align-mockups/MOCKUP-CHECKER.md)) in parallel with the three checkers, giving it `mockups.kind`, only the mockup files or Figma frames connected to the scope, the scope's domain documents, and dismissed findings. Skip `mockup-checker` when `mockups:` is not configured or the scope has no UI impact.

Done when three reports are back (plus the mockup checker report when UI is impacted), each with a verdict, a coverage list and findings, or a checker that could not run is named with the reason.

## 4. Verify and merge the findings

Open every place a finding cites, and confirm the quoted words are there. Drop a finding whose quote is not in the document, and count it in the report as not confirmed. A checker can misread; the user must never be shown a contradiction that does not exist.

Then merge:

- Two checkers that found the same place become one finding that names both.
- Number the findings `FINDING-1`, `FINDING-2`, in order of severity.
- Give each one a route:

| Route | When | What will happen to it |
| --- | --- | --- |
| `Repair` | The documents already hold the answer: a decision in force, or the document that is the home of that fact | A change to the document that is wrong |
| `Decision needed` | The documents cannot settle it: two statements disagree and no decision says which is right, or something is missing that only the owner can choose | An open question in the decision table |
| `Evidence needed` | Nobody can settle it by reading: it depends on how real users behave | An open question whose row names the smallest test that would answer it |

A repair that needs even one detail no document holds — a line of wording, a picture, a number — is `Decision needed`. Prepare the edit anyway, and make the missing detail the question.

Write the result to the review record, `.collab-swarm/reviews/<scope>.md`, in the [findings format](FINDINGS-FORMAT.md#the-review-record), with its `What to do next` section: the questions for the owner in the order to answer them, and the tests that would give the missing evidence.

Done when every finding has been checked against the text, has a severity and a route, and is in the review record with a work list a reader can act on.

## 5. Present, then repair with approval

Before showing anything, finish the [change list](FINDINGS-FORMAT.md#the-change-list): one numbered edit per sentence that changes, with the words there now, the words to change them to, and the rule the edit follows. Then search every source, and the designs and mockups, for the old wording, and list each place the change list does not reach: a repair in one document leaves the same sentence standing in three others.

**Aligning UI mockups:** When `mockup-checker` found contradictions (or approved document changes impact UI-visible screens, states, or wording) and `mockups:` is configured, hand mockup alignment to [`align-mockups`](../align-mockups/SKILL.md):

- Never assume whether the mockup or the domain documentation is right — conflicts can come from inconsistency in the mockups or from domain documentation that has not caught up with changes made in the mockups. Ask the user to settle each contradiction first.
- When `mockups.kind` is `html`, show a concise change summary for the affected HTML/CSS/JS mockup files and update them on user approval (running `mockups.check` when configured).
- When `mockups.kind` is `figma`, report the contradictions and list the exact Figma frames for the user to update manually — agents never edit Figma files.

Show the user, in this order: the three verdicts in one table, the count of findings by severity, every finding that blocks approval in full, and the change list. Then wait.

On approval:

- **Repair** — change the document with the skill that owns it ([`to-business-requirements`](../to-business-requirements/SKILL.md), [`to-product-requirements`](../to-product-requirements/SKILL.md), [`to-entity-relationships`](../to-entity-relationships/SKILL.md), [`to-backlog`](../to-backlog/SKILL.md)), and cite the decision the repair follows. Record the change the way the document already records changes: a version field, a version note, a change log.
- **Decision needed** and **Evidence needed** — add the question with `to-decision-table`. Propose a working assumption only when work can continue without the answer.
- **A finding the owner dismisses** — set its status to `Dismissed`, with the owner's name and reason. When the reason is a choice a later reader would question, record it as a decision too, so no checker raises it again.

A finding is never deleted, never repaired without approval, and never settled by the coordinator.

Done when every finding the user ruled on is `Repaired`, a row in the decision table, or `Dismissed` with a reason, and the review record says which.

## 6. Check again

A repair can break something else. Run the audit again, then rerun only the checkers whose findings led to a change, on the changed sections and the sections that link to them. Merge what they return as in step 4.

A second reading costs as much as the first one did for those sections. Give the checker the changed sections and what links to them, never the whole scope again. When the user puts the second reading off, the record says so in its work list: an unread repair is not a checked one.

Stop after three rounds. A finding that comes back after its repair twice is not a wording problem: send it to the owner as a question.

Done when every checker reports `Pass` on the scope, or every finding still open is a question in the decision table.

## 7. Report

```bash
npx collab-swarm audit
npx collab-swarm reviews     # every open finding, and whether one still blocks approval
npx collab-swarm validate
```

Report in plain words, with one table:

| Checker | Verdict | Findings | Repaired | To the decision table | Dismissed |
| --- | --- | --- | --- | --- | --- |

Say what was not checked and why: a checker that was blocked, a scope still waiting, checks that were not independent. Say that the checkers are readers: they can show that a design contradicts itself, its users or its evidence, and they cannot show that real users succeed.

A document's status becomes `Approved` only by the owner's word, and only after this review ended with every checker at `Pass` or with every open finding in the decision table. When every finding in the review record is closed, remove the record in the same commit as the last repair: Git keeps it, and the decision table keeps what was decided.

Then suggest the next action: the question the owner must answer first, the next scope to review, or the feature rows that can now be planned.

Done when the audit and `validate` pass or their remaining lines are named, the record's work list matches what `reviews` prints, the user has the table, and the next action is stated.
