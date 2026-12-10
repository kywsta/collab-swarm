---
name: to-requirements
description: Write feature requirements grounded in configured sources of truth.
disable-model-invocation: true
---

# Write Feature Requirements

Write product behaviour into one readable `requirements.md`. Read the [workflow contract](../../workflow/topics/feature-planning.md#sources-of-truth) and [requirements format](REQUIREMENTS-FORMAT.md). When invoked by `deliver-change`, it owns plan status.

## 1. Gather feature sources

Read `collab-swarm.yml` first: `sources:` declares which kinds of truth this project has, where each lives, and which are required. Then read them.

- **business** — find the business rules and requirements the feature must obey, and cite each by its identifier.
- **product** — find the requested feature and cite the file and heading.
- **data** — find the entities the feature reads or writes in the entity relationship document, and cite each entity heading. An entity or a field the feature needs and the document lacks is added with [`to-entity-relationships`](../to-entity-relationships/SKILL.md) before the plan relies on it.
- **design** — search the index for every matching screen, component and node reference. Cite the index path, matching rows, and the references UI work will need. An index is a map, not the design: open the linked node when visual or interaction detail matters and the connector is available, and mark detail unverified when it is not.
- **mockups (`mockups:` in `collab-swarm.yml`)** — when configured **and** the feature impacts the UI, inspect the relevant HTML/CSS/JS mockup files (`kind: html`) or Figma frames (`kind: figma`) alongside the domain documentation. If any contradiction appears between the mockups and the domain documentation, stop and run [`align-mockups`](../align-mockups/SKILL.md) to report it, ask the user which side is right, update domain documents and/or approved HTML/CSS/JS mockups (never edit Figma files), and continue from the aligned sources. Skip mockup checks for features with no UI impact.
- **api** — inspect the operations this feature works with, in the contract file or in the connected server when the contract is exposed that way. List each operation and where it came from, marking the ones this feature adds when the source is `owned`.
- **domain** — use the project's own words in stories, criteria and names. Add a term there before inventing one.
- **decisions** — search the decision table for the feature's topic. Build on a decision in force and cite its identifier; check whether an open question already has a working assumption.

When the feature needs an operation no contract offers, `owned:` on that source decides which reading applies:

- **read** (the default) — the contract belongs to someone else, so this is a **gate**, not an open product question: record it under `Constraints and open questions` with the shape the feature will build against, so [`to-tickets`](../to-tickets/SKILL.md) can plan the stand-in slice and one deferred connection ticket. It never stops planning.
- **owned** — this repository defines the contract, so the missing operation *is* the work: record it under data and integrations as an operation this feature defines, with the shape it will have, cited to the contract file it will land in. No gate, no stand-in, no deferred ticket, and nobody to wait for.

A project that declares no sources plans from the user's request and the existing code and tests, and says so in the Sources section.

Product behaviour comes only from the sources. A question they leave open goes to the decision table as a question (`to-decision-table`) and to this file's open questions, never into a decision made here. When the table already records a working assumption, build on it, cite the decision identifier, mark the criterion assumed, and keep the question listed so an answer changes a ticket rather than the plan.

Done when every required source is read or named as an open question.

## 2. Write the product contract

Start from the shared requirements template. Write:

- a concise description and explicit scope;
- the sources read, by path and heading, with what was taken from each;
- user stories named in plain language;
- named, observable acceptance criteria covering success, empty, error, recovery, privacy, accessibility and permission states where they affect the user;
- the interfaces the feature presents, with design references and required states;
- the data and integrations it needs, with their contract source;
- relevant quality constraints;
- unresolved product questions.

Use `None` with a reason for a section that genuinely does not apply. Keep architecture, type names, and file changes in the specification.

Done when a developer can explain what to build, which designs to open, which operations to use, and how the behaviour will be judged.

## 3. Hand back

Write `<plans>/<feature-slug>/requirements.md`. Report readiness and any blocking questions to `deliver-change` in [plain names](../../workflow/topics/plain-names.md#plain-names): each question as the question itself, each source as its heading, each gate as what it waits for and who owns it. `deliver-change` records the plan stage and status. Run `npx collab-swarm validate`.

Done when the file validates and contains no unresolved placeholder or implicit product decision.
