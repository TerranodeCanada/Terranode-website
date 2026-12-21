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
| Readable files were also the production distribution. | A separate, reproducible static build minifies 81 first-party JS/CSS files from 1,079,402 to 852,000 bytes before transport compression. It preserves ES module paths, workers and individual project pages. These are whole-site source sizes, separate from initial homepage transfer. |

### The London entrance

The camera follows the same reversible scroll position as the original London tour. The T catches the light and the camera rises to the terracotta inset. `threshold.js` defines the door, brass hardware, timber ribs, stair lights and surface shading. The actual Terranode wordmark sits above an opening onto the interactive model. The guided move takes eight seconds. Choose Explore in 3D for the full sequence. An immediate jump past the hero before the scene loads lets visitors continue reading without moving the page under them. A projected button also lets visitors open the door when they pause on it. The original hero link still goes straight to the model with keyboard activation, reduced motion or no WebGL.

### The shoreline and the keys

Use the sun or moon in the masthead to change the whole scene. A low copper sun lights the sandstone finish. The dark appearance brings a crescent, scattered stars and brass linework over deep green basalt. The engraving frames the same five actions across 35 invitations. Existing About and enquiry layouts stay separate.

The heron lowers its bill and blinks. The breeze reaches the second pine just after the first. A beaver carrying a twig sits beside the dam with a small wake. As the island comes into view, a bald eagle glides in and folds its wings on a central spruce. The flight happens once. Motion pauses and resumes the scene independently of Sound. The page remembers both choices. Changing the light also works with a paused or still engraving.

The TERRANODE lettering sits between the two banks in solid Basalt by day and Chalk at night. The slightly heavier brand type stays selectable. The original outlines from `terranode-logo-horizontal.svg` give the reflection its shape. The two bridge image sizes have been taken out of the build, saving an 85 kB or 392 kB download when the scene is in view.

Move across the letters to tint them individually. Press the Terracotta square inside the T to carry the colour through all nine letters. Press again or focus the square and use Escape to restore the original colours. The switch has a 44-pixel minimum target. With reduced motion the colour changes immediately.

