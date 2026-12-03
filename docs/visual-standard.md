# EVOLVE visual standard

The approved Home and Cast screens are the reference: near-black in Black & White mode, thin outlines, neutral surfaces, independently colored Lucide icons, and a compact creation card. Keep its quiet arc treatment, not large gradients, shadows or extra decoration. Use the existing control stylesheet and theme tokens for other product surfaces.

- **Icons:** reuse Lucide outline SVGs. Keep the pictured icons and semantics: Home mint, Explore blue, Cast violet (bottle), Gigs amber, Messages rose, Create mint, and ORIGIN violet. Company controls use blue. Dark and light icon inks remain separate; do not flatten icons to the palette accent.
- **Controls:** neutral outline capsule by default, 44px minimum height, 18px outline glyph and a medium-weight label. Reserve filled treatment for the main submission action. Hover, pressed, focus and disabled affordances are separate; honor reduced motion.
- **Surfaces:** thin borders and soft corners. The standard card radius is 18px; the existing Carbon character retains 22px. Themed surfaces use existing tokens; feature tiles emphasize their icon and label, and small devices use the existing responsive placement.
- **Modes and themes:** keep all 10 dark presets and Light mode, their IDs, saved selections and legacy mappings. The six reference looks map to EVOLVE Green, Black & White, Navy Blue, Harbor Blue, Jade Night and Light. No near-duplicate preset was added.
- **Boundaries:** presentation only. No navigation, locale modes, permissions, API, data, feature flag or release eligibility change. Keep the fixed chrome and content-only RTL.

Local verification: complete repository check (72 tests, typecheck and build); Chromium checks across 320, 360, 375, 390, 393, 412 and 430 CSS px and desktop; keyboard focus, reduced motion, dark/light ink, Arabic/Persian direction and existing Pulse test-database flow. These checks are not a hosted rollout.
