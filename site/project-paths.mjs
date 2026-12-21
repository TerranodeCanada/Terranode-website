// Studio identifiers also key the 3D models, form references and media.
// Public paths may change without renaming any of those records.
const names = new Map([
  ['chicknville-windsor', 'chicknville'],
  ['jay-windsor', 'jay-bhavani-windsor'],
  ['mr-puffs-london', 'mr-puffs'],
  ['raju-omlet', 'raju-omlet-etobicoke'],
  ['jabbarbhai-biriyani', 'jabbar-bhai-biriyani'],
  ['jay-etobicoke', 'jay-bhavani-etobicoke'],
  ['pita-pit-uxbridge', 'pita-pit'],
  ['boston-pizza-warden', 'boston-pizza'],
  ['ande-ka-funda-mississauga', 'ande-ka-funda'],
  ['oshawa-residential-study', 'oshawa-residence']
]);
export const projectPath = slug => names.get(slug) ?? slug;
export const projectFile = project => projectPath(project.slug) + '.html';

export function oldAddresses(projects) {
  const redirects = new Map([['work.html','projects']]);
  for (const {slug} of projects) {
    if (projectPath(slug) !== slug) redirects.set(slug + '.html', projectPath(slug));
  }
  return redirects;
}

// Existing links in PDFs, proposals and bookmarks can include gallery state
// and chapter anchors. The fallback also works without JavaScript.
export function redirectPage(path) {
  return `<!doctype html>
<html lang="en-CA"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Projects | Terranode</title>
<meta name="robots" content="noindex, follow">
<link rel="canonical" href="https://terranode.ca/${path}">
<script>location.replace("${path}"+location.search+location.hash)</script>
<noscript><meta http-equiv="refresh" content="0;url=${path}"></noscript>
</head><body><a href="${path}">Continue to Terranode</a></body></html>
`;
}
