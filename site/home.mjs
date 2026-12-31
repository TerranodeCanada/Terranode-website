import {studies} from '../dist/counter-studies.js';
import {projectPath} from './project-paths.mjs';

// The opening, construction views and the matching 3D scene travel together.
// IDs are local to a project. Never attach a model to a substitute photograph.
const stories=[
  {slug:'mr-puffs-london',plate:1,build:'room-477ae4cdea54',finish:'room-c32ad8ea04c5',
    title:'Mr. <em>Puffs</em>', line:'Two stools turn the end of a busy dessert counter into a place to stay.',
    crop:'0% 50%',from:'42% 50%'},
  {slug:'jimmy-johns',plate:2,build:'room-e6c16b83c372',finish:'room-093f33dd9d56',
    title:'Jimmy <em>John’s</em>',line:'The lift comes out. The glass goes in. Above it, a red band turns the corner from order to pickup.',
    crop:'50% 45%',from:'56% 48%',buildSizes:'(max-width: 760px) 156vw, 88vw'},
  {slug:'pita-pit-uxbridge',plate:3,build:'ux-grid',finish:'ux-galley',
    title:'Pita <em>Pit</em>',line:'The first line of steel studs sets the path of the counter. It ends at the till, just below the menu boards.',
    crop:'48% 50%',from:'43% 54%'},
  {slug:'royal-rouge',plate:4,build:'rr-bases',finish:'stone',
    title:'Royal <em>Rouge</em>',line:'In the evening, the kitchen changes. The island glows from within, drawing four chairs into the light.',
    crop:'50% 53%',from:'54% 50%'},
  {slug:'markham-home-renovation',plate:5,build:'room-8ac29e748767',finish:'alai-front',
    title:'Alai <em>Circle</em>',line:'Four columns frame the entrance to Alai Node I. At the back, a crane lifts a new timber gable over the glass atrium.',
    crop:'50% 50%',from:'52% 36%'},
  {slug:'residential-addition-and-basement',plate:6,build:'bg-raising',finish:'bg-dusk',
    title:'Blue<em>grass</em>',line:'Daylight comes through the skylight. At dusk, the room lights up the deck through the new garden doors.',
    crop:'51% 55%',from:'48% 47%'}
];
const cleared=(p,id)=>p.photos.find(v=>v.id===id && v.state==='cleared' && v.variants?.length && !v.video);
export function homeFeatures(projects){
  return stories.flatMap(story=>{
    const project=projects.find(p=>p.slug===story.slug);
    const data=studies[story.slug];
    if(!project || !cleared(project,data.shot))return [];
    return [{...project,homeId:data.shot,feature:story}];
  });
}

const symbol=id=>`<svg aria-hidden="true"><use href="controls.svg?v=3#${id}"/></svg>`;
export const arrows=symbol('project'),cubeIcon=symbol('cube');
export function chapterLinks(projects,escape){
  return ['Commercial','Residential'].map((group,i)=>{
    const keys=projects.map((p,j)=>{
      if((p.category==='residential')!==Boolean(i))return '';
      const name=escape(studies[p.slug]?.name||p.title);
      return `<button type="button" data-home-step="${j}" aria-label="Show ${name}" aria-pressed="${!j}"><span>${String(j+1).padStart(2,'0')}</span>${name}</button>`;
    }).join('');
    if(!keys)return '';
    return `<div class="home-shelf" role="group" aria-label="${group} projects"><a href="#${i?'residential':'selected'}" class="home-sector">${group}<svg aria-hidden="true" width="14" height="14" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.3"><path d="M9 1v15m-6-6 6 6 6-6"/></svg></a><div>${keys}</div></div>`;
  }).join('');
}
export function homeChapter(list,residential,image,escape,featured){
  if(!list.length)return '';
  const id=residential?'residential':'selected';
  const frames=list.map(p=>{
    const {finish,build,title,line,plate,from,crop}=p.feature;
    const data=studies[p.slug],after=cleared(p,finish)||cleared(p,p.homeId);
    const before=cleared(p,build),path=projectPath(p.slug),name=escape(data.name);
    const sizes='(max-width: 760px) 100vw, 57vw';
    const number=String(plate).padStart(2,'0');
    return `<article class="house-story" id="home-${p.slug}" data-home-story="${p.slug}"${p.slug===featured?' hidden':''} aria-labelledby="story-${plate}" style="--from:${from};--to:${crop}">
        <div class="house-frame">
        <figure class="house-pair">
          <a class="house-photo" href="${path}" aria-label="View ${name} project">
            ${image(after,{sizes,framed:true,draggable:false,classes:'photo house-after'})}
            ${before?image(before,{sizes:p.feature.buildSizes||sizes,framed:true,draggable:false,classes:'photo house-before',wait:true}):''}
          </a>
          ${before?`<div class="house-compare" role="group" aria-label="Compare ${name}" hidden>
            <button type="button" class="house-flip">On site</button>
            <input type="range" aria-label="${name} construction progress" value="100">
            <button type="button" class="house-flip">Finished</button>
          </div>`:''}
        </figure>
        <div class="house-page">
          <p class="house-index"><span>${number}</span> <i></i> ${escape(data.city)}, Ontario</p>
          <h3 id="story-${plate}"><a href="${path}">${title}</a></h3>
          <p class="house-note">${line}</p>
          <a class="house-model" href="index.html?counter=${p.slug}#detail" aria-label="Explore ${name} in 3D">
            <img loading="lazy" decoding="async" draggable="false" alt="${escape(data.alt)}" width="1536" height="1120" src="assets/atelier/construction-${plate}.webp">
            <span>${cubeIcon}Explore in 3D</span>
          </a>
          <a class="house-open" href="${path}">View project ${arrows}</a>
        </div>
        </div>
      </article>`;
  }).join('\n');
  return `<section id="${id}" class="home-chapter" aria-labelledby="${id}-title">
    <div class="house-intro">
       <h2 id="${id}-title">${residential?'Residential':'Commercial'} <em>projects.</em></h2>
       <a class="house-all" href="projects${residential?'?filter=residential':'?filter=restaurants'}#work">${residential?'View all homes':'All commercial projects'} ${arrows}</a>
    </div>
    ${frames}
  </section>`.replace(/\n +/g,'\n');
}
