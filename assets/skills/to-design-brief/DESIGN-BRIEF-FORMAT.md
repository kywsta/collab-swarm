# Design brief format

The design brief is one file for each product a person uses: one for the customer's app, one for the staff console. Start from [the template](../../workflow/templates/design-brief.md), and keep [the shape every document shares](../../workflow/DOCUMENTS.md#the-shape-every-document-shares).

## Document shape

```markdown
# <Product> design brief
## Related documents       — the other documents, by link
## Who uses it, and where  — one row for each role: device, situation, language
## Principles              — three to five, each with the choice it settles
## Shared rules            — what every surface does the same way
## Map of surfaces         — a diagram of how a user moves, then every surface in one table
## Surfaces                — one heading per surface, at the third level, in the order a user meets them
## Open questions          — a list of links to rows in the decision table
```

Surfaces are not grouped under headings of their own: every third-level heading under `## Surfaces` is read as one surface.

The header table has one line the other documents do not have:

| Item | Value |
| --- | --- |
| The design is made | In this document, in words. Or in a design tool, with a link to the file |

## Who uses it, and where

```markdown
| Role | Device | Situation | Language | What that asks of the design |
| --- | --- | --- | --- | --- |
| Participant | Their own phone, held in one hand | Standing in a crowd, in daylight, for under a minute | Burmese first | One action on each screen, reachable with a thumb. Text readable in sunlight |
| Organiser | A laptop at the stage | Sitting, for the whole event, watching numbers change | English | The numbers large enough to read from a step away |
```

One row for each role in the product requirements. The last column is what follows for the design. A row with nothing in it has not been thought through.

## Principles

```markdown
| Principle | The choice it settles |
| --- | --- |
| One vote, one tap | Choosing and confirming are one screen. A participant in a crowd does not get a second page |
| The result is the organiser's, not the room's | Nothing about the count is shown on a participant's screen while voting is open |
```

A principle names something given up. One that no product would disagree with, such as "clear and consistent", settles nothing and is left out.

## Shared rules

One table with the columns `Rule`, `What every surface does` and `Where it comes from`. The last column names a document, a decision, the design tool, or says "Proposal" for something the writer chose. A surface refers to a rule and never repeats it. A rule that needs more than two sentences gets a heading of its own under `## Shared rules`, and its cell links to it.

| Rule | What it says |
| --- | --- |
| **Screen widths** | The widths the product is made for, which comes first, and what changes between them: "made for a phone 360 points wide first; from 768 points the list has two columns" |
| **Moving through the product** | How a user gets from one surface to another and back: a bar at the bottom, a menu, a back arrow. What stays on screen everywhere |
| **Loading** | What a user sees while something is fetched, and after how long |
| **Empty** | How a surface with nothing to show looks, and that it always offers a next step |
| **Failure** | Where a failure is shown, that the user's own input is kept, and that there is always a way to try again |
| **Confirmation** | How the product says that something worked, and for how long |
| **Forms** | When a field is checked, where its error stands, and what the keyboard shows for a number or a phone number |
| **Text and language** | The languages, which comes first, what happens to a text that is missing in one, and how a long word wraps |
| **Money, dates and numbers** | How each is written, with one example. Where a capability's rules already say it, a link to that rule |
| **Photographs** | Their shape, what stands in for a missing one, and how they load on a slow connection |
| **Access** | See the table below |
| **Voice** | How the product speaks to a user, with one sentence as an example. The sentences themselves are in the product requirements |

Leave out a line the product has no rule for. When a developer cannot build without it, add it as a question.

The rules of access hold unless the project has decided otherwise:

| Rule of access | Measure |
| --- | --- |
| A thing to tap is large enough | At least 44 by 44 points, or what the platform's own guide asks |
| Text can be read | A contrast of at least 4.5 to 1 against its background, and 3 to 1 for large text |
| Text can grow | The surface still works when the user sets text to twice its size |
| Meaning does not rest on colour alone | A state such as "out of stock" has a word or a sign, not only a colour |
| Every control has a name | A screen reader says what a button does, also when the button shows only a sign |
| Nothing must be done fast | A time limit is shown, and a user who needs longer is not thrown out without a warning |

## The map of surfaces

```mermaid
flowchart LR
    LIST["See the contestants"] -- "taps a contestant" --> CHOOSE["Choose a contestant"]
    CHOOSE -- "taps Vote" --> DONE["Your vote is in"]
    CHOOSE -- "is not signed in" --> SIGNIN["Sign in with the wristband code"]
    SIGNIN -- "the code is right" --> CHOOSE
```

