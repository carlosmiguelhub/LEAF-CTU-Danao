---
name: "LEAF M3 — CTU Danao Faculty Assessment"
description: "Material Design 3 light-mode design system for the LEAF Student Assessment of Teachers mobile app at Cebu Technological University – Danao Campus."
---

## Overview

LEAF (Learner Evaluation and Assessment of Faculty) is the student-facing faculty assessment application for Cebu Technological University – Danao Campus. Built on Google Material Design 3 (Material You) in light mode, the system pairs calm, approachable surfaces with clear typographic hierarchy, accessible contrast, and generous touch targets so students can complete evaluations quickly and confidently.

- **Brand Personality:** Approachable, trustworthy, calm, and structured.
- **Target Audience:** CTU Danao undergraduate students completing semester-end faculty evaluations on mobile devices.
- **Design Style:** Material Design 3 (M3) baseline scheme with tonal surface elevation, pill-shaped primary actions, and clean card containment.

## Colors

The palette follows the Material Design 3 light-mode baseline scheme anchored on `#6750A4` primary, `#FEF7FF` surface, and tonal surface-container tiers for hierarchy. Semantic status roles (`success`, `warning`, `error`) are reserved strictly for evaluation progress, completion badges, and form validation.

```yaml
colors:
  primary: "#6750A4"
  on-primary: "#FFFFFF"
  primary-container: "#EADDFF"
  on-primary-container: "#21005D"
  secondary: "#625B71"
  on-secondary: "#FFFFFF"
  secondary-container: "#E8DEF8"
  on-secondary-container: "#1D192B"
  tertiary: "#7D5260"
  on-tertiary: "#FFFFFF"
  tertiary-container: "#FFD8E4"
  on-tertiary-container: "#31111D"
  error: "#B3261E"
  on-error: "#FFFFFF"
  error-container: "#F9DEDC"
  on-error-container: "#410E0B"
  surface: "#FEF7FF"
  on-surface: "#1D1B20"
  on-surface-variant: "#49454F"
  surface-container-low: "#F7F2FA"
  surface-container: "#F3EDF7"
  surface-container-high: "#ECE6F0"
  surface-container-highest: "#E6E0E9"
  outline: "#79747E"
  outline-variant: "#CAC4D0"
  success: "#146C2E"
  on-success: "#FFFFFF"
  success-container: "#C4EED0"
  on-success-container: "#07210E"
  warning: "#7C5800"
  on-warning: "#FFFFFF"
  warning-container: "#FFDEA4"
  on-warning-container: "#271900"
```

## Typography

All text uses **Roboto** (Google Fonts) with `system-ui, sans-serif` fallback, following the Material Design 3 type scale. Numeric progress indicators, timestamps, and rating scores use `tabular-nums`.

```yaml
typography:
  display-sm:
    fontFamily: "Roboto"
    fontSize: 36px
    fontWeight: 400
    lineHeight: 44px
    letterSpacing: 0px
  display-sm-mobile:
    fontFamily: "Roboto"
    fontSize: 30px
    fontWeight: 400
    lineHeight: 38px
    letterSpacing: 0px
  headline-lg:
    fontFamily: "Roboto"
    fontSize: 32px
    fontWeight: 400
    lineHeight: 40px
    letterSpacing: 0px
  headline-md:
    fontFamily: "Roboto"
    fontSize: 28px
    fontWeight: 400
    lineHeight: 36px
    letterSpacing: 0px
  headline-sm:
    fontFamily: "Roboto"
    fontSize: 24px
    fontWeight: 400
    lineHeight: 32px
    letterSpacing: 0px
  title-lg:
    fontFamily: "Roboto"
    fontSize: 22px
    fontWeight: 400
    lineHeight: 28px
    letterSpacing: 0px
  title-md:
    fontFamily: "Roboto"
    fontSize: 16px
    fontWeight: 500
    lineHeight: 24px
    letterSpacing: 0.15px
  title-sm:
    fontFamily: "Roboto"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0.1px
  body-lg:
    fontFamily: "Roboto"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0.5px
  body-md:
    fontFamily: "Roboto"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0.25px
  body-sm:
    fontFamily: "Roboto"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 16px
    letterSpacing: 0.4px
  label-lg:
    fontFamily: "Roboto"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0.1px
  label-md:
    fontFamily: "Roboto"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.5px
  label-sm:
    fontFamily: "Roboto"
    fontWeight: 500
    fontSize: 11px
    lineHeight: 16px
    letterSpacing: 0.5px
```

## Layout & Spacing

Mobile screens target a `390px` viewport frame with `16px` horizontal page margins, `12px`–`16px` vertical rhythm between cards, and an `80px` bottom navigation bar on root tab destinations (`My Forms`, `Report a Problem`, `Profile`). Sticky action bars sit cleanly above the bottom navigation or at the bottom of task flows with matching content bottom padding.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 12px
  gutter-lg: 16px
  gutter-xl: 24px
  section: 32px
  page-margin: 16px
```

## Elevation & Depth

Tonal elevation using Material Design 3 surface-container roles (`surface` → `surface-container-low` → `surface-container` → `surface-container-high`) is preferred over drop shadows. Elevated cards use `surface-container-low` with subtle `shadow-sm` or `outline-variant` borders for crisp separation without visual heaviness.

## Shapes

Corner radii follow the Material Design 3 shape scale: `4px` for text fields, `8px` for chips and status badges, `12px` for cards and media containers, `16px` for sheets and floating action buttons, `28px` for dialogs, and `9999px` (pill) for buttons and active navigation indicators.

```yaml
rounded:
  xs: 4px
  sm: 8px
  DEFAULT: 12px
  md: 12px
  lg: 16px
  xl: 28px
  full: 9999px
```

## Motion & Micro-interaction

Interactions respond immediately with subtle opacity and background state-layer transitions (`100ms`–`150ms`), while route transitions and drawers decelerate smoothly (`250ms`). All motion respects `prefers-reduced-motion` and animates only `transform`, `opacity`, and color.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 250ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone of voice:** Clear, encouraging, and respectful. Avoids bureaucratic jargon while maintaining academic credibility.
- **Capitalisation:** Sentence case for body copy, statements, and helper text; Title Case for screen titles, subject codes, and primary button labels.
- **Terminology:** Always refer to the system as `LEAF`, the institution as `Cebu Technological University - Danao Campus` (or `CTU Danao`), and tasks as `evaluation forms`.
- **Numbers & dates:** Progress is expressed as `3 of 6 done`, timestamps as `05:42 PM`, and academic terms as `First Semester, Academic Year 2026-2027`.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
