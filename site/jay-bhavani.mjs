import {detailDrawing,journey} from './jv-drawings.mjs';
import {reel} from './jay-windsor.mjs';
import {stories,cityFor,jvHeroSizes} from './jv-stories.mjs';
const count=i=>String(i).padStart(2,'0');
const cue=(number,word)=>`<span class="jv-cut">${number}</span><span>${word}</span>`;
const paths={
  play:'M8 5 19 12 8 19Z',pause:'M7 5H10V19H7Z M14 5H17V19H14Z',
  back:'M21 12H3M10 5 3 12 10 19',next:'M3 12H21M14 5 21 12 14 19',
  down:'M12 3V21M5 14 12 21 19 14',
  open:'M4 10V4H10M20 14V20H14M5 5 10 10M19 19 14 14',
  grid:'M3 4H10V11H3ZM14 4H21V11H14ZM3 15H10V21H3ZM14 15H21V21H14Z',
  spin:'M3 12a9 9 0 1 0 2-5.7L3 8.2M3 3V8.3H8.3',
  plus:'M4 12H20M12 4V20',minus:'M4 12H20',
  orbit:'M2 12Q2 8 12 8T22 12T12 16T2 12 M12 3V6M12 18V21M6 12 2 13 2 9'
};
const glyph=name=>`<svg class="jv-i" width="24" height="24" viewBox="0 0 24 24" fill="${['play','pause'].includes(name)?'currentColor':'none'}" aria-hidden="true"><path d="${paths[name]}" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.5"/></svg>`;

