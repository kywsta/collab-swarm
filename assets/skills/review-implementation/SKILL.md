---
name: review-implementation
description: Review implemented features or app areas against requirements, docs, mockups, and live visuals to expose broken behaviour or slop, then propose routed fixes.
---

# Review an Implementation

Tests can pass and a plan can read `complete` while the real product is hollow, disconnected, or broken: screens that hide most fields, mockups reduced to a bullet list, media URLs returning HTTP 404, database rows and UI renderers disagreeing into a blank page, or tests that mock away the real boundary.

This skill audits **already-built features or application areas** against the project's requirements, documentation, mockups, and the running product (including visual assessment), separates real defects and slop from healthy code, and proposes concrete, ordered solutions.

**This skill reports and proposes; it changes nothing.** Edit no product code, seed data, mockup, or project document during the review. Read [the slop and visual assessment checklist](SLOP-CHECKLIST.md) and [the implementation auditor brief](IMPLEMENTATION-AUDITOR.md) before starting.

```mermaid
flowchart TD
    SCOPE["1. Fix scope and expectation checklist"]
    CODE["2. Audit code, data, and contracts"]
    LIVE["3. Verify live product and assess visuals"]
    VERIFY["4. Verify findings and group root causes"]
    SOLVE["5. Propose routed solutions"]
    REPORT["6. Report and wait for approval"]

    SCOPE --> CODE
    CODE --> LIVE
    LIVE --> VERIFY
    VERIFY --> SOLVE
    SOLVE --> REPORT
```

## 1. Fix the scope and build the expectation checklist

Read `collab-swarm.yml` for `sources:`, `repositories:`, `mockups:`, `checks:`, and `plans:`. Name the scope clearly before reading code:

| Request | Scope |
| --- | --- |
| "Review `<feature>`" | That feature's requirements, specification, tickets (or its compacted row in `HISTORY.md`), plus the project sources, mockups, and code repositories it touches |
| "Review `<area>`" (for example, courses and lesson management, checkout, admin console) | Every feature, screen, API operation, data model entity, and repository that serves that area |
| "Review the whole application" | Split into bounded product areas in delivery order; finish one area before starting the next and state the full list up front |

Gather every applicable source of truth for the scope: business requirements and business rules, product requirements and acceptance criteria, entity relationship document, API contract, design brief, configured UI mockups (`html` or `figma`), and the decision table (decisions in force and open questions). Project sources and decisions in force are the primary truth; completed plan files are historical context (flag any drift between an old plan and current sources).

Decide whether **visual assessment** applies right now:

- **Visual assessment runs automatically** whenever the scope includes any user-visible screen, page, component, media output, or UI mockup, or when visual review is unambiguous. Do not pause to ask whether to look at the UI.
- **Skip visual assessment only** when the scope is strictly headless (pure backend worker, library, command-line tool, or database-only job) with zero user-visible surface, and record that reason in the report.

Write a concrete **Expectation Checklist** before auditing any code:

- Every required user capability, business rule, permission, and acceptance criterion.
- Every data-model invariant, computed counter/aggregation, and API contract shape.
- Every mockup screen, major section, table, form field, interactive control, media/asset target, and required state (loading, empty, error, offline, read-only, edit, role/locale variants).

Done when the scope (features, areas, and code repositories), all applicable sources and mockups, the visual assessment decision, and the expectation checklist are written down.

## 2. Audit the implementation across layers

