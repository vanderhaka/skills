import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const script = fileURLToPath(new URL('./validate-measure-contract.mjs', import.meta.url))

function metrics(startDate, endDate, overrides = {}) {
  return {
    startDate,
    endDate,
    clicks: 0,
    impressions: 0,
    ctr: 0,
    avgPosition: 0,
    ...overrides,
  }
}

function measurementSource(overrides = {}) {
  const source = {
    version: 1,
    provider: 'gsc',
    property: 'sc-domain:client.example',
    measuredAt: '2026-07-14T00:00:00.000Z',
    proof: {
      verifiedProperty: 'sc-domain:client.example',
      verifiedAt: '2026-07-13T00:00:00.000Z',
      result: 'success',
      rowCount: 0,
    },
  }

  return {
    ...source,
    ...overrides,
    proof: { ...source.proof, ...overrides.proof },
  }
}

function entry(overrides = {}) {
  return {
    date: '2026-07-14',
    gscDataDate: '2026-07-12',
    clicks28d: 0,
    impressions28d: 0,
    ctr: 0,
    avgPosition: 0,
    cohortVersion: 1,
    measurementSource: measurementSource(),
    cohorts: {
      recent14: metrics('2026-06-29', '2026-07-12'),
      previous14: metrics('2026-06-15', '2026-06-28'),
      recent28: metrics('2026-06-15', '2026-07-12'),
      previous28: metrics('2026-05-18', '2026-06-14'),
    },
    paceToGoal: '0/100 clicks28d, on pace: no',
    ...overrides,
  }
}

function validate(latestEntry, trackerOverrides = {}) {
  const root = mkdtempSync(join(tmpdir(), 'seo-measure-contract-test-'))
  const trackerPath = join(root, 'tracker.json')
  writeFileSync(trackerPath, JSON.stringify({
    siteUrl: 'https://www.client.example',
    searchConsoleProperty: 'sc-domain:client.example',
    trajectory: [latestEntry],
    ...trackerOverrides,
  }))
  const result = spawnSync(process.execPath, [script, trackerPath], { encoding: 'utf8' })
  return { ...result, output: JSON.parse(result.stdout) }
}

test('accepts exact zero-metric fixed cohorts and reports deterministic deltas', () => {
  const { status, output } = validate(entry())

  assert.equal(status, 0)
  assert.equal(output.valid, true)
  assert.deepEqual(output.deltas, {
    days14: { clicks: 0, impressions: 0, ctr: 0, avgPosition: 0 },
    days28: { clicks: 0, impressions: 0, ctr: 0, avgPosition: 0 },
  })
})

test('rejects non-adjacent or incorrectly sized cohort dates', () => {
  const invalid = entry({
    cohorts: {
      ...entry().cohorts,
      previous14: metrics('2026-06-14', '2026-06-27'),
    },
  })
  const { status, output } = validate(invalid)

  assert.equal(status, 2)
  assert.equal(output.valid, false)
  assert.ok(output.errors.some((error) => error.includes('previous14.startDate')))
})

test('rejects legacy summary numbers that disagree with the recent 28-day cohort', () => {
  const recent28 = metrics('2026-06-15', '2026-07-12', {
    clicks: 4,
    impressions: 100,
    ctr: 0.04,
    avgPosition: 12.5,
  })
  const candidate = entry({
    clicks28d: 3,
    impressions28d: 100,
    ctr: 0.04,
    avgPosition: 12.5,
    cohorts: { ...entry().cohorts, recent28 },
  })
  const { status, output } = validate(candidate)

  assert.equal(status, 2)
  assert.ok(output.errors.some((error) => error.includes('clicks28d')))
})

test('rejects malformed metrics without inventing a provider zero', () => {
  const candidate = entry({
    cohorts: {
      ...entry().cohorts,
      recent14: metrics('2026-06-29', '2026-07-12', { impressions: null }),
    },
  })
  const { status, output } = validate(candidate)

  assert.equal(status, 2)
  assert.ok(output.errors.some((error) => error.includes('recent14.impressions')))
})

test('rejects a measurement source for a different client property', () => {
  const candidate = entry({
    measurementSource: measurementSource({
      property: 'sc-domain:other.example',
      proof: { verifiedProperty: 'sc-domain:other.example' },
    }),
  })
  const { status, output } = validate(candidate)

  assert.equal(status, 2)
  assert.ok(output.errors.some((error) => error.includes('measurementSource.property')))
})

test('rejects tracker property drift from the property derived from siteUrl', () => {
  const { status, output } = validate(entry(), {
    searchConsoleProperty: 'sc-domain:other.example',
  })

  assert.equal(status, 2)
  assert.ok(output.errors.some((error) => error.includes('tracker.searchConsoleProperty')))
})

test('rejects GSC proof that was expired at measurement time', () => {
  const candidate = entry({
    measurementSource: measurementSource({
      measuredAt: '2026-07-20T00:00:00.000Z',
      proof: { verifiedAt: '2026-07-11T23:59:59.999Z' },
    }),
  })
  const { status, output } = validate(candidate)

  assert.equal(status, 2)
  assert.ok(output.errors.some((error) => error.includes('proof-expired')))
})

test('accepts GSC proof at the exact eight-day freshness boundary', () => {
  const candidate = entry({
    measurementSource: measurementSource({
      measuredAt: '2026-07-20T00:00:00.000Z',
      proof: { verifiedAt: '2026-07-12T00:00:00.000Z' },
    }),
  })
  const { status, output } = validate(candidate)

  assert.equal(status, 0)
  assert.equal(output.valid, true)
})

test('rejects CTR that disagrees with clicks divided by impressions', () => {
  const recent28 = metrics('2026-06-15', '2026-07-12', {
    clicks: 5,
    impressions: 100,
    ctr: 0.9,
    avgPosition: 12,
  })
  const candidate = entry({
    clicks28d: 5,
    impressions28d: 100,
    ctr: 0.9,
    avgPosition: 12,
    cohorts: { ...entry().cohorts, recent28 },
  })
  const { status, output } = validate(candidate)

  assert.equal(status, 2)
  assert.ok(output.errors.some((error) => error.includes('recent28.ctr')))
})

test('requires zero CTR when impressions are zero', () => {
  const recent14 = metrics('2026-06-29', '2026-07-12', { ctr: 0.01 })
  const candidate = entry({ cohorts: { ...entry().cohorts, recent14 } })
  const { status, output } = validate(candidate)

  assert.equal(status, 2)
  assert.ok(output.errors.some((error) => error.includes('recent14.ctr')))
})

test('keeps untouched legacy trajectory rows readable before a new versioned entry', () => {
  const candidate = entry()
  const legacy = {
    date: '2026-07-01',
    gscDataDate: '2026-06-29',
    clicks28d: 2,
    impressions28d: 40,
    ctr: 0.05,
    avgPosition: 18,
    clicks7d: 1,
    paceToGoal: '2/100 clicks28d, on pace: no',
  }
  const { status, output } = validate(candidate, { trajectory: [legacy, candidate] })

  assert.equal(status, 0)
  assert.equal(output.valid, true)
})
