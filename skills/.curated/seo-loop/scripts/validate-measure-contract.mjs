#!/usr/bin/env node

import fs from 'node:fs'
import { expectedSearchConsoleProperty, verifyGscProperty } from './gsc-evidence.mjs'
import { buildMeasureWindows, parseDateOnly } from './measure-windows.mjs'

const METRIC_FIELDS = ['clicks', 'impressions', 'ctr', 'avgPosition']
const COHORT_KEYS = ['recent14', 'previous14', 'recent28', 'previous28']
const CTR_TOLERANCE = 0.000001
const SUMMARY_MIRRORS = {
  clicks28d: 'clicks',
  impressions28d: 'impressions',
  ctr: 'ctr',
  avgPosition: 'avgPosition',
}

function validateMetric(errors, cohortKey, field, value) {
  const label = `cohorts.${cohortKey}.${field}`
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    errors.push(`${label} must be a non-negative finite number`)
    return
  }
  if (['clicks', 'impressions'].includes(field) && !Number.isInteger(value)) {
    errors.push(`${label} must be an integer`)
  }
  if (field === 'ctr' && value > 1) errors.push(`${label} must be between 0 and 1`)
}

function validateCtrConsistency(errors, cohortKey, cohort) {
  if (
    !Number.isInteger(cohort.clicks)
    || !Number.isInteger(cohort.impressions)
    || !Number.isFinite(cohort.ctr)
    || cohort.clicks < 0
    || cohort.impressions < 0
    || cohort.ctr < 0
  ) {
    return
  }

  const label = `cohorts.${cohortKey}.ctr`
  if (cohort.impressions === 0) {
    if (cohort.ctr !== 0) errors.push(`${label} must be zero when impressions are zero`)
    return
  }

  const expectedCtr = cohort.clicks / cohort.impressions
  if (Math.abs(cohort.ctr - expectedCtr) > CTR_TOLERANCE) {
    errors.push(`${label} must equal clicks divided by impressions within ${CTR_TOLERANCE}`)
  }
}

function validateMeasurementSource(errors, tracker, entry) {
  const source = entry.measurementSource
  if (!source || typeof source !== 'object' || Array.isArray(source)) {
    errors.push('latest trajectory measurementSource must be an object')
    return
  }

  if (source.version !== 1) errors.push('measurementSource.version must equal 1')
  if (source.provider !== 'gsc') errors.push('measurementSource.provider must equal gsc')

  const derivedProperty = expectedSearchConsoleProperty(tracker.siteUrl)
  if (!derivedProperty) {
    errors.push('tracker.siteUrl must derive an exact Search Console property')
  } else {
    if (tracker.searchConsoleProperty !== derivedProperty) {
      errors.push(`tracker.searchConsoleProperty must equal ${derivedProperty}`)
    }
    if (source.property !== derivedProperty) {
      errors.push(`measurementSource.property must equal ${derivedProperty}`)
    }
  }

  const proof = source.proof
  if (!proof || typeof proof !== 'object' || Array.isArray(proof)) {
    errors.push('measurementSource.proof must be an object')
    return
  }

  const verification = verifyGscProperty({
    expectedProperty: derivedProperty,
    proof: {
      expectedProperty: source.property,
      verifiedProperty: proof.verifiedProperty,
      verifiedAt: proof.verifiedAt,
      result: proof.result,
      rowCount: proof.rowCount,
    },
    asOf: source.measuredAt,
  })
  if (!verification.valid) {
    errors.push(
      `measurementSource.proof must be current exact-property evidence at measuredAt (${verification.status})`,
    )
  }
}

function difference(current, previous) {
  return Object.fromEntries(
    METRIC_FIELDS.map((field) => [field, round(current[field] - previous[field])]),
  )
}

function round(value) {
  return Number(value.toFixed(12))
}

