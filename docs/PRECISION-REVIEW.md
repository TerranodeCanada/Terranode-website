# Terranode private design review

The review branch is `feature/architectural-precision`. The reference is the production revision `3b5e531`. The work stays local pending approval. Use the [deployment and rollback guide](PRECISION-DEPLOYMENT.md) for release.

## The three moments to try

1. **Arrive in London.** Start at the Mr. Puffs photograph. The headline stays “Keep becoming.” The room, the project name, the city, a callback and the 3D entrance are visible immediately. Change projects quickly, then try the keyboard. The chosen photograph and model should agree.
2. **Look inside the work.** Choose Explore in 3D, or scroll into the T and select the terracotta door. It swings open onto a timber passage. Follow the Terranode wordmark into the London model. Turn the counter, switch to the kitchen and separate its layers. Escape leaves the guided motion. Scroll to Atithi. Drag the panel or use the buttons and range keys to compare installation, diffusion and the finished artwork.
3. **Make contact.** At “What are you planning?” try the five keys. The first two keep the project or service reference. The remaining keys open an email draft, Instagram and Projects. Turn on Sound in the header or with the little brass switch below the keys. Each press lowers a sculpted cap into its own well, with a softer return. The link and focus target stay in place. Only the selected key responds to a fine pointer. The controls are ordinary accessible links on touch and in reduced motion.

The private comparison file supplied with this review has seven screenshot pairs at each of 1440 × 900, 820 × 1060 and 390 × 844. It covers the landing, model, Atithi study, project archive, contact console in both appearances and callback. The captures use reduced motion to show settled states. Use the running preview for transitions and opt-in sound.

## What the audit changed

| Observation | Implementation |
| --- | --- |
| Repeated control markup and directional glyphs came from the catalog, authored pages and JavaScript. | `site/interface.mjs` normalizes the generated pages. `dist/icons.js` supplies accessible decorative SVG markup from `dist/controls.svg`. Text links carry their own meaning. Full-size photographs use a magnifying glass. Navigation, rotation and comparison controls retain directional cues. Site checks verify fragment targets and guard against decorative arrows returning. |
| Different press effects and hit areas competed across the navigation, gallery, forms and project tools. | `rooms.css` retains the base fonts, spacing and material colours. `precision.css` adds the shared press, return, shadow, focus, spacing and motion values. `precision.js` uses one frame-scheduled pointer handler. The 35 existing closing invitations share one five-link console. |
| Four older scripts and two stylesheets had no current consumers. The site needed no new client framework. | Retired `appearance.js`, `editorial.js`, `form-accessibility.js`, `script.js`, `editorial.css` and `styles.css`. The prior revision retains all six. There are zero production npm dependencies. The lockfile pins the single build tool. |
| Model setup, full fonts and distant photographs competed with the opening photograph. | The first picture and preload use identical AVIF widths with a WebP fallback. The alternate header logo and the console mark load when visible. The below-fold Atithi module has low fetch priority on the homepage. Five derivatives come from the existing 2000-pixel Mr. Puffs photograph. Licensed WOFF2 subsets retain the original WOFF fallback. Below-fold photo groups load on approach with no-script alternatives. Worker and model startup wait for intent or proximity. |
| Rapid navigation could replace a photograph before decoding completed. | The carousel discards superseded transitions. The viewer holds the last frame while decoding, ignores stale responses, restores focus and honours reduced motion. Atithi adds slider progress, arrow navigation and accessible stage descriptions. |
| The existing forms have different field arrangements. The change form has two combined Google answers. | Added consistent browser autofill and validation for name, email, telephone and organization. The change form combines the enhanced controls at submission and retains the native fallback. The callback needs a phone number. Offline, validation and receipt messages preserve entered values and direct the visitor to Google for the confirmation. |
| Readable files were also the production distribution. | A separate, reproducible static build minifies 80 first-party JS/CSS files from 1,054,791 to 835,954 bytes before transport compression. It preserves ES module paths, workers and individual project pages. These are whole-site source sizes, separate from initial homepage transfer. |

### The London entrance

The camera follows the same reversible scroll position as the original London tour. The T catches the light and the camera rises to the terracotta inset. `threshold.js` defines the door, brass hardware, timber ribs, stair lights and surface shading. The actual Terranode wordmark sits above an opening onto the interactive model. The guided move takes eight seconds. Choose Explore in 3D for the full sequence. An immediate jump past the hero before the scene loads lets visitors continue reading without moving the page under them. A projected button also lets visitors open the door when they pause on it. The original hero link still goes straight to the model with keyboard activation, reduced motion or no WebGL.

