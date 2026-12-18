// Produce one portable review file with no build, server, or asset request.
const fs=require('fs'),path=require('path');
const base=path.resolve(__dirname,'../dist'), page='pickering-basement.html';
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
const scripts=[];
html=html.replace(/<script defer src="(.*?)"><\/script>/g,(_,file)=>{
 let js=read(file).toString();
 if(file.startsWith('pickering.js')) js=js.replace(/import\('(\.\/[^']+)'\)/g,(_,file)=>"import('"+data(file)+"')");
 scripts.push(js);return '';
});
html=html.replace(/<link rel="stylesheet" href="([^"]+)">/g,(_,file)=>'<style>'+read(file).toString().replace(/url\((assets\/[^)]+)\)/g,(_,uri)=>'url('+data(uri)+')')+'</style>');
// Store one large image per photograph. The same pixels serve the layout,
// full-size links and playback at every width with no requests from disk.
html=html.replace(/ poster="assets\/[^"]+"/g,'');
scripts.unshift("for(const clip of document.querySelectorAll('.pk-clip video'))clip.poster=clip.closest('figure').querySelector('img').src;");
html=html.replace('src="assets/stories/pk-room.webp"', ()=>
  'data-shell="'+data('assets/stories/pk-shell.webp')+'" data-frame="'+data('assets/stories/pk-frame.webp')+'" src="assets/stories/pk-room.webp"');
scripts.unshift("const pkStatic=document.querySelector('.pk-stage img');pkStatic.dataset.room=pkStatic.src;");
const fullSize=new Map();
html=html.replace(/<a [^>]*?href="(assets\/[^"]+)"[^>]*>\s*<img [^>]*>/g,(tag,f)=>{
  const src=tag.match(/ src="([^"]+)"/)[1];fullSize.set(src,f);
  return tag;
});
if(fullSize.size!==30)throw Error('Expected 24 photographs, 3 virtual studies and 3 film posters, found '+fullSize.size);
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
fs.writeFileSync(path.join(base,'..','Pickering-Basement.html'),html);
console.log(html.length+' characters');
