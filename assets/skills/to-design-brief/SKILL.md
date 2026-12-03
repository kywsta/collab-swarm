---
name: to-design-brief
description: Write or update the design brief — who uses the product and where, the rules every screen shares, the map of surfaces, and for each surface what the user comes to do, what they see first, every state and what a picture cannot show — as tables and diagrams in plain words. Use when a capability in the product requirements has no described screen, when a surface, a state or a shared rule changes, when designs in a design tool must be mapped to the capabilities, or when someone asks for the design specification. Each surface is linked to the capability it serves.
---

# Write the Design Brief

The design brief says **what a user sees and does on each surface**, and what every surface shares. The product requirements say what the product must do; the brief says how that is arranged in front of a person. Which component library draws it, and how the code is split, is decided in a feature plan's specification and the rule set.

A surface is one screen, page, dialog or message a user meets. Read [how the documents connect](../../workflow/DOCUMENTS.md#the-design-brief) and the [design brief format](DESIGN-BRIEF-FORMAT.md) before writing. This skill writes documents, not code and not pictures. Nothing enters the brief that the user did not confirm; a question may be recorded at any time, because a question changes no document's meaning.

**Who does which step.** For a change to one or two sections, you do all five steps, with no readers, no note and no writer. For a new document, or a change to three sections or more, [the work is handed over](../handing-over/SKILL.md): readers do the reading of step 1 where it is more than you will cite, you do steps 1, 2 and 5 with the handover note, and a writer with a fresh context does steps 3 and 4. The list of step 1 then says what the readers read, and before the interview you read the list of parts in the format, so that you ask for what the document needs.

## 1. Read the ground

Read `collab-swarm.yml` for `sources:`. The `design` source is where this document lives, and its `owned:` flag says where the design itself is made:

| The `design` source | The design is made | What the document is |
| --- | --- | --- |
| `owned: true` | In this repository | The design itself, in words. Two developers who read it build the same screen |
| No `owned:` flag | In a design tool | A map from each capability to its place in that tool, with what the pictures do not show |
| No `design` source yet | Not known | Ask the user. When nobody can answer now, record the question, and go on as the documents suggest: in words, here, when no design tool is connected. The default path is `docs/design/<product>.md`, named as the product requirements name the product |

Then read, in this order:

1. The product requirements: every capability, with its roles, its states, its acceptance criteria and its rules. The words a user reads are written there.
2. The business requirements: the people and roles, and the quality requirements about speed, language and access.
3. The entity relationship document: the fields a surface shows, with their rules and their longest values.
4. The decision table and the domain vocabulary: what is decided, and the word each thing has.
5. The API contract, when there is one: what each operation returns and each error a surface must show.
6. The rule set's `STACK.md`, when there is one: the platform, the component library, and a design system if the project has one.
7. The design tool, when one is connected, and the screens the code already has. They show what exists; they do not decide what should be.

Where the project does not have one of these yet, go on without it and say so.

List every capability a person meets. For each, write down who uses it, on which device, in which situation, and the one thing they come to do.

A brief may start with some of the capabilities, when the user names them. The others stay on the list, marked as not in this brief yet.

Where there is more to read than you will cite, [send readers](../handing-over/SKILL.md#send-readers) and work from their reports. Then start [the handover note](../handing-over/SKILL.md#the-handover-note) with what the material states.

Done when every such capability is on the list with its user, its device, its situation and its one purpose, or is marked as a question.

## 2. Settle the design

**For a new document or a new area, ask first whether drafts should compete.** When more than one map of surfaces would meet what is settled, and other documents will be built on it, offer [competing drafts](../competing-drafts/SKILL.md) before you work one out yourself: two or three drafters each draw the map, or the layout of a main surface, alone, a judge that drew none of them compares the drafts, and the user chooses. Offer it with what it costs, and start only on the user's yes. The shape that is chosen is then the one you show below, and you draw none of your own. A change to an area that is there needs no drafts.

Settle four things, in this order, before any single surface:

| What | What it is |
| --- | --- |
| **Who uses it, and where** | For each role: the device, the hands, the light, the connection, the language, and how much time they have. A rider outdoors with one hand free needs another screen than an owner at a desk |
| **Principles** | Three to five sentences that settle a real choice for this product: "Stock comes before price: a customer first wants to know whether they can have it." A principle that fits every product, such as "simple and clean", is left out |
| **Shared rules** | What every surface does the same way. The [format](DESIGN-BRIEF-FORMAT.md#shared-rules) lists them: the layout at each screen width, how a user moves, how loading, empty and failure look, how a form answers, how text, money and dates are written, and the rules of access |
| **The map of surfaces** | Which surfaces exist, which capability each serves, and how a user gets from one to the next |

Then, for each surface on the map, work out two things. The rest of a surface is written in step 3, after the user has agreed to the map.

1. The one thing the user comes to do, in one sentence. One surface may serve two capabilities when the user does the same one thing in both, such as paying an amount.
2. The one main action, in the state where the surface shows its content. A surface has exactly one; everything else is quieter. Where another state changes it, the surface's table of states says so.

Five rules keep a design honest:

| Rule | What it means |
| --- | --- |
| **A surface exists because a capability needs it** | A surface with no capability behind it is a question. A capability with no surface is a gap |
| **Every state has a design** | Loading, empty, content, failure and no permission, and every state the capability adds. A state with no design is a state the developer invents |
| **Real content, never filler** | Each surface is described with real values at their longest, in each language the product speaks. Filler text hides the cases that break a layout. Where the text of a language is not written yet, say so: it is a gap |
| **Access is part of the design** | The format's rules for size, contrast, text that grows, and meaning that does not rest on colour alone hold on every surface, from the first draft |
| **The words stay where they are** | A message a user reads is written in the product requirements. The brief says where it stands and how strong it is, and links to it. It does not write a second version. A control whose word is not written there yet is named by what it does, and the missing word is a gap |

A choice that is hard to change later, such as how a user moves through the product, is a proposal in the message. Once the user has agreed, it becomes a decision in force: record it with `to-decision-table`.

Sort what the sources do not answer into two kinds:

| Kind | What it is | Where it goes |
| --- | --- | --- |
| A proposal | Something you can recommend and the user can settle by saying yes: the order of what is seen, which action is the main one, how a list is cut | The message below |
| A question | A fact only the owner knows, or a choice the brief cannot be written without: whether a brand or a design system exists, which devices the staff have, a state the requirements do not describe | A row in the decision table, recorded with `to-decision-table` before you show the message, and named in the message |

A state, a message or a rule that the product requirements do not have is a gap there, and a field or an entity that the entity relationship document does not have is a gap there. This skill fills no gap in another document:

| What to do with a gap | How |
| --- | --- |
| Group it | Gaps of one kind are one question: "the words on every control and title", not one row for each button |
| Record it | One row in the decision table for each group, with `to-decision-table` |
| Link it | One link in the `Open questions` list of the document that has the gap |
| Mark it | "(open, DECISION-n)" at the place in the brief that waits for it. A part that waits for a gate says "(waits for GATE-n)" |
| Name the next step | `to-product-requirements` or `to-entity-relationships`, in the message and in the report |

Then show the user one message, and get a clear yes before writing the detail. It holds:

| Part | What it holds |
| --- | --- |
| **What the project does not have** | Each source from step 1 that is missing |
| **Who uses it, and where** | The table, one row for each role. What no document says about a role's situation is your proposal: say so |
| **Principles** | Each with the choice it settles |
| **Shared rules** | The table, each line with where it comes from: a document, a decision, the code, the design tool, or your proposal |
| **Surfaces** | The map as a diagram, and one row for each surface: its name, what the user comes to do, its main action, the roles, the capability it serves, and its status |
| **Left out** | A screen the code or the design tool has that no capability needs, and a surface you kept off the map because no capability exists for it |
| **Gaps** | Each group of gaps in another document, with its question |
| **Proposals** | Each thing you chose that no source states, where it reaches across surfaces |
| **Questions** | Each with the answer you recommend and who decides, and the questions that were already open and that the brief waits for |

A request that only names the document, such as "write the design brief for the shop", is not a yes: stop at this message.

The yes covers what the message shows: who uses it, the principles, the shared rules and the map. It does not cover the layout of each surface, which nobody has seen yet. So every surface is written with the status `Proposed`, and becomes `Agreed` when the user has read its section and said so.

When the yes came before the message, in the user's first request, it covers what the request names. Anything else is written into the document as a proposal, and a choice the brief cannot be written without is marked "(open, DECISION-n)", with a question behind it. For a small change the request itself is the yes, where every detail follows from the documents.

Write each answer into the handover note in the turn in which it is given. What the user agrees to at the end of this step is the note's `Settled` part.

Done when the user has agreed to that message, and each question that is still open is a row in the decision table.

## 3. Write the document

A change to one or two sections is written by you. A new document, or a change to three sections or more, is written by [a writer with a fresh context](../handing-over/SKILL.md#a-writer-with-a-fresh-context), from the handover note. When you are that writer, the note is your only source of what the user said.

Start from [the template](../../workflow/templates/design-brief.md) for a new document. Extend the existing document for a change.

- **Who uses it, the principles and the shared rules come first**, once. A surface never repeats them.
- **The map is a Mermaid `flowchart`**, one box for each surface, each arrow labelled with what the user does to follow it, and under it every surface as one row of a table. A capability that is not in this brief yet is a box that says so.
- **One heading per surface**, at the third level, directly under `## Surfaces`, in the order a user meets them. It is named for what the user comes to do: "Pay for an order".
- **The layout is a table, top to bottom**: each region, what it holds, and why it stands there. The first rows are what the user must see without moving the screen: decide what is seen first, second and third, and say why.
- **Each state is a row**: what changes on the surface in that state, with a link to the words in the product requirements. Every state the capability names is a row on one of its surfaces.
- **The edge cases are a table**: the case, and what the surface does with it. They are what a picture cannot show: the longest name, the largest amount, a missing photograph, text in the second language, larger text, a list of one and a list of five hundred.
- **A shared rule that a capability already states is a link**, not a second version: the form of a price stays in that capability's rules.
- **Where a proposal comes from is visible in the document**: the shared rules have a column for it, and a surface says `Proposed` until the user agrees.
- **A part that waits for an open question says so at that place**, with the decision's identifier.
- **The `Open questions` section is a list of links.** Never a table whose first column is `Decision`.

Where the design is made in a design tool, each surface names the file and the frame it is drawn in, and the layout table is left out. The states and the edge cases stay: say for each whether the tool draws it. A state the tool does not draw is a gap for the designer, and is named in your report.

Colours, typefaces and decoration are written only where the project has decided them: in a design system, in a decision, or in the user's own words. Without one of these, describe what is strong and what is quiet, and leave the look to the people who own it. A measure that is a rule of use is part of the brief: a screen width, the size of a thing to tap, how many rows a list shows before it is cut.

A brief that grows past about 400 lines is split as the [format](DESIGN-BRIEF-FORMAT.md#a-long-brief) says.

When this is the project's first design brief, add it under `sources:` in `collab-swarm.yml` as `design`, with a `label:`, the `paths:` it lives at and a `use:` line, and run `npx collab-swarm sync`. Mark it `owned: true` when the design is made in this repository.

Done when every surface on the map has a heading with its purpose, its main action, its layout or its place in the design tool, every state and its edge cases, and no table uses a word that needs decoding.

## 4. Connect it

Follow [the links every document carries](../../workflow/DOCUMENTS.md#the-design-brief):

- Under each surface, fill `Serves` with a link to every capability it serves, and `Data` with a link to every entity it shows. Where the project has an API contract, fill `Operations` with a link to each operation the surface calls.
- Write the other direction yourself: under each capability a person meets, add a `Surfaces` line with a link to each surface.
- For a first brief, add it to the `Related documents` table of the product requirements.
- For each group of gaps, add one link to the `Open questions` list of the document that has the gap.
- These three, the `Surfaces` lines, that one row and those links, are all this skill writes in another document.
- For a change, fill the decision's `Applies to` cell with a link to every surface changed here, and repair the lines the change touches. Offer the rest.

Done when every surface links to a capability and every such capability links back, in both files.

## 5. Verify and report

Where a writer wrote the document, first [hold it against the note](../handing-over/SKILL.md#hold-what-comes-back-against-the-note). Delete the note when nothing differs.

```bash
npx collab-swarm audit       # links, identifiers, and surfaces that serve no capability
npx collab-swarm impact      # the feature rows and plans the changed sections reach
npx collab-swarm validate
```

Then walk each journey of the product requirements through the brief, as the user who makes it:

| Check | Holds when |
| --- | --- |
| Every step has a surface | No step of a journey ends on a surface that does not exist. In a brief for some of the capabilities, say which steps have none yet |
| Every surface has a way on | The user can reach the next step, and can go back, from every state |
| Every state has a design | Each state of each capability is a row on one of its surfaces |
| Every message has one home | No sentence a user reads is written here in other words than in the product requirements |
| Every surface holds its longest content | The longest name, the largest amount and the second language each have a row in the edge cases |

Report in plain words:

| Part | What it says |
| --- | --- |
| **Gaps in the other documents** | A state, a message or a rule a surface needs and no capability has; a field no entity has. First, when there is one. Each goes to `to-product-requirements` or `to-entity-relationships` |
| **Surfaces** | Those added or changed, in a table |
| **Left out** | A screen the code or the design tool has that is not in the brief, and why |
| **Not drawn** | Where a design tool is the home: each state or edge case it does not draw |
| **Questions** | Those still open, with who decides each and the answer you recommend |
| **Reach** | The feature rows the change reaches |

Then suggest the next action: usually the designer or the owner who must approve it, or `to-backlog` for the features it describes.

You wrote this document, so you do not judge it. Offer `review-documents` before its status becomes `Approved`: its user advocate walks every user group through every journey.

Done when the audit and `validate` pass, every journey can be walked, the report names what changed and what it reaches, and the user knows the next action.
