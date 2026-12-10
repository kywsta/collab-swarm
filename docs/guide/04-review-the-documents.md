# Review the documents

An agent that writes a document is a poor judge of it: it reads what it meant, not what it wrote. In this page you have the documents judged by one program and three agents that wrote none of them, and you decide how each finding ends.

Review before anyone plans from a document. A contradiction found in a document costs one message; found in code, it costs a feature.

## Ask for a review

```text
Review the documents.
```

```text
Do the product requirements and the data model contradict each other?
```

`review-documents` runs the audit, then three checkers, each alone, and shows you every finding with the words it quotes.

```mermaid
flowchart LR
    AUDIT["The audit, a program"] --> CHECKERS["Three checkers, each alone"]
    CHECKERS --> RECORD["One record of findings"]
    RECORD -- "the documents already hold the answer" --> REPAIR["A repair, after you approve the change list"]
    RECORD -- "only the owner can choose" --> DECISION["An open question in the decision table"]
    RECORD -- "only real users can show it" --> TEST["An open question that names the smallest test"]
    REPAIR -- "checked again, at most three rounds" --> CHECKERS
```

## Who checks what

| Who checks | The question | What it finds |
| --- | --- | --- |
| `npx collab-swarm audit` | Do the links, identifiers and decision rows hold together? | A broken link, an identifier defined twice or never, a business requirement no capability mentions, an operation or surface that serves no capability, an entity that does not say what creates it |
| Consistency checker | Would two careful readers build the same product? | Two values for one fact, a decision the documents do not follow, one word with two meanings |
| User advocate | Can every user group get through every journey as written? | A user who is stuck, lost or excluded, a situation nobody described |
| Domain expert | Built exactly as written, would this reach its goals in the real world? | A goal nothing causes, a design that contradicts the project's own research, a reward that points the wrong way |
| Mockup checker *(UI-impacting scopes only)* | Do the configured UI mockups (`html` or `figma`) agree with the domain documentation? | Copy, state, flow, field, rule, or permission contradictions between mockups and domain documents |

The audit is a program, so you can run it alone at any time:

```bash
npx collab-swarm audit                                   # every document
npx collab-swarm audit docs/product-requirements/app.md  # one document
```

## Tell the checkers about your project

The domain expert and the user advocate need to know your field and your users. The first time it runs, `review-documents` asks you and writes the answers into `collab-swarm.yml`:

```yaml
team:
  domainExpert:
    field: Teaching English as a foreign language to children and adults
    evidence:
      - docs/reference/**/*.md               # the research this project relies on
  userAdvocate:
    users:
      - docs/business-requirements/**/*.md   # where the user groups are described
```

The better the evidence, the sharper the domain expert. A checker with no research to hold the design against can only report what contradicts common knowledge.

## Every finding quotes the document

A finding names the place, the exact words, and the words or the fact they conflict with. The agent you talk to opens every quoted place before you see it, and drops a finding whose quote is not there. An opinion with no quote is not a finding.

## How a finding ends

Every finding ends one of three ways, and you choose:

| End | When | What happens |
| --- | --- | --- |
| **Repaired** | The documents already hold the answer | The agent shows a change list. Nothing changes before you approve it |
| **A decision row** | Only the owner can choose | The question goes into the decision table, with a working assumption if you give one |
| **Dismissed** | You disagree with the finding | It is kept with your reason, so it is not raised again |

A finding that only real users can settle becomes an open question that names the smallest test that would answer it. The checkers are readers: they can show that a design contradicts itself, its users or its evidence. They cannot show that real users succeed, and the report says so.

## The findings are a file

Each review keeps its record in `.collab-swarm/reviews/<scope>.md`: a work list first, then one block per finding. A program reads it:

```bash
npx collab-swarm reviews           # every open finding
npx collab-swarm reviews --check   # exits 1 while a finding blocks approval
```

The delivery loop reads the same record. A feature planned from a document with an open blocking finding waits until the finding ends.

## Approve a document

A document starts as `Draft`, moves to `In review`, and becomes `Approved by <name> on <date>` only after a review in which every checker passes and you say so. A later decision that changes it sends it back to `In review`.

```mermaid
flowchart LR
    DRAFT["Draft"] --> REVIEW["In review"]
    REVIEW -- "a finding is repaired, or becomes a decision row" --> REVIEW
    REVIEW -- "every checker passes, and you say so" --> APPROVED["Approved"]
    APPROVED -- "a decision changes it" --> REVIEW
```

No agent writes your approval for you. Approval is yours.

## Align UI mockups

When `mockups:` is configured in `collab-swarm.yml` and a review scope impacts the UI, `review-documents` runs the conditional read-only `mockup-checker` pass alongside the three document checkers (and you can run `align-mockups` directly at any time):

| Mockup kind | What happens when contradictions are found |
| --- | --- |
| `html` (local HTML/CSS/JS in `mockups/`) | The agent reports every contradiction, asks you which side is right (mockup inconsistency vs outdated domain documentation), shows a concise change summary, updates the HTML/CSS/JS mockups on your approval, and runs `mockups.check` if configured |
| `figma` (external Figma designs) | The agent reports every contradiction, asks how to align them, updates domain documentation if settled, and lists exact Figma frames for you to update manually — agents never edit Figma files |

Non-UI scopes skip mockup checking completely.

## Keep the cost in check

Each checker reads the whole scope. In the first trial, three checkers on one document of 2,300 lines used about 860,000 tokens. So the skill keeps a scope to about 3,000 lines and tells you how many scopes a full review needs.

To spend less:

- **Review what changed.** After a decision, ask for the changed sections and the sections that link to them, not the whole set.
- **Run the audit first.** It is free, and it finds the mechanical problems before an agent reads anything.
- **Split long documents.** A file past about 400 lines is split by product area, which also makes scopes smaller.

Next: [Plan the backlog and claim work](./05-plan-the-backlog.md).
