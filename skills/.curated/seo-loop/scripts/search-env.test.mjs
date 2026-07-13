import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const script = fileURLToPath(new URL('./search-env.mjs', import.meta.url))

function proof(overrides = {}) {
  return {
    expectedProperty: 'sc-domain:client.example',
    verifiedProperty: 'sc-domain:client.example',
    verifiedAt: '2026-07-13T00:00:00.000Z',
    result: 'success',
    rowCount: 0,
    ...overrides,
  }
}

function runCheck({ envText = '', tracker = null, mode = 'ACT' } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'seo-search-env-test-'))
  const envFile = join(root, 'search.env')
  writeFileSync(envFile, envText)

  if (tracker) {
    const trackerDir = join(root, 'docs', 'seo-loop')
    mkdirSync(trackerDir, { recursive: true })
    writeFileSync(join(trackerDir, 'tracker.json'), JSON.stringify(tracker))
  }

  const result = spawnSync(process.execPath, [script, '--check', '--mode', mode], {
    cwd: root,
    encoding: 'utf8',
    env: {
      HOME: root,
      PATH: process.env.PATH,
      CODEX_SEARCH_ENV_FILE: envFile,
    },
  })

  return {
    ...result,
    output: JSON.parse(result.stdout),
  }
}

test('providers start unknown rather than healthy when no capability is configured', () => {
  const { status, output } = runCheck({ mode: 'MEASURE' })

  assert.equal(status, 0)
  assert.equal(output.modeReady, true)
  assert.equal(output.providerStates.gsc.status, 'unknown')
  assert.equal(output.providerStates.volume.status, 'unknown')
  assert.equal(output.providerStates.serp.status, 'unknown')
})

test('an exact-property GSC success with zero rows is usable evidence', () => {
  const { status, output } = runCheck({
    envText: [
      'GOOGLE_GSC_CLIENT_EMAIL=test@example.invalid',
      "GOOGLE_GSC_PRIVATE_KEY='fake-key'",
      'GOOGLE_GSC_SITE_URL=sc-domain:client.example',
    ].join('\n'),
    tracker: {
      siteUrl: 'https://www.client.example',
      providerEvidence: { gsc: proof() },
    },
  })

  assert.equal(status, 0)
  assert.equal(output.gscPropertyVerification.status, 'verified')
  assert.equal(output.gscPropertyVerification.verifiedAt, '2026-07-13T00:00:00.000Z')
  assert.equal(output.gscPropertyVerification.result, 'success')
  assert.equal(output.gscPropertyVerification.rowCount, 0)
  assert.equal(output.gscPropertyVerification.valid, true)
  assert.equal(output.modeReady, true)
})

test('exact tracker proof overrides a shared default for another client', () => {
  const { status, output } = runCheck({
    envText: [
      'GOOGLE_GSC_CLIENT_EMAIL=test@example.invalid',
      "GOOGLE_GSC_PRIVATE_KEY='fake-key'",
      'GOOGLE_GSC_SITE_URL=sc-domain:shared-default.example',
    ].join('\n'),
    tracker: {
      siteUrl: 'https://www.client.example',
      providerEvidence: { gsc: proof({ rowCount: 72 }) },
    },
  })

  assert.equal(status, 0)
  assert.equal(output.gscPropertyVerification.status, 'verified')
  assert.equal(output.gscPropertyVerification.valid, true)
  assert.equal(output.demandCapabilities.gscExactProperty, true)
  assert.equal(output.laneHolds.gscMeasurement, null)
})

test('failed queries and missing verification timestamps never become GSC evidence', () => {
  const envText = [
    'GOOGLE_GSC_CLIENT_EMAIL=test@example.invalid',
    "GOOGLE_GSC_PRIVATE_KEY='fake-key'",
    'GOOGLE_GSC_SITE_URL=sc-domain:client.example',
  ].join('\n')
  const failed = runCheck({
    envText,
    tracker: {
      siteUrl: 'https://www.client.example',
      providerEvidence: { gsc: proof({ result: 'error' }) },
    },
  })
  const missingTimestamp = runCheck({
    envText,
    tracker: {
      siteUrl: 'https://www.client.example',
      providerEvidence: { gsc: proof({ verifiedAt: null }) },
    },
  })

  assert.equal(failed.status, 2)
  assert.equal(failed.output.gscPropertyVerification.status, 'query-failed')
  assert.equal(missingTimestamp.status, 2)
  assert.equal(missingTimestamp.output.gscPropertyVerification.status, 'timestamp-invalid')
})