### The shoreline and the keys

Use the sun or moon in the masthead to change the whole scene. A low copper sun lights the sandstone finish. The dark appearance brings a crescent, scattered stars and brass linework over deep green basalt. The engraving frames the same five actions across 35 invitations. Existing About and enquiry layouts stay separate.

Watch the heron lower its bill, blink and pause. Two pines take the breeze at slightly different times. Short glints and rings travel across the lake. Use Motion to pause and resume the scene independently of Sound. The browser remembers the preference locally. Changing the appearance also works with a paused or still engraving.

The two skies share a single lazy SVG. The site requests `shoreline.js` near the invitation and draws three small canvas regions only while the scene is in view. The original print works on its own with reduced motion, data saving, JavaScript disabled or the module unavailable. The animation clock pauses offscreen and when the document is hidden. The heron and pine joints use the original 2060 × 763 artwork coordinates. Keep the same framing when exporting derivatives.

Three original, generated illustrations provide the shoreline, the aged brass rim and the engraved motifs. They are decorative artwork, separate from the portfolio photography. The files in `dist/assets/field/` load lazily. The smaller shoreline is available for narrow displays. All five keys reuse one rim and one sheet of ink impressions, with separate text labels. On phones, two project actions sit above three secondary links. A press moves the face down into a fixed collar. Hover tilts an individual key only on fine pointers. Both effects respect reduced motion.

### The key action

Sound starts muted. The preference is local and the browser only creates an audio context on a deliberate interaction. Three original switch sounds combine brief impacts, the damped resonances of a key and its housing, and a quieter return. They are synthesized in the browser. There is no keyboard recording or device vibration. Mouse presses and keydowns trigger sound immediately. Touch waits for a committed tap to avoid sounds while scrolling. There are no audio downloads, microphone requests, hover sounds or looping playback. The 125 ms spacing, single voice and stale-event cutoff suppress rapid or delayed sounds. With audio off or unavailable, focus, pressure, colour and position carry the feedback.

## Measurements

The GitHub baseline’s homepage matched the public HTML when the review began. Both versions ran on the same Mac with the same loopback server conditions, Brotli level 5 for text, Chrome 159 and Lighthouse 12.8.2 default mobile simulation. Each result is the median of three fresh page loads. These are local lab results. CDN delivery, devices, network latency, a longer session and production field measurements can differ.

| Mobile homepage | Production revision | Review build |
| --- | ---: | ---: |
| Lighthouse performance | 62 | 97 |
| Lighthouse accessibility | 100 | 100 |
| First contentful paint | 1.89 s | 1.44 s |
| Largest contentful paint | 8.11 s | 2.41 s |
| Layout shift | 0.0000 | 0.0012 |
| Total blocking time | 499 ms | 0 ms |
| Initial transfer | 2,100,675 B | 188,962 B |

The performance runs scored 60, 63 and 62 before and 97, 98 and 97 after. The new LCP samples ranged from 2,405.9 to 2,410.8 ms. None of the three mobile reports recorded a request for the shoreline artwork, sky or animation module during the initial load. A first pass with the new console measured 2.56 s. Adjusting the image and script priorities brought the median below the 2.5-second target without changing the photograph. The approximately 91% reduction covers the initial load. Opening a tour or scrolling loads the relevant media separately.

A second test used Chrome Event Timing with a 16 ms observation threshold. It exercised 10 theme, carousel, Atithi, project filter and view changes per run, three times each at 390 and 1440 pixels, using taps and clicks without CPU throttling. The slowest reported interaction was 136 ms on the baseline and 96 ms in the initial preview. These are observed maxima in a scripted sample. Real-user INP and the 75th percentile of Core Web Vitals remain unmeasured. Do not infer INP from total blocking time.

## Verification

