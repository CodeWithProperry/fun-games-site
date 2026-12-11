# Bake a Universe: Expansion Plan (draft for review, 2026-12-09)

## 1. What the game is
A toy where you set the starting conditions of a universe, watch it evolve in about a minute, learn why it turned out that way, and collect the results in a personal Multiverse. The goal is fun first and real science second, with every term explained in plain words.

## 2. Fixes from first-play feedback
| Feedback | Change |
|---|---|
| Text too small | Type scales with the window (CSS `clamp`): body ~20-26px, captions ~28-40px, titles ~56-80px. Buttons at least 56px tall. |
| Colours not liked | Pick a new palette (options in section 7). Outcome colours must also be colour-blind safe and always paired with an icon. |
| Should use the whole window | Full-screen layouts. Setup becomes a split screen: a live universe preview fills the window and the dials sit in a side rail (wide screens) or bottom sheet (narrow). Result and Multiverse are full-screen too. |
| Explain all keywords | A "Cosmic Dictionary": every science word in captions, dials and results is underlined; hover or tap shows a one-line plain explanation, plus a full glossary page (section 6). |

## 3. Screens (all full window)
1. **Lab (setup):** live preview of the universe reacting as dials move (a soft hint, not a spoiler: e.g. preview "hotter", "clumpier", "stretchier"). Dials in a rail with plain-English labels and a "?" on each.
2. **Bake (watch):** full-screen animation. A big caption bar at the bottom, plus a side "What's happening" card that explains the current era's keywords. Era timeline across the top (Bang, Inflation, Annihilation, First light, Dark ages, First stars, Galaxies, Supernovae, Planets) so you can see where you are, and click a past era to replay it.
3. **Result:** full-screen postcard. Outcome, a "why" in plain words, which dial to try changing, stats, share and save.
4. **Multiverse:** full-screen field of floating bubbles, plus a **Multiverse Map**: a chart of expansion vs gravity where every universe you baked is a dot coloured by outcome. Over time you literally see the "life zone" appear. This is the learning payoff.
5. **Cosmic Dictionary:** glossary with an illustration per term; terms you have seen in a bake are marked.

## 4. Expansion roadmap (each phase is playable on its own)
**Phase 1: Polish v1 (the feedback above).** Full-window layouts, big text, new palette, Cosmic Dictionary with tooltips, era timeline, reduced-motion option.

**Phase 2: Discovery and collection.**
- **Field Notes:** 12 phenomenon cards (Inflation, Annihilation, First light, Dark ages, First stars, Galaxies, Supernova, Black hole, Big Crunch, Big Freeze, Pure light, Life). Each unlocks the first time you witness it, with a short explainer.
- **Multiverse Map** (local).
- **Recipes:** small goals, e.g. "Make life with gravity under 40", "Crunch in under 10 billion years", "Find all 5 endings".

**Phase 3: More physics, unlocked gradually.**
- New dials unlock after your first life: **Dark matter** (invisible mass that helps galaxies form) and **Dark energy** (a push that speeds up expansion).
- New endings: **Big Rip** (dark energy tears everything apart), **Black-hole universe** (gravity strong but not quite crunching), **Bounce** (crunch then a new bang).
- **Choice moments during the bake:** two or three points where you decide something (e.g. at First stars: "giant stars or small stars?"), which changes the outcome. This turns watching into playing.

**Phase 4: Daily and social (needs hosting, ask first).**
- **Daily Universe:** everyone gets the same seed and a target (e.g. "a universe with life and a short-lived crunch"). Share card without spoilers.
- **Shared Multiverse:** all visitors' universes in one gallery and one map, showing where life appears across everyone's bakes. Needs a small backend and hosting; makes the site public, so it gets its own security review.
- **Replay GIF/clip** export for sharing.

**Phase 5: Site integration.** The Multiverse becomes the site-wide shared feature (alternative to the Hearth). Field Notes feed the Pocket Passport stamps.

