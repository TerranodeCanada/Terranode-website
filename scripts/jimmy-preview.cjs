// Produce one portable review file with no build, server, or asset request.
const fs=require('fs'),path=require('path');
const base=path.resolve(__dirname,'../dist'), page='jimmy-johns.html';
const read=p=>fs.readFileSync(path.join(base,p.split('?')[0]));
const mime={avif:'image/avif',mp4:"video/mp4",woff:'font/woff',js:'text/javascript',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',png:'image/png',svg:'image/svg+xml',ico:'image/x-icon'};
const data=p=>{
 const ext=p.split('?')[0].split('.').pop(), type=mime[ext];
 if(!type)throw Error('No type '+p);
 return 'data:'+type+';base64,'+read(p).toString('base64')
};
let html=read(page).toString().replace('<title>','<title>Private preview · ')
  .replace('index, follow, max-image-preview:large','noindex, nofollow, noarchive')
  .replace(/<link rel="(?:canonical|preload|icon|apple-touch-icon)"[^>]*>/g,'')
  .replace(/<meta (?:property="og:|name="twitter:)[^>]*>/g,'')
  .replace(/<script type="application\/ld\+json">.*?<\/script>/g,'')
  .replace(/<script defer src="measurement.js[^"]*"><\/script>/g,'')
  .replace('data-mode="release"','data-mode="preview"')
  .replace('<head>', '<head><meta name="referrer" content="no-referrer">');

const modules={
 'assets/vendor/three-170.js':'jj-three',
 'counter-kit.js':'jj-kit',
 'counter-fittings.js':'jj-fittings',
 'counter-windsor.js':'jj-counter',
 'jimmy-model.js':'jj-model'
};
const imports={};
const resolveModule=p=>{const key=p.replace(/^\.\//,'').split('?')[0];if(!modules[key])throw Error('Unknown module '+p);return modules[key]};
for(const [file,name] of Object.entries(modules)){
 const code=read(file).toString().replace(/from\s*(['"])(\.\/[^'"]+)\1/g,(_,q,p)=>'from '+q+resolveModule(p)+q);
 imports[name]='data:text/javascript;base64,'+Buffer.from(code).toString('base64');
}
html=html.replace('</head>','<script type="importmap">'+JSON.stringify({imports}).replaceAll('<','\\u003c')+'</script></head>');
const scripts=[];

html=html.replace(/<script defer src="(.*?)"><\/script>/g,(_,file)=>{
 let js=read(file).toString();
 if(file.startsWith('jimmy.js')) js=js.replace(/import\('(\.\/[^']+)'\)/g,(_,file)=>"import('"+resolveModule(file)+"')");
 scripts.push(js);return '';
});
html=html.replace(/<link rel="stylesheet" href="([^"]+)">/g,(_,file)=>'<style>'+read(file).toString().replace(/url\((assets\/[^)]+)\)/g,(_,uri)=>'url('+data(uri)+')')+'</style>');
// Store one large image per photograph. The same pixels serve the layout,
// full-size links and playback at every width with no requests from disk.
html=html.replace(/ poster="assets\/[^"]+"/g,'');
scripts.unshift("for(const clip of document.querySelectorAll('.jj-clip video'))clip.poster=clip.closest('figure').querySelector('img').src;");
html=html.replace('src="assets/stories/jj-order.webp"', ()=>
  'data-prep="'+data('assets/stories/jj-prep.webp')+'" data-pickup="'+data('assets/stories/jj-pickup.webp')+'" src="assets/stories/jj-order.webp"');
scripts.unshift("const jjStatic=document.querySelector('.jj-stage img');jjStatic.dataset.order=jjStatic.src;");
const fullSize=new Map();
html=html.replace(/<a [^>]*?href="(assets\/[^"]+)"[^>]*>\s*<img [^>]*>/g,(tag,f)=>{
  const src=tag.match(/ src="([^"]+)"/)[1];fullSize.set(src,f);
  return tag;
});
if(fullSize.size!==25)throw Error('Expected 21 photographs and 4 film posters, found '+fullSize.size);
html=html.replace(/ srcset="[^"]*"/g,'').replace(/ sizes="[^"]*"/g,'');
html=html.replace(/href="([\w-]+\.html[^"]*)"/g,(_,u)=>'href="https://terranode.ca/'+u+'" target="_blank" rel="noopener noreferrer"');
html=html.replaceAll('fetchpriority="high" decoding="async"','fetchpriority="high" decoding="sync"');
html=html.replace(/ src="(?!data:)([^"]+)"/g,(_,file)=>' src="'+data(fullSize.get(file)||file)+'"');
html=html.replace(/href="(assets\/[^"]+)"/g,'href="#gallery-title" data-review-link');
scripts.unshift("for(const link of document.querySelectorAll('[data-review-link]'))link.href=link.querySelector('img').src;");
html=html.replace('</body>',()=>scripts.map(js=>'<script>\n'+js.replace(/<\/script/gi,'<\\/script')+'\n</script>').join('\n')+'\n</body>');
// Retain the local typeface and Three.js licence notices in the portable file.
const notices=['assets/vendor/three-LICENSE.txt','assets/type/cormorant-garamond-license.txt','assets/type/dm-sans-license.txt'].map(f=>read(f).toString().replaceAll('--','—')).join('\n');
html=html.replace('</html>',()=>'<!--\n'+notices+'\n-->\n</html>');
if (/https?:\/\/(?:photos\.google|photos\.app|drive\.google|[^/]*googleusercontent)|measurement\.js|googletagmanager\.com| src="(?!data:)/i.test(html)) throw Error('Check the private preview assets');
fs.writeFileSync(path.join(base,'..','Jimmy-Johns-Windsor.html'),html);
console.log(html.length+' characters');
