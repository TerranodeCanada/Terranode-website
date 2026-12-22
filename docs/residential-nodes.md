# Residential projects

The public title is the approved street stem followed by Node. When more than one home shares a street, give each a fixed Roman numeral in order of assignment. Keep that number when cards are sorted. Reserve **Alai Node II** for the next Alai home. No second listing exists yet.

| Public name | Public path | Former paths |
| --- | --- | --- |
| Alai Node I | /alai-node-i | /markham-home-renovation |
| Honey Locust Node | /honey-locust-node | /pickering-basement |
| Royal Rouge Node | /royal-rouge-node | /royal-rouge |
| Bluegrass Node | /bluegrass-node | /residential-addition-and-basement |
| Maine Node | /maine-node | /oshawa-residence and /oshawa-residential-study |
| Turnstone Node | /turnstone-node | — |

Edit the approved stem and optional ordinal in `site/project-paths.mjs`. The internal Studio key continues to identify the project, its forms and its media. Keep house numbers, client names and private album paths out of public fields. If a future ordinal changes an existing public path, record its former spelling in `oldAddresses` as well. The static redirect documents preserve search and fragments with JavaScript. The no-script link leads to the project itself.

## Maine Node and Turnstone Node

The private walks use `site/maine.json` and `site/turnstone.json`. Keep the photos in the same order as the figures in `site/house-walk.mjs` so the full-screen album follows the chapters. Maine keeps its Studio references. Turnstone uses the local record until Studio supplies a matching project. Keep the furnished foyer and stair labelled as furnishing studies. Confirm photo permissions and credits before publication.

`dist/house-walk.js` handles the scroll sequence and comparison. The Turnstone wipe aligns the garden window across two cameras before widening out. Check the window edges at both phone and desktop widths after changing either photograph. The stages in `dist/node-study.js` illustrate the photos in relative units. For each model the 13 transparent backup views under `dist/assets/stories/study-{m,t}-N.webp` show progress `N/12` at neutral rotation. Use `studio(canvas, isMaine, true)` on a 1152 × 920 CSS pixel canvas to refresh them. Check scrolling with WebGL disabled, reduced motion, rotation, photo buttons and the room map.

## Royal Rouge Node

- `site/royal-rouge.json` holds the media order, crop positions, scope and sharing metadata. Keep the order consistent with the markup. The two videos use their original files.
- `site/rouge-journey.mjs` holds the film sequence, stair diagram and photographic chapters. `site/royal-rouge.mjs` also supplies the kitchen study. The chapters use distinct gallery entries. Keep every view in exactly one film scene.
- `dist/rouge-stair.js` builds the four groups in relative units. `dist/rouge-geometry.js` batches the static geometry by material for both Three.js scenes. Neither model provides construction dimensions. If the stair geometry changes, refresh the transparent assembled, plan and layers views under `dist/assets/stories` at 1440 × 1120 and the small placeholder.
- The hero and the model comparison use the same foyer image. Keep any replacement crop centred so the matching linework stays aligned. The kitchen and room photographs use discrete viewpoints. Preserve the change of angle between site visits.
- Sources live in the repository. Google Photos, the owner library, presentations and hosting configuration are separate.

## Private checks

Run `node site/render.mjs`, `npm run check`, `npm run build` and `node scripts/check-site.mjs --dist build`. Run `PORT=4779 npm run start:production` on a free port for a loopback preview. The production preview supports gzip for text and byte ranges for the videos.

Test the old paths both with and without .html, entering from a residential filter, the contextual enquiry form, the 18 film scenes, the stair overlay, orbit, keyboard and layer controls, kitchen dimmer, and static views with WebGL disabled. Review the mobile composition and reduced-motion path. Keep the feature branch private until owner approval.