export function jayExperience(project,photos,{image,escape,glyph:arrow,scope,rooms}){
 const id=cityFor[project.storyLayout],story=stories[id];
 const {city,number,tag,start,finish,beats,exit,intro,pair,pairNotes,views,stops,labels,cues,closing,rail}=story;
 const br=id==='brampton',et=id==='etobicoke',wi=id==='windsor';
 const galleryLabel=wi?'16 photos · 4 films':photos.length+' views';
 const d=photos;
 const series=Object.values(stories).filter(s=>rooms[s.id]?.opening);
 const next=series[(series.indexOf(story)+1)%series.length];
 const full=k=>d[k].variants.at(-1).file;
 const img=(k,sizes='(max-width:760px) 94vw, 48vw',priority=false)=>
  image(d[k],{sizes,priority,draggable:false}).replace('data-shot=', 'data-scene=');
 const open=(k,cls='',sizes,caption='')=>`<a href="${full(k)}" data-open="${k}" class="jv-open ${cls}" aria-label="Enlarge photograph. ${escape(d[k].alt)}">${img(k,sizes)}${caption}<i>${glyph('open')}</i></a>`;
 const photo=(k,caption)=>`<figure>${open(k)}<figcaption><span>${caption}</span><span>${count(k+1)} / ${photos.length}</span></figcaption></figure>`;
 const mini=(name,label,act)=>`<button type="button" data-act="${act}" aria-label="${label}" title="${label}">${glyph(name)}</button>`;
 const fallback=(key,alt)=>`<img class="jv-still" src="assets/stories/jv-${id}-${key}.webp" alt="${alt}" width="1464" height="884" loading="lazy">`;

 const filters=['Highlights','All',...story.filters];
 const extraTools=br?`<div class="jv-phases" data-js>${story.phases.map((n,i)=>`<button data-phase="${i}" type="button" aria-pressed="${i===3}">${n}</button>`).join('')}</div>`:'';
 const coords=br?`0 0 600 450`:`0 0 600 400`;
 return `<article id="jv" data-city="${id}" data-cues="${cues.join(',')}" class="${wi?'jb':''}" aria-labelledby="project-title">
 <section class="jv-film" aria-label="${tag}" id="opening">
   <div class="jv-sticky" data-film>
    <div class="jv-desk jv-full">
     ${fallback('scene-0','Cutaway view of the Jay Bhavani dining room in '+city+'.')}
     <div class="jv-full" data-canvas="film"></div>
     <div class="jv-label" aria-hidden="true"><span></span></div>
    </div>
    <div class="jv-entrance jv-full" style="--match:jv-${id}">${img(start,jvHeroSizes,true)}
      <svg class="jv-full jv-trace" viewBox="${coords}" preserveAspectRatio="xMidYMid slice" fill="none" stroke="white" stroke-width="1.55" aria-hidden="true">
        ${story.outlines.map((path,i)=>`<path pathLength="1" stroke-dasharray="1" stroke-dashoffset="1" d="${path}" ${i===4?'stroke="#e7ed93" stroke-width="4"':''}/>`).join('')}
      </svg>
    </div>
    <div class="jv-pass jv-full">${img(finish,jvHeroSizes)}</div>
    <div class="jv-wash jv-full"></div>
    <div class="jv-top">
      <a class="return" href="projects">${glyph('back')}<span>Projects</span></a>
      <a href="#gallery">${glyph('grid')}<span>${galleryLabel}</span></a>
    </div>
    <header class="jv-head">
     <div class="jv-tag"><span>${city}, Ontario</span><b></b><span>Restaurant fit-out</span></div>
     <div class="sr"><h1 id="project-title">${escape(project.title)}</h1></div><div class="jv-name" aria-hidden="true">Jay Bhavani</div>
     <p>${tag}</p>
    </header>
    <div class="jv-beats">${beats.map(([name,title,copy],i)=>`<div class="jv-beat"><div class="jv-tag">${cue(count(i+1),name)}</div><h2>${title}</h2><p>${copy}</p></div>`).join('')}</div>
    <div class="jv-ending"><div class="jv-tag">${cue('05',exit[0])}</div><h2>${exit[1]}</h2></div>
    <div class="jv-transport" data-js>
     <button type="button" data-play aria-label="Play the story"><i>${glyph('play')}${glyph('pause')}</i><span>Play story</span></button>
     <div class="jv-timeline"><input type="range" min="0" max="1000" value="0" step="1" aria-label="Move through the ${city} story">
      <div><i></i>${[.169,.341,.515,.676,.918].map(k=>`<b style="left:${100*k}%"></b>`).join('')}</div>
     </div>
     <span class="jv-time">00:30</span>
     <button type="button" data-next><span>Scroll to explore</span>${glyph('down')}</button>
    </div>
   </div>
  </section>
  <nav class="jv-index" aria-label="${city} chapters">
   <a href="#opening">${city}</a>
   <div>${[['counter','Story'],['assembly','3D study'],['handoff','Diagrams'],['dining','Finale'],['gallery','Gallery']].map(([id,word])=>`<a href="#${id}">${word}</a>`).join('')}</div>
  </nav>
  <section class="jv-page jv-counter" id="counter">
   <div class="jv-word">
    <div class="jv-tag">${cue('I',intro[0])}</div>
    <h2>${intro[1]}</h2>
    <p>${intro[2]}</p><p>${intro[3]}${wi?`<button type="button" data-jb-watch aria-haspopup="dialog" hidden>${glyph('play')} Watch the build &nbsp; 00:51</button>`:''}</p>
   </div>
   <div class="jv-pair">${pair.map((k,i)=>photo(k,pairNotes[i])).join('')}</div>
  </section>
  <section class="jv-study" id="assembly" aria-label="${city} construction study">
   <div class="jv-tools">
    <div class="jv-tag">${cue('II','3D study')}</div>
    <h2>${story.modelTitle}</h2>
    <p>${story.modelCopy}</p>
    <figure class="jv-drawing">${detailDrawing(id)}<figcaption>Fig. 01 &nbsp; / &nbsp; ${story.studyTitle}<span>Illustrative</span></figcaption></figure>
   </div>
   <div class="jv-workbench">
    <div class="jv-angles" data-js>${views.map(([key,title,ref],i)=>`<button type="button" ${br?`data-camera="${key}" data-ref="${d[ref].id.slice(3)}"`:et?`data-je-view="${key}"`:`data-pose="${key}"`} data-view="${i}" data-site="${ref}" aria-pressed="${i===0}">${title}</button>`).join('')}</div>
    <div class="jv-object">
     ${fallback('view-0-1','The assembly over the tables in '+city+'.')}
     <div class="jv-full" data-canvas="study" role="img" aria-label="3D dining room. Drag or use the arrow keys to turn." tabindex="0"></div>
     ${story.pins.map((k,i)=>`<a data-open="${k}" data-pin="${i}" data-name="${labels[i]}" class="jv-pin" aria-label="View ${labels[i]}" href="${full(k)}" hidden><span>${labels[i]} ${glyph('open')}</span></a>`).join('')}
    </div>
    ${extraTools}
    <div class="jv-orbit" data-js>
     <span>${glyph('orbit')}Drag to turn</span>
     <div>${mini('minus','Zoom out','minus')}${mini('plus','Zoom in','plus')}${mini('spin','Reset model','reset')}</div>
    </div>
    <div class="jv-explode" data-js><span>${rail[0]}</span><input ${et?'data-je-lift ':''}aria-label="Lift or lower the assembly" type="range" min="0" max="100" value="55"><span>${rail[1]}</span></div>
    <div class="jv-compare">
     <a href="${full(views[0][2])}" data-compare data-open="${views[0][2]}" ${et?'data-je-open':''}>${glyph('open')}<span>Site photograph</span></a>
     ${br?'<button type="button" aria-pressed="false" data-ink>Line drawing</button>':''}
    </div>
   </div>
   <div class="jv-credit">Illustrated from ${city} site photography. Model and drawings show approximate proportions.</div>
  </section>
  <section class="jv-page jv-route" id="handoff">
    <div class="jv-route-title"><div class="jv-tag">${cue('III',story.section)}</div><h2>${story.route}</h2></div>
    <div class="jv-spread">
     <div class="jv-plan-wrap">
      <figure>${journey(id)}<figcaption>Fig. 02 &nbsp; / &nbsp; ${br?'Light test':et?'Service route':'Floor and ceiling'}<span>${city}</span></figcaption></figure>
      <div class="jv-stops" data-js>${stops.map(([name],i)=>`<button type="button" aria-pressed="${i===0}" ${wi?`data-expand="${i}"`:''} data-stop="${i}">${name}</button>`).join('')}</div>
      <div class="jv-note" aria-live="polite"><span>01</span><div><strong>${stops[0][2]}</strong><p>${stops[0][3]}</p></div></div>
      <div class="jv-forward" data-js><button type="button" data-walk>Play sequence ${glyph('next')}</button><div>${mini('back','Previous view','prev')}${mini('next','Next view','next')}</div></div>
     </div>
     <div class="jv-stop-photos">${stops.map(([,k,name,copy],i)=>open(k,i===0?'is-stop':'',undefined,`<span class="sr"><strong>${name}</strong><p>${copy}</p></span>`)).join('')}</div>
    </div>
  </section>
  ${br?`<section class="jv-walkout">
   <div class="jv-snap"><video controls playsinline muted preload="none" poster="assets/stories/br-film.webp" width="540" height="960" aria-label="Brampton site walkthrough from the window to the counter" src="assets/stories/br-turn.mp4"></video></div>
   <div><div class="jv-tag"><span>23 April 2025</span><b></b><span>Site film · 00:11</span></div>
   <h2>One turn,<br><em>two ceilings.</em></h2>
   <p>The camera starts at the window. Follow the black duct above the scaffold. As the camera turns towards the kitchen, the square bays give way to the fins over the counter.</p>
   <button type="button" data-watch>${glyph('play')}<span>Play the site film</span></button></div>
  </section>`:''}
  <section class="jv-table" id="dining" aria-label="${city} final sequence">
   <div class="jv-sticky jv-finale">
    ${closing.map((k,i)=>`<div class="jv-full jv-filmframe" data-take="${i}">${img(k,jvHeroSizes)}${wi&&i===2?'<div data-pan class="jv-full"></div>':''}</div>`).join('')}
    <div class="jv-full jv-scrim"></div>
    <div class="jv-lastnote"><div class="jv-tag">${cue('IV',br?'23 – 29 May':et?'The return':'April – May 2024')}</div><h2>${story.turn}</h2></div>
    <div class="jv-after">
      <div class="jv-tag">${cue('IV',story.endLabel)}</div>
      <h2>${story.endTitle}</h2><p>${story.endText}</p>
      <a href="${full(closing[3])}" data-open="${closing[3]}">${br?'View dining room study':'View photograph'} ${glyph('open')}</a>
    </div>
    <div class="jv-progress" aria-hidden="true"></div>
   </div>
  </section>
  <section class="jv-gallery jv-page" id="gallery" aria-labelledby="gallery-title">
   <div class="jv-tag"><span>Jay Bhavani</span><b></b><span>${city}, Ontario</span></div>
   <div class="jv-gt"><h2 id="gallery-title">${wi?'The <em>site record.</em>':'The <em>photographs.</em>'}</h2>
    <div class="jv-filters" data-js>${filters.map((name,i)=>`<button type="button" data-set="${name}" aria-pressed="${i===0}">${name}</button>`).join('')}</div>
   </div>
   <div class="jv-grid">${photos.map((p,i)=>`<figure id="photo-${p.id}" data-key="${i}" data-group="${story.filters[story.groups[i]]}" ${story.picks.includes(i)?'data-feature ':''}${wi?`data-jb="${p.view}"`:''} class="${p.video?'jb-clip':''}">
    <div class="jv-tile">
     <a data-large data-stage="${escape(p.chapter)}" href="${full(i)}" aria-label="Enlarge view. ${escape(p.alt)}">${image(p,{sizes:'(max-width:760px) 47vw, 30vw',draggable:false})}<i>${glyph('open')}</i></a>
     ${p.video?`<video aria-label="${escape(p.alt)}" preload="none" controls playsinline muted src="${p.video.file}" poster="${full(i)}" data-seconds="${p.video.seconds}"></video><button type="button" class="jb-play" hidden aria-label="Play clip, ${p.video.seconds} seconds">${glyph('play')} 0:0${p.video.seconds}</button>`:''}
     ${p.rendering?'<span class="jv-art">Dining room study</span>':''}
    </div>
    <figcaption class="sr"><span data-caption>${escape(project.location)}</span><span data-medium>${p.rendering?'Dining room study':escape(p.chapter)}</span></figcaption></figure>`).join('')}
   </div>
   <div class="jv-bottom" data-js><span role="status"></span><button type="button" data-all>Show all ${photos.length} views ${glyph('plus')}</button></div>
  </section>
  ${scope}
  ${series.length>1?`<nav class="jv-jump" aria-label="Jay Bhavani restaurant series">
   <a class="jv-door" href="${rooms[next.id].href}">
    <span class="jv-next-photo" style="--match:jv-${next.id}" aria-hidden="true">${image(rooms[next.id].opening,{sizes:'(max-width:760px) 100vw, 70vw',draggable:false}).replace('data-shot=', 'data-scene=')}</span>
    <span class="jv-tag">Next restaurant <b></b> ${next.number} / ${count(series.length)}</span>
    <span class="jv-destination"><em>${next.city}</em> ${glyph('next')}</span>
    <span class="jv-subject">${next.tag}</span>
   </a>
   <div class="jv-cities"><span class="jv-tag">Jay Bhavani</span>${series.map(s=>`<a href="${s.id===id?'#opening':rooms[s.id].href}" ${s.id===id?'aria-current="page"':''}><span>${s.number}</span> ${s.city}</a>`).join('')}</div>
  </nav>`:''}
  ${wi?reel(arrow,escape):''}
 </article>`;
}
