# Deep pass: layout, motion, UX

Joseph asked: *rethink the layout and question everything, make the motion
extremely pleasing to the eye, improve UX.* This is the plan. It keeps the
flat retro diner identity and every feature, and spends the effort on
hierarchy, calm and feel.

Reference systems studied (principles only, nothing copied):
**Starbucks DESIGN.md** (warm food retail: colour-block surfaces, weight carries
hierarchy, one press behaviour `scale(0.95)`, rem spacing), **Nintendo 2001**
(playful but disciplined chrome), Apple HIG / *Designing Fluid Interfaces*
(springs, velocity hand-off, interruptibility), Emil Kowalski's motion rules
(ease-out, <300ms UI, no `scale(0)`, exits faster than entrances, stagger only
on first visits).

---

## 1. What the audit found

Screens shot at 390×844 and 1440×900 (`.stove-logs/shots/audit/`).

**Good, keep:** the book metaphor and spring page turn (already interruptible,
velocity-aware, rubber-banded); the cherry cover; the mint ingredients card;
cups-first amounts with grams beside them; cook mode as one step at a time;
the settings sheet language.

**Off:**

1. **Too many rings.** Almost every control is drawn as a 2px choc stroke:
   the `cups` pill, the scaler track, `custom`, the dashed `Baked it`, the
   faint ring around `Surprise me`, the `Previous` button in cook mode, the
   step-number discs, the cook-mode `Step 1 of 5` badge, the close button, the
   timer pills, the Paper swatch's mint ring. Each one alone is fine; together
   they make the page buzz. The cards (mint ingredients, method ticket, cook
   step) are the only things that earn a stroke + hard shadow: they are the
   "printed objects". Controls become **flat filled shapes**.
2. **The phone bar carries a duplicate.** The sun (keep screen on) also lives
   in Settings, and Cook mode already holds the wake lock itself. Six controls
   in one bar → five.
3. **Recipe header says the same thing twice.** Hero chips say `30 min prep`,
   `35 min bake`, `24 squares 5×5 cm`; the ingredients card then says
   `Total 1 h 5 min · Effort Easy`, and the scaler says `24 · squares, 5×5 cm`
   again. Three heavy choc pills sit on top of the page's most important text.
4. **Wide pagination wastes paper.** Fudge Brownies' method spreads put steps
   2–3 on the left page and leave ~40% of it empty, then 4–5 on the right;
   every continuation page repeats "Let's make a mess." as if it were a new card.
5. **The spine is a blurred gradient** (reads as a glow) instead of a flat fold.
6. **Sheets are keyframed.** Settings and Feedback rise/sink with `@keyframes`:
   they cannot be caught mid-flight or dragged down to dismiss on a phone, and
   the two sheets duplicate each other's CSS.
7. **Cook mode is boxes inside a page.** A bordered card with a ringed number
   disc, a ringed badge, a ringed close, a ringed Previous. The step text is the
   only thing that matters while cooking; it should own the screen.
8. **Motion values drift.** Durations of 55, 90, 120, 140, 150, 160, 180, 200,
   220, 240, 300ms and three spellings of the drawer curve. One system now.

---

## 2. Decisions

### What goes
- The sun toggle in the control bar (Settings keeps it; Cook mode keeps its own hold).
- Every decorative control stroke listed in finding 1. No new outlines, rings,
  ribbons, paper edges, chevron ornaments or glows anywhere.
- The duplicated `Total / Effort` line in the ingredients card (moves up, see below).
- The repeated method title on continuation pages (a quiet "continued" folio instead).
- The blurred spine vignette (a flat 2px crease instead).
- Per-file keyframe sheets (one shared sheet module).

### What moves
- `Total` and `Effort` join `Prep` and `Bake` in one **facts row** under the
  recipe title. Yield lives only where you change it: the scaler.
- Keep-awake lives in Settings and is automatic in Cook mode.

### What is new
- **Facts row** on the recipe page: four flat facts, number in Lilita, label in
  Kalam, no pills. 2×2 at ≤359px.
