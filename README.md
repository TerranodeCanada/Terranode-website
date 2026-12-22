# Terranode website

Terranode’s design and construction website uses static HTML, CSS, JavaScript, local photography and SVG artwork. The browser needs no framework or server runtime. The production build uses one development dependency, esbuild.

The homepage opens in Mr. Puffs London. See the [design and test report](docs/PRECISION-REVIEW.md) and [deployment and rollback guide](docs/PRECISION-DEPLOYMENT.md). See [Website and Workspace release](docs/WORKSPACE-UPGRADE-REVIEW.md) for the Google editor build, private staging, intake and release workflow.

## Run locally

With Node.js 20 or newer, start the source preview from the repository root.

```sh
npm start
```

Open [the source preview](http://127.0.0.1:4317/). The local server uses Node’s standard library. To preview minified files, use `npm ci --include=dev`, `npm run build` and `PORT=4668 npm run start:production`. Both versions retain live form endpoints.

Project links use short paths like `/projects` and `/boston-pizza`. The host and local server serve the matching `.html` files. The public names and old link redirects are defined in `site/project-paths.mjs`. Keep internal project IDs stable and use `archiveId` to choose a Projects cover from a project’s cleared photography.

## Files

| Location | Purpose |
| --- | --- |
| `dist/index.html` | Homepage, project highlights and introduction |
| `dist/projects.html` | Commercial and residential projects with a carousel, filters, gallery and index |
| `dist/services.html` | Capabilities, examples and the captioned Markham film |
| `dist/restaurant-construction.html`, `dist/commercial-interiors.html` | Restaurant and franchise planning |
| `dist/preconstruction.html`, `dist/project-management.html`, `dist/residential-renovations.html` | Planning, coordination and residential work |
| `dist/field-notes.html` | Journal index |
| `dist/restaurant-layout.html`, `dist/comparing-estimates.html`, `dist/franchise-site-walk.html` | Field Notes for prospective clients |
| `dist/about.html` | Founders and approach |
| `dist/raju-omlet-etobicoke.html` | Raju Omlet Etobicoke project |
| `dist/royal-rouge.html` | Royal Rouge project |
| `dist/pickering-basement.html` | Pickering basement project |
| `dist/atithi.html` | Atithi project |
| `dist/jay-bhavani-etobicoke.html` | Jay Bhavani Etobicoke project |
| `dist/jay-bhavani-windsor.html` | Jay Bhavani Windsor project |
| `dist/jimmy-johns.html` | Jimmy John’s Windsor project |
| `dist/start.html` | Project enquiry |
| `dist/change-request.html` | Existing project change request |
| `dist/trade-partner.html` | Trade partner introduction |
| `dist/team.html` | Private team workspace sign-in gateway |
| `workspace-app/` | Google Apps Script source for Contacts and Project Media |
| `dist/rooms.css` | Shared design and responsive layout |
| `dist/rooms.js` | Navigation, conditional phone requirement and photograph viewer |
| `site/render.mjs`, `site/interface.mjs` | Catalog rendering and shared interface for generated and hand-authored pages |
| `dist/precision.css`, `dist/precision.js` | Shared control styles, contact console, pointer feedback and optional sound |
| `dist/controls.svg`, `dist/icons.js` | SVG symbols and shared markup for templates and interactive views |
| `dist/assets/` | Responsive AVIF and WebP photographs, local WOFF2 and WOFF fonts with licences, film and captions |
| `build/` | Generated static production output, excluded from version control |
| `dist/terranode-*.svg` | Terranode logo and symbol |
| `dist/favicon.*` | Selected Strata artwork: a Chalk T and Terracotta node in layered Basalt and Sandstone; PNG, SVG and ICO browser icons |
| `scripts/` | Local preview and existing website checker |
| `projects.json` | Prior project descriptions and captions retained for reference |
| `project-sources.json` | Prior image records and source URLs retained for reference |

## Review and approval

The review branch is separate from production. The two production static sites track main. Merging triggers deployment, so leave this branch unmerged until the owners approve release.

For demonstrations requiring simulated forms, use the separate `npm run preview` workflow described in the Workspace guide. The production preview includes the real Google Forms actions. The browser regression tests intercept test submissions. A service or project selection is appended to the existing enquiry description, preserving the original field mapping.

## Deploy

After approval, the [Render deployment procedure](docs/PRECISION-DEPLOYMENT.md) builds from the repository root using `npm ci --include=dev && npm run build` and publishes only `build`. The existing `dist` directory remains a working source preview. Keep production settings unchanged during review.

The three intake pages submit with standard browser forms to the existing published Google Forms. Form responses continue to the existing Operations Hub and are synced into the unified Contacts tab by the installed Workspace form trigger. Team Login opens the private Terranode Workspace app; server-side checks allow only the approved Terranode accounts. Visitors fill in Terranode-styled fields; Google opens its receipt in a new tab. Each page also links to its original Google Form as a fallback. Do not rename Google questions or replace the forms without checking their `entry.*` field mappings here. Direct email links address **info@terranode.ca**. Automatic enquiry email notifications require separate Google-side activation and are not active merely because this code is uploaded.

## Private workspace data and access

`workspace-app/` is the maintained Google Apps Script source for the private Contacts and Project Media app. The live app executes as the Workspace owner, with the Terranode Workspace audience enabled and an exact server-side allowlist stored in the Apps Script project's private script properties. The unified contact source of truth is the **Contacts — Unified** tab in the Terranode Operations Hub spreadsheet; **Contact Sources** preserves links to original submissions and imports. Project media is stored directly in the existing `02 - Projects` Google Drive folder. Contact records, card photos, and uploaded project media are not committed to this repository.

The app supports phone and computer uploads, batch notes, direct project filing, a general intake folder, and later batch moves. Large originals use Drive's own uploader. Business-card OCR runs in the browser and presents suggested fields for review; the person importing chooses the contact relationship. The team gateway is `https://terranode.ca/team.html`. The Workspace app URL is versioned; changes to its deployment should update both `dist/team.html` and `scripts/check-site.mjs`.

For a phone shortcut, open `https://terranode.ca/team.html` in Safari on iPhone/iPad and use **Share → Add to Home Screen**. Save the team page itself; a shortcut made from the public homepage continues to open the public homepage. The team page opens the existing private Apps Script app in a separate browser view, where Google handles sign-in with an approved Terranode account. On Android, open the team page in Chrome and use **⋮ → Add to Home screen**.

## Existing checks

```sh
npm run check
```

The website checker covers dedicated pages, local links, asset budgets, original and current project records, production form mappings, SEO, branding and JavaScript syntax. The remaining checks cover the existing workspace with simulated services. The optional [browser suite](docs/PRECISION-REVIEW.md) covers both appearance modes, keyboard and touch, forms, accessibility, project navigation and the counter walkthroughs. Do not submit fictitious enquiries to the live Forms.

## Brand and content

Basalt `#26352F`, Chalk `#F5F2E9`, Sandstone `#D8C8B5` and Terracotta `#B66A4E`. The opening gallery features Mr. Puffs London, Jimmy John’s Windsor and Raju Omlet Etobicoke. The portfolio describes earlier team experience. The image selection register and source originals are kept separately from the public website. Keep visitor-facing files in the static directory, preserve existing project paths and avoid committing client records or internal album links. The website respects reduced-motion preferences and supports keyboard navigation.

Public access to this repository does not grant an open-source licence to its brand, photography or company content. The package is marked UNLICENSED.

## Internal files

The original internal source audit, portrait provenance record and enquiry-notification setup files are retained in the complete company source package. Their publication to this public repository is pending approval.
