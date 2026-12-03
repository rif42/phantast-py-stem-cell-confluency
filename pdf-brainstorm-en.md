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

General portfolio reader — wants what it is, a live demo link, one screenshot, credit. No install steps, no deep methods.

## Proposed PDF structure

1. Cover — title, eyebrow "PhantastLab · In-browser demo", hero screenshot, pitch, "Made by Rifky Ariya Pratama".
2. Problem / selling point — confluency defined, why it matters (passaging timing, reproducibility); manual eyeballing is the subjective default; automated options split expensive-integrated vs free-but-technical; PhantastLab fills the gap.
4. Live demo walkthrough — open page → optionally upload your own image → wait for ready → tweak 4 params → press Process → read confluency card. Manual-Process design (no auto-recompute on typing).
5. Parameters table — clip limit (2.0, contrast cap), tile size (8, local window), sigma (1.5, local-contrast scale), epsilon (0.025, cell/background threshold); each with raise/lower effect + failure mode.
6. Reading results — green overlay meaning (30% alpha, data not decoration), trust cues, lighting/edge caveats, epsilon 0.025 vs 0.2 example.
7. References + credit — PHANTAST paper PMC4260842, FIJI/MATLAB links, sample image note, "Made by Rifky Ariya Pratama."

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
- Length: 4 pages — cover, problem+pipeline, walkthrough+parameters, results+references (locked).
- Disclaimer: one light line — "Research demo; validate against your own ground truth before relying on numbers." (locked).
- PDF source: hand-built HTML print CSS matching the near-black + emerald theme (locked).