The five circular keys become square on hover, keyboard focus or press. A Terracotta surface replaces the round brass face. A narrow band of metal still catches the light around the edge. The top moves into the collar while the label and link target stay fixed. The phone key takes its shape from [an early Bell box telephone in the Smithsonian collection](https://postalmuseum.si.edu/object/nmah_704159). The other four engravings show a drawing compass, a letter, a camera and a storefront.

The shoreline and banks use smaller sources on narrow screens. Both skies share one lazy SVG. Keep the existing 2060 × 763 plate coordinates for the motion layer.

The site requests `shoreline.js` near the invitation. It draws the pine boughs, heron, water and eagle in four bounded areas. The eagle has articulated wing and tail geometry and stops drawing when it lands. The animation clock pauses offscreen and when the document is hidden. Data saving, reduced motion and a blocked animation module leave the still print and contact links available.

### The key action

Sound starts muted. Mouse, pen and keyboard feedback begins on the downstroke. With sound enabled, a touch prepares audio when the finger lands and plays on a short, stationary finger lift. A trusted click covers other ways of activating a link. The site generates each sound locally and caches it for later presses. It makes no audio downloads or microphone requests.

The five contact keys keep Studio B Felt. Other links use a lighter stroke with an earlier contact. A fast same-tab local link allows the first 24 ms of sound and any accepted 43 ms vibration pattern to play together before leaving the page. An 84 ms timer budget lets navigation continue even if the audio clock stalls. Links go straight through when both are inactive. Same-page anchors, modified clicks, downloads, external destinations and links already handled by the page keep their existing behaviour.

With the Vibration API, the brass contact keys request one 9 ms pulse. Other buttons and links request a 7 ms press, 32 ms gap and 4 ms return. A 180 ms pause between patterns keeps quick gallery taps quiet while each tap still advances. Haptics are independent of sound. Scrolling, dragging, keyboard input and reduced motion skip them.

On compatible iPhones the touch face labels a native switch. [Safari on iOS 18](https://webkit.org/blog/15865/webkit-features-in-safari-18-0/) gives a single system tap. A small visual rebound suggests the return on ordinary controls. Each gesture forwards one action to the original button or link. Contact captions, forms, cookie consent and downloads retain their own native controls.

The feedback tests check vibration requests and trusted switch changes. On a compatible iPhone, tap the brass face with system haptics enabled and reduced motion off to check the physical feel. For listening tests, compare built-in or wired output with wireless output. Browser timers stop short of measuring the sound at the listener's ear.

The private listening page plays the same nine presses twice. A is the previous version with extra bass. B is the new sound across the review site. I used the [Dverso Studio menu](https://dversostudio.io/) as a listening reference. The Terranode sound is original. A short catch gives way to a sharper snap and a muted wooden knock. Four variations change the contact timing, texture and weight. A press never repeats the last variation. In the four nominal large-key waveforms the signal crossed 10% of peak within 0.75 ms, with 90% of the energy delivered in 13–22 ms.

With Sound on and audio already active, the five brass keys make a quiet tick when the mouse rests on a new key for 48 ms. A quicker press cancels that tick. Touch and reduced motion skip this effect. A press takes priority over a hover, and releasing the key stays silent. Hover ticks are at least 240 ms apart. The minimum gap is 46 ms for presses and 125 ms for sliders.

| Local Chrome test | A · Previous bass | B · Studio click |
| --- | ---: | ---: |
| Nominal impulse length | 112 ms | 64 ms |
| Median large-key waveform peak time | 5.10 ms | 6.38 ms |
| Median input event to playback request, 24 warm presses | 0.5 ms | 0.6 ms |
| Median request to audio graph observation | 10.6 ms | 12.9 ms |
| Closely spaced presses registered, about 82 ms apart | 8 of 8 | 8 of 8 |
| First sound activation in a fresh browser | 145 ms | 144 ms |

Both warm runs produced 24 sounds for 24 presses. An AudioWorklet reported the graph event back to the main thread in a muted browser. The graph timing includes message delivery. It excludes the downstream speaker and room delay. The Mac reported a 48 kHz KEF USB output. No acoustic loopback measurement was made. The first activation can still take time while the browser opens audio.

## Measurements

The GitHub baseline’s homepage matched the public HTML when the review began. Both versions ran on the same Mac with the same loopback server conditions, Brotli level 5 for text, Chrome 159 and Lighthouse 12.8.2 default mobile simulation. Each result is the median of three fresh page loads. These are local lab results. CDN delivery, devices, network latency, a longer session and production field measurements can differ.

| Mobile homepage | Production revision | Review build |
| --- | ---: | ---: |
| Lighthouse performance | 62 | 97 |
| Lighthouse accessibility | 100 | 100 |
| First contentful paint | 1.89 s | 1.51 s |
| Largest contentful paint | 8.11 s | 2.48 s |
| Layout shift | 0.0000 | 0.0013 |
| Total blocking time | 499 ms | 0 ms |
| Initial transfer | 2,100,675 B | 192,599 B |

The performance runs scored 60, 63 and 62 before and 97 in all three runs after the change. The new LCP samples ranged from 2,479.6 to 2,482.1 ms. None of the three mobile reports recorded a request for the shoreline artwork, sky or animation module during the initial load. A first pass with the new console measured 2.56 s. Adjusting the image and script priorities brought the median below the 2.5-second target without changing the photograph. The approximately 91% reduction covers the initial load. Opening a tour or scrolling loads the relevant media separately.

A second test used Chrome Event Timing with a 16 ms observation threshold. It exercised 10 theme, carousel, Atithi, project filter and view changes per run, three times each at 390 and 1440 pixels, using taps and clicks without CPU throttling. The slowest reported interaction was 136 ms on the baseline and 96 ms in the initial preview. These are observed maxima in a scripted sample. Real-user INP and the 75th percentile of Core Web Vitals remain unmeasured. Do not infer INP from total blocking time.

## Verification

- **Source and production build** passed. The checks cover 40 site pages, 23 project stories, 304 photographs, 38 public canonical graphs, assets, redirects, branding, links, three forms, project references, analytics consent and redacted URLs. Workspace, media and Studio tests use simulated services. The public distribution excludes internal app source.
- **Browser coverage** included installed Chrome 159, Edge 159, Playwright Firefox 142 and WebKit 26 at 1440, 820 and 390 pixels. The checks covered keyboard focus, menu and Escape, themes, muted and enabled sound, galleries, project filtering, references, consent and form routing. Mobile and tablet checks use viewport and touch emulation. On the first preview, native macOS Safari received a manual check of London, carousel changes, 3D layers and the callback link. On the doorway build, a native Safari check opened the terracotta door, confirmed focus on the interactive London counter and inspected the contact links and opt-in switches. The shoreline and updated click passed Chrome, Edge, Firefox and WebKit checks. The listening page was also checked at 1420 and 390 pixels for independent playback, activation, mute and one sound per press. The listening preview also passed tests of all five actions at 320, 390, 820 and 1440 pixels. No Safari automation settings were changed.
- **Shoreline motion** passed the 12 browser and width combinations above. Checks compared the trees, heron, water and eagle frames before and after motion, a keyboard pause, an appearance change while paused, a reload and a change to the operating system motion preference. Chrome sampled about 30 water updates per second at 1440 and 390 pixels while the eagle was in flight. The artwork retains its position when the lettering changes during a pause. Offscreen updates stopped and resumed on return. A blocked animation module left the engraving and all five links available.
- **Appearance and accessibility** included 17 homepage sizes from 320 to 1960 pixels, no horizontal overflow in the tested views, both themes, system changes, cross-tab sync, unavailable preference storage, delayed scripts, focus return, errors, reduced motion and no-JavaScript fallbacks. axe-core 4.11.0 reported zero violations for the WCAG A and AA tags through 2.2 across 40 initial states at 1366 × 850 light and 390 × 844 dark. These DOM scans excluded heavy media. Automated results cannot certify conformance, screen-reader usability or contrast over every moving photograph.
- **Interactions** included all three homepage model entrances at desktop and phone sizes, keyboard activation, tour interruption, layer and kitchen controls, zoom, fast switching, worker and graphics fallbacks, project return state, old bookmarks and Atithi dragging. In the London test, the 95th-percentile frame interval was 16.7 ms on desktop and 16.8 ms in the phone-sized viewport. Both the manual door and the full guided tour reached the model. The shoreline checks covered widths from 320 to 1920 pixels for clipping and obstructed keys. Both sound switches stayed synchronized. The terracotta text selection and the entire signature fit the tested 1366 × 768, 1440 × 900, 1710 × 971 and 1920 × 1080 views. The sound engine deliberately drops stale audio after 250 ms. An unusually slow audio startup can leave a first press silent.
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
export FEEDBACK_BASE_URL="$SCROLL_BASE_URL"
export AXE_SCRIPT="$QA_DIR/node_modules/axe-core/axe.min.js"
for engine in chromium webkit firefox; do BROWSER="$engine" node scripts/check-feedback.mjs; done
node scripts/check-iphone-keys.mjs
node scripts/check-appearance.mjs
node scripts/check-precision.mjs chrome edge firefox webkit
node scripts/check-project-flow.mjs
node scripts/check-home-scroll.mjs
```

Run the suites sequentially so concurrent browser starts do not distort audio and frame timing. For mobile performance comparisons, serve the production revision and the candidate with matching text compression, run Lighthouse three times per URL with a fresh profile and compare medians. The standard local preview serves uncompressed files, so direct localhost scores can differ. Treat a production visit as a separate measurement.
