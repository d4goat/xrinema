# Xrinema Design System & Art Direction

**Design Read**: Editorial cinema archive and discovery experience for film enthusiasts, in a Dark Cinema / Editorial Magazine style, dial ENERGY 3 / RHYTHM 3 / MOTION 3.

## Concept Card

- **Idea**: Every film and cast profile is treated as a 35mm theatrical projection dossier framed in sharp aperture cuts, tracked with frame-counter timecodes (`01 / 20`), and cut between routes via a warm vermilion projection gate wipe.
- **Metaphor**: Projection room & festival program (35mm aperture gates, frame indexes, contact-sheet strips, theatrical billing blocks).
- **Signature**: Vertical scroll drives a pinned horizontal 35mm filmstrip gallery for Trending films with an active-frame counter and spotlight scale, followed by stacked chapter plates (Top Rated and Upcoming) that slide over and dim the previous chapter.
- **Emotion**: Weighty theatrical anticipation, like the house lights dimming before a feature presentation.
- **Motion Verb**: **Slice and lock** (weighted expo-out projection cuts that decelerate firmly into exact alignment, zero bounce).
- **Screenshot Frame**: Monumental condensed display title, film still with sharp aperture framing, hairline rules, and tabular mono frame counter (`01 / 20`) in the corner.

## Palette (WCAG AA Verified)

Only 2 core neutral roles + 1 deliberate accent (`#FF4D2E`). Both modes are fully authored.

### Dark Theme (Default)
- `ground` (`--c-bg`): `#0A0A0A` (16.62:1 contrast with `#EDEBE6`)
- `surface` (`--c-surface`): `#141414` (elevated plates, overlays, skeletons)
- `surface-2` (`--c-surface-2`): `#1C1C1B`
- `ink` (`--c-fg`): `#EDEBE6`
- `muted` (`--c-muted`): `#A39E93` (6.90:1 contrast on `#141414`)
- `line` (`--c-line`): `rgba(237, 235, 230, 0.14)`
- `accent` (`--c-accent`): `#FF4D2E` (5.99:1 against `#0A0A0A`)
- `accent-text` (`--c-accent-text`): `#FF4D2E`
- `accent-ink` (`--c-accent-ink`): `#0A0A0A` (5.99:1 on `#FF4D2E`)
- `curtain` (`--c-curtain`): `#FF4D2E`

### Light Theme (Inverted Editorial Paper)
- `ground` (`--c-bg`): `#F3F1EC` (17.11:1 contrast with `#0E0E0D`)
- `surface` (`--c-surface`): `#E9E5DD`
- `surface-2` (`--c-surface-2`): `#DFDAD0`
- `ink` (`--c-fg`): `#0E0E0D`
- `muted` (`--c-muted`): `#57534C` (6.09:1 contrast on `#E9E5DD`)
- `line` (`--c-line`): `rgba(14, 14, 13, 0.14)`
- `accent` (`--c-accent`): `#FF4D2E` (used for fills/curtains carrying `#0A0A0A` ink)
- `accent-text` (`--c-accent-text`): `#B82A12` (4.95:1 contrast on `#E9E5DD`, >5.2:1 on `#F3F1EC`)
- `accent-ink` (`--c-accent-ink`): `#0A0A0A`
- `curtain` (`--c-curtain`): `#FF4D2E`

## Typography

Self-hosted via `@fontsource` (zero external CSS blocking, zero CLS):
- **Display** (`--f-display`): `Big Shoulders Display Variable` (`700`–`800`, tight tracking `-0.03em` to `-0.04em`, leading `0.86`–`0.92`, uppercase/condensed editorial presence like theatrical billing and film title cards).
- **Body & UI** (`--f-body`): `Hanken Grotesk Variable` (`400`–`600`, clean modern grotesk for synopses, navigation, cards, and accessible reading width capped around `62ch`).
- **Metadata** (`--f-mono`): `IBM Plex Mono` (`400`, `500`, `font-variant-numeric: tabular-nums` exclusively for small 11–13px film timecodes, frame indexes `01 / 20`, years, and runtimes).

### Fluid Type Scale
- `--text-mega`: `clamp(3.5rem, 1rem + 10.5vw, 10.5rem)`
- `--text-display`: `clamp(2.5rem, 1.3rem + 5vw, 6rem)`
- `--text-title`: `clamp(1.65rem, 1.2rem + 1.8vw, 2.75rem)`
- `--text-lead`: `clamp(1.15rem, 1rem + 0.55vw, 1.45rem)`
- `--text-body`: `clamp(0.95rem, 0.92rem + 0.15vw, 1.0625rem)`
- `--text-meta`: `0.75rem`

## Layout, Rhythm & Shape

- **Grid**: 12-column desktop CSS grid (`--gutter: clamp(1rem, 0.6rem + 1.8vw, 2.5rem)`), collapsing intentionally at mobile/tablet breakpoints with zero horizontal page overflow.
- **Radius Rule**: Crisp editorial geometry (`--radius: 2px` inner frames, `0px`–`4px` cards, pill reserved solely for cursor follower badge).
- **Section Variety (RHYTHM 3)**:
  - Hero: Full-bleed cinema backdrop with parallax + massive offset split-text display headline.
  - Trending: Pinned horizontal filmstrip gallery driven by vertical scroll with active frame index.
  - Top Rated & Upcoming: Overlapping stacked chapter plates where each section pins and the next slides over it.
  - Movie Detail: Parallax backdrop, sticky poster column beside scrolling synopsis & counting tabular numerals, cast carousel, and similar film strip.
  - Cast / Person: Large typographic header, image aperture reveal, smooth height biography toggle, staggered filmography grid.

## Motion Language (`app/lib/motion.ts`)

- **One Clock**: GSAP ticker drives Lenis and `ScrollTrigger` (`lenis.on('scroll', ScrollTrigger.update)`).
- **Eases**: `expo.out` (entrances), `expo.inOut` (curtain/menu wipes), `power3.out` (hovers/magnetic/UI). Zero bounce or elastic curves.
- **Durations**: `0.35s` hovers, `0.45s` UI transitions, `0.9s`–`1.15s` entrances, `0.75s`–`0.85s` route curtains, `1.8s`–`4.0s` preloader bounds.
- **Accessibility**: `prefers-reduced-motion: reduce` disables Lenis, pinning, parallax, custom cursor, and long transitions in favor of short `0.2s` fades with all content visible.
