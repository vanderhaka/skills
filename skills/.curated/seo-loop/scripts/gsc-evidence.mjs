const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000
const ISO_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/

export const GSC_PROOF_MAX_AGE_DAYS = 8

export function expectedSearchConsoleProperty(siteUrl) {
  if (typeof siteUrl !== 'string' || !siteUrl.trim()) return null
  const value = siteUrl.trim()

  if (value.startsWith('sc-domain:')) {
    const domain = value.slice('sc-domain:'.length).trim().toLowerCase().replace(/^www\./, '')
    return domain ? `sc-domain:${domain}` : null
  }

  try {
    const domain = new URL(value).hostname.toLowerCase().replace(/^www\./, '')
    return domain ? `sc-domain:${domain}` : null
  } catch {
    return null
  }
}

export function parseInstant(value) {
  if (value === null || value === undefined || value === '') return null
  if (typeof value === 'string' && !ISO_INSTANT.test(value)) return null
  const date = value instanceof Date ? new Date(value.getTime()) : new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

export function verifyGscProperty({ expectedProperty, proof, asOf = new Date() }) {
  const asOfDate = parseInstant(asOf)
  const verifiedAtDate = typeof proof?.verifiedAt === 'string'
    ? parseInstant(proof.verifiedAt)
    : null
  const expiresAtDate = verifiedAtDate
    ? new Date(verifiedAtDate.getTime() + GSC_PROOF_MAX_AGE_DAYS * MILLISECONDS_PER_DAY)
    : null
  const freshness = {
    maxAgeDays: GSC_PROOF_MAX_AGE_DAYS,
    asOf: asOfDate?.toISOString() || null,
    expiresAt: expiresAtDate?.toISOString() || null,
    reason: 'not-evaluated',
  }
  const safe = {
    expectedProperty,
    verifiedProperty: typeof proof?.verifiedProperty === 'string' ? proof.verifiedProperty : null,
    verifiedAt: typeof proof?.verifiedAt === 'string' ? proof.verifiedAt : null,
    result: typeof proof?.result === 'string' ? proof.result : 'unknown',
    rowCount: Number.isInteger(proof?.rowCount) ? proof.rowCount : null,
    freshness,
    status: 'proof-missing',
    valid: false,
  }

  if (!asOfDate) return { ...safe, status: 'as-of-invalid' }
  if (!expectedProperty) return { ...safe, status: 'expected-property-missing' }
  if (!proof || typeof proof !== 'object') return safe
  if (
    proof.expectedProperty !== expectedProperty
    || proof.verifiedProperty !== expectedProperty
  ) {
    return { ...safe, status: 'property-mismatch' }
  }
  if (proof.result !== 'success') return { ...safe, status: 'query-failed' }
  if (!verifiedAtDate) return { ...safe, status: 'timestamp-invalid' }
  if (!Number.isInteger(proof.rowCount) || proof.rowCount < 0) {
    return { ...safe, status: 'result-invalid' }
  }
  if (verifiedAtDate.getTime() > asOfDate.getTime()) {
    return {
      ...safe,
      freshness: { ...freshness, reason: 'verified-at-in-future' },
      status: 'timestamp-in-future',
    }
  }
  if (asOfDate.getTime() > expiresAtDate.getTime()) {
    return {
      ...safe,
      freshness: { ...freshness, reason: 'freshness-window-exceeded' },
      status: 'proof-expired',
    }
  }

  return {
    ...safe,
    freshness: { ...freshness, reason: 'within-freshness-window' },
    status: 'verified',
    valid: true,
  }
}
