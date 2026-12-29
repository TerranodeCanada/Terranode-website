// Studio identifiers also key the 3D models, form references and media.
// Public paths may change without renaming any of those records.
// Street stems are explicitly curated. Never derive them from client data,
// folder names or street numbers. Keep the ordinal fixed as the gallery sorts.
const homes = new Map([
  ['markham-home-renovation', ['Alai', 1]],
  ['pickering-basement', ['Honey Locust']],
  ['royal-rouge', ['Royal Rouge']],
  ['oshawa-residential-study', ['Maine']],
  ['turnstone-node', ['Turnstone']],
  ['residential-addition-and-basement', ['Bluegrass']]
]);

export function nodeName(street, ordinal = 0) {
  if (!Number.isInteger(ordinal) || ordinal < 0 || ordinal > 39) throw Error('Check residential project ordinal');
  const suffix = 'X'.repeat(Math.floor(ordinal/10)) + ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'][ordinal%10];
  return street + ' Node' + (suffix ? ' ' + suffix : '');
}

export function residentialIdentity(project) {
  const home = homes.get(project.slug);
  if (!home || project.category !== 'residential') return project;
  const title = nodeName(...home);
  const location = project.location || (project.slug === 'residential-addition-and-basement' ? 'Mississauga, Ontario' : '');
  const suffix = project.seo?.title?.match(/ \| .+$/)?.[0] ?? ' | Terranode';
  return { ...project, title, reference:title, location, seo:{...project.seo, title:title+suffix} };
}

const names = new Map([
  ...Array.from(homes, ([slug,parts]) => [slug, nodeName(...parts).toLowerCase().replaceAll(' ', '-')]),
  ['chicknville-windsor', 'chicknville'],
  ['jay-windsor', 'jay-bhavani-windsor'],
  ['mr-puffs-london', 'mr-puffs'],
  ['raju-omlet', 'raju-omlet-etobicoke'],
  ['jabbarbhai-biriyani', 'jabbar-bhai-biriyani'],
  ['jay-etobicoke', 'jay-bhavani-etobicoke'],
  ['pita-pit-uxbridge', 'pita-pit'],
  ['boston-pizza-warden', 'boston-pizza'],
  ['ande-ka-funda-mississauga', 'ande-ka-funda'],
]);
export const projectPath = slug => names.get(slug) ?? slug;
export const projectFile = project => projectPath(project.slug) + '.html';

export function oldAddresses(projects) {
  const redirects = new Map([['work.html','projects']]);
  for (const {slug} of projects) {
    if (slug === 'oshawa-residential-study') redirects.set('oshawa-residence.html', projectPath(slug));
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
<meta http-equiv="refresh" content="0;url=${path}">
<script>if(location.search||location.hash)location.replace("${path}"+location.search+location.hash)</script>
</head><body><a href="${path}">Continue to Terranode</a></body></html>
`;
}
