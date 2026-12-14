# Glossary

Terms used to describe Henkan's unit detection and conversion behavior.

- **Alias** — A registered spelling or symbol that can identify a unit in page
  text. Aliases are explicit; Henkan does not guess unregistered spellings or
  compounds. Some aliases are case-sensitive or ambiguous.
- **Confidence** — The detector's evidence level for a match: `high` or `low`.
  It is a heuristic signal, not a probability or a guarantee that the text is a
  measurement.
- **Conversion** — Changing a value from its detected source unit to another
  compatible unit.
- **Conversion target** — A unit offered as an output for a detected unit.
  Targets are limited to units supported by the conversion mapping and engine.
- **Detection** — A match of a numeric value (or range) and a registered unit
  alias in text. Detection is heuristic and can include ambiguous matches.
- **Diagnostic** — A unit-like expression that is not accepted as a detection,
  such as a known unit combined with an unregistered compound. Diagnostics
  help explain unsupported text; they are not converted.
- **Highlight** — The visual emphasis Henkan applies to detected unit text in
  the current selection.
- **Conversion popover** — The interactive card shown for a highlighted
  detection, containing available conversions. A detection may have no
  conversion popover when conversion support is unavailable.
- **Selection** — Text currently selected by the user on a page. Henkan scans
  this text for detections; it does not pre-scan the whole page.
- **Source unit** — The unit identified in the original detected expression.
- **Unit** — A measure such as meter, kilogram, or degree Celsius, represented
  by a canonical name and symbol and recognized through one or more aliases.
- **Unit category** — A family of related units, such as length, mass, or
  temperature. Conversion targets come from the detected unit's supported
  category.
- **Unit expression** — A numeric value or range together with its unit, such
  as `5 km` or `5–10 kg`.
