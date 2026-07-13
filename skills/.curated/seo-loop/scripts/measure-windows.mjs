#!/usr/bin/env node

import path from 'node:path'
import { fileURLToPath } from 'node:url'

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000

export function parseDateOnly(value, label = 'date') {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error(`${label} must use YYYY-MM-DD`)
  }

  const date = new Date(`${value}T00:00:00.000Z`)
  if (Number.isNaN(date.getTime()) || formatDateOnly(date) !== value) {
    throw new Error(`${label} must be a real YYYY-MM-DD calendar date`)
  }

  return date
}

export function buildMeasureWindows({ dataDate, changeDate = null }) {
  const data = parseDateOnly(dataDate, 'data date')
  const output = {
    version: 1,
    dataDate,
    trajectory: {
      recent14: range(addDays(data, -13), data),
      previous14: range(addDays(data, -27), addDays(data, -14)),
      recent28: range(addDays(data, -27), data),
      previous28: range(addDays(data, -55), addDays(data, -28)),
    },
  }

  if (changeDate) {
    const change = parseDateOnly(changeDate, 'change date')
    const afterEnd = addDays(change, 14)
    output.attribution = {
      changeDate,
      before14: range(addDays(change, -14), addDays(change, -1)),
      after14: range(addDays(change, 1), afterEnd),
      fullyCovered: data.getTime() >= afterEnd.getTime(),
    }
  }

  return output
}

function addDays(date, days) {
  return new Date(date.getTime() + days * MILLISECONDS_PER_DAY)
}

function formatDateOnly(date) {
  return date.toISOString().slice(0, 10)
}

function range(start, end) {
  return {
    startDate: formatDateOnly(start),
    endDate: formatDateOnly(end),
    dayCount: Math.round((end.getTime() - start.getTime()) / MILLISECONDS_PER_DAY) + 1,
  }
}

function argValue(args, flag) {
  const index = args.indexOf(flag)
  return index >= 0 && args[index + 1] ? args[index + 1] : null
}

function printUsage(message = null) {
  if (message) console.error(message)
  console.error('Usage: node measure-windows.mjs --data-date YYYY-MM-DD [--change-date YYYY-MM-DD]')
}

function main(args) {
  const allowed = new Set(['--data-date', '--change-date'])
  for (let index = 0; index < args.length; index += 2) {
    if (!allowed.has(args[index]) || !args[index + 1]) {
      printUsage('Every argument must be a supported flag followed by a value.')
      return 64
    }
  }

  const dataDate = argValue(args, '--data-date')
  if (!dataDate) {
    printUsage('A data date is required.')
    return 64
  }

  try {
    const output = buildMeasureWindows({
      dataDate,
      changeDate: argValue(args, '--change-date'),
    })
    console.log(JSON.stringify(output, null, 2))
    return 0
  } catch (error) {
    printUsage(error.message)
    return 64
  }
}

const isCli = process.argv[1]
  && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))
if (isCli) process.exit(main(process.argv.slice(2)))