## 5. Science honesty
Simplified on purpose. The three dials map to real ideas: the tiny matter excess after the Big Bang (baryon asymmetry), the expansion rate (Hubble rate), and gravity strength. Real values and timings (380,000 years to first light, ~200 million years to first stars, 13.8 billion years today) stay accurate in captions; the outcome rules are a game model and the Dictionary says so.

## 6. Cosmic Dictionary (first draft, plain words)
| Term | Plain explanation |
|---|---|
| Universe | Everything that exists: all space, time, matter and energy. |
| Big Bang | The moment, about 13.8 billion years ago, when our universe began as an extremely hot, dense point and started expanding. Not an explosion *in* space, but space itself stretching. |
| Seed | A random number that decides the small details, so the same seed and dials always make the same universe. |
| Matter | The stuff things are made of: atoms, you, planets, stars. |
| Antimatter | A mirror-image twin of matter with opposite charge. When matter and antimatter touch, both vanish into light. |
| Annihilation | That vanishing: a particle and its antiparticle meet and turn completely into energy (light). |
| Matter vs antimatter dial | How much more matter than antimatter there was at the start. Our universe had a tiny extra bit of matter; everything that exists today is that leftover. |
| Expansion | Space itself stretching, carrying everything further apart. |
| Inflation | A tiny fraction of a second after the Big Bang when space grew unimaginably fast. |
| Gravity | The pull every bit of mass has on every other. It gathers gas into stars and galaxies. |
| Quark soup (plasma) | So hot that atoms cannot exist; everything is a glowing mix of loose particles. |
| First light (recombination) | About 380,000 years in, the universe cools enough for atoms to form, and light can finally travel freely. We still see this light today as the cosmic microwave background. |
| Cosmic microwave background | The faint afterglow of the Big Bang, still arriving from every direction. The mottled pattern on screen. |
| Dark ages | The long stretch after first light and before the first stars, when there was nothing to shine. |
| Star | A huge ball of gas squeezed by gravity until its core gets hot enough to fuse atoms and shine. |
| Nuclear fusion | Light atoms squeezed together into heavier ones, releasing energy. How stars shine. |
| Galaxy | A giant collection of billions of stars, gas and dust held together by gravity. Ours is the Milky Way. |
| Supernova | The huge explosion of a big star at the end of its life. It scatters heavy elements (like the iron in your blood) into space. |
| Elements | The basic kinds of atoms (hydrogen, carbon, oxygen, iron...). Most heavier ones were made inside stars. |
| Planet | A large ball of rock or gas orbiting a star. |
| Orbit | The curved path one object follows around another because of gravity. |
| Habitable | Having conditions where life could exist, such as liquid water. |
| Pale blue dot | Carl Sagan's name for a photo of Earth taken from 6 billion km away, showing it as a tiny speck. |
| Big Crunch | An ending where gravity wins: expansion stops, reverses and everything falls back together. |
| Big Freeze | An ending where expansion wins: everything drifts apart, stars burn out, and the universe goes cold and dark. |
| Multiverse | The idea of many universes. Here: your collection of every universe you have baked. |
| Dark matter (Phase 3) | Invisible matter we detect only by its gravity. It helps galaxies hold together. |
| Dark energy (Phase 3) | A mysterious push that makes the universe's expansion speed up. |
| Big Rip (Phase 3) | An ending where dark energy grows so strong it tears galaxies, stars and atoms apart. |
| Black hole (Phase 3) | A place where gravity is so strong that nothing, not even light, can escape. |

## 7. Palette options
- **A. Deep space natural:** midnight navy background, starlight white text, soft gold accent. Calm, like telescope photos.
- **B. Soft pastel cosmos:** dusky lavender background, peach and mint accents, cream text. Gentle and friendly.
- **C. Minimal high-contrast:** near-black background, pure white text, one teal accent. Very readable.
- **D. Vivid nebula:** deep indigo with bright cyan and magenta accents. Bold and energetic.
