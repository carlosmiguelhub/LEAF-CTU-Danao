---
name: "LEAF SAO (Slate)"
description: "Instrument-panel light-mode design system for CTU Danao's Student Affairs Office Faculty Assessment admin portal, combining crisp hairline grids, tabular figures, and a focused violet primary accent."
---

## Overview

LEAF SAO (Learner Evaluation and Assessment of Faculty — Student Affairs Office, Cebu Technological University – Danao Campus) is a high-precision desktop administrative console. It adopts the **Slate (light mode)** instrument-panel aesthetic: crisp white surfaces (`#FFFFFF`) over a soft neutral canvas (`#FAFBFD`), hairline borders (`#DEE1E6`), dense tabular data with `JetBrains Mono` numerical alignment, and a single vivid violet primary accent (`#7B50D9`) for active navigation, primary commits, and key figures.

## Colors

All colors follow the Slate light-mode palette. Semantic status hues (`success`, `warning`, `danger`) are reserved strictly for evaluation ratings, completion states, validation errors, and flagged instructor alerts—never decorative use. Rows rated Satisfactory (`S`) or lower use `warning-soft` (`#FEF6E6`) with `on-warning-soft` (`#7A4D00`) to draw immediate administrative attention while maintaining WCAG AA contrast.

```yaml
colors:
  primary: "#7B50D9"
  on-primary: "#FFFFFF"
  primary-soft: "#F2F0FF"
  on-primary-soft: "#4C2A9B"
  secondary: "#2D3137"
  on-secondary: "#FFFFFF"
  tertiary: "#B77F29"
  on-tertiary: "#232323"
  background: "#FAFBFD"
  on-background: "#1E2229"
  surface: "#FFFFFF"
  on-surface: "#1E2229"
  surface-2: "#F4F5F8"
  on-surface-2: "#1E2229"
  ink: "#1E2229"
  ink-2: "#62666D"
  line: "#DEE1E6"
  inverse: "#22262D"
  on-inverse: "#FFFFFF"
  success: "#217B44"
  on-success: "#FFFFFF"
  success-soft: "#EAF5EE"
  on-success-soft: "#165730"
  warning: "#AB6C00"
  on-warning: "#0D0D0D"
  warning-soft: "#FEF6E6"
  on-warning-soft: "#7A4D00"
  danger: "#BE423F"
  on-danger: "#FFFFFF"
  danger-soft: "#FCECEC"
  on-danger-soft: "#8F2A28"
```

## Typography

**Inter** handles all interface labels, headings, and body copy with clean geometric legibility, while **JetBrains Mono** renders all evaluation means, ID numbers, percentages, dates, and tabular figures with `tabular-nums` alignment. Material Symbols Outlined (20–24px) provides crisp, uniform iconography.

```yaml
typography:
  display-lg:
    fontFamily: "Inter"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 44px
    letterSpacing: -0.75px
  display-lg-mobile:
    fontFamily: "Inter"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.5px
  headline-lg:
    fontFamily: "Inter"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 32px
    letterSpacing: -0.4px
  headline-md:
    fontFamily: "Inter"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.25px
  title-lg:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: -0.1px
  title-md:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Inter"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 22px
    letterSpacing: 0px
  body-md:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Inter"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
  label-md:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.1px
  label-sm:
    fontFamily: "Inter"
    fontSize: 11px
    fontWeight: 600
    lineHeight: 14px
    letterSpacing: 0.3px
  mono-lg:
    fontFamily: "JetBrains Mono"
    fontSize: 22px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.3px
  mono-md:
    fontFamily: "JetBrains Mono"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 18px
    letterSpacing: 0px
  mono-sm:
    fontFamily: "JetBrains Mono"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0px
```

## Layout & Spacing

Designed for a **1440px desktop** administrative workspace. The persistent left sidebar (`240px` fixed width) houses the LEAF SAO brand mark and primary navigation. The main content area uses a fluid 12-column CSS Grid with `24px` gutters and `24px`–`32px` page padding on an `8px` base spacing grid (with `4px` half-steps for compact table cells and icon gaps).

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 32px
  page-margin: 24px
```

## Elevation & Depth

Slate uses **low-contrast hairline borders** (`1px solid #DEE1E6`) and subtle tonal separation (`#FAFBFD` canvas -> `#FFFFFF` cards -> `#F4F5F8` inset controls) rather than heavy drop shadows. Interactive dropdowns and auth cards may use a minimal `0 1px 2px` ambient shadow paired with a crisp `1px` `line` border.

## Shapes

Clean, disciplined geometry with `6px`–`8px` corners for inputs, buttons, and table wrappers, `10px`–`12px` for primary cards and panels, and `9999px` pills for status badges and filter chips.

```yaml
rounded:
  sm: 4px
  DEFAULT: 8px
  md: 10px
  lg: 12px
  xl: 16px
  full: 9999px
```

## Motion & Micro-interaction

Interactions are crisp and immediate. Hover transitions on table rows, sidebar links, and buttons resolve within `120ms` using `ease-out`. Nothing loops or animates purely for decoration.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone of voice:** Direct, institutional, and unambiguous. Copy uses Philippine higher-education terminology (College, Program, Section, School Year, Semester, Part I–III Means, O / VS / S / F / U).
- **Capitalisation:** Title Case for page titles, navigation items, table headers, and primary action buttons; Sentence case for descriptions, subtitles, and helper text.
- **Numbers & Dates:** Evaluation means always display two decimal places (`4.68`, `2.54`) in `JetBrains Mono` with `tabular-nums`. Dates use `MMM D, YYYY` (`Dec 5, 2026`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
