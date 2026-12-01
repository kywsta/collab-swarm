# Product or area business requirements

| Item | Value |
| --- | --- |
| Status | Draft |
| Owner | Who answers questions about this document |
| Audience | Who must read and approve it |

## Related documents

| Document | What to read it for |
| --- | --- |
| [Product requirements](../product-requirements/area.md) | How the product behaves to meet these requirements |
| [Entity relationship document](../entity-relationships.md) | The data behind the business terms used here |
| [Decision table](../decisions.md) | What is decided and what is still open |

## Summary

Three to five sentences: the problem, who has it, and what will be different when the project succeeds.

## Background and problem

What happens today, and why that is not good enough. Facts and numbers where they exist.

## Goals and success measures

| Goal | Success measure | How it is measured |
| --- | --- | --- |
| What the business wants to achieve | The number or fact that proves it | Where the number comes from, and when it is read |

## People and roles

| Role | Who they are | What they need from the product |
| --- | --- | --- |

## Scope

### In scope

- One line per thing the project will deliver.

### Out of scope

- One line per thing the project will not deliver, with the reason.

## Business process

```mermaid
flowchart LR
    START["A person arrives"] --> STEP["A staff member checks them in"]
    STEP --> END["The person receives a wristband"]
```

| Step | Who does it | What happens | Business rules that apply |
| --- | --- | --- | --- |

## Business rules

A business rule is true whatever the product looks like. Each rule has one row.

| Identifier | Rule | Why | Decision |
| --- | --- | --- | --- |
| BUSINESS-RULE-01 | One sentence that is either obeyed or broken | The reason the business needs it | A link to the decision that set it, or `None` |

## Business requirements

One heading per area, and one row per requirement. The identifier is the area in full words and a number.

### Area name

| Identifier | Requirement | Priority | Source |
| --- | --- | --- | --- |
| AREA-NAME-01 | What the business needs, in one sentence, without naming a screen or a technology | Must have, Should have, or Could have | Who asked for it, or the document it comes from |

Priority words: **Must have** is required for launch. **Should have** is committed, and launch is possible without it. **Could have** is built only if time allows.

## Quality requirements

| Identifier | Requirement | Measure |
| --- | --- | --- |
| QUALITY-01 | What must be true about speed, availability, security, privacy, accessibility or language | The number or test that proves it |

## Assumptions and dependencies

| Kind | Statement | Owner | What happens if it is wrong or late |
| --- | --- | --- | --- |
| Assumption or Dependency | What is assumed, or what another team or company must provide | Who can confirm or deliver it | The effect on scope or dates |

## Open questions

Each question is a row in the [decision table](../decisions.md). List the links here; do not repeat the questions.

- None.
