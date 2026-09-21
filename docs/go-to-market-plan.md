# PhantastLab — Go-to-Market Plan

> Exported from deep research on `phantast-py-stem-cell-confluency` (`origin/main` @ `0cbb928`).
> App: PhantastLab, PyQt6 desktop, PHANTAST-compatible MSC confluency, pipeline builder, batch + CSV.

## 0. TL;DR

- **What it is:** Vendor-neutral offline MSC confluency in ~1 min: load folder → run MSC preset → mask overlay → CSV.
- **Why it wins:** No $13k–30k+ imager lock-in, no quote-only enterprise license, modern UX vs 2014 Fiji plugin, MSC-tuned batch vs generic CellProfiler.
- **Who pays:** MSC/iPSC labs, core imaging facilities, CRO/CDMO cell therapy, biotech startups, teaching labs.
- **Price:** Solo $249 perpetual (1 machine) · Lab $799/yr (5 seats) · Site/Core $2,499/yr (unlimited) · Academic −50% · 21-day trial, no card.
- **Sell via:** LemonSqueezy first (MoR + license API), Cloudflare Worker license check, JWT offline file.
- **Label:** RUO everywhere. Not FDA-cleared. Not IVD. Not 21 CFR Part 11. Not for GMP lot-release. User validates.
- **First goal:** 20 demos → 5 pilots → 2 paid cores.

---

## 1. Where you stand (audited)

Checked out `origin/main` at `0cbb928`. Worktree was empty on first look (fresh `git init`, no commits, broken HEAD) — remote was live, fetched `origin/main`, now on detached `HEAD`.

### What you have

- `src/` — PyQt6 desktop: pipeline builder, PHANTAST `sigma`/`epsilon` + Kirsch halo removal, batch + CSV, `pytest` regression on `synthetic_stem_cells.png`
  - Core: `src/core/steps/phantast_step.py` (local contrast + halo removal, tested params `sigma 6.5, epsilon 0.045, min_fill 120, min_obj 90`)
  - Tests: `tests/test_phantast_step.py` (regression mask check), `pytest.ini` (`qt_api = pyqt6`)
  - Entry: `src/main.py` (settings init → session check → `LicenseGuard` → `MainWindow`)
  - Batch: `src/services/batch_service.py` (queue state, no GUI deps)
- `web/frontend` — React + OpenCV.js port (`@techstark/opencv-js`, Dexie, Tailwind), `web/backend` — FastAPI + SQLAlchemy + JWT
- `worker/` — Cloudflare Worker `phantastlab-license` + KV (`wrangler.toml`, `src/index.ts` ~757 lines)
- Build: `PhantastLab.spec` (PyInstaller, entry `src\main.py`), `requirements.txt` (opencv-headless, numpy, scipy, scikit-image, PyQt6, pyinstaller)
- Docs: `docs/product-overview.md`, `docs/architecture.md`, `docs/implementation-guide.md`, `PHANTAST Cell Confluency Detection Explained.md`

### Blockers before charging $1

1. **No `LICENSE` / `NOTICE` / `EULA` in repo.** PHANTAST is BSD-style, Copyright 2014 Nicolas Jaccard — you must attribute. Verify upstream license files before ship. Clean-room only, no copy, rename "PHANTAST-compatible", cite Jaccard 2013 in app + docs.
2. **License enforcement is fail-open demo-grade.** `src/core/license_check.py` + `src/services/startup_validator.py` return `PROCEED` on network error / bad signature / unknown status. `DEFAULT_AUTH_SECRET="placeholder-change-me"`, `ADMIN_TOKEN_DEFAULT="dev-admin-token-change-me"`, `.env` only has `HMAC_SECRET`/`DEBUG`. Anyone offline gets in free forever. Fine for pilot, fatal for paid.
3. **Branches diverged.** `origin/main` vs `origin/dev`: 326 files, `+10755/−33497`, `web/frontend/src/core/*`, `pages/*`, `worker/src/index.ts` heavily rewritten in `dev`. Do not cut a release until reconciled. Work on a new branch.
4. **No RUO label.** Add everywhere: "For Research Use Only. Not for use in diagnostic procedures." + Not FDA-cleared, Not IVD, Not 21 CFR Part 11, Not for GMP lot-release. User validates.

