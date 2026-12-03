# PDF Plan — PhantastLab In-Browser Confluency Demo

## Main idea

Culturing cells in a petri dish depends on tracking cell status through a metric called "confluency" — the percentage of the dish surface covered by cells.

The core problem: manual eyeballing under the microscope is still the default, and it is subjective — Thermo Fisher notes one researcher's "70% confluent" may be another's "80%", enough to skew experimental results.

Automated options split two ways (Bitesize Bio): expensive integrated systems (IncuCyte, EVOS M3000, Olympus CKX-CCSW, Leica PAULA — pricey hardware plus proprietary software), or free-but-technical pipelines (ImageJ area fraction, open-source PHANTAST-FIJI) that demand expertise and setup.

PhantastLab fills the gap: free, instant, no install — any cell image analyzed in the browser in seconds.

How the app works:

1. A cell image is uploaded to the app
2. The user tunes the processing parameters
3. CLAHE pre-processing improves the signal-to-noise ratio
4. PHANTAST segmentation (Jaccard et al. 2013) determines the cell-covered area
5. The cell area is calculated into a single confluency number

## Elevator pitch

PhantastLab measures cell confluency live in your browser in seconds — the accuracy of automated analysis, without the hardware price tag or the technical setup. Just open the page and press Process.

## Audience (locked)

## Proposed PDF structure (5 pages, landscape)

1. Cover — tagline headline, free/no-hardware strip, live segmentation visual + 94% KPI, QR + credit.
2. Why it matters — eyeballing problem, three-way options, gap statement.
3. How it works — Upload → Enhance → Process strip + 2-step flow.
4. Tune it — four knobs table + epsilon 0.025→94.0% vs 0.2→5.1% contrast proof, one section number.
5. References & credit — PHANTAST paper/code, background sources, disclaimer card, QR.

## Visuals to include

- Hero: full-page screenshot at 1365px (dark theme, emerald Process button visible).
- Pipeline strip: input / CLAHE / overlay canvases cropped from a live run.
- Parameter effect pair: same field at epsilon 0.025 vs 0.2 showing overlay change.
- Confluency KPI close-up card.
- Optional: 390px mobile screenshot proving responsive stacking.

## Tone and style

- Match the demo: near-black + emerald, minimalist, mono labels. No gradients.
- Short sentences, exact numbers (defaults in parentheses), no hype claims.
- Every claim paired with a screenshot or number.

## Decisions

- Audience: portfolio reader (locked).
- Distribution: demo link + QR in the PDF; no local-serve instructions (locked — portfolio readers don't self-host).
- Length: 5 pages landscape — cover, problem, pipeline, tune (knobs+epsilon), references (locked).
- Disclaimer: one light line — "Research demo; validate against your own ground truth before relying on numbers." (locked).
- PDF source: hand-built HTML print CSS matching the near-black + emerald theme (locked).
