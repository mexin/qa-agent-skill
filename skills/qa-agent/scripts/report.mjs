import fs from 'fs'
import path from 'path'

const SESSION_DIR = '.qa-session'
const RESULTS_DIR = 'results'

const STATUS_ICON = {
  pass: '✓', fail: '✗', healed: '⚡', skip: '○',
}

const STATUS_COLOR = {
  pass: '\x1b[32m', fail: '\x1b[31m', healed: '\x1b[33m', skip: '\x1b[90m',
}
const RESET = '\x1b[0m'

function formatDuration(ms) {
  return ms >= 1000 ? `${(ms / 1000).toFixed(1)}s` : `${ms}ms`
}

function buildHtml(steps, summary) {
  const rows = steps.map(s => `
    <tr class="${s.status}">
      <td class="icon">${STATUS_ICON[s.status]}</td>
      <td class="step-id">${s.stepId}</td>
      <td>${s.action}${s.uid ? ` <code>[${s.uid}]</code>` : ''}${s.label ? ` <em>${s.label}</em>` : ''}</td>
      <td class="dur">${formatDuration(s.durationMs)}</td>
      <td>${s.healed ? '<span class="badge healed">healed</span>' : ''}${s.healFailed ? '<span class="badge fail">heal failed</span>' : ''}</td>
      <td class="error">${s.error ? `<code>${s.error}</code>` : ''}</td>
    </tr>`).join('')

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>QA Report — ${summary.name ?? 'Run'}</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0 }
  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
         background: #0f172a; color: #e2e8f0; padding: 32px; line-height: 1.6 }
  h1 { font-size: 22px; font-weight: 700; color: #f8fafc; margin-bottom: 4px }
  .meta { font-size: 13px; color: #64748b; margin-bottom: 32px }
  .summary { display: flex; gap: 16px; margin-bottom: 32px; flex-wrap: wrap }
  .card { background: #1e293b; border-radius: 8px; padding: 16px 24px; min-width: 120px }
  .card .num { font-size: 28px; font-weight: 700 }
  .card .lbl { font-size: 12px; color: #94a3b8; text-transform: uppercase; letter-spacing: .05em }
  .pass .num { color: #4ade80 }
  .fail .num { color: #f87171 }
  .healed .num { color: #fbbf24 }
  table { width: 100%; border-collapse: collapse; background: #1e293b; border-radius: 8px; overflow: hidden }
  th { background: #0f172a; padding: 10px 14px; text-align: left; font-size: 12px;
       color: #64748b; text-transform: uppercase; letter-spacing: .05em }
  td { padding: 10px 14px; border-bottom: 1px solid #0f172a; font-size: 13px; vertical-align: top }
  tr.pass td.icon { color: #4ade80 }
  tr.fail td.icon { color: #f87171 }
  tr.healed td.icon { color: #fbbf24 }
  tr.skip td.icon { color: #475569 }
  td.icon { font-size: 16px; width: 32px }
  td.step-id { font-family: monospace; color: #94a3b8; font-size: 12px }
  td.dur { color: #64748b; font-size: 12px; white-space: nowrap }
  td.error code { color: #f87171; font-size: 11px }
  code { background: #0f172a; padding: 1px 5px; border-radius: 3px; font-family: monospace }
  .badge { display: inline-block; padding: 1px 8px; border-radius: 10px; font-size: 11px; font-weight: 600 }
  .badge.healed { background: #78350f; color: #fde68a }
  .badge.fail { background: #7f1d1d; color: #fca5a5 }
</style>
</head>
<body>
  <h1>QA Report${summary.name ? ` — ${summary.name}` : ''}</h1>
  <p class="meta">${new Date().toLocaleString()} · ${summary.totalMs ? formatDuration(summary.totalMs) : ''}</p>

  <div class="summary">
    <div class="card pass"><div class="num">${summary.pass}</div><div class="lbl">Passed</div></div>
    <div class="card fail"><div class="num">${summary.fail}</div><div class="lbl">Failed</div></div>
    <div class="card healed"><div class="num">${summary.healed}</div><div class="lbl">Healed</div></div>
    <div class="card"><div class="num">${summary.total}</div><div class="lbl">Total</div></div>
  </div>

  <table>
    <thead><tr>
      <th></th><th>Step</th><th>Action</th><th>Duration</th><th>Healing</th><th>Error</th>
    </tr></thead>
    <tbody>${rows}</tbody>
  </table>

</body>
</html>`
}

function main() {
  const historyPath = path.join(SESSION_DIR, 'history.json')

  if (!fs.existsSync(historyPath)) {
    console.error('\n✗ No history.json found. Has a spec been run?\n')
    process.exit(1)
  }

  const raw = fs.readFileSync(historyPath, 'utf-8').trim()
  const steps = raw.startsWith('[')
    ? JSON.parse(raw)
    : raw.split('\n').filter(Boolean).map(l => JSON.parse(l))

  const counts = { pass: 0, fail: 0, healed: 0, skip: 0 }
  let totalMs = 0

  for (const s of steps) {
    counts[s.status] = (counts[s.status] ?? 0) + 1
    totalMs += s.durationMs ?? 0
  }

  const summary = {
    name: 'QA Run',
    total: steps.length,
    ...counts,
    totalMs,
    timestamp: new Date().toISOString(),
    steps,
  }

  fs.mkdirSync(RESULTS_DIR, { recursive: true })
  fs.writeFileSync(path.join(RESULTS_DIR, 'report.json'), JSON.stringify(summary, null, 2))
  fs.writeFileSync(path.join(RESULTS_DIR, 'report.html'), buildHtml(steps, summary))

  // Terminal output
  console.log('\n' + '─'.repeat(60))
  console.log('  QA Report')
  console.log('─'.repeat(60))

  for (const s of steps) {
    const color = STATUS_COLOR[s.status]
    const icon = STATUS_ICON[s.status]
    const healed = s.healed ? ' [healed]' : ''
    const dur = formatDuration(s.durationMs)
    console.log(`  ${color}${icon}${RESET}  ${s.stepId.padEnd(28)} ${dur.padStart(6)}${healed}`)
    if (s.error) console.log(`     ${'\x1b[90m'}${s.error}${RESET}`)
  }

  console.log('─'.repeat(60))
  console.log(`  Total: ${steps.length}  ·  ${STATUS_COLOR.pass}✓ ${counts.pass}${RESET}  ·  ${STATUS_COLOR.fail}✗ ${counts.fail}${RESET}  ·  ${STATUS_COLOR.healed}⚡ ${counts.healed}${RESET}  ·  ${formatDuration(totalMs)}`)
  console.log('─'.repeat(60))
  console.log(`\n  📄 results/report.json`)
  console.log(`  🌐 results/report.html\n`)
}

main()
