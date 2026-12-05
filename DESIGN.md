---
name: Expense Tracker — Atmospheric Glass
adapted_from: https://github.com/google-labs-code/design.md/tree/main/examples/atmospheric-glass
themes:
  - light
  - dark
  - glass
glass_palettes:
  aurora:
    canvas: "#0b1326"
    stops: ["#1E3A8A", "#7E22CE", "#DB2777"]
  fintech:
    canvas: "#0b1326"
    stops: ["#1E3A8A", "#312E81", "#0D9488", "#059669"]
colors:
  surface: "#0b1326"
  surface-container-lowest: "#060e20"
  surface-container-low: "#131b2e"
  surface-container: "#171f33"
  surface-container-high: "#222a3d"
  surface-container-highest: "#2d3449"
  on-surface: "#dae2fd"
  on-surface-variant: "#c4c7c8"
  primary: "#ffffff"
  on-primary: "#2f3131"
  primary-fixed-dim: "#c6c6c7"
  secondary: "#adc9eb"
  error: "#ffb4ab"
  finance-positive: "#34d399"
  finance-negative: "#fda4af"
  finance-warning: "#fcd34d"
typography:
  fontFamily: Inter
  tabularNums: true
rounded:
  card: 1rem
  elevated: 1.5rem
  control: 0.875rem
---

## Overview

Expense Tracker adopts Google Labs' **Atmospheric Glass** design system as a selectable 3rd theme mode (`Light` / `Dark` / `Glass`), paired with two ambient backdrop palettes:

- **Aurora** (reference Atmospheric Glass): Deep Blue (`#1E3A8A`), Vivid Purple (`#7E22CE`), and Soft Pink (`#DB2777`) over `#0b1326`.
- **Fintech** (calmer financial wash): Deep Navy (`#0b1326`), Royal Indigo (`#1E3A8A`), Slate Indigo (`#312E81`), and Emerald/Teal (`#0D9488` / `#059669`).

When `Glass` mode is active, `<html>` carries both `.dark` and `.glass` classes plus `data-glass-palette="aurora|fintech"`, ensuring full compatibility with dark-mode utilities across all screens while activating frosted glass surfaces via Tailwind's `glass:` variant and `.glass-*` primitives in `src/index.css`.

## Elevation & Glass Stack

- **Level 1 — Ambient Canvas (`.atmospheric-canvas`):** Fixed full-viewport radial mesh (`fixed inset-0 -z-10 pointer-events-none`) with subtle grain texture. Never uses `background-attachment: fixed`.
- **Level 2 — Standard Glass Card (`.glass-surface`):** `backdrop-filter: blur(20px)`, `rgba(255, 255, 255, 0.09)` fill, `1px solid rgba(255, 255, 255, 0.18)` border, inner top specular highlight, `1rem` radius.
- **Level 2B — Dense Financial Surface (`.glass-surface-dense`):** Higher-opacity tinted glass (`rgba(19, 27, 46, 0.74)`) with `blur(16px)` for multi-column tables and ledgers. Never apply `backdrop-filter` to individual table rows.
- **Level 3 — Elevated Glass (`.glass-surface-elevated`):** `backdrop-filter: blur(40px)` for modals, drawers, dropdown menus, and auth cards, with `1.5rem` radius and `rgba(255, 255, 255, 0.24)` edge border.

## Typography & Accessibility

- Uses **Inter** with `tabular-nums` on all Indian Rupee (`₹`) amounts, percentages, and counts.
- Supports `@media (prefers-reduced-transparency: reduce)` by falling back to solid `surface-container` (`#171f33`).
- Native `<select>` options receive solid `#131b2e` backgrounds in Glass mode for cross-platform readability.
