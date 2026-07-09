# qa-agent

AI-powered end-to-end QA testing for any frontend app, as a [Claude Code](https://claude.com/claude-code) skill.

Describe a flow in plain English — the agent turns it into a YAML spec, drives a real Chrome browser through it via [Chrome DevTools MCP](https://github.com/ChromeDevTools/chrome-devtools-mcp), self-heals when the UI shifts under it, and hands you a terminal + HTML report.

- **No selectors, no `data-testid`.** The agent reads the accessibility tree and matches elements by role + label, the way a human tester would.
- **Self-healing.** Renamed button? Cookie banner in the way? Native dialog? The agent re-snapshots, adapts, and logs what it healed. Real app errors are never healed — they're reported as bugs.
- **Zero dependencies.** No test framework, no npm install, no server. Specs are plain YAML; the report script runs on stock Node.

## Install

### As a plugin (recommended — bundles the Chrome DevTools MCP server)

```
/plugin marketplace add mexin/qa-agent-skill
/plugin install qa-agent@qa-agent-skill
```

That's it — the Chrome DevTools MCP server ships with the plugin.

### Manual (skill only)

Copy `skills/qa-agent/` into your project's `.claude/skills/` (or `~/.claude/skills/` for all projects):

```bash
git clone https://github.com/mexin/qa-agent-skill
cp -r qa-agent-skill/skills/qa-agent <your-project>/.claude/skills/
```

Then make sure the Chrome DevTools MCP server is available:

```bash
claude mcp add chrome-devtools -- npx chrome-devtools-mcp@latest
```

> With a manual install, the MCP tool names may carry a different prefix than the ones pre-approved in the skill's frontmatter. Everything still works — Claude Code will just ask for permission the first time each tool is used.

## Use

Three ways to trigger it:

**1. Natural language → spec + run**
> Test that a user can log in and reach the dashboard

**2. Run an existing spec**
> Run qa-specs/signup.yaml against http://localhost:3000

**3. Generate a spec without running it**
> Create a spec for the signup flow

## Spec format

Specs are plain YAML, saved to `qa-specs/` in your project. Steps are intent, not instructions — the agent figures out the clicks.

```yaml
name: Checkout flow
baseUrl: http://localhost:3000

steps:
  - id: go-to-cart
    action: Navigate to the cart page
    assert: Cart page is visible with at least one item

  - id: fill-shipping
    action: Fill in the shipping form
    data:
      email: test@example.com
      zip: "10001"

  - id: confirm
    action: Submit the order
    assert: Order confirmation is displayed with an order number
    critical: true      # failure here stops the suite
```

See [`skills/qa-agent/examples/login.yaml`](skills/qa-agent/examples/login.yaml) for a complete example.

## How healing works

When a step fails, the agent walks a decision tree (full version in [`skills/qa-agent/references/healing-protocol.md`](skills/qa-agent/references/healing-protocol.md)):

1. Stale element → re-snapshot, find the same role with a semantically matching label
2. Blocking overlay (modal, cookie banner) → dismiss it, retry
3. Native browser dialog → handle it, retry
4. Console shows an application error → **never healed**; logged as an app bug with evidence

Max 2 healing attempts per step, every attempt logged in the report.

## Reports

After a run:

```
────────────────────────────────────────────────────────────
  QA Report
────────────────────────────────────────────────────────────
  ✓  open-login                    1.2s
  ⚡  enter-credentials             2.8s [healed]
  ✓  submit-login                  0.9s
────────────────────────────────────────────────────────────
  Total: 3  ·  ✓ 2  ·  ✗ 0  ·  ⚡ 1  ·  4.9s
────────────────────────────────────────────────────────────
```

Plus `results/report.json` (machine-readable trace, including healing attempts) and `results/report.html` (dark-mode dashboard).

## License

[MIT](LICENSE)
