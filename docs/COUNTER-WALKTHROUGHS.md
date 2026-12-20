# Homepage counter walkthroughs

Run `node scripts/serve.mjs` from the repository root and open [the homepage](http://127.0.0.1:4317/). The three studies interpret completed project photos. Dimensions, equipment and hidden details are approximate.

| Project | Opening photograph | Detail |
| --- | --- | --- |
| [Mr. Puffs, London](http://127.0.0.1:4317/?counter=mr-puffs-london) | `room-bfa29d3328ab` | Steel frame above the curved counter |
| [Jimmy John’s, Windsor](http://127.0.0.1:4317/?counter=jimmy-johns) | `room-5b20d6ec0045` | L-shaped register, prep line and red bulkhead |
| [Raju Omlet, Etobicoke](http://127.0.0.1:4317/?counter=raju-omlet) | `room-79d829498223` | Slatted counter, recessed lighting, pass and cookline |

Choose a photo with the arrows or swipe. Use **Explore in 3D** to play the entrance, or scroll to move at your own pace. Add `#detail` to any of the links above to go straight to that model. A keyboard activation skips the guided movement. The canvas supports arrow keys and Home. In the expanded view, pinch or use + and − to zoom. Press 0 to fit the room, then Escape to close.

## Jimmy John’s × Terranode

On the Windsor slide, **Explore in 3D** starts a 12-second move from the finished restaurant into the counter. The sweep of light reveals the model, then the camera passes the glass as the red panels lift away. The illuminated lettering is a temporary projection based on the storefront. It disappears before the model settles into the page.

- Scroll in either direction, pause with the round control or drag the timeline. During the middle section, drag the scene horizontally to orbit.
- Select a **+** on the suspended panels, steel or glass to pause and read about that part. Select **×** or press Escape to return to the assembly. Play resumes the sequence.
- **Skip to model** goes straight to the controls. **Replay in 3D** starts again. Reduced motion, data saving and very short windows bypass the flight.

## Raju Omlet × Terranode

Choose **Explore in 3D** on the Etobicoke photo. In a 12-second shot, the ceiling lights open into a passage of hanging lamps. The camera follows them to the wood slats as the stone counter settles into place. The suspended “Raju Omlet / Built by Terranode” lettering is a temporary lighting effect created for the tour.

- While **Sweep the lights** appears, move the pointer across the hanging lamps or tap to send a ripple through them. A tap pauses the camera. Press Play to continue.
- During assembly, drag horizontally to orbit. Choose a **+** to inspect the track lights, stone counter or recessed lights. Select **×** or press Escape to leave the detail.
- Drag the timeline to revisit a moment. **Skip to model** opens the finished counter and **Replay in 3D** returns to the photograph.

## Implementation

- `site/edition.json` controls the hero projects, their order and their homepage photos. Changing the homepage photo leaves the portfolio cover intact. Run `node site/render.mjs` to regenerate the page.
- `dist/counter-studies.js` pairs each project with its calibrated photograph, copy, camera angles and WebP fallback. The renderer omits the 3D action for an unmatched photo to avoid showing another project's model.
- `dist/becoming.js` handles slide changes and scroll timing. London uses the stair and shader in `dist/walkthrough.js`.
- `dist/counter-camera.js` handles the photo transition and camera path for Windsor and Etobicoke. Each tour shares its canvas, camera and model with the final study. The renderer projects inspection points using the camera for that frame. `dist/counter-player.js` positions the HTML buttons and manages inspection, gestures and playback.
- `dist/windsor-film.js` applies a moving section, lines and lights to the Windsor assembly.
- `dist/etobicoke-film.js` lights the photograph, animates the hanging lamps and renders reflections with a second camera. It moves the slats and light channels built in `dist/counter-etobicoke.js`.
- `dist/counter-view.js` owns controls and cancels the previous rendering session when a photo changes. `dist/counter.js` builds London and loads the Windsor and Etobicoke assemblies on demand. Each model runs in a worker where supported, with a local WebGL path and a static fallback.
- A different photo requires a matching projection, screen coordinates, camera framing and poster. The menu graphics come from the selected photograph.

## Projects and contact

- `site/render.mjs` groups projects by sector, keeping the editorial order within each group. Regenerate with `node site/render.mjs`. The gallery, index and immersive view share that order.
- Open `/#approach` to try Atithi’s light panel. Drag the slider or choose Before, Layers and After. The middle view in `dist/light-panel.js` illustrates how the light spreads behind the artwork. The two end views are site photos. If changing a photo, check the artwork alignment at both ends of the slider.
- `start.html?call=1` selects Phone. When present, the project reference and preferred call time travel with the existing enquiry. The team confirms availability separately.

## Verification

Run `npm run check` for the repository checks. With the local server running and Playwright available, run `node scripts/check-home-scroll.mjs`. Set `CHROME_PATH` for an installed Chromium browser, `PLAYWRIGHT_MODULE` for an external Playwright module, and `SCROLL_BASE_URL` for a different local port. The browser tests cover all three tours, both timelines, replay and inspection points, interruption, rapid selection, zoom, kitchen and assembly controls, reduced motion, graphics loss and static fallbacks.

Run `SCROLL_BASE_URL=http://127.0.0.1:4528/ node scripts/check-project-flow.mjs` with the same browser settings, changing the port to match the local server. This checks ordering, filters, the light panel and the call request on desktop and phone. The test blocks submissions and external requests.
