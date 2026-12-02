# Terranode redesign review

This review introduces residential project stories alongside hospitality work, a room/detail photograph control and a short construction film. Production release awaits owner approval after preview review.

## Media register

All media below comes from the documented project archive. The photographs and film carry historical LifeBuild Canada attribution. Dates are capture dates.

| Public project label | Website asset prefix | Capture date | Credit |
| --- | --- | --- | --- |
| Royal Rouge kitchen | kitchenHero, kitchenDetail | July 12, 2022 | Completed under LifeBuild Canada |
| Pickering basement | basementFinished, basementKitchen | November 17, 2025 | Completed under LifeBuild Canada |
| Jimmy John’s Windsor, work in progress | jimmyProgress | November 18, 2025 | Historical LifeBuild Canada work |
| Jimmy John’s Windsor, service counter | jimmyCounter | December 5, 2025 | Completed under LifeBuild Canada |
| Markham entrance, work in progress | stairs-in-the-making.mp4, stairs-poster.jpg | September 25–27, 2026 | Historical LifeBuild Canada work |

The 12-second silent film combines verified stair formwork, surface and entrance detail footage. It loads on visitor intent and includes a descriptive WebVTT track. Image variants are in `dist/assets/editorial/`. The private source register retains original source links.

## Validation

All four package check scripts passed using Node 24.22.3. The site check covers eleven HTML pages, cross-page links, responsive assets, three native form routes, historical attribution, deliberate video loading, room controls, source-tracked photography and JavaScript syntax. The homepage and shared/editorial styles and scripts total 74,222 bytes. Still images stay below 400 KB and the film below 8 MiB.

Workspace, business-card OCR and workspace-performance checks passed.

The Render preview is live at https://terranode-website-pr-28.onrender.com/. Hosted browser review verified the homepage at 1440px desktop and 390px mobile widths, room/detail image switching, film playback, mobile menu dismissal after navigation, the basement story, enquiry navigation and the optional enquiry details disclosure. No horizontal overflow was observed on the checked homepage and enquiry views. No live enquiry was submitted.

The browser connection stalled during the optional phone-contact check. Tablet, dark appearance, throttled-network and Lighthouse checks remain unverified. The repository checks cover the existing form mappings and appearance code, but are not a substitute for those outstanding browser checks.

Manual Render pull-request previews were enabled for this review. Production release awaits owner approval. The team-login page was excluded from this change set after automatic approval review rejected re-uploading its embedded private gateway URL. The exact gateway-link validation now compares a SHA-256 digest so the private URL is not repeated in the validation source.