- **Contents rows show the total time** at the right edge (data from the
  recipe's own times; nothing invented). Favourite/baked markers that already
  exist stay.
- **Drag-to-dismiss sheets** on phones (Settings, Feedback): 1:1 tracking,
  velocity or 35% distance dismisses, spring snap-back, rubber-band upward.
- **Cook mode as a full-bleed page**: big Shrikhand step number, the step title
  and text own the screen; steps slide in from the direction you went; a
  segmented progress bar (one segment per step).
- **Flat crease** in the wide spread's spine.

### Layout sketches

```
 PHONE BAR (before → after)
 ( ‹ )  ☰  ⚙  (cups)  ☀  ( › )        ( ‹ )   ☰    ⚙    [cups]   ( › )
 2px choc ring + hard shadow           same pill, same 2px+shadow (it is the
                                       printed object), toggles are filled
                                       tonal chips, no inner rings

 RECIPE HERO (390)
 No. 1                 [Baked it] ♡ ⇪     Baked it: flat tonal pill, no dashes
 Fudge
 Brownies                                  Shrikhand, cherry
 Big chocolate energy…                     Kalam tagline
 30 min   35 min   1 h 5 min   Easy        Lilita numbers, choc
 prep     bake     total       effort      Kalam labels, --cue colour
 Dense, glossy, properly fudgy…            Nunito lede
 ┌ The good stuff ───────────── [≡] ┐      mint card keeps stroke + shadow
 │ ( 12  [24]  36  48  72 ) custom  │      flat cream track, choc thumb slides
 │ squares, 5 × 5 cm                 │
 │ ☐ dark couverture chocolate 1 cup…│

 COOK MODE (390)
 Fudge Brownies                    ✕       ✕ = flat tonal circle, 44px
 ▬▬▬ ▬▬▬ ▬▬▬ ▬▬▬ ▬▬▬                     segmented progress, filled = cherry
 1                                         Shrikhand 4.5rem, mustard
 Heat things up.                           Lilita 1.75rem cherry
 Heat the oven to 180 °C …                 Nunito 1.375rem / 1.55
 → Oven fully preheated …                  Kalam cue
 [ ⏱ 35 minutes ]                          timer, flat mustard pill
 Up next  2. Melt the magic.               quiet strip
 [ Previous ]        [ Next ▸ ]            Previous = flat tonal; Next = cherry
```

---

## 3. Motion tokens

Defined once in `src/base.css` (`:root`) and `src/spring.js` (`SPRINGS`).
Nothing else invents a value; a value that is not here gets added here first.

| Token | Value | Use |
| --- | --- | --- |
| `--ease-out` | `cubic-bezier(0.23, 1, 0.32, 1)` | every enter, exit, press release |
| `--ease-in-out` | `cubic-bezier(0.77, 0, 0.175, 1)` | things travelling on screen (sliding pill, step slide) |
| `--ease-drawer` | `cubic-bezier(0.32, 0.72, 0, 1)` | sheets, phone bar hide/show |
| `--dur-press` | 90ms | pointer-down squash to `--press-scale` (0.96) |
| `--press` | 160ms | release, hover, colour |
| `--dur-micro` | 160ms | tick, toggle, label flip |
| `--dur-small` | 220ms | chips, step slide, popovers |
| `--dur-exit` | 180ms | exits (always shorter than the entrance) |
| `--dur-sheet-in` / `-out` | 420 / 220ms | edge sheets |
| `--stagger` | 40ms | first-visit lists only, ≤5 items, total ≤240ms |
| `--lift` | 8px | entrance travel for the lead; support 4px; decoration 0 |
| `SPRINGS.turn` | response .28, damping 1 | page turns (buttons/keys) |
| `SPRINGS.edge` | .32 / .86 | rubber-band rebound at book ends |
| `SPRINGS.sheet` | .34 / .88 | sheet release after a drag |
| `SPRINGS.snap` | .30 / 1 | drag snap-back, cook step settle |
| `SPRINGS.pop` | .36 / .66 | cupcake spin, favourite heart (delight tier only) |

**Rules (non-negotiable):** transform/opacity only (clip-path allowed for
reveals); no `transition: all`; no `scale(0)` (start ≥0.9 with opacity); no
`ease-in`; keyboard-initiated actions do not animate beyond the page turn
itself; hover motion gated by `@media (hover: hover) and (pointer: fine)`;
transitions (not keyframes) for anything that can be re-triggered; under
`prefers-reduced-motion: reduce` movement becomes an opacity crossfade ≤150ms
and staggers collapse to one beat.

### Choreography by moment

| Moment | Lead | Support | Static | Timing |
| --- | --- | --- | --- | --- |
| Page turn | the leaf (spring) | shade opacity linked to angle | everything else | `SPRINGS.turn`, gesture keeps its velocity |
| Cover first load | title (8px rise) | cupcake (fade) +65ms, buttons (4px) +110ms | bar | once per session |
| Contents first visit | rows, 40→35→30ms gaps, first 5 | — | search, title | once per session, cancel on pointerdown/focus |
| Recipe enter | none: the page turn *is* the entrance | — | — | one entrance per container |
| Sheet open | sheet (translateY 100%→0, 420ms drawer) | backdrop opacity, same curve | sheet content (carried) | close 220ms ease-out |
| Sheet drag | sheet 1:1 | backdrop = 1 − progress | — | release: `SPRINGS.sheet` with finger velocity |
| Cook step next/prev | incoming step (24px from travel side, 220ms) | outgoing (−24px, fade, 180ms), progress segment fill (scaleX, 220ms) | header, buttons | interrupt: cancel and start from current |
| Ingredient tick | checkbox fill + check (160ms) | row text to 55% opacity | — | transition, re-tappable |
| Favourite on | heart `SPRINGS.pop` 0.9→1 | — | — | off: colour only |
| Units / language swap | numbers roll (existing swapContent) | — | layout | ≤240ms, no layout shift |
| Bar hide/show on scroll | bar translateY | — | — | 240ms drawer |

---

## 4. Per-screen spec

**Control bar.** Phone: one pill (it is a printed object: keeps its stroke and
hard shadow); ‹ and › are the mustard discs; Contents, Settings are icon
buttons; units is a filled tonal chip (no ring) that flips its label. Wide:
chips row under the book: Contents, `n/N`, Settings, units; no rings, the
active Contents chip is filled cream. 44px targets everywhere.

**Book.** Wide spine = flat 2px crease at 14% ink on each inner edge, no
gradient. Continuation pages show a running folio ("Fudge Brownies · No. 1")
and do not repeat the section title; the paginator fills a page before
breaking (a step that fits goes on the current page).

**Cover.** Title, cupcake, Open, Surprise me. Surprise me is a flat tonal
pill (cream at ~16% on the cover colour), not a ring. Open stays the strong
cream pill. Title block sits optically above centre; actions in thumb reach.

**Contents.** Title, who's baking, search, list. Rows: number (cherry),
title (Lilita), total time right-aligned (Kalam, `--cue`). Wide: left page
title stack, right page search + list. Empty search state keeps its copy.

**Recipe.** Header row: `No. n` · Baked it (flat pill) · ♡ · share. Title,
tagline, facts row, lede. Ingredients card: title + shopping-list button;
scaler (flat track, sliding choc thumb, `custom` as a flat chip); rows.
Method ticket: title, equipment, Start cooking (solid cherry, hard shadow, no
double ring at rest; the focus ring only on `:focus-visible`), steps with
filled mustard number discs (no stroke), cues in Kalam, timers as flat pills.
Tips, macros, credits, PDF keep their content, lose any stroke that isn't a card.

**Cook mode.** As sketched. Swipe left/right changes step (already exists:
keep the 1:1 tracking, add the slide/settle). Timer and wake lock unchanged.

**Settings / Feedback sheets.** One shared sheet module: phone = bottom sheet
with a grab handle area (the whole header strip), drag-to-dismiss; wide =
centred card, 220ms pop from 0.97. Escape and backdrop click still close;
focus trap and return-focus unchanged. Swatches: all flat, the Paper swatch's
mint ring goes (the white half gets a 6% ink fill-split, not a stroke).

**Empty & loading.** Search with no results: existing message + a "clear"
button. Lazy sheets show nothing until mounted (no spinner: they load in <50ms
offline).

---

## 5. Slices and file ownership

| Slice | Owns |
| --- | --- |
| **A: motion system, book, nav** | `spring.js`, `motion.js`, `motion.css`, `Book.jsx`, `Controls.jsx`, `controls.css`, `base.css`, `Awake.jsx`, `layout.js`, `paginate.js`, `i18n.js`, `main.jsx`, tests `controls`, `motion`, `paginate`, `compat` |
| **B: cover, contents, recipe** | `cover.css`, `contents.css`, `recipe.css`, `cover-contents.css`, `recipe-reading.css`, `idea-random.css`, `idea-fav.css`, `idea-share.css`, `macros.css`, `photo.css`, `scale.css`, `Contents.jsx`, `CoverRandom.jsx`, `pages.jsx`, `Ingredients.jsx`, `Method.jsx`, `Scaler.jsx`, `RecipeFav.jsx`, `Share.jsx`, `Macros.jsx`, `Photo.jsx`, `recipeUI.jsx`, `ProfileSwitch.jsx`, `ornaments.jsx`, `recipeMeta.js`, `contents-find.js`, `recipe-i18n.js`, `recipe-reading-i18n.js`, `fav-i18n.js`, `share-i18n.js`, tests `recipe-reading`, `scale`, `fav`, `share`, `idea-random`, `content`, `profiles`, `shopping` |
| **C: sheets, cook mode, settings** | `CookMode.jsx`, `cook.css`, `cook-mode.css`, `useTimer.js`, `timer.js`, `audio.js`, `Settings.jsx`, `settings.css`, `SettingsSections.jsx`, `settings-sections.css`, `settings-store.js`, `settings-i18n.js`, `theme.css`, `theme.js`, `theme-i18n.js`, `ProfilePanel.jsx`, `profile-i18n.js`, `src/auth/*`, new `sheet.js` + `sheet.css`, tests `cook`, `timer`, `settings`, `feedback`, `theme` |

`scripts/e2e.test.mjs` is shared: edit only the assertions about your own
slice's screens. Recipe content (`content/`) is untouched by everyone.

---

## 6. Done criteria

- `npm test && npm run build` pass; tests changed only where the layout change is intended.
- 390×844 and 1440×900: no horizontal scroll, no overlap, every control ≥44px,
  EN / DE / FR all fit (check the longest DE and FR strings).
- No new strokes on controls; the only stroked shapes are cards and the phone bar.
- Every animation uses the tokens above; `grep` finds no `transition: all`,
  no `ease-in` curve, no `scale(0)`.
- Reduced motion: page turns still turn (direct manipulation stays), entrances
  and slides become fades, staggers collapse.
- JS bundle grows by < 3 kB gzip; no new dependencies.
- Every existing feature still works: swipe/spreads, search, random, scaler,
  PDFs, cook mode + timers, favourites, baked counts, profiles, Google sync,
  feedback/suggest, settings, offline PWA, share.

---

## 7. Integration notes (after the three slices merged)

- **Cascade order matters.** `main.jsx` imports `App.jsx` before `styles.css`,
  so component sheets (`cook.css`, `recipe-reading.css`, …) come *earlier*
  than the area sheets (`recipe.css`, …). `recipe.css` still drew the old
  ringed timer and won; it now keeps only the timer's structure and
  `cook.css` owns its look.
- **Checkbox squares keep their stroke.** They are the glyph that says a row
  is tickable; a fill-only square on mint would fall to ~1.3:1 (non-text
  contrast needs 3:1). Not decoration, so the no-rings rule does not apply.
- **Photo pages no longer overflow.** The closing page's photo was sized from
  the normal page's fill ratio and came out ~14px too tall, squashing the top
  checker strip (also on `main`). The room estimate now reserves both strips,
  and `.checkers` never shrinks.
- **Facts row wraps whole facts.** Long German/French ranges ("1–2 h + 30–60
  min") drop to a second line intact instead of breaking mid-value; values
  share one top line.
- **Phone bar** spaces its middle controls evenly between the turn discs.
- **Cook mode** anchors the step to the top so Next never moves the text to a
  new height.
