# Healing Protocol

Read this file when a step fails and you need to decide how to recover.

## Decision Tree

```
Step fails (MCP tool returns error)
    │
    ├─ Element not found / stale UID
    │       → Re-snapshot (take_snapshot)
    │       → Semantic search: find element with same ROLE whose label
    │         partially matches the original intent (fuzzy, not exact)
    │       → If found → retry with new UID → log as healed: true
    │       → If not found → check for overlay (see below)
    │
    ├─ Timeout / element not visible
    │       → wait_for with expected text (up to 3s)
    │       → Re-snapshot (take_snapshot)
    │       → Retry original action
    │       → If fails again → mark fail
    │
    ├─ Click intercepted / element obscured
    │       → Re-snapshot (take_snapshot)
    │       → Look for: dialog, alertdialog, banner with dismiss/close button
    │       → Click the dismiss button
    │       → Re-snapshot, retry original action
    │
    ├─ Native browser dialog
    │       → handle_dialog to accept or dismiss
    │       → Re-snapshot, retry original action
    │
    ├─ Network error / page crashed
    │       → wait_for with timeout ~3s
    │       → navigate_page to same URL
    │       → Re-snapshot, retry from step start
    │
    └─ Application error (detected via list_console_messages or visible error)
            → DO NOT retry
            → Mark status: "fail"
            → take_screenshot for evidence
            → In history, add: appBug: true, evidence: { url, error }
            → Continue to next step (unless step is critical: true)
```

## Overlay Detection

When looking for a blocking overlay in a snapshot, check for:
- `role: dialog` with a button labelled: Close, Dismiss, Got it, Accept, OK, X
- `role: banner` with cookie/consent language
- Any `button` whose label includes: cookie, consent, accept, close, dismiss, later, no thanks

If you find one, `click` it by UID and re-snapshot before retrying the blocked action.

## Semantic Label Matching

When an element is not found by its UID (stale after page change), search the new snapshot for:

| Original label | Would also match |
|----------------|-----------------|
| "Add to Cart"  | "Add item", "Add to Bag", "Add to Basket" |
| "Checkout"     | "Proceed to Checkout", "Go to Checkout", "Pay now" |
| "Login"        | "Log in", "Sign in", "Continue" |
| "Submit"       | "Send", "Confirm", "Place Order", "Complete" |
| "Search"       | "Find", "Go", "Search products" |

Rule of thumb: same **intent**, same **role**. If the role changed (e.g. link → button), still accept if the label match is strong.

## Console Error Detection

Use `list_console_messages` to check for application errors:
- JavaScript exceptions
- Failed network requests (4xx/5xx)
- React/Next.js error boundaries

If console shows app-level errors, mark as `appBug` — do not attempt to heal.

## Healing Limits

- **Max 2 healing attempts per step**
- After 2 failed attempts: `status: "fail"`, `healFailed: true`
- **Never heal** application errors — these indicate real application bugs
- Log every attempt with: `healAttempt: 1|2`, `strategy: "relabel|overlay|dialog|wait|navigate"`, `outcome: "success|fail"`

## History Entry Format (with healing)

```json
{
  "stepId": "click-checkout",
  "status": "healed",
  "action": "click",
  "uid": "btn-7",
  "label": "Proceed to Checkout",
  "durationMs": 1840,
  "healed": true,
  "healAttempts": [
    {
      "attempt": 1,
      "strategy": "relabel",
      "originalUid": "btn-4",
      "originalLabel": "Checkout",
      "newUid": "btn-7",
      "newLabel": "Proceed to Checkout",
      "outcome": "success"
    }
  ]
}
```

## What NOT to heal

| Symptom | Reason | Action |
|---------|--------|--------|
| 404 page | App bug | Mark appBug, continue |
| JS error in console | App bug | Mark appBug, continue |
| Wrong page content | Could be app bug or test data | Mark fail, note for human review |
| Auth redirect | Test setup issue | Mark fail — fix spec baseUrl or add login step |
| CAPTCHA | Anti-bot measure | Mark skip — cannot automate |
