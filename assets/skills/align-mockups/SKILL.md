---
name: align-mockups
description: Check UI mockups (HTML/CSS/JS or Figma) against domain docs for UI-impacting changes, align contradictions with the user, and update approved HTML mockups.
---

# Align User Interface Mockups

Keep User Interface (UI) mockups and domain documentation in sync when work touches the UI. This skill compares the configured mockups (local HTML/CSS/JS files or Figma designs) against the domain documentation, asks the user how to settle every contradiction, and updates the aligned files within the edit boundary of the mockup kind.

| Mockup kind in `collab-swarm.yml` | What agents check | What agents may update |
| --- | --- | --- |
| `html` | Local HTML/CSS/JS files under `mockups.paths` | Domain documentation and the HTML/CSS/JS mockup files, after alignment and user approval |
| `figma` | Figma frames reached via `mockups.url`, a connected Figma tool, or a local frame index under `mockups.paths` | Domain documentation only — agents **never** edit Figma files |

```mermaid
flowchart TD
    GATE["1. Confirm UI impact and mockup settings"]
    CHECK["2. Run read-only mockup checker"]
    ASK["3. Report contradictions and ask user to align"]
    SUMMARY["4. Prepare aligned change summary"]
    APPLY["5. Apply approved updates and verify"]

    GATE -- "no UI impact or no mockups" --> SKIP["Stop: not applicable"]
    GATE -- "UI impacted" --> CHECK
    CHECK -- "no contradictions" --> CLEAN["Report clean alignment"]
    CHECK -- "contradictions verified" --> ASK
    ASK -- "user settles each conflict" --> SUMMARY
    SUMMARY -- "HTML/CSS/JS: user approves" --> APPLY
    SUMMARY -- "Figma: manual update list" --> APPLY
```

**Only check when the UI is impacted.** Do not run this skill for backend-only, database-only, background-job, infrastructure, or internal code changes that do not change what a user sees or does on screen.

**Never assume which side is right.** A contradiction between a mockup and domain documentation happens for two opposite reasons:

1. **Inconsistency in the mockup** — the mockup has an error, leftover copy, or an older layout, and the domain documentation is right.
2. **Outdated domain documentation** — the user changed the mockup intentionally, and the domain documentation has not been updated yet.