### Positioning that wins

> Vendor-neutral offline MSC confluency in 1 min, $249 vs $13k–30k+ imager lock-in.

---

## 2. Tech cred (cite this everywhere)

- Paper: Jaccard et al. 2013, Automated Method for the Rapid and Precise Estimation of Adherent Cell Culture Characteristics from Phase Contrast Microscopy Images
  - https://pmc.ncbi.nlm.nih.gov/articles/PMC4260842/
  - https://doi.org/10.1002/bit.25115
  - https://discovery.ucl.ac.uk/id/eprint/1408725/
- Code:
  - https://github.com/nicjac/PHANTAST-FIJI/
  - https://github.com/nicjac/PHANTAST-MATLAB
  - https://biii.eu/phantast-fiji
- License: BSD-style, Copyright (c) 2014 Nicolas Jaccard. Allows source/binary redistribution with notice, no endorsement without permission. Verify `LICENSE` file upstream before ship.
- Performance baseline from paper: F-score ~0.94, precision ~0.96, <1 s per 1280×960 image, single-image confluency precision ~2.7%, culture precision ~3.2% (20 images) vs ~11.7% human eyeball variability. Halo correction matters (precision halves without it).

---

## 3. Rivals + gaps to exploit

Live-cell imaging market ~$2.78B in 2025:

- https://www.emergenresearch.com/industry-report/live-cell-imaging-market
- https://pmarketresearch.com/hc/live-cell-analysis-system-market/
- https://www.novaoneadvisor.com/report/live-cell-imaging-market

| Rival | Price / model | Strength | Gap PhantastLab exploits |
|---|---|---|---|
| Sartorius Incucyte (+ software + AI module) — https://www.sartorius.com/en/products/live-cell-imaging-analysis/live-cell-analysis-software — https://www.sartorius.com/en/products/live-cell-imaging-analysis/live-cell-analysis-software/incucyte-ai-cell-health-analysis-software-module — https://shop.sartorius.com/us/p/incucyte-software/M_Incucyte_Software | Quote-only new; used S3 ~$29,995 (https://www.bostonind.com/sartorius-essen-incucyte-s3-live-cell-imaging-and-analysis-system-w-g-r-optical-module-unit-4-1) | Live kinetics, incubator-safe, validated | $30k+ lock-in, subscription modules, not offline TIFF batch, overkill for endpoint MSC check |
| Agilent BioTek BioSpa / Cytation5 — https://www.agilent.com/en/product/cell-analysis/cell-imaging-microscopy/cell-imaging-multimode-readers/biotek-biospa-live-cell-analysis-system-1623215 — brochure https://www.agilent.com/cs/library/Support/Documents/Sales/Agilent_BioTek_Cytation_5_brochure-final.pdf | Quote-only new; used Cytation5 ~$12,999 (https://ferusmedical.com/product/biotek-cytation-5/), BioSpa via Fisher quote (https://www.fishersci.com/shop/products/biospa-8-automated-incubator-6/11120550) | Multimode reader + imaging, Gen5 montages | Hardware-tied, general confluence not MSC halo-tuned, heavyweight |
| Thermo EVOS / Countess — https://www.thermofisher.com/us/en/home/life-science/cell-analysis/cellular-imaging/evos-cell-imaging-systems/models/evos-m3000.html — https://thermofisher.com/order/catalog/product/A49892 | Instruments quote-only; no standalone confluency SKU | Cheap bench access, simple counting | No PHANTAST-grade phase segmentation, no pipeline/batch confluency, trypsin-count workflow not non-invasive |
| CellProfiler / Fiji / ImageJ — https://github.com/CellProfiler/CellProfiler/ | Free open-source | Free, pipelines, extensible | Steep setup, poor phase defaults, no tuned MSC batch preset. Pain proof: https://forum.image.sc/t/pipeline-module-request-to-check-confluency-of-mscs/12464 |
| Nikon NIS-Elements — https://www.microscope.healthcare.nikon.com/products/software/nis-elements/package-comparison | Quote-only, tiered D/BR/AR | Acquisition + analysis integrated | Nikon lock, license cost, not vendor-neutral batch |
| Zeiss ZEN — https://www.zeiss.com/microscopy/en/products/software/zeiss-zen.html — https://www.zeiss.com/microscopy/en/products/software/zeiss-zen/bio-applications.html | Quote/subscription only | End-to-end microscopy, AI options | Zeiss-centric, subscription, no lightweight MSC offline tool |