- **Source and production build** passed. The checks cover 40 site pages, 23 project stories, 304 photographs, 38 public canonical graphs, assets, redirects, branding, links, three forms, project references, analytics consent and redacted URLs. Workspace, media and Studio tests use simulated services. The public distribution excludes internal app source.
- **Browser coverage** included installed Chrome 159, Edge 159, Playwright Firefox 142 and WebKit 26 at 1440, 820 and 390 pixels. The checks covered keyboard focus, menu and Escape, themes, muted and enabled sound, galleries, project filtering, references, consent and form routing. Mobile and tablet checks use viewport and touch emulation. On the first preview, native macOS Safari received a manual check of London, carousel changes, 3D layers and the callback link. On the doorway build, a native Safari check opened the terracotta door, confirmed focus on the interactive London counter and inspected the contact links and opt-in switches. The subsequent shoreline update was tested in Chrome, Edge, Firefox and WebKit. The listening preview also passed tests of all five actions at 320, 390, 820 and 1440 pixels. No Safari automation settings were changed.
- **Shoreline motion** passed the 12 browser and width combinations above. Checks compared the tree, bird and water frames before and after motion, a keyboard pause, an appearance change while paused, a reload and a change to the operating system motion preference. Local Chrome samples measured 29.1 and 29.7 canvas updates per second at 1440 and 390 pixels respectively. Offscreen updates stopped and resumed on return. A blocked animation module left the engraving and all five links available.
- **Appearance and accessibility** included 17 homepage sizes from 320 to 1960 pixels, no horizontal overflow in the tested views, both themes, system changes, cross-tab sync, unavailable preference storage, delayed scripts, focus return, errors, reduced motion and no-JavaScript fallbacks. axe-core 4.11.0 reported zero violations for the WCAG A and AA tags through 2.2 across 40 initial states at 1366 × 850 light and 390 × 844 dark. These DOM scans excluded heavy media. Automated results cannot certify conformance, screen-reader usability or contrast over every moving photograph.
- **Interactions** included all three homepage model entrances at desktop and phone sizes, keyboard activation, tour interruption, layer and kitchen controls, zoom, fast switching, worker and graphics fallbacks, project return state, old bookmarks and Atithi dragging. In the London test, the 95th-percentile frame interval was 16.7 ms on desktop and 16.8 ms in the phone-sized viewport. Both the manual door and the full guided tour reached the model. The shoreline checks covered widths from 320 to 1920 pixels for clipping and obstructed keys. Both sound switches stayed synchronized. One first-note timing assertion expired during concurrent browser runs. The full isolated four-browser repeat passed. The sound engine deliberately drops stale audio after 300 ms. An unusually slow audio startup can leave a first press silent.
- **Google Forms** permitted signed-out access to all three public forms. Their published identifiers matched 12 project and callback answers, 11 trade answers and 5 change answers. The four browser runs intercepted 24 synthetic POSTs before network delivery and checked the intended destination and representative fields. No fake lead entered the live system. The site keeps the native handoff to Google, with no extra sign-in. Only Google can confirm receipt. Live delivery into the response store and downstream Workspace sync were not exercised.
- **Team access** preserved the existing noindex gateway and original Apps Script destination. A signed-out request redirected to Google. Private staff data and a signed-in session were not used. The staff allowlist, existing authentication and trigger configuration are unchanged.
- **Deployment** remains pending review. No GitHub push, merge, production deployment, domain, Render setting or credential change was made.

## Repeating the checks

Start the [production preview](PRECISION-DEPLOYMENT.md) in one terminal. In another, point the optional checks to a separate Playwright installation. This keeps browser tooling out of the production lockfile. The example assumes the Chrome and Edge channels are installed. Set `CHROME_PATH` or `EDGE_PATH` to use a specific local executable. The WebGL pass requires GPU support.

```sh
QA_DIR="$(mktemp -d)"
npm install --prefix "$QA_DIR" playwright@1.56.1 axe-core@4.11.0
"$QA_DIR/node_modules/.bin/playwright" install chromium firefox webkit
export PLAYWRIGHT_MODULE="$QA_DIR/node_modules/playwright/index.mjs"
export SCROLL_BASE_URL="http://127.0.0.1:4668/"
export AXE_SCRIPT="$QA_DIR/node_modules/axe-core/axe.min.js"
node scripts/check-appearance.mjs
node scripts/check-precision.mjs chrome edge firefox webkit
node scripts/check-project-flow.mjs
node scripts/check-home-scroll.mjs
```

Run the suites sequentially so concurrent browser starts do not distort audio and frame timing. For mobile performance comparisons, serve the production revision and the candidate with matching text compression, run Lighthouse three times per URL with a fresh profile and compare medians. The standard local preview serves uncompressed files, so direct localhost scores can differ. Treat a production visit as a separate measurement.
