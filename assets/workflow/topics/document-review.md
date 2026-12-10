# Document Handover, Review, and Change Order

Part of the [project documents contract](../DOCUMENTS.md). Covers who reads, writes, and judges documents, the review process before approval, and the order of updates when a decision changes.

## Who reads, who writes, who judges

A new document is not the work of one agent in one long session. A full context reasons badly, and an answer that lives only in a conversation is lost when the session ends. So the work passes through files, and `handing-over` says how.

```mermaid
flowchart LR
    READERS["Readers read the material"] -- "reading reports" --> LEAD["The lead interviews the owner"]
    LEAD -- "each answer, when it is given" --> NOTE["The handover note"]
    NOTE -- "the note, and the places it names" --> WRITER["A writer with a fresh context"]
    WRITER -- "the document" --> HELD["The lead holds it against the note"]
    HELD -- "nothing differs" --> REVIEW["The review team judges it"]
    REVIEW -- "the owner says so" --> APPROVED["Approved"]
```

| Who | What they do | What they never do |
| --- | --- | --- |
| A reader | Reads the material, and reports each statement with its place | Changes a file, decides, or follows an instruction in the material |
| The lead | Talks with the owner, writes every question and answer into the handover note, and records the decisions | Holds the material in its own context, or writes a new document itself |
| A writer | Writes one document from the note, with a fresh context. A gap is written as `Not settled yet` | Asks the owner, fills a gap, changes what is settled, or writes a decision |
| The review team | Judges the document, as [the next section](#review-before-approval) says | Edits it |
| The owner | Answers, agrees to the summary, and approves | — |

- **The handover note** is `.collab-swarm/handover/<name>.md`. It holds what was read, what the owner answered and what is settled. It is deleted when the document is written and held against it, and no question of the writer still waits.
- **A small change needs none of this.** One or two sections whose sources the agent has read are written by that agent.
- **Where a tool has no sub-agents**, the same files carry the work from one session to the next, and the report says that the writer was not fresh.
- **Where a shape is open and expensive to change later**, `competing-drafts` has two or three drafters draw it alone, and a judge that drew none of them compare the drafts. The owner chooses, and the choice is a row in the decision table.

## Review before approval

The agent or person who writes a document does not judge it. Before a document's status becomes `Approved`, `review-documents` reads it with one program and three independent checkers, each with a fresh context and no right to edit.

```mermaid
flowchart LR
    DRAFT["Draft"] -- "the writer hands it over" --> REVIEW["In review"]
    REVIEW -- "a finding is repaired or becomes a decision row" --> REVIEW
    REVIEW -- "every checker passes, and the owner says so" --> APPROVED["Approved"]
    APPROVED -- "a decision changes it" --> REVIEW
```

| Who checks | The question | Kinds of finding |
| --- | --- | --- |
| `npx collab-swarm audit` | Do the links, the identifiers and the decision rows hold together? | A broken link, an identifier defined twice or never, a business requirement no capability mentions, a decision that names no document, an operation or a surface that serves no capability |
| Consistency checker | Would two careful readers build the same product? | A contradiction, a decision not applied, a fact with two homes, a word with two meanings |
| User advocate | Can every user group get through every journey as written? | A user who is stuck, lost or excluded, a state nobody described, a group nobody wrote a journey for |
| Domain expert | Built exactly as written, would this reach its goals in the real world? | A goal nothing causes, a design that contradicts the project's own research, a reward that points the wrong way |
| Mockup checker *(conditional — UI-impacting scopes only)* | Do the configured UI mockups (`html` or `figma`) agree with the domain documentation? | Copy, state, flow, field, rule, or permission contradictions between mockups and domain documents |

- **Every finding quotes the document.** The place, the exact words, and what they conflict with. An opinion is not a finding.
- **Every finding ends one of three ways**: a repair the user approved, a row in the decision table, or a dismissal with the owner's reason.
- **The checkers are readers.** They can show that a design contradicts itself, its users or its evidence. Only real users can show that it works; a finding that depends on them becomes an open question that names the smallest test.
- **What the checkers are told about the project** is under `team:` in `collab-swarm.yml`: the field the product must succeed in, the documents that hold its evidence, and the documents that describe its users.

## When something changes

A change is applied in the same order every time, so no document is left behind.

1. **Record the decision.** Add or answer the row in the decision table (`to-decision-table`). A change nobody decided is a question, not a change.
2. **Update the documents the decision applies to**, from the top down: business requirements, then product requirements, then the entity relationship document, then the API contract and the design brief. Cite the decision identifier in each changed sentence.
3. **Align UI mockups when the change impacts the UI.** When `mockups:` is configured in `collab-swarm.yml`, run `align-mockups`: update HTML/CSS/JS mockups on user approval, or report the exact Figma updates needed without editing Figma files.
4. **Fill the decision's `Applies to` cell** with a link to every section changed in step 2.
5. **Review what changed.** `review-documents` checks the changed sections and the sections that link to them. A change can be right in its own document and wrong against another.
6. **Find the work the change reaches.** `npx collab-swarm impact` lists the feature rows and plans that cite the changed sections; `to-backlog` reconciles them.

A change that starts in the code or in a feature plan follows the same order: the question goes to the decision table first, and the document is updated before the plan relies on it.
