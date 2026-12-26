# Slop, Visual Assessment, and Report Reference

Reference guide for [`review-implementation`](SKILL.md) and [`implementation-auditor`](IMPLEMENTATION-AUDITOR.md). Defines the seven slop patterns to hunt, the visual assessment checklist, and the standard report format.

## The seven slop patterns

Tasks completed by rushed or under-powered runs often compile, pass narrow tests, and still fail real users. Check every pattern below across the scope:

| Pattern | What it looks like | Concrete examples |
| --- | --- | --- |
| **1. Hollow or skeletal UI** | A screen or page exists and mounts, yet omits most required fields, tables, drawers, tabs, previews, or actions | An editor showing only one help-text box while hiding 10 required content/media/option fields; a detail page missing its Steps, Media, and Version tables |
| **2. Mockup and design-brief drift** | Layout, visual hierarchy, interactive controls, labels, responsive behaviour, or role views diverge noticeably from approved HTML/Figma mockups or the design brief without a recorded decision | Replacing an 8-column management table, progress bars, and slide-over drawer with a bare bullet list and 2-field inline form; replacing a phone-frame preview with a 2-line text box |
| **3. Fake, placeholder, or dead assets and data** | Hardcoded placeholder paths, missing media files returning HTTP 404, thin repetitive stub seeds, hardcoded arrays, or fake success handlers | Seeded database paths like `/media/...mp3` or `/media/...webp` where zero files exist on disk; lorem/stub content; buttons that show a toast without calling the API |
| **4. Cross-layer schema and contract mismatches** | Database rows, seed migrations, backend API payloads, and frontend renderers disagree on enum values, field names, nullability, or aggregations — causing silent blank screens or wrong numbers | A record stored with `step_type = 4` and `choices` routed to a renderer expecting `step.words` (rendering blank with zero error); an API returning `vocabularyCount: 0` despite populated rows |
| **5. Broken or unpersisted workflows** | Dead buttons, missing create/edit/reorder/delete/retry actions, broken links, proxy/cross-origin errors, or state lost on reload | A static step list that cannot add, reorder, or delete items; a retry button that does nothing; a form edit that updates local state without persisting |
| **6. Unmet requirements or ignored decisions** | Business rules, permissions, limits, edge cases, or decisions in force silently skipped, simplified, or contradicted | Missing role/free-tier access guard; ignoring a settled limit or validation rule from the decision table; skipping an acceptance criterion |
| **7. Theatrical or missing tests** | Tests pass even though the real feature is broken because tests mock the real boundary, assert only that a component mounts, or test toy fixtures instead of real contracts | Unit tests asserting `expect(screen).toBeTruthy()` without checking rendered fields; mocked API responses that hide schema drift; zero coverage of empty/error states |

## Visual assessment checklist

Run this checklist automatically whenever the reviewed scope touches any user-visible screen, page, component, media output, or UI mockup:

| Check area | What to verify visually in the running app |
| --- | --- |
| **Mockup parity** | Compare live rendered screens side-by-side against approved mockups (`html` — served over local HTTP if `file://` blocks scripts or assets — or `figma`) and the design brief: layout, visual hierarchy, sections, tables/columns, drawers, modals, and previews; capture screenshots when visual drift is non-obvious |
| **Browser console and network** | Confirm zero uncaught console errors, zero failed `4xx`/`5xx` API or asset requests, and zero cross-origin or proxy errors while exercising each screen |
| **Multi-role and persona views** | Verify every relevant role or access tier (signed-out, free, paid, admin, or age/track variants) using synthetic or development accounts so role-gated screens and controls are not hollow or broken |
| **Content and field completeness** | Confirm real data, labels, badges, counts, and form fields render visibly rather than blank panels, empty boxes, raw keys, or `undefined`/`NaN`/`0` placeholders |
| **Media and asset rendering** | Confirm images, illustrations, icons, and audio/video players load cleanly (no broken image icons, missing thumbnails, or silent HTTP 404 audio) |
| **Interactive controls and feedback** | Verify visible controls (add, edit, delete, reorder, filter, tab switches, preview toggles, save, cancel, retry) exist, look interactive, and respond properly |
| **States** | Inspect content (single and many items), empty, loading, and error states — confirm an error state never disguises itself as an empty state |
| **Layout, viewport, and locale** | Check for clipping, overlap, horizontal overflow, broken alignment, wrong theme tokens, or truncated text across supported viewports and locales |

## Report format

Present the review using these seven parts in order, in plain full words and clickable file links:

### 1. Executive summary

- **Scope reviewed:** features, application areas, and repositories audited.
- **Overall verdict:** `Aligned`, `Partially aligned`, or `Broken / Slop`.
- **Counts:** number of `Broken`, `Slop / Incomplete`, `Drift / Polish`, and `Alignment needed` findings (plus any `Security handoff` items listed first).
- **Verification mode:** whether code audit, live runtime/data checks, and live visual assessment ran (and how many unconfirmed auditor candidates were dropped).

### 2. Alignment matrix

| Feature / Screen / Capability | Requirements and docs | Mockup and visuals | Live runtime and data | Key findings |
| --- | --- | --- | --- | --- |

Status values: `Aligned`, `Partial`, `Broken`, `Slop / Incomplete`, `Alignment needed`, or `Not verified`.

### 3. Findings by severity and root cause

Order: any `Security handoff` first, then `Broken`, `Slop / Incomplete`, `Alignment needed`, and `Drift / Polish`.

| Finding | Category | Severity | Proof | Expected | Actual | Impact |
| --- | --- | --- | --- | --- | --- | --- |

Follow the table with concise blocks for every `Broken`, `Slop / Incomplete`, and `Alignment needed` finding showing:

- **Expected:** exact requirement, document heading, decision, or mockup reference.
- **Actual:** exact code location(s) and/or live/visual observation.
- **Why tests missed it:** missing test, mocked boundary, or narrow assertion.

### 4. Visual and mockup parity comparison *(when UI is in scope)*

| Screen | Approved mockup | Current implementation | Visual gaps |
| --- | --- | --- | --- |

### 5. Proposed solutions and execution order

Group findings into concrete, ordered remediation work packages:

| Order | Work package | Fixes findings | Repositories | Recommended route | Boundary tests to add |
| --- | --- | --- | --- | --- | --- |

Under the table, give a short concrete description of each work package: what changes, any dependencies, and the suggested plan slug (for `deliver-change` / `run-delivery`) or contract scope (for `small-change`).

### 6. What was not verified

List any screen, Figma frame, service, external integration, or flow that could not be checked live or visually, with the reason and what a person should check manually.

### 7. Next concrete action

Ask the user which proposed work package to start first (or whether to adjust scope or priorities), using interactive pop-up questions when supported (else numbered options) with the recommended option first.

## Multi-session handover note

When a review produces more than one remediation work package and the user wants to track them across sessions, save `.collab-swarm/handover/review-<scope>.md` in the format `npx collab-swarm upkeep` reads:

```markdown
# Handover: Implementation review — <scope>

| Item | Value |
| --- | --- |
| Work | Remediate <count> work packages for <scope> |
| Agreed | Not yet |
| Reviewed on | <YYYY-MM-DD> |

## Work packages

| Order | Work package | Route | Status | Plan or change |
| --- | --- | --- | --- | --- |
| 1 | <Work package title> | `deliver-change` | Pending | — |

## Key findings summary

Concise bullet list of verified root-cause findings and citations for follow-up sessions.
```

Update `Agreed` when the user approves the remediation order, mark each work package as its plan or change is created, and delete `.collab-swarm/handover/review-<scope>.md` once every work package has a home.
