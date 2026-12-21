# Terranode deployment and rollback

## Release boundary

The review branch is `feature/architectural-precision`. Keep it local until the owners have reviewed the experience and approved publication. The repository is public. Both existing Render services follow `main` with automatic deployments enabled. A merge can publish the change.

The release is a static site. The catalog produces real HTML files, and the 3D studies, SVGs, fonts and workers are local assets. Google hosts the forms and the separate authenticated Workspace app. Use the existing [Render static sites](https://render.com/docs/static-sites). Neither a server process nor another Render service is required. Leave Workspace and its deployments alone.

## Build and review

Use Node 22 to match GitHub Actions. The package supports Node 20 and newer. From the repository root, use a clean checkout of the reviewed commit.

```sh
git status --short --branch
git rev-parse HEAD
npm ci --include=dev
npm run check
npm run build
PORT=4668 npm run start:production
```

The server binds to [localhost](http://127.0.0.1:4668/). The production preview has **live form actions**. Use the [intercepted browser tests](PRECISION-REVIEW.md) for demonstrations of submission handling. Never send sample contact data to the public endpoints.

- Make catalog edits in the source and run `node site/render.mjs` before committing the regenerated pages. Keep shared controls in `site/interface.mjs`. Bump the appropriate asset version after editing a public script or stylesheet.
- The build checks that the catalog matches `dist/`. It creates a clean `build/` using the pinned esbuild version and preserves relative asset paths, HTML, worker modules, media and redirects. Keep this generated directory out of Git.
- Only the static publish directory can be exposed. Keep `workspace-app/`, `studio/`, `preview/`, credentials, environment files, private media and source inventories outside it. No Google authentication secret, Git token or API key belongs in the generated files.
- The GitHub workflow in `.github/workflows/check.yml` runs the install, checks and build on pull requests and pushes to `main`. A local pass does not establish that remote CI passed.

## Render settings for the approved release

| Setting | Current production | Approved production configuration |
| --- | --- | --- |
| Services | Terranode and Terranode-website | Keep both existing Static Sites |
| Repository | TerranodeCanada/Terranode-website | Same repository |
| Branch | `main` | `main` |
| Root | Repository root | Repository root |
| Build command | Empty | `npm ci --include=dev && npm run build` |
| Publish directory | `dist` | `build` |
| Start command | None | None |
| Node | Record effective version | Use Node 22 for the build |
| Auto-deploy | Enabled | Restore after verification |

## Rollout after approval

1. Record the live SHA, successful deployment ID, assigned domains, effective Node version, build settings and the auto-deploy state on each service. Identify the service that owns `terranode.ca` in the dashboard. Compare `main` with the reviewed base `3b5e5317d6a8305d102c57755d0abb781a6c6cfd`. If it moved, integrate the intervening changes on the branch and rerun the checks.
2. Push the approved branch and open a pull request against `main`. Confirm the intended changes, the build and the owner’s approval. Pause auto-deploys on both services for the cutover. Merge and record the resulting SHA. Keep the old settings until the merged revision contains the new build script.
3. Set the build command and publish directory together on the service without the primary domain first. Keep current domains, HTTPS, certificates, redirects, HTTP headers, analytics consent and environment secrets intact. Avoid an SPA catch-all rewrite. Verify the build log and deployed commit. If saving settings has already started the correct deploy, let it finish. Otherwise deploy the approved commit manually.
4. Run the checks below on its Render URL, then repeat the configuration and checks on the service for [terranode.ca](https://terranode.ca/). Confirm HTTPS and the live commit for each. Restore the original auto-deploy policy only when both are healthy and `main` is safe to deploy.

## Release checks

- Open `/`, `/projects`, `/boston-pizza`, `/atithi`, `/mr-puffs`, `/services.html` and `/about.html`. Check the active project name, photo, CTA, main menu, Instagram and email destinations. Inspect a fresh visit and a repeat visit. Verify the SVG controls, WOFF2 fonts, AVIF or WebP hero, script modules and model workers load.
- Try `/boston-pizza-warden.html?from=restaurants&view=list#begin` in a browser. Confirm the short project path and preservation of the query and fragment. Check project filtering, browser Back, the gallery, all three counters, Atithi Layers and the fallback still with WebGL disabled.
- Check `/start.html?project=atithi&call=1`, `/change-request.html` and `/trade-partner.html`. Verify required fields, browser autofill, reference, consent, confirmation wording and original-form links. A legitimate, authorized enquiry can be matched to the Google receipt, the correct response destination and the installed Workspace trigger. A click alone is never a confirmed conversion.
- Check `/team.html` in a signed-out window. Google must require authentication before returning private content. Use only an authorized staff session to verify access. Do not put credentials or client records into logs.
- Check redirects to HTTPS, correct canonical URLs, `/robots.txt`, `/sitemap.xml`, the two noindex gateways and a genuine 404. Review both light and dark appearances and keyboard navigation. Compare fresh mobile audits and subsequent field measurements with the [review report](PRECISION-REVIEW.md).

## Rollback

For a broken enquiry, routing, access, media or rendering path, stop further releases and restore the recorded successful deployment on the affected service first. Restore the paired service as needed. A [Render dashboard rollback](https://render.com/docs/rollbacks) disables auto-deploy and leaves current service configuration in place. Verify both settings explicitly.

Use a reviewed Git revert to return `main` to a deployable version. If reverting to the prior release that lacks the build script, restore the empty build command and `dist` publish directory before building that revision. Restore any changed Node setting. Repeat the release checks against the previous version. Re-enable auto-deploy only when the tracked branch, deployed revision and configuration agree. Preserve form responses, domain records and Workspace data throughout.