test('a successful query against the wrong GSC property is rejected', () => {
  const { status, output } = runCheck({
    envText: [
      'GOOGLE_GSC_CLIENT_EMAIL=test@example.invalid',
      "GOOGLE_GSC_PRIVATE_KEY='fake-key'",
      'GOOGLE_GSC_SITE_URL=sc-domain:other.example',
    ].join('\n'),
    tracker: {
      siteUrl: 'https://www.client.example',
      providerEvidence: {
        gsc: proof({
          expectedProperty: 'sc-domain:client.example',
          verifiedProperty: 'sc-domain:other.example',
          rowCount: 12,
        }),
      },
    },
  })

  assert.equal(status, 2)
  assert.equal(output.gscPropertyVerification.status, 'property-mismatch')
  assert.equal(output.gscPropertyVerification.valid, false)
  assert.deepEqual(output.missingForMode, ['gscExactProperty|volume'])
})

test('stale proof for a previous tracker property remains rejected', () => {
  const { status, output } = runCheck({
    envText: [
      'GOOGLE_GSC_CLIENT_EMAIL=test@example.invalid',
      "GOOGLE_GSC_PRIVATE_KEY='fake-key'",
      'GOOGLE_GSC_SITE_URL=sc-domain:client.example',
    ].join('\n'),
    tracker: {
      siteUrl: 'https://www.client.example',
      providerEvidence: {
        gsc: proof({ expectedProperty: 'sc-domain:previous-client.example' }),
      },
    },
  })

  assert.equal(status, 2)
  assert.equal(output.gscPropertyVerification.status, 'property-mismatch')
  assert.equal(output.gscPropertyVerification.valid, false)
})

test('volume capability keeps ACT ready while GSC remains a lane-local hold', () => {
  const { status, output } = runCheck({
    envText: ['DATAFORSEO_LOGIN=fake-login', 'DATAFORSEO_PASSWORD=fake-password'].join('\n'),
    tracker: { siteUrl: 'https://www.client.example' },
  })

  assert.equal(status, 0)
  assert.equal(output.modeReady, true)
  assert.equal(output.laneHolds.gscMeasurement, 'provider-unavailable')
  assert.equal(output.laneHolds.volumeDemand, null)
  assert.equal(output.laneHolds.serpShape, 'provider-unavailable')
  assert.deepEqual(output.missingForMode, [])
})

test('stored GSC proof does not replace the current credential capability check', () => {
  const { status, output } = runCheck({
    tracker: {
      siteUrl: 'https://www.client.example',
      providerEvidence: { gsc: proof() },
    },
  })

  assert.equal(status, 2)
  assert.equal(output.gscPropertyVerification.valid, true)
  assert.equal(output.demandCapabilities.gscExactProperty, false)
  assert.equal(output.laneHolds.gscMeasurement, 'provider-unavailable')
  assert.equal(output.providerStates.gsc.status, 'unknown')
})

test('safe status output never discloses provider secrets', () => {
  const privateKey = ['fixture', 'private', 'value'].join('-')
  const volumePassword = ['fixture', 'volume', 'value'].join('-')
  const { stdout, output } = runCheck({
    envText: [
      'GOOGLE_GSC_CLIENT_EMAIL=test@example.invalid',
      `GOOGLE_GSC_PRIVATE_KEY='${privateKey}'`,
      'GOOGLE_GSC_SITE_URL=sc-domain:client.example',
      'DATAFORSEO_LOGIN=fake-login',
      `DATAFORSEO_PASSWORD=${volumePassword}`,
    ].join('\n'),
    tracker: {
      siteUrl: 'https://www.client.example',
      providerEvidence: { gsc: proof() },
    },
  })

  assert.equal(output.present.GOOGLE_GSC_PRIVATE_KEY, true)
  assert.equal(output.present.DATAFORSEO_PASSWORD, true)
  assert.equal(stdout.includes(privateKey), false)
  assert.equal(stdout.includes(volumePassword), false)
  assert.equal(stdout.includes('fake-login'), false)
})
