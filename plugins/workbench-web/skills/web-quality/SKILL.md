---
name: web-quality
description: Check a web UI for accessibility, performance and responsive layout with Playwright - keyboard navigation, labels and contrast, console errors, Core Web Vitals, mobile and desktop widths. Use when the user asks for a11y, performance or responsive checks, or before shipping a user-facing page.
---

# Web quality: what users feel

Start the app as in `verify-e2e`, then check each page or flow in scope.

## Accessibility
- Keyboard only: every interactive element reachable with Tab, visible focus, no traps, Escape closes dialogs.
- Accessibility tree (Playwright snapshot): every input has a label, every button and link an accessible name, images a meaningful `alt` (empty for decorative ones), headings in order.
- Text contrast against its background: 4.5:1 for body text, 3:1 for large text.

## Performance
- Load with the cache cleared and record: first contentful paint, largest contentful paint, layout shift, bytes transferred, request count. `npx lighthouse <url> --output json` gives the same numbers in one run.
- Look for: unoptimized images, render-blocking scripts, oversized bundles, duplicate requests, request waterfalls that could run in parallel.

## Responsive
Screenshots at 375, 768 and 1280 px wide. Look for horizontal scroll, overlapping or cut text, touch targets smaller than about 44 px.

## Output
A table per page: check, result, evidence (screenshot or number), and the smallest fix for each failure, ordered by user impact.
