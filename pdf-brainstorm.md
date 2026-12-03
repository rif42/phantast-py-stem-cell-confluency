# PDF Brainstorm — PhantastLab In-Browser Confluency Demo

## Main idea

Explain a fully in-browser stem-cell confluency demo: grayscale → CLAHE enhancement → PHANTAST segmentation → green overlay + confluency % readout, running live via OpenCV.js with zero uploads, zero backend.

Reader takeaway: "I understand what confluency it measures, how the 4 parameters shape the result, and I can reproduce it by pressing Process."

## Elevator pitch

Options — pick one as PDF spine:

- 1-liner: "PhantastLab measures stem-cell confluency live in your browser — no server, no upload, just open the page and press Process."
- 30s: "Confluency tells you how much of the dish cells cover. PhantastLab does it in-browser: CLAHE evens out uneven microscopy lighting, PHANTAST (Jaccard et al. 2013) separates cells from background, and you get a green overlay plus a single % number. Four sliders — clip, tile, sigma, epsilon — control the tradeoff. Nothing leaves your machine."

## Who is the PDF for?

- Primary (pick one):
  - [ ] Lab biologist / student — cares what confluency means, how to read the overlay, what to tweak.
  - [ ] Technical reviewer — cares pipeline correctness, PHANTAST reference, OpenCV.js gate, parameters.
  - [ ] General portfolio reader — cares what it is, live demo link, one screenshot, credit.
- Proposal: write for biologist-first, one technical appendix page for reviewers.

## Proposed PDF structure (4–6 pages)

1. Cover — title, eyebrow "PhantastLab · In-browser demo", one hero screenshot, 1-liner pitch, author: Made by Rifky Ariya Pratama.
2. Problem — what confluency is, why it matters (passaging timing, reproducibility), why manual eyeballing is inconsistent.
3. Pipeline — 4-step diagram: Grayscale → CLAHE → PHANTAST → Overlay + % readout. One sentence each. Input vs CLAHE vs overlay thumbnails side by side.
4. Live demo walkthrough — numbered: open page → wait for ready → tweak 4 params → press Process → read confluency card. Note manual-Process design (no auto-recompute on typing).
5. Parameters table — clip limit (2.0, contrast cap), tile size (8, local window), sigma (1.5, local-contrast scale), epsilon (0.025, cell/background threshold). Each: what raising/lowering does visually + failure mode (over-clip noise, halo, missed faint cells).
6. Reading results — what the green overlay means (30% alpha, data not decoration), what % is trustworthy, lighting/edge caveats, epsilon example (0.025 vs 0.2 behavior).
7. How it runs in-browser (half page / appendix) — OpenCV.js lazy async CDN load + `onRuntimeInitialized` gate, disabled-until-ready inputs, all computation local. Link to `opencv-demo.html` probe page.
8. References + credit — PHANTAST paper PMC4260842, FIJI/MATLAB code links, full app in `src/` + `docs/`, sample image note, "Made by Rifky Ariya Pratama."

## Visuals to include

- Hero: full-page screenshot at 1365px (dark theme, emerald Process button visible).
- Pipeline strip: Input / CLAHE output / PHANTAST overlay canvases cropped from live run.
- Parameter effect pair: same field at epsilon 0.025 vs 0.2 (or sigma sweep) showing overlay change.
- Confluency KPI close-up card.
- Optional: 390px mobile screenshot proving responsive stacking.

## Tone and style

- Match the demo: near-black + emerald, minimalist, mono labels. No gradients.
- Short sentences, exact numbers (defaults in parentheses), no hype claims.
- Every claim paired with a screenshot or number.

## Open questions

1. Audience lock: biologist, reviewer, or portfolio?
2. Length cap: 2-page handout or 6-page explainer?
3. Include install/repro steps (serve via `python -m http.server`, open URL) or just demo link + QR?
4. Include accuracy/limitation disclaimer, and if so how strong?
5. PDF source: generate from Markdown (pandoc), Google Slides, or hand-built HTML print CSS?
