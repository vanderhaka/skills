---
name: dashboard-ui-ux
description: Production SaaS and data dashboard UI/UX guidance for building, critiquing, or refactoring dashboards, admin panels, analytics views, CRM/ops consoles, billing screens, dense tables, KPI cards, charting surfaces, sidebars, filters, and contextual actions. Use when a user asks for dashboard design, dashboard UX review, mock-data dashboard proof, tactical UI polish, or conversion from a dashboard blueprint/spec into an implementable interface.
---

# Dashboard UI/UX

## Overview

Use this skill to produce dense, polished dashboard interfaces that feel operational, not marketing-led. Favor direct layouts, native controls, existing design systems, and the smallest component set that proves the workflow.

## Workflow

1. Identify the dashboard's actor, repeated workflow, key records, and risky decisions before styling.
2. Start with the usable app surface: sidebar, page header, KPI row, primary table/list, secondary analytics, and contextual actions.
3. Use realistic mock data when real data is unavailable; include enough rows and edge cases to test density, filtering, empty states, and status colors.
4. Keep advanced controls behind disclosure. Put search, filters, sort, date range, and bulk action affordances where users expect them.
5. Verify the interface in browser with desktop and narrow/mobile widths before calling it done.

For critique-only or review-only requests where nothing is built or runnable, read the blueprint, account for every applicable rule as `pass`, `finding`, or `not applicable`, and label missing runtime/browser evidence. Skip implementation and browser-proof steps only when no runnable target exists.

## Blueprint Authority

Read [`references/dashboard-ui-blueprint.md`](references/dashboard-ui-blueprint.md) before building or critiquing. It is the single source for layout, spacing, typography, sidebar, card, table, chart, overlay, and responsive rules. This file owns only the workflow and completion proof.

## Proof Checklist

- Initial load works with realistic mock or fixture data.
- Search, filters, sorting, row selection, and at least one primary action produce visible UI feedback.
- Empty state appears when filters remove all rows.
- Chart hover or focus exposes exact values.
- Narrow viewport keeps controls usable and text inside containers.
- Browser smoke records route, viewport, action tested, visible result, console/network status, and skipped checks.