Trace every item on the expectation checklist through the actual code — across all affected repositories in a [hub](../../workflow/topics/rule-sets-and-repositories.md#code-repositories) — from storage and seed data through backend services and API handlers to frontend screens, renderers, assets, and tests.

**Orient with the local code graph first.** When `graphify-out/graph.json` exists in a target repository, run `graphify explain "<symbol>"` and `graphify path "<from>" "<to>"` (passing `--graph <repository-path>/graphify-out/graph.json` in a hub; see [local code graph](../../workflow/topics/code-graph.md)) to locate every screen, route, handler, schema, and caller, then read every file you cite directly. Use `rg` (or `grep --exclude-dir=graphify-out`) for text searches so generated graph JSON never floods output.

**Delegate broad reads to independent read-only auditors.** When the scope spans more than 10 files, more than 2,000 lines, or multiple layers/repositories, launch read-only `implementation-auditor` sub-agents in parallel (one per repository or layer, such as backend/data/API vs frontend/UI/mockup parity). Give each auditor:

- its brief ([`IMPLEMENTATION-AUDITOR.md`](IMPLEMENTATION-AUDITOR.md)) and [the slop checklist](SLOP-CHECKLIST.md);
- the narrowed expectation checklist items for its layer or repository;
- exact paths to the sources, mockups, and code files (narrowed first with the code graph or search);
- nothing of your own conclusions or guesses.

Where the host has named sub-agents, use `implementation-auditor`; otherwise give a general read-only sub-agent `IMPLEMENTATION-AUDITOR.md` as its instructions. When the host has no sub-agent facility, run the layer passes yourself in sequence and note that the audit was not split across fresh contexts.

Hunt every category in [the seven slop patterns](SLOP-CHECKLIST.md#the-seven-slop-patterns): hollow or skeletal UI, mockup and design-brief drift, fake/placeholder/dead assets and data, cross-layer contract and schema mismatches, broken or unpersisted workflows, unmet requirements or ignored decisions, and theatrical or missing tests that allowed broken work to pass.

Done when every expectation checklist item has been traced across the relevant code layers and every candidate gap carries exact file paths and line or symbol references.

## 3. Verify against the running product and assess visuals

Code reading finds missing fields and mismatches; running the product exposes HTTP 404 media, blank screens, broken seeds, proxy/wiring failures, and visual slop.

Four safety limits hold throughout this step:

- **Local copy only.** Start or inspect only the local product with local/sample data. Never probe production, shared staging environments, or third-party paid systems.
- **Read settings before printing logs.** Check startup configuration and logs carefully so no secret, token, or password is ever printed into the session.
- **Change no code.** Leave zero probes, edits, or stray files in the repository.
- **Copy no real personal data.** Use synthetic/development accounts and refer to field names rather than real people's records.

**Runtime, data, and asset verification**

Start or connect to the running local services as documented by the repository, then verify end-to-end:

- **Live API and data state:** Query live endpoints and local database/seed records to confirm real, complete data rather than thin stubs, zeroed counters, or schema mismatches.
- **Assets and media:** Request real asset URLs referenced by records (audio, images, downloads, icons) and verify they return HTTP 200 with real playable/viewable payloads — never 404s or empty placeholders.
- **Real workflows:** Exercise core create, read, update, delete, navigation, filter, and error/retry paths through real boundaries.

If the product or a service cannot be started locally (missing credentials, external dependency, unavailable runtime), record the exact reason under **Not verified** and keep affected findings at `Traced` or `Suspected` rather than claiming live confirmation.

**Visual assessment (when UI is in scope or unambiguous)**

Open the running application in a live browser, simulator, or visual inspection tool (for example, the host's browser sub-agent or visual UI runner) and compare every in-scope screen side-by-side against the configured mockups (`html` or `figma`) and the design brief, following [the visual assessment checklist](SLOP-CHECKLIST.md#visual-assessment-checklist):

- **Visual and structural parity:** Layout hierarchy, sections, tables, columns, forms, drawers, previews, and role-specific views compared directly against the approved mockup. For `mockups.kind: html`, serve the mockup folder over a local static HTTP server if opening `file://` blocks scripts, modules, or assets, and capture screenshots when documenting non-obvious visual drift.
- **Browser console and network health:** Check the browser console for uncaught errors or warnings and inspect network requests for failed calls (`4xx`/`5xx`), cross-origin or proxy errors, and broken image or audio loads.
- **Multi-role and persona views:** Inspect every user role or access tier relevant to the scope (for example, signed-out visitor, free user, paid user, and admin) using synthetic or development accounts so role-specific regressions and hollow views are caught.
- **Visible completeness and interactive states:** Confirm real content, media, and controls render cleanly across loading, empty, error, content (few and many items), edit/preview, and supported viewport or locale states.

If the host has no browser or visual rendering tool, inspect the rendered component tree, templates, styles, and any existing screenshots or end-to-end UI tests, and explicitly list every screen under **Not visually verified** with what a person should open and check.

Done when every testable live flow, data/asset check, and in-scope visual surface has been verified against the running product, or explicitly recorded under Not verified with its reason.

## 4. Verify findings, group root causes, and classify severity

Open and verify every code location, source quote, mockup reference, and runtime observation reported by any auditor before showing it to the user. Drop any false positive or requirement intentionally excluded by a decision in force, and note how many candidate findings were dropped.

Give every verified finding:

- **Both sides in plain names:** exact **Expected** source (requirement, doc heading, decision, or mockup file/frame) and exact **Actual** behaviour (file/line and/or live or visual observation).
- **Proof level:** `Seen live` (confirmed in running app, API, DB, or asset response), `Visual` (confirmed by inspecting rendered UI against mockup/design brief), `Traced` (proven by reading code across layers), or `Suspected` (could not confirm live; names what is missing).
- **Severity:**

| Severity | When to use |
| --- | --- |
| `Broken` | Crashes, returns errors or HTTP 404s, renders blank/empty, corrupts/loses data, or fails a core user flow or business rule |
| `Slop / Incomplete` | Compiles and renders something, but is hollow, stubbed, missing required fields/tables/controls/states, or severely drifted from approved mockups or requirements |
| `Drift / Polish` | Minor copy, token, spacing, or non-critical mockup/doc mismatch, or theatrical/missing tests that allowed defects through |

**Check whether the sources disagree before blaming code.** When a mockup and domain documentation contradict each other, or when the code reflects an unrecorded product decision, mark the finding **Alignment needed** instead of assuming the code alone is wrong.

**Group symptoms by root cause.** Combine repeating failures that share one cause (such as hundreds of broken media links caused by missing media generation, or an editor page built without step-type forms) into one clear root-cause finding with concrete counts and examples.

If an exposed secret or concrete exploit path is discovered while auditing, put it **First** in the report (following the disclosure rules of [`security-review`](../security-review/SKILL.md#6-report)) and hand it off to `security-review` rather than expanding this review into an exploit analysis.

Done when every finding is verified on both sides, assigned a proof level and severity, grouped by root cause, and separated from source contradictions or security handoffs.

## 5. Propose solutions and route each fix

Turn the grouped findings into concrete, ordered **remediation work packages** (each small enough to plan and ship cleanly, with clear boundaries and dependencies). For every proposed solution, state:

1. **What it fixes:** the exact findings and root causes covered.
2. **Affected scope and repositories:** which repositories, layers, or mockups change.
3. **Concrete solution approach:** what must be rebuilt, wired, materialized, or aligned — plus the **boundary tests** (integration, contract, or UI tests) needed so the same slop cannot slip through again.
4. **Recommended workflow route:**

| Condition | Recommended route |
| --- | --- |
| Multi-ticket repair, UI parity rebuild, media/data pipeline fix, or cross-repository change | [`deliver-change`](../deliver-change/SKILL.md) (or [`run-delivery`](../run-delivery/SKILL.md) for autonomous execution) with a proposed feature slug and ticket outline |
| Isolated fix with a known cause fitting one ticket | [`small-change`](../small-change/SKILL.md) |
| Live failure whose root cause could not be isolated during the review | [`investigate-defect`](../investigate-defect/SKILL.md) |
| Mockup and domain documentation contradict each other | [`align-mockups`](../align-mockups/SKILL.md) (and [`review-documents`](../review-documents/SKILL.md) if multiple docs disagree) |
| Missing or ambiguous product decision before code should change | [`to-decision-table`](../to-decision-table/SKILL.md) |
| Exposed secret, broken authorization, or data-exposure risk | [`security-review`](../security-review/SKILL.md) (flag first) |

Order the work packages by dependency (for example, fix broken data schemas, APIs, and real assets before rebuilding UI parity on top of them). Never start implementing or editing any file without user approval.

Done when every verified finding maps to a concrete solution, boundary test expectation, workflow route, and recommended execution order.

## 6. Report and wait for approval

Present the report using [the report format](SLOP-CHECKLIST.md#report-format) with all seven parts in order:

1. **Executive summary** (scope, overall verdict: `Aligned`, `Partially aligned`, or `Broken / Slop`, finding counts by severity, and whether live + visual checks ran).
2. **Alignment matrix** (each reviewed feature, screen, or capability with Requirements/Docs, Mockup/Visual, and Live Runtime status).
3. **Findings by severity and root cause** (verified Expected vs Actual, evidence/proof, user impact, and why existing tests missed it).
4. **Visual and mockup parity comparison** (when UI is in scope: Screen | Approved Mockup | Current Implementation | Visual Gaps).
5. **Proposed solutions and execution order** (work packages, affected repositories, workflow route, and regression test guardrails).
6. **What was not verified** (services, screens, Figma frames, or external flows that could not be checked live or visually, and what a person should check).
7. **Next concrete action** — ask the user which proposed solution to start first (or whether to adjust scope/priorities), using interactive pop-up questions when supported (else numbered options) with the recommended option first.

**Multi-session handover for large reviews:** Single-feature reviews stay in chat unless the user asks for a file. When a review covers a broad area or produces **more than one remediation work package**, offer to save a temporary handover note at `.collab-swarm/handover/review-<scope>.md` (using [the review handover format](SLOP-CHECKLIST.md#multi-session-handover-note)) so follow-up sessions and `npx collab-swarm upkeep` track the remaining work packages cleanly across compaction. Delete the handover note once every approved work package has been planned or resolved. Change no product code, mockup, or project document until the user approves a next step.

Done when all seven report sections are delivered with verified citations, no repository file was altered, and the user has clear options for the next step.
