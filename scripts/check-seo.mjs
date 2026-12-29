// Run with "npm run check:seo" to check the public site. No logins, forms or analytics.
import {readFile} from 'node:fs/promises';

const origin = 'https://terranode.ca';
const local = process.argv.includes('--local');
const problems = [];
const pages = [];

async function resource(path) {
  if (local) {
    const file = path === '/' ? 'index.html' : path.slice(1) + (path.includes('.') ? '' : '.html');
    return {text:await readFile(new URL('../dist/'+file, import.meta.url),'utf8'), robots:''};
  }
  const response = await fetch(origin+path, {redirect:'manual', signal:AbortSignal.timeout(20000)});
  if (response.status !== 200) throw Error('HTTP '+response.status);
  return {text:await response.text(), robots:response.headers.get('x-robots-tag')||''};
}

function inspect(path, {text,robots}, project) {
  const issues = [];
  const title = text.match(/<title>([^<]+)<\/title>/i)?.[1]?.trim();
  const description = text.match(/<meta name="description" content="([^"]+)"/i)?.[1]?.trim();
  if (!title || !description) issues.push('missing title or description');
  const canonical = [...text.matchAll(/<link rel="canonical" href="([^"]+)"/gi)];
  if (canonical.length!==1 || canonical[0][1]!==origin+path) issues.push('wrong canonical link');
  const directives = [...text.matchAll(/<meta name="(?:robots|googlebot)" content="([^"]+)"/gi)];
  if (/\b(?:noindex|none)\b/i.test([robots,...directives.map(m=>m[1])].join(','))) issues.push('indexing blocked');
  if (text.match(/<h1[\s>]/gi)?.length!==1) issues.push('check main heading');
  if (!text.includes('<html lang="en-CA"') || !text.includes('name="viewport"')) issues.push('language or mobile settings');
  try {
    const graph = JSON.parse(text.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1])['@graph'];
    const page = graph.find(n=>n['@id']===origin+path+'#page');
    if (page?.url!==origin+path) issues.push('page data mismatch');
    if (project) {
      if (!project.location || page?.spatialCoverage?.name!==project.location) issues.push('project location mismatch');
      const linked = new Set(page?.about?.map(n=>n['@id']));
      if (!project.services.length || project.services.some(id=>!linked.has(origin+'/'+id+'.html#service')))
        issues.push('project service links missing');
    }
    if (page?.mainEntity?.['@type']==='Service' && page.mainEntity['@id']!==origin+path+'#service')
      issues.push('service identifier mismatch');
    if (path==='/') {
      const org = graph.find(n=>n['@id']===origin+'/#organization');
      if (!org?.location?.name?.startsWith('Toronto,') || org?.areaServed?.name!=='Ontario, Canada') issues.push('check Toronto base and Ontario service area');
    }
    if (/"streetAddress"\s*:/.test(JSON.stringify(graph))) issues.push('check address privacy');
  } catch { issues.push('invalid or missing structured data'); }
  return {path,title,description,issues};
}

async function audit() {
  const {text:robots} = await resource('/robots.txt');
  if (!robots.includes('Sitemap: '+origin+'/sitemap.xml') || /^Disallow:\s*\/\s*$/mi.test(robots))
    problems.push('Review crawler access and sitemap link in robots.txt');
  const {text:xml} = await resource('/sitemap.xml');
  const locations = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
  if (!locations.length || new Set(locations).size!==locations.length) problems.push('Empty or duplicate sitemap entries');
  const paths = [];
  for (const url of new Set(locations)) {
    // This site has only top-level pages. Never follow other origins or links to private tools.
    const path = url.slice(origin.length);
    if (!url.startsWith(origin) || !/^\/(?:[a-z0-9-]+(?:\.html)?)?$/.test(path) ||
        /^\/(?:admin|team|portal|change-request|api)(?:\.html)?$/.test(path)) {
      problems.push('Unexpected sitemap entry skipped. Review the public sitemap.');
    } else paths.push(path);
  }
  const projects = new Map();
  try {
    const list = JSON.parse((await resource('/portfolio-index.json')).text);
    for (const p of list) projects.set('/'+p.path,p);
    if (!projects.size || [...projects.keys()].some(path=>!paths.includes(path)))
      problems.push('Check the project list against the sitemap');
  } catch { problems.push('Could not read the public project list'); }
  for (let i=0;i<paths.length;i+=4) {
    pages.push(...await Promise.all(paths.slice(i,i+4).map(async path=>{
      try { return inspect(path,await resource(path),projects.get(path)); }
      catch(error) { return {path,issues:[error.message]}; }
    })));
  }
  for (const field of ['title','description']) {
    const values = pages.map(p=>p[field]).filter(Boolean);
    for (const page of pages) if (values.indexOf(page[field])!==values.lastIndexOf(page[field]))
      page.issues.push('duplicate '+field);
  }
  for (const path of ['/','/projects','/services.html','/restaurant-construction.html','/residential-renovations.html'])
    if (!paths.includes(path)) problems.push('Missing key page '+path);
  for (const path of ['/team.html','/change-request.html']) {
    try {
      const {text,robots} = await resource(path);
      if (!/\bnoindex\b/i.test(robots) && !/<meta name="robots" content="[^"]*noindex/i.test(text))
        problems.push(path+' needs noindex');
    } catch(error) { problems.push(path+' — '+error.message); }
  }
}
try { await audit(); }
catch(error) { problems.push('Could not complete checks — '+error.message); }
const failed = pages.filter(p=>p.issues.length);
const summary = {source:local?'local':origin,checkedAt:new Date().toISOString(),pages,problems};
if (process.argv.includes('--json')) console.log(JSON.stringify(summary));
else {
  console.log(summary.source, pages.length-failed.length+' of '+pages.length+' public pages passed.');
  for (const problem of problems) console.error(problem);
  for (const p of failed) console.error(p.path,p.issues.join(', '));
  console.log('Check indexing and search performance separately in Google Search Console.');
}
if (!pages.length || problems.length || failed.length) process.exitCode=1;