function validateTracker(tracker) {
  const errors = []
  const trajectory = tracker?.trajectory
  if (!Array.isArray(trajectory) || trajectory.length === 0) {
    return { valid: false, errors: ['trajectory must contain a MEASURE entry'], deltas: null }
  }

  const entry = trajectory.at(-1)
  if (!entry || typeof entry !== 'object') {
    return { valid: false, errors: ['latest trajectory entry must be an object'], deltas: null }
  }
  if (entry.cohortVersion !== 1) errors.push('latest trajectory cohortVersion must equal 1')
  if (entry.cohortVersion === 1) validateMeasurementSource(errors, tracker, entry)
  if (typeof entry.paceToGoal !== 'string' || !entry.paceToGoal.trim()) {
    errors.push('latest trajectory paceToGoal must be non-empty')
  }

  try {
    parseDateOnly(entry.date, 'trajectory date')
  } catch (error) {
    errors.push(error.message)
  }

  let expectedWindows = null
  try {
    expectedWindows = buildMeasureWindows({ dataDate: entry.gscDataDate }).trajectory
  } catch (error) {
    errors.push(error.message)
  }

  const cohorts = entry.cohorts
  if (!cohorts || typeof cohorts !== 'object' || Array.isArray(cohorts)) {
    errors.push('latest trajectory cohorts must be an object')
  } else {
    for (const cohortKey of COHORT_KEYS) {
      const cohort = cohorts[cohortKey]
      if (!cohort || typeof cohort !== 'object' || Array.isArray(cohort)) {
        errors.push(`cohorts.${cohortKey} must be an object`)
        continue
      }

      if (expectedWindows) {
        for (const field of ['startDate', 'endDate']) {
          if (cohort[field] !== expectedWindows[cohortKey][field]) {
            errors.push(
              `cohorts.${cohortKey}.${field} must equal ${expectedWindows[cohortKey][field]}`,
            )
          }
        }
      }

      for (const field of METRIC_FIELDS) {
        validateMetric(errors, cohortKey, field, cohort[field])
      }
      if (
        Number.isInteger(cohort.clicks)
        && Number.isInteger(cohort.impressions)
        && cohort.clicks > cohort.impressions
      ) {
        errors.push(`cohorts.${cohortKey}.clicks cannot exceed impressions`)
      }
      validateCtrConsistency(errors, cohortKey, cohort)
    }
  }

  const recent28 = cohorts?.recent28
  if (recent28 && typeof recent28 === 'object') {
    for (const [summaryField, cohortField] of Object.entries(SUMMARY_MIRRORS)) {
      if (entry[summaryField] !== recent28[cohortField]) {
        errors.push(`${summaryField} must equal cohorts.recent28.${cohortField}`)
      }
    }
  }

  const completeCohorts = COHORT_KEYS.every((key) =>
    METRIC_FIELDS.every((field) => Number.isFinite(cohorts?.[key]?.[field])),
  )
  const deltas = completeCohorts
    ? {
        days14: difference(cohorts.recent14, cohorts.previous14),
        days28: difference(cohorts.recent28, cohorts.previous28),
      }
    : null

  return {
    valid: errors.length === 0,
    errors,
    checkedTrajectoryDate: typeof entry.date === 'string' ? entry.date : null,
    gscDataDate: typeof entry.gscDataDate === 'string' ? entry.gscDataDate : null,
    deltas,
  }
}

function main(args) {
  if (args.length !== 1) {
    console.log(JSON.stringify({ valid: false, errors: ['expected one tracker path'], deltas: null }, null, 2))
    return 64
  }

  let tracker
  try {
    tracker = JSON.parse(fs.readFileSync(args[0], 'utf8'))
  } catch {
    console.log(JSON.stringify({ valid: false, errors: ['tracker is missing or invalid JSON'], deltas: null }, null, 2))
    return 2
  }

  const result = validateTracker(tracker)
  console.log(JSON.stringify(result, null, 2))
  return result.valid ? 0 : 2
}

process.exit(main(process.argv.slice(2)))