Read [how UI mockups fit into project documents](../../workflow/topics/document-contracts.md#user-interface-mockups) and [the mockup checker brief](MOCKUP-CHECKER.md) before starting.

## 1. Confirm UI impact and mockup settings

Read `collab-swarm.yml`: check `mockups:` for the mockup `kind` (`html` or `figma`), `paths`, optional `url`, and optional `check` command, and read `sources:` for the domain documentation (business requirements, product requirements, entity relationship document, design brief, domain vocabulary, and decision table).

- If `mockups:` is not configured, stop and tell the user no UI mockups are configured in `collab-swarm.yml`.
- **UI-impact gate:** Check whether the document review scope, feature plan, ticket, small change, or user request affects any screen, layout, control, user-facing label or message, state, flow, visible permission, or visual rule. If there is **no UI impact**, stop and report `Not applicable — no UI impact`.
- Narrow the mockup scope to only the screens, files, or Figma frames connected to the impacted UI area. Never read unrelated mockups.

Done when `mockups.kind`, the relevant mockup files or Figma frames, and the impacted domain documentation paths are listed, or the check is confirmed not applicable.

## 2. Check mockups against domain documentation

Run the read-only `mockup-checker` sub-agent with a fresh context, giving it:

- its brief ([`MOCKUP-CHECKER.md`](MOCKUP-CHECKER.md));
- `mockups.kind` (`html` or `figma`), the narrowed mockup file paths or Figma URL/frame references;
- the impacted domain documentation file paths (plus the decision table, domain vocabulary, and — during implementation — `requirements.md` or the small-change contract);
- any previously dismissed findings for this scope, so it does not raise them again.

Where the host has named sub-agents, use `mockup-checker`; otherwise give a general read-only sub-agent [`MOCKUP-CHECKER.md`](MOCKUP-CHECKER.md) as its instructions. When the host has no sub-agent facility, run the check read-only yourself from disk or the design tool, and state in the report that the check was not independent.

Open both sides of every reported finding — the mockup file/frame and the domain document — and verify the quoted words or screen details exist. Drop any finding that cannot be confirmed, and note how many were dropped.

If zero contradictions remain and no required Figma frame was unreadable, report clean UI alignment and stop.

Done when every impacted screen and state has been checked, every contradiction is verified on both sides, and any Figma frame that could not be opened is listed as unverified.

## 3. Report contradictions and ask the user to align

Show the user every verified contradiction in one clear table before changing anything:

| Contradiction | Mockup shows | Domain documentation says | Impact |
| --- | --- | --- | --- |

For each contradiction (or logical group of contradictions), explain both possibilities neutrally — the mockup may be inconsistent, or the domain documentation may be behind the mockup — and ask the user how to align them. Use interactive pop-up questions when supported (else numbered options), showing clear options with the recommended option first:

- **Follow the domain documentation** (update the HTML/CSS/JS mockup, or list the manual Figma change).
- **Follow the mockup** (record the choice in the decision table and update the domain documentation to match the mockup).
- **Use a different aligned rule** (update both as needed).
- **Defer as an open question** (record in the decision table and pause affected UI work).

Never decide a product or design contradiction yourself. Wait for the user's answers.

Done when every contradiction has an explicit alignment answer from the user or is recorded as an open question.

## 4. Prepare the aligned change summary and get approval

Turn the user's answers into concrete edits:

1. **Decisions:** Record any settled product or design choice (or deferred open question) in the decision table with [`to-decision-table`](../to-decision-table/SKILL.md).
2. **Domain documentation:** Prepare exact edits for any domain document that needs to reflect the aligned truth, using its owning skill ([`to-business-requirements`](../to-business-requirements/SKILL.md), [`to-product-requirements`](../to-product-requirements/SKILL.md), [`to-entity-relationships`](../to-entity-relationships/SKILL.md), [`to-design-brief`](../to-design-brief/SKILL.md)).
3. **Mockups (by `mockups.kind`):**
   - **When `mockups.kind` is `html`:** Present a concise change summary listing each HTML, CSS, or JS file under `mockups.paths` and the exact updates needed so the mockups match the aligned documentation (covering copy, labels, fields, states, flows, and links). Wait for the user's clear approval before editing any mockup file.
   - **When `mockups.kind` is `figma`:** Agents **never** edit Figma files. Present a concise manual update list naming each Figma file/frame, what currently conflicts, and what the user or designer should change in Figma.

Done when the user has approved the change summary (for `html` mockups and/or domain documentation) or received the manual Figma update list (for `figma`).

## 5. Apply approved updates and verify

Apply only what the user approved:

1. **Domain documentation:** Apply approved document edits, cite the decision identifier where applicable, and run:

```bash
npx collab-swarm audit
npx collab-swarm validate
```

2. **HTML/CSS/JS mockups (`mockups.kind: html` only):** Apply the approved edits to the HTML/CSS/JS mockup files. Keep the repository's existing mockup structure, styling tokens, state attributes, and interactive click-through wiring intact. If `mockups.check` is configured in `collab-swarm.yml`, run it now and fix any broken links, states, or syntax issues caused by your edits.
3. **Figma (`mockups.kind: figma`):** Change no Figma file. Confirm the manual Figma update list is clear and complete.

Report in plain words using one summary table:

| Item | Result |
| --- | --- |
| Contradictions found | Count (and any unverified Figma frames) |
| Decisions recorded | Identifiers and topics, or None |
| Domain documents updated | File paths, or None |
| Mockups updated | HTML/CSS/JS files updated + `mockups.check` result, or manual Figma update list |

End with the next concrete action (such as resuming `review-documents`, continuing ticket implementation, or updating the listed Figma frames).

Done when all approved updates are applied, audit/validation and any `mockups.check` pass, and the report states what was aligned and what remains for the user.