| Surface | What the user comes to do | Main action | Roles | Serves | Status |
| --- | --- | --- | --- | --- | --- |
| [See the contestants](#see-the-contestants) | Find the contestant they like | Open one contestant | Anyone | [See the contestants](../product-requirements/participant-app.md#see-the-contestants) | Agreed |
| [Choose a contestant](#choose-a-contestant) | Give their one vote | Vote | A signed-in participant | [Vote for one contestant](../product-requirements/participant-app.md#vote-for-one-contestant) | Agreed |

Every arrow says what the user does to follow it. Every box is a surface with a heading below.

| Status | What it means |
| --- | --- |
| `Proposed` | Written down, and the user has not agreed yet |
| `Agreed` | The user has agreed. A developer may build it |
| `Built` | The product shows it as this document says |
| `Withdrawn` | No longer part of the product. The row stays, with the decision that withdrew it |

## A surface

```markdown
### Choose a contestant

The participant looks at one contestant and gives their vote.

- **Serves:** [Vote for one contestant](../product-requirements/participant-app.md#vote-for-one-contestant)
- **Data:** [Contestant](../entity-relationships.md#contestant), [Vote](../entity-relationships.md#vote)
- **Operations:** [Cast a vote](../api/voting.md#cast-a-vote)
- **Roles:** A signed-in participant
- **Main action:** Vote
- **Comes from:** [See the contestants](#see-the-contestants)
- **Leads to:** [Your vote is in](#your-vote-is-in)
- **Status:** Agreed
- **Decisions:** None

#### Layout, top to bottom

| Region | What it holds | Why it stands here |
| --- | --- | --- |
| Photograph | The contestant's photograph, as wide as the screen | A participant knows the act by its face, not by its name |
| Name and act | The name, large. The act under it, in one or two lines | The second thing they check before voting |
| Vote button | One button, as wide as the screen, fixed to the bottom edge | The one action. It stays in reach of the thumb however long the text is |

#### States

| State | What changes on the surface | Words |
| --- | --- | --- |
| Content | As in the layout | None |
| Sending | The button shows a turning sign and cannot be tapped again | None |
| Already voted | The button is replaced by one quiet line, and the first vote's contestant is named | [Second vote refused](../product-requirements/participant-app.md#vote-for-one-contestant) |
| Voting closed | The button is replaced by one quiet line | [Voting closed](../product-requirements/participant-app.md#vote-for-one-contestant) |
| Failure | A line above the button, in the failure style. The button stays, to try again | The shared rule for failure |

#### Edge cases

| Case | What the surface does |
| --- | --- |
| A name of 60 characters | It wraps to a second line. It is never cut |
| An act of 120 characters in Burmese | It takes up to four lines. The button stays fixed, and the text scrolls under it |
| No photograph | A plain box with the first letter of the name |
| Text set to twice its size | The name wraps, the button grows taller, nothing is hidden |
```

| Part | Rule |
| --- | --- |
| The heading | What the user comes to do, in plain words. Other documents link to it, so it stays stable |
| The sentence | The one thing the user does here. A surface with two purposes is two surfaces |
| `Serves` | Every capability it serves. Never empty: a surface nothing needs is a question. One surface may serve two capabilities when the user does the same one thing in both |
| `Decisions` | The decisions in force that shaped it, or `None`. Then "Assumed:" and "Open:" with their identifiers, where there are any |
| `Data` | Every entity it shows, by its heading in the entity relationship document |
| `Operations` | Only where the project has an API contract: each operation the surface calls |
| `Main action` | Exactly one, in the state where the surface shows its content. A surface that only shows something says "None: the user reads". Where another state changes the action, its row in the states says so. An action whose word is not in the product requirements yet is named by what it does |
| `Comes from`, `Leads to` | The surfaces before and after it. They agree with the arrows of the map |
| Layout | Regions from top to bottom, as a user's eye meets them. What must be seen without moving the screen comes first. No colours and no sizes, unless the project has decided them |
| States | Every state the capability names, and any the surface adds, such as "Sending". The words are a link to the product requirements, never a second version |
| Edge cases | The longest value of each field shown, the second language, a missing photograph, larger text, a list of one and a very long list |

## A brief for part of a product

A brief may start with some of the capabilities. The map then draws each capability that is not in it yet as one box, named "Not in this brief yet:" and the capability, so that a journey can still be followed. Such a box has no heading under `## Surfaces`.

## A long brief

One surface takes about fifty lines, so a product with many surfaces passes 400 lines soon. Split it by journey:

| File | What it holds |
| --- | --- |
| `docs/design/<product>.md` | Who uses it, the principles, the shared rules, and the map with every surface in one table |
| `docs/design/<product>/<journey>.md` | The surfaces of one journey, such as ordering or reserving, under `## Surfaces` |

Each journey file links to the first file for the shared rules, and the map's table links to each surface where it now is.

## With a design tool

Where the design is made in a design tool, the pictures are the home of the layout. This document then changes in three places:

| Part | With a design tool |
| --- | --- |
| The line under the heading | A link to the file, and the name of the frame the surface is drawn in |
| The layout table | Left out. The frame shows it |
| The states and the edge cases | Kept, with one more column: whether the tool draws it, and in which frame. A state that is not drawn is a gap for the designer |

The shared rules name the design system's own names for a colour, a text style or a component, and do not copy their values.

## Open questions

A list of links to rows of the decision table, each with a few words that say what the question is about. Never a table whose first column is `Decision`: the audit reads such a table as a second definition of each decision.

```markdown
- [DECISION-9](../decisions.md): whether a participant may change their vote
```