Edge: **vendor-neutral offline TIFF batch + MSC preset + modern UX + cheap tier.**

---

## 4. Buyers

- **MSC / iPSC labs.** Pain: passage timing subjective, confluency drives differentiation. Ref: https://pmc.ncbi.nlm.nih.gov/articles/PMC5575725/
- **Core imaging facilities.** Pain: users want free Fiji help. Need batch export + QC logs.
- **CROs / CDMOs (cell therapy).** Pain: GMP-adjacent traceability. Ref: https://www.frontiersin.org/journals/bioengineering-and-biotechnology/articles/10.3389/fbioe.2025.1651144/full
- **Biotech startups.** Pain: no $30k Incucyte. Want cheap batch tool. Alt proof: https://zencellowl.com/incucyte-s3-alternative/ — also https://www.sartorius.com/en/products/live-cell-imaging-analysis/live-cell-analysis-software, https://www.nexcelom.com/nexcelom-products/cellometer-and-celigo-image-cytometers/celigo-imaging-cytometer/
- **Teaching labs.** Pain: zero budget, offline PCs. Win: free edu tier + Fiji heritage.

---

## 5. Channels (where they hang out)

- **image.sc Forum** — answer + drop batch template:
  - https://forum.image.sc/t/measuring-confluency-of-cells/64673
  - https://forum.image.sc/t/analyzing-brightfield-ipsc-images-for-cell-confluency/92310
  - https://forum.image.sc/t/cellpose-pixel-counting-for-confluency-estimate/120290
  - https://forum.image.sc/t/pipeline-module-request-to-check-confluency-of-mscs/12464
- **Reddit r/labrats** — high-intent threads:
  - https://www.reddit.com/r/labrats/comments/1kfnjzo/best_way_to_quantify_cell_confluency_from_a_phase/
  - https://www.reddit.com/r/labrats/comments/1ivg1q4/actual_method_to_estimate_confluency/
  - https://www.reddit.com/r/labrats/comments/1r5ii8s/ai_cell_counting_for_overlapping_dense_cells_what/
- **Protocols:** https://doi.org/10.17504/protocols.io.kcicsue
- **Vendor content to piggyback:**
  - https://www.leica-microsystems.com/science-lab/life-science/how-to-determine-cell-confluency-with-a-digital-microscope/
  - https://www.olympus-europa.com/company/en/news/press-releases/new-olympus-confluency-checker-software.html
- **Conferences:**
  - ISCT 2026 Dublin, May 6–9: https://www.isctglobal.org/annual-meeting/home
  - ISSCR 2026 Montreal, July 8–11: https://www.isscr.org/isscr-news/registration-and-abstract-submission-are-open-for-isscr-2026-in-montral-8-11-july / https://www.isscr.org/upcoming-programs
  - SLAS 2026 Boston, Feb 7–11: https://www.slas.org/events-calendar/slas2026-international-conference-exhibition/
- **Journals:**
  - Cytotherapy MSC confluency: https://www.isct-cytotherapy.org/article/S1465-3249(15)00691-X/abstract
  - JoVE iPSC confluence: https://www.jove.com/t/61225/measuring-the-confluence-of-ipscs-using-an-automated-imaging-system
  - PLOS ONE stem subculture: https://journals.plos.org/plosone/article?id=10.1371%2Fjournal.pone.0027672
  - Also target: BioTechniques, SLAS Discovery, Stem Cell Research, Frontiers Bioeng Biotech
