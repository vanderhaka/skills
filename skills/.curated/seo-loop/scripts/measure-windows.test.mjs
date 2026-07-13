import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const script = fileURLToPath(new URL('./measure-windows.mjs', import.meta.url))

function run(...args) {
  return spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' })
}

test('builds adjacent fixed 14-day and 28-day trajectory cohorts', () => {
  const result = run('--data-date', '2026-07-12')

  assert.equal(result.status, 0, result.stderr)
  assert.deepEqual(JSON.parse(result.stdout), {
    version: 1,
    dataDate: '2026-07-12',
    trajectory: {
      recent14: { startDate: '2026-06-29', endDate: '2026-07-12', dayCount: 14 },
      previous14: { startDate: '2026-06-15', endDate: '2026-06-28', dayCount: 14 },
      recent28: { startDate: '2026-06-15', endDate: '2026-07-12', dayCount: 28 },
      previous28: { startDate: '2026-05-18', endDate: '2026-06-14', dayCount: 28 },
    },
  })
})

test('builds exact attribution windows and excludes the deployment date', () => {
  const result = run(
    '--data-date',
    '2026-07-12',
    '--change-date',
    '2026-06-20',
  )

  assert.equal(result.status, 0, result.stderr)
  assert.deepEqual(JSON.parse(result.stdout).attribution, {
    changeDate: '2026-06-20',
    before14: { startDate: '2026-06-06', endDate: '2026-06-19', dayCount: 14 },
    after14: { startDate: '2026-06-21', endDate: '2026-07-04', dayCount: 14 },
    fullyCovered: true,
  })
})

test('marks attribution incomplete until the exact after window closes', () => {
  const result = run(
    '--data-date',
    '2026-07-03',
    '--change-date',
    '2026-06-20',
  )

  assert.equal(result.status, 0, result.stderr)
  assert.equal(JSON.parse(result.stdout).attribution.fullyCovered, false)
})

test('rejects impossible or ambiguous calendar dates', () => {
  for (const dataDate of ['2026-02-30', '2026-7-2', 'not-a-date']) {
    const result = run('--data-date', dataDate)
    assert.equal(result.status, 64)
    assert.match(result.stderr, /YYYY-MM-DD/)
  }
})
