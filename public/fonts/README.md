# Fonts for «Святые рабы»

Two self-hosted font families from the official Google Fonts repository.

- **Golos Text**: normal variable weight 400–900, for navigation, captions, controls and optional sans-serif reading.
- **Literata**: normal and italic variable weight 200–900, optical size 7–72, for literary headings and reading.

Both families use SIL Open Font License 1.1. The complete original licenses are `OFL-GolosText.txt` and `OFL-Literata.txt`; distribute them with the fonts. `sources.json` records exact download URLs, byte counts, axes and SHA-256 checksums. The source TTF files are retained in `source/`; deploy only WOFF2 files, CSS and the two licenses.

The WOFF2 files were losslessly converted from the official full variable TTF files using fontTools. All font tables and glyphs are retained; Russian uppercase and lowercase letters including Ё/ё were checked in every face. No live Google Fonts connection is required at runtime.

## Upstream sources

- https://github.com/google/fonts/tree/main/ofl/golostext
- https://github.com/googlefonts/golos-text
- https://github.com/google/fonts/tree/main/ofl/literata
- https://github.com/googlefonts/literata

## Integration

Place the WOFF2 files and `fonts.css` together in an assets directory. Load the CSS once. Use `var(--font-ui)` for the interface and `var(--font-reading)` for the novel text and prominent book headings. Set `font-optical-sizing: auto` on Literata elements. Avoid synthetic bold or italic: the bundled faces already support actual styles.

For normal reading: Literata 400, 20 px, line-height 1.85. For the interface: Golos Text 400/500/600. For large book headings: Literata 400 or 500. Body copy should remain at least 16 px. The font files include complete glyph coverage rather than language-subset downloads.

## Display typography

Oswald (variable 200–700) is used for display titles. Cormorant Garamond Italic (variable 300–700) is used for marginal inscriptions. Both files retain the complete original glyph set, including all 66 Russian letters. Sources and checksums: `display-font-sources.json`. SIL OFL license texts are included beside the fonts. Interface type remains Golos Text; reading prose remains Literata.
