## 2026-04-14TImplementation: Measurement service slice
- Kept the helper in a dedicated pure service module so later canvas work can reuse one canonical distance/format source.
- Used `math.hypot()` for Euclidean distance and Decimal half-up rounding for display text to avoid banker's rounding surprises.
- Added `src/services/__init__.py` only because the existing `src` package requires it for `src.services.*` imports.