- **Bundle / partner / undercut:**
  - Imagers: https://zencellowl.com/live-cell-imager/, https://www.bioimager.com/product/incuscope-ez101-live-cell-imaging-system-for-incubators/, https://www.axionbiosystems.com/products/imaging/omni
  - Analysis: https://conductscience.com/conductvision/image/cell-confluence, https://www.snapcyte.com/snapcytetoolbox/cell-growth-assay/, https://www.arivis.com/solutions/cell-confluency
  - Distributors: Fisher, VWR, Thomas Scientific — pitch offline desktop add-on, no cloud, batch CSV

---

## 6. Pricing + packaging

Launch:

- **Solo $249** perpetual, 1 machine, 1 yr updates
- **Lab $799/yr**, 5 seats, shared preset + email support
- **Site/Core $2,499/yr**, unlimited site + onboarding + SOP
- **Academic −50%** with `.edu` check
- **21-day trial**, no card, watermark/export cap after expiry

Why:

- $0–500 solo sweet spot vs free Fiji; $500–5k lab/site needs PO/invoice, multi-seat, priority support.
- Comps: Zeiss Labscope AI Cell Confluency ~€834 (https://www.astroshop.eu/software/zeiss-software-labscope-ai-cell-confluency-dlic-module/p,86411), Imatest Ultimate $13,260–$20,550 (https://www.imatest.com/product/imatest-ultimate-license/), Image-Pro $5,645–$15,888 (https://www.bioimager.com/product/image-pro-premier-software/), CellProfiler support $10k/yr non-profit / $13k/yr for-profit (https://cellprofiler.org/supportplan).
- No SaaS: desktop offline tool, no cloud value, adds hosting + privacy friction.

Payments:

- **LemonSqueezy first:** 5% + $0.50, Merchant of Record, handles VAT/GST, built-in license API. Docs: https://docs.lemonsqueezy.com/help/licensing, https://docs.lemonsqueezy.com/api/license-api
- **Stripe later** (past ~$50k/yr): ~2.9% + $0.30 + Tax extra, not MoR, own VAT filings. Needs Keygen/Keylight for offline keys.
- Flow: LS checkout → webhook → Worker issues JWT → app verifies offline.

Licensing (harden before paid):

- Trial: 14–30 day, no card, timebomb + watermark.
- Offline: signed JWT license file (Ed25519), local verify, 30-day heartbeat grace, manual re-arm via portal, 2 machine resets/yr.
- Current code fail-open (`PROCEED` on error) stays for trial only.

IP risk:

- Algorithm: Jaccard et al 2013 (https://pmc.ncbi.nlm.nih.gov/articles/PMC4260842/, https://discovery.ucl.ac.uk/id/eprint/1408725/). Code at https://github.com/nicjac/PHANTAST-FIJI and https://github.com/nicjac/PHANTAST-MATLAB, listed free/open-source (https://biii.eu/phantast-fiji).
- Paper is Wiley, not public domain. Do not copy code. Clean-room reimplement from paper description. Cite Jaccard 2013 in app + docs. Rename "PHANTAST-compatible", not "PHANTAST". Check upstream `LICENSE` before ship — if GPL code was copied, app is tainted. Confirm via counsel, no patent found in search.

---

## 7. Legal / compliance text (paste into app + docs)

- Label RUO everywhere: **"For Research Use Only. Not for use in diagnostic procedures."**
- Add: not FDA-cleared, not IVD, not 21 CFR Part 11 compliant, no audit trail / e-signatures, not for clinical or GMP lot-release decisions. User validates.
- EULA: no warranty, liability cap, export CSV with version + params for traceability only.
- Privacy: disclose `machineid` collection, what `phantastlab-license.rif42.workers.dev/check` sends, KV retention. Add privacy page.

---

## 8. Make it installable (Week 1–2)

Pick **one flagship**: PyQt desktop offline. Web = demo lead magnet only.

1. `git switch -c release/0.1.0` from `0cbb928`, reconcile `dev`, tag `v0.1.0-trial`.
2. MSC preset one-click: Load folder → Run MSC preset → CSV. Defaults: `sigma 6.5, epsilon 0.045, halo on, min_fill 120, min_obj 90` (your tested values in `tests/test_phantast_step.py`).
3. UX: trial countdown, offline activation screen, About → Cite, RUO footer, CSV includes `version, params, timestamp, user, image hash`.
4. Rotate secrets: replace `placeholder-change-me` + `dev-admin-token-change-me`, `wrangler secret put ADMIN_TOKEN`, move to Ed25519 JWT, 30-day grace, 2 resets/yr.
5. Build: `pyinstaller PhantastLab.spec`, test on clean Win10/11 VM with no Python, sign binary (SmartScreen/AV kills conversion otherwise), add auto-update check.
6. Demo kit: 3 folders 0%/40%/80% using `stemcell.jpg`, `80_-1.JPG`, `test_images/`, plus expected CSV. 60-sec video: drag folder → run → mask overlay → CSV.

---

## 9. Prove it (Week 2–3)

Labs buy trust, not segmentation.

- Validation one-pager: F-score vs eyeball 11.7% variability, precision 2.7% single-image / 3.2% culture. Re-run on your MSC images, publish table.
- SOP PDF: microscope, mag, TIFF export, preset, QC fail rules (out-of-focus, condensation), CSV interpretation.
- `protocols.io` fork of https://doi.org/10.17504/protocols.io.kcicsue with passage thresholds.
- Teaching pack: free edu license + PPT exercise, ask for citation.
- Core pilot: 30-day site, validation set vs Fiji plugin, close $499–1999/yr.

---

## 10. Sell plays (in order)

1. **Forum hijack.** Answer 4 image.sc + 3 Reddit threads weekly. Free macro + batch demo. CTA: upload 5 images, get CSV in 1 min.
2. **protocols.io fork.** MSC split protocol with thresholds + export log. Link download.
3. **Poster hack. No booth.** Walk ISCT/ISSCR/SLAS with laptop + QR. One-pager: vs Incucyte cost, offline, batch. Book 20 demos.
4. **Teaching pack.** Free edu license. Lab exercise PPT. Ask for citation.
5. **Core facility pilot.** 30-day site license. SOP + validation set vs PHANTAST Fiji. Land $499–1999/yr.
6. **CRO angle.** Audit-trail CSV + user/timestamp. Sell compliance-lite (no Part 11 claim).
7. **Competitor undercut ads.** Keywords: Incucyte alternative, Celigo confluency, Olympus confluency checker. Landing: price table.
8. **Journal method note.** BioTechniques / JoVE comparison: eyeball vs PHANTAST vs PhantastLab batch. Lead magnet.

Target: **20 demos → 5 pilots → 2 paid.**

---

## 11. Next actions checklist

- [ ] Add `LICENSE`, `NOTICE-THIRD-PARTY`, `EULA.md` + RUO + Jaccard citation in About
- [ ] Create `release/0.1.0`, reconcile `dev`, tag `v0.1.0-trial`
- [ ] Ship MSC one-click preset + trial countdown + offline activation
- [ ] Harden Worker: rotate `ADMIN_TOKEN`, Ed25519 JWT, LS webhook, 30-day grace
- [ ] Sign + test PyInstaller build on clean VM
- [ ] Publish demo kit + 60-sec video + SOP PDF
- [ ] Post protocol fork + first 7 forum answers
- [ ] Launch LS pricing (Solo/Lab/Site/Academic) + landing price table
- [ ] Book 20 demos at ISCT/ISSCR/SLAS

*Generated 2026-09-21. Sources inline. Verify upstream PHANTAST `LICENSE` + counsel review before commercial ship.*
