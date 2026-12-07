# Plain Names and Session Naming

Part of the [workflow contract](../WORKFLOW.md). Covers how agents speak to humans in conversation and how sessions are named after claiming a feature.

## Plain names

Everything said to the user in conversation — a plan presentation, the delivery board, a ticket handback, a review, or a completion report — is written for someone who has never opened the registers. The registers key their rows with identifiers: document numbers, decisions such as `DECISION-6`, gates such as `GATE-2`, milestones such as `MILESTONE-6` — or, in an older register, the short forms `D6`, `G2` and `M6`, which the board reads as the same rows. Inside a document those keys are citations a reader can follow; in conversation they are noise. Speak in **plain names**: say what the row is about, and let the key trail once in parentheses as the handle for finding it. The check is to delete every id from the sentence: it must still tell the reader what is meant.

| Register key | Plain name |
| --- | --- |
| a document and section number | the document and the heading: "the analytics requirements, under *Acceptance criteria*" |
| `DECISION-6` | the question itself and who answers it: "Product has not yet said which unmeasured metrics the rewrite must instrument (DECISION-6)" |
| `GATE-2` | what is awaited and who owns it: "the customer API contract from Backend (GATE-2)" |
| `MILESTONE-6` | the milestone by name: "the account and measurement milestone (MILESTONE-6)" |
| a working assumption | what is assumed now, and what the answer would change |
| a ticket slug | the ticket's title |

A plan presentation, before and after:

> Sources. Requirements 23 sections 2.2, 3.2, 4.1 and 5, plus delivery principle 5. Open questions. DECISION-6 stays open and the plan follows its working assumption. I raised DECISION-22 in the decision table.

> Sources. The analytics requirements: their acceptance criteria, the browsing events, the defects in what fires today, and the data and privacy rules, plus the delivery plan's principle that analytics is designed in from the first milestone. Nothing from the design index or the API contract, since the feature renders nothing and events leave through adapters that arrive with the account and measurement milestone. Open questions. Product has not yet said which unmeasured metrics the rewrite must instrument (DECISION-6); the plan builds on the developers' working assumption, the current taxonomy, so a different answer changes one routing row or one key. I added a question to the decision table (DECISION-22): the requirements require failure events but never say which event family they belong to. It does not block this port, and Product must answer it before the instrumentation feature names its first failure event.

The names come from the sources themselves: a document's title and headings, the decision table's question column, the gate tracker's title and owner cells, the milestone headings in the delivery plan, and ticket titles. `npx collab-swarm status` already prints them beside each id. Plan documents keep citing path, heading, and decision id, because they are looked up later; this section governs what is said to the user.

## Session name

A session that has claimed a row is about that feature from then on, and the name it carries in the agent's session list should say so. Sessions opened through `whats-next` otherwise all keep the question that started them — "What's next?", "Find next development task" — and a developer holding six of them cannot tell which one carries the work they want.

Rename on the claim, not before: until a row is claimed the session really is a board reading, and a claim that loses the race renames nothing. Take the name from the claimed row: its title in [plain names](#plain-names), cut to the few words that identify it when the register's title is a whole sentence. "Guest home screen", not "A guest can browse the catalogue before signing in", and not `guest-home`. Add nothing that moves — no stage, no status, no lane, no id — or the name is stale by the next commit.

Do it with whatever the host offers for naming or titling the current session — in the Claude Code desktop app that is `set_session_title` on `self`, and other hosts name theirs differently or have none. Hosts that offer nothing simply skip it: the session name is a convenience for the human's list, it is never what records the claim, and it is never worth asking the user about.
