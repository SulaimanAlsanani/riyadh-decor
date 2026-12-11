import { readdir, readFile, stat, mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { load } from 'cheerio';

const output = 'dist';
const origin = 'https://test.invalid';
const mount = '/project';
const errors = [];
let checked = 0;
const galleryVariants = new Map();
const verifiedFiles = new Set();
const security={pages:0,activeResources:0,unsafe:[]};
const imageAudit={pages:0,images:0,lazy:0,eager:0,missingDimensions:[],missingAlt:[],highPriorityLazy:[],galleryLinks:0,invalidGalleryDescriptions:[]};

async function visit(path) {
    for (const entry of await readdir(path, { withFileTypes: true })) {
        const filename = join(path, entry.name);
        if (entry.isDirectory()) await visit(filename);
        if (entry.isFile() && entry.name === 'index.html') await validate(filename);
    }
}

async function validate(filename) {
    const document = await readFile(filename, 'utf8');
    const $ = load(document);
    // A design caption already describes its image. Other cards retain a summary.
    for(const el of $('.rd-card-body,.rd-photo-v33 figcaption,.rd-category-copy,.rd-gallery-tile>span,.rd-related-copy,.rd-space-card>div,.rd-space-services article>div,.rd-finder-grid article>div,.rd-knowledge-grid>a').toArray()){
        const body=$(el),title=body.children('h3,strong,.rd-photo-caption').first(),description=body.children('.rd-card-description'),actions=body.children('.rd-icon-actions,.rd-card-eye').first();
        const designCard = body.is('.rd-photo-v33 figcaption');
        const summaryValid = designCard ? description.length === 0 :
            description.length === 1 && description.text().trim() && title.index() < description.index() && description.index() < actions.index();
        if (!title.length || !actions.length || title.index() >= actions.index() || !summaryValid) {
            errors.push('Card contract violation: ' + filename + ' ' + title.text().trim());
        }
    }
    for(const row of $('.rd-icon-actions').toArray()){const actions=$(row).children('a,button');if(actions.length<1||actions.length>2||actions.toArray().some(e=>!$(e).text().trim()||$(e).find('svg').length))errors.push('Text action contract: '+filename);}
    // Favorites reuse the gallery dialog without a separate filter results container.
    if ($('[data-gallery]:not([data-favorites-items])').length !== $('[data-gallery-results]').length || $('[data-gallery-empty],.rd-hero-proof').length) {
        errors.push('Repeated gallery or homepage copy: ' + filename);
    }
    security.pages++;
    imageAudit.pages++;
    for(const el of $('img').toArray()){
        const img=$(el);imageAudit.images++;
        if(img.attr('loading')==='lazy')imageAudit.lazy++;
        if(img.attr('loading')==='eager')imageAudit.eager++;
        const label=filename+' '+(img.attr('src')||'');
        const srcset = img.attr('srcset') || '';
        if (srcset.includes('gallery-optimized/')) {
            const route = origin + mount + '/' + filename.slice(output.length + 1, -'index.html'.length);
            const [first, second, ...extra] = srcset.split(',').map(value => value.trim().split(/\s+/));
            const variant = new URL(first[0], route);
            const original = new URL(img.attr('src'), route);
            const originalName = original.pathname.split('/').pop();
            if (extra.length || first[1] !== '480w' || second?.[0] !== img.attr('src') ||
                second?.[1] !== img.attr('width') + 'w' || Number(img.attr('width')) <= 480 ||
                !img.attr('sizes') || variant.pathname.split('/').pop() !== originalName.replace(/\.jpg$/, '-480.webp')) {
                errors.push('Invalid gallery variant: ' + label);
            }
            galleryVariants.set(variant.pathname.slice(mount.length + 1), original.pathname.slice(mount.length + 1));
        }
        if(!(Number(img.attr('width'))>0&&Number(img.attr('height'))>0))imageAudit.missingDimensions.push(label);
        if(img.attr('alt')===undefined)imageAudit.missingAlt.push(label);
        if(img.attr('loading')==='lazy'&&img.attr('fetchpriority')==='high')imageAudit.highPriorityLazy.push(label);
    }
    for(const el of $('a[data-gallery-image]').toArray()){
        const link=$(el), caption=(link.attr('data-caption')||'').trim(), alt=(link.find('img').attr('alt')||'').trim();
        imageAudit.galleryLinks++;
        if(!caption||alt!==caption||!(link.attr('aria-label')||'').includes(caption))imageAudit.invalidGalleryDescriptions.push(filename+' '+(link.attr('href')||''));
    }
    for(const el of $('script[src],iframe[src],object[data],embed[src],form[action]').toArray()){const tag=el.name;const raw=$(el).attr(tag==='form'?'action':tag==='object'?'data':'src');if(!raw)continue;security.activeResources++;const dest=new URL(raw,origin+mount+'/');if(['iframe','object','embed'].includes(tag)||dest.origin!==origin||!['http:','https:'].includes(dest.protocol))security.unsafe.push(filename+' active resource '+raw);}
    for(const el of $('[href],[src],[action],[data-contact]').toArray())for(const attr of ['href','src','action','data-contact'])if(/^\s*javascript:/i.test($(el).attr(attr)||''))security.unsafe.push(filename+' javascript URL');
    for(const el of $('a[target="_blank"]').toArray())if(!/\b(noopener|noreferrer)\b/.test($(el).attr('rel')||''))security.unsafe.push(filename+' unsafe external tab');
    const location = mount + '/' + filename.slice(output.length + 1, -'index.html'.length);
    if ($('html').attr('dir') !== 'rtl' || $('h1').length !== 1) errors.push(`Invalid layout: ${filename}`);
    const ids = new Set($('[id]').toArray().map(item=>$(item).attr('id')));
    for (const element of $('[href],[src],[poster],[action],[srcset],[imagesrcset],[data-contact]').toArray()) {
        const urls = ['href', 'src', 'poster', 'action','data-contact'].map((attribute) => $(element).attr(attribute));
        for (const attr of ['srcset','imagesrcset']) {
            const srcset = $(element).attr(attr);
            if (srcset && !srcset.startsWith('data:')) urls.push(...srcset.split(',').map(value=>value.trim().split(/\s+/)[0]));
        }
        for (const value of urls.filter(Boolean)) {
            if (value.startsWith('#')) {
                if (!ids.has(value.slice(1))) {
                    errors.push(`${filename} → ${value}: missing anchor`);
                }
                continue;
            }
            const url = new URL(value, origin + location);
            if (url.origin !== origin) continue;
            if (!url.pathname.startsWith(mount + '/')) {
                errors.push(`${filename} → ${value}: escaped the project path`);
                continue;
            }
            const relative = decodeURI(url.pathname.slice(mount.length + 1));
            const local = join(output, url.pathname.endsWith('/') ? join(relative, 'index.html') : relative);
            try {
                if (!verifiedFiles.has(local)) { if (!(await stat(local)).isFile()) throw new Error(); verifiedFiles.add(local); }
                checked++;
            } catch {
                errors.push(`${filename} → ${value}: missing ${local}`);
            }
        }
    }
}
await visit(output);
const optimizedImages = [];
for (const [variant, original] of galleryVariants) {
    try {
        const [webp, reference] = await Promise.all([readFile(join(output, variant)), stat(join(output, original))]);
        if (webp.toString('ascii', 0, 4) !== 'RIFF' || webp.toString('ascii', 8, 12) !== 'WEBP' || webp.length >= reference.size) {
            errors.push('Invalid or oversized gallery WebP: ' + variant);
        }
        optimizedImages.push({ original, variant, originalBytes: reference.size, variantBytes: webp.length });
    } catch (error) {
        errors.push('Gallery asset unavailable: ' + error.message);
    }
}
if (optimizedImages.length < 100) errors.push('Expected at least 100 independently optimized gallery images');
await mkdir('qa-report', { recursive: true });
await writeFile('qa-report/gallery-optimization.json', JSON.stringify(optimizedImages, null, 2));

const home = load(await readFile(join(output, 'index.html'), 'utf8'));
for (const selector of ['.rd-home-intro', '#design-gallery', '#request', '.rd-mega']) {
    if (!home(selector).length) errors.push('Homepage missing ' + selector);
}
const discoveryLinks = home('#choose-by-space .rd-space-card,#project-tools a,#latest-guides .rd-article-card h3 a')
    .toArray().map(link => home(link).attr('href'));
if (discoveryLinks.length !== 9 || new Set(discoveryLinks).size !== 9) {
    errors.push('Homepage discovery requires three unique space, tool and guide links');
}
if(home('.rd-home-v31').length!==1||home('.rd-home-tools-v31,.rd-style-grid-v31,.rd-explore-nav,.rd-knowledge-nav').length)errors.push('RC10 homepage not simplified');
if(home('#services [data-service-card]').length!==17) errors.push('Homepage must contain all seventeen services');
if(home('.rd-home-banner,#request .rd-faq,#services .rd-card-body>p').length)errors.push('Redundant homepage content must not return');
if(home('.rd-visual-categories a[href*="group=finishing"] img[src*="finishing-renovation-cover.webp"]').length!==1)errors.push('Missing finishing category cover');
if(home('#services .rd-card-media[href*="building-finishing"] img[src*="finishing-renovation-cover.webp"]').length!==1)errors.push('Missing finishing service cover');
if(home('#services .rd-card-media[href*="suspended-ceilings"] img[src*="suspended-ceilings-cover.webp"]').length!==1)errors.push('Missing updated suspended ceilings homepage cover');
const ceilingDetail=load(await readFile(join(output,'services','suspended-ceilings','index.html'),'utf8'));
if(ceilingDetail('.rd-service-hero-photo-v32 img[src*="suspended-ceilings-cover.webp"]').length!==1)errors.push('Missing updated suspended ceilings service hero');
const expectedHomeGroups=[['decor','الديكور الداخلي',6],['wood-glass','الأخشاب والزجاج',4],['finishing','التشطيبات والترميم',5],['outdoor','الأعمال الخارجية',2]];
const expectedHomeOrder=[["mirrors","bedrooms","tv-walls","foam-trim","chipboard-decor","wallpaper"],["wood-partitions","carved-wood","tempered-glass","wardrobes"],["suspended-ceilings","building-finishing","flooring","painting","soundproofing"],["rooftop-annexes","shades-and-screens"]];
const actualHomeGroups=home('#services [data-home-service-group]').toArray();
if(home('#services [data-service-card] .rd-card-badge').length!==17)errors.push('Homepage service category badges incomplete');
if(home('#services .rd-icon-actions').length!==17||home('#services .rd-icon-actions a').length!==34||home('#services .rd-icon-actions a svg').length!==0)errors.push('Homepage service icons incomplete');
if(home('#services .rd-card-description').length!==17||home('.rd-category-copy .rd-card-description').length!==4||home('.rd-gallery-tile .rd-card-description').length!==6)errors.push('Homepage card descriptions incomplete');
if(actualHomeGroups.length!==expectedHomeGroups.length)errors.push('Homepage category count mismatch');
for(const [i,[key,title,count]] of expectedHomeGroups.entries()){
 const section=home(actualHomeGroups[i]);
 const orderedSlugs=section.find('.rd-card-media').map((_,e)=>new URL(home(e).attr('href'),origin+mount+'/').pathname.split('/').filter(Boolean).pop()).get();
 if(JSON.stringify(orderedSlugs)!==JSON.stringify(expectedHomeOrder[i]))errors.push('Homepage category service order mismatch: '+key);
 if(section.attr('data-home-service-group')!==key||section.find('.rd-home-group-title').text().trim()!==title||section.find('[data-service-card]').length!==count||section.find('[data-service-card="'+key+'"]').length!==count)errors.push('Homepage category mismatch: '+key);
}
const serviceCatalog=load(await readFile(join(output,'services','index.html'),'utf8'));
if(serviceCatalog('[data-service-card]').length!==17) errors.push('Full service catalog must contain all seventeen services');
const galleryCatalog=load(await readFile(join(output,'gallery','index.html'),'utf8'));
if(serviceCatalog('.rd-services-intro-v32').length||galleryCatalog('.rd-services-intro-v32').length)errors.push('Duplicate catalog introductions must not return');
if(galleryCatalog('[data-service-card]').length!==17)errors.push('All gallery categories must remain accessible');
const normalizeServiceLink=(raw,base)=>new URL(raw,origin+base).href;
const homepageServiceLinks=home('#services [data-service-card] .rd-card-media').map((_,e)=>normalizeServiceLink(home(e).attr('href'),mount+'/')).get().sort();
const catalogServiceLinks=serviceCatalog('[data-service-card] .rd-card-media').map((_,e)=>normalizeServiceLink(serviceCatalog(e).attr('href'),mount+'/services/')).get().sort();
if(new Set(homepageServiceLinks).size!==17||JSON.stringify(homepageServiceLinks)!==JSON.stringify(catalogServiceLinks))errors.push('Homepage service routes must exactly match catalog');
const index = JSON.parse(await readFile(join(output,'search-index.json'),'utf8'));
if(index.filter(x=>/guide-1\/$/.test(x.path)).length < 16) errors.push('Missing specialist articles');



if(home('.rd-discovery-grid,.rd-home-knowledge').length)errors.push('RC10 redundant homepage content');
for(const slug of ["mirrors","bedrooms","tv-walls","foam-trim","wood-partitions","suspended-ceilings","building-finishing","carved-wood","soundproofing","tempered-glass","flooring","chipboard-decor","rooftop-annexes","shades-and-screens","wallpaper","wardrobes","painting"]){const detail=load(await readFile(join(output,'services',slug,'index.html'),'utf8'));const gallery=load(await readFile(join(output,'gallery',slug,'index.html'),'utf8'));if(detail('.rd-spec-grid article').length!==2||detail('.rd-spec-steps li').length!==3||!detail('meta[name=description]').attr('content'))errors.push('Incomplete service specifications: '+slug);if(!gallery('.rd-design-reference').length||gallery('.rd-design-reference').length!==gallery('[data-gallery-image]').length)errors.push('Missing gallery references: '+slug);}



for(const [slug,prefix,count] of [['carved-wood','laser-wood-',9],['soundproofing','soundproofing-',6]]) {
  const gallery=load(await readFile(join(output,'gallery',slug,'index.html'),'utf8'));
  const detail=load(await readFile(join(output,'services',slug,'index.html'),'utf8'));
  for(let i=1;i<=count;i++){
    const filename=prefix+String(i).padStart(2,'0')+'.jpg';
    if(gallery('#design-'+filename.replace('.jpg','-jpg')).length===0 && !gallery('.rd-design-reference').toArray().some(el=>gallery(el).text().includes(filename)))errors.push('Missing original uploaded image in gallery: '+filename);
    if(!detail('.rd-design-reference').toArray().some(el=>detail(el).text().includes(filename)))errors.push('Missing original uploaded image in service: '+filename);
  }
}
const galleryStyles=load(await readFile(join(output,'gallery','index.html'),'utf8'));

if(!index.some(x=>x.path==='/gallery/'))errors.push('Gallery search entry missing');



const indexedArticles=index.filter(x=>x.kind==='article');if(indexedArticles.length!==64||new Set(indexedArticles.map(x=>x.title)).size!==64)errors.push('Expected 64 uniquely titled articles');
for(const slug of ["knowledge-majlis-focal-wall","knowledge-entrance-reflection","knowledge-dining-wall","knowledge-bedside-layout","knowledge-hallway-depth","knowledge-living-storage","knowledge-quiet-modern","knowledge-classic-scale","knowledge-neoclassic-balance","knowledge-minimal-storage","knowledge-arabic-pattern","knowledge-contemporary-texture","knowledge-wood-edge","knowledge-glass-hardware","knowledge-parquet-direction","knowledge-vinyl-subfloor","knowledge-board-system","knowledge-wallpaper-repeat","knowledge-paint-test-patch","knowledge-ceiling-access","knowledge-trim-corners","knowledge-floor-transitions","knowledge-panel-outlets","knowledge-partition-clearance","knowledge-renovation-inventory","knowledge-occupied-home","knowledge-existing-paint","knowledge-old-floor","knowledge-rental-refresh","knowledge-villa-zones","knowledge-quantity-sheet","knowledge-quote-units","knowledge-change-orders","knowledge-storage-budget","knowledge-sample-cost","knowledge-delivery-scope","knowledge-mirror-cleaning","knowledge-floor-care","knowledge-wallpaper-care","knowledge-wood-care","knowledge-cabinet-inspection","knowledge-paint-touchups","knowledge-shade-orientation","knowledge-screen-sightlines","knowledge-roof-drainage","knowledge-panel-joints","knowledge-outdoor-surface","knowledge-shade-maintenance"]){const html=load(await readFile(join(output,slug,'index.html'),'utf8'));if(!html('.rd-article-guide').length||!html('.rd-article-topics a').length||!index.some(x=>x.path==='/'+slug+'/'&&x.kind==='article'))errors.push('Incomplete knowledge article: '+slug);}
const knowledge=load(await readFile(join(output,'guides','index.html'),'utf8'));if(knowledge('.rd-knowledge-grid>a').length!==8)errors.push('Knowledge topics incomplete');
for(const slug of ['favorites','material-compare']){const html=load(await readFile(join(output,slug,'index.html'),'utf8'));if(!html(slug==='favorites'?'[data-favorites-list]':'[data-compare-tool]').length)errors.push('Missing interactive tool: '+slug);}
const redirects=JSON.parse(await readFile('riyadh-decor/inc/redirects.json','utf8'));
const sitemap=await readFile(join(output,'sitemap.xml'),'utf8');
for(const [from,to] of Object.entries(redirects)){
    const html=load(await readFile(join(output,from.slice(1),'index.html'),'utf8'));
    if(html('meta[name=robots]').attr('content')!=='noindex,follow'||!html('meta[http-equiv=refresh]').length||!html('link[rel=canonical]').attr('href')?.endsWith(to)||index.some(x=>x.path===from)||load(sitemap,{xml:true})('loc').toArray().some(e=>new URL(load(sitemap,{xml:true})(e).text()).pathname.endsWith(from)))errors.push('Invalid merged route: '+from);
}

if(!index.some(x=>x.path==='/services/'))errors.push('Merged service search entry missing');
const audit=JSON.parse(await readFile(join(output,'content-audit.json'),'utf8'));if(audit.articleCount!==64||new Set(audit.editorialPaths).size!==audit.editorialPages)errors.push('Editorial route integrity failure');
const topicCounts=new Map();for(const entry of indexedArticles){const html=load(await readFile(join(output,entry.path.replace(/^\//,''),'index.html'),'utf8'));const topics=html('.rd-article-topics a').toArray();if(topics.length!==1)errors.push('Article topic missing or ambiguous: '+entry.path);for(const el of topics){const name=html(el).text().trim();topicCounts.set(name,(topicCounts.get(name)||0)+1);}}if(topicCounts.size!==8||[...topicCounts.values()].some(n=>n!==8))errors.push('Expected eight topics with eight articles each');
console.log('EDITORIAL_RELEASE '+JSON.stringify({pages:audit.editorialPages,articles:audit.articleCount,topics:Object.fromEntries(topicCounts),technicalRoutes:audit.technicalRoutes}));
const favorites=load(await readFile(join(output,'favorites','index.html'),'utf8'));const contactTarget=favorites('[data-favorites-list]').attr('data-contact');if(!contactTarget||new URL(contactTarget,origin+mount+'/favorites/').pathname!==mount+'/contact/'||new URL(contactTarget,origin+mount+'/favorites/').origin!==origin)errors.push('Favorites quote target escaped static site');
if(favorites('.rd-collection-tools-v33,[data-collection-name],[data-collection-select]').length||!favorites('template[data-favorite-template]').length||favorites('[data-favorites-items].rd-favorites-grid[data-gallery]').length!==1)errors.push('Simplified favorite gallery missing');
if(home('.rd-header-favorite svg').length!==1||home('.rd-header-favorite').attr('aria-label')!=='المفضلة')errors.push('Header favorites icon missing');
if(!home('a[href^="tel:"]').length||home('a[href^="tel:"]').toArray().some(e=>home(e).attr('href')!=='tel:+966505455984')||home('a[href^="https://wa.me/"]').toArray().some(e=>new URL(home(e).attr('href')).pathname!=='/966505455984'))errors.push('Unexpected contact number');
for(const slug of ['mirrors','bedrooms','tv-walls','foam-trim','wood-partitions','suspended-ceilings','building-finishing','carved-wood','soundproofing','tempered-glass','flooring','chipboard-decor','rooftop-annexes','shades-and-screens','wallpaper','wardrobes','painting']){const html=load(await readFile(join(output,'services',slug,'index.html'),'utf8'));if(html('.rd-service-hero-v32 h1').length!==1||html('.rd-service-brief-v32').length!==1||html('#service-request [data-request]').length!==1||!html('#service-request option[selected][data-service-key="'+slug+'"]').length)errors.push('V3.2 service template incomplete: '+slug);if(html('.rd-detail-actions,.rd-project-references,.rd-service-more[open]').length||html('.rd-detail-jump a').length!==3||html('.rd-service-more').length!==1)errors.push('Focused service layout invalid: '+slug);if(html('#service-designs').index()>=html('#service-request').index()||html('#service-request').index()>=html('.rd-service-more').index())errors.push('Service content order invalid: '+slug);}
for(const slug of ['mirrors','bedrooms','tv-walls','foam-trim','wood-partitions','suspended-ceilings','building-finishing','carved-wood','soundproofing','tempered-glass','flooring','chipboard-decor','rooftop-annexes','shades-and-screens','wallpaper','wardrobes','painting']){const html=load(await readFile(join(output,'gallery',slug,'index.html'),'utf8'));if(html('.rd-gallery-hero-v33 h1').length!==1||html('[data-gallery-filter]').length!==4||!html('.rd-photo[data-design-tags]').length||html('.rd-photo .rd-card-description').length!==0)errors.push('V3.3 gallery incomplete: '+slug);}
const editorialAudit=JSON.parse(await readFile(join(output,'content-audit.json'),'utf8'));const titleMap=new Map(),bodyMap=new Map(),editorialWarnings=[];
for(const path of editorialAudit.editorialPaths){const html=load(await readFile(join(output,path.replace(/^\//,''),'index.html'),'utf8'));const title=html('title').text().trim();const h1=html('h1').text().trim();if(!title||!h1)errors.push('Missing editorial title '+path);if(titleMap.has(title))editorialWarnings.push({type:'duplicate-title',paths:[titleMap.get(title),path]});else titleMap.set(title,path);const content=html('.rd-article-body-v34').text().replace(/\s+/g,' ').trim();if(content){if(bodyMap.has(content))errors.push('Duplicate article body: '+path);bodyMap.set(content,path);if(!html('.rd-article-toc-v34 a').length)errors.push('Article index missing: '+path);}}
if(bodyMap.size!==64)errors.push('Expected 64 distinct article bodies');



console.log('V34_EDITORIAL_REVIEW '+JSON.stringify({pages:editorialAudit.editorialPaths.length,distinctArticleBodies:bodyMap.size,duplicateTitleWarnings:editorialWarnings}));
if(home('.rd-mobile-nav-v35 a').length!==5||home('meta[name=viewport]').attr('content')?.includes('viewport-fit=cover')!==true)errors.push('V3.5 mobile navigation missing');
if(serviceCatalog('[data-finder]').length!==1||serviceCatalog('[data-finder-card]').length!==17)errors.push('Unified service finder missing');
for(const [name,$] of [['services',serviceCatalog],['gallery',galleryCatalog]]){
 if($('[data-service-card] .rd-card-badge').length!==17||$('[data-service-card] .rd-icon-actions').length!==17||$('[data-service-card] .rd-card-description').length!==17||$('[data-service-card] .rd-card-body>p,[data-service-card] .rd-card-options-v32,[data-service-card] .rd-card-body>.rd-category').length)errors.push(name+' compact catalog regression');
 if($('[data-service-card] .rd-icon-actions>a').toArray().some(e=>!$(e).attr('aria-label')||$(e).find('svg').length!==0||!$(e).text().trim()))errors.push(name+' text actions regression');
}
if(serviceCatalog('[data-finder-card] .rd-icon-actions>a').length!==34||serviceCatalog('[data-finder-card] .rd-icon-actions>a svg').length!==0||serviceCatalog('[data-finder-card] .rd-card-description').length!==17||serviceCatalog('[data-finder-card] .rd-related').length)errors.push('Finder compact actions regression');
for(const [slug,service] of [["material-wood","wood-partitions"],["material-glass","tempered-glass"],["material-flooring","flooring"],["material-paint","painting"],["material-ceiling","suspended-ceilings"],["material-wallcovering","wallpaper"],["compare-flooring","flooring"],["compare-walls","painting"],["compare-partitions","wood-partitions"],["compare-ceilings","suspended-ceilings"],["compare-wall-panels","carved-wood"],["material-parquet","flooring"],["material-vinyl","flooring"],["material-cement-board","suspended-ceilings"],["material-foam-fiber","foam-trim"],["material-carved-wood","carved-wood"],["material-sandwich-panel","rooftop-annexes"],["compare-mirrors","mirrors"],["compare-paint-sheen","painting"],["compare-shades","shades-and-screens"]]){const html=load(await readFile(join(output,'services',service,'index.html'),'utf8'));const item=html('[data-merged-material="'+slug+'"]');if(item.length!==1||item.find('img').length!==1||item.find('li').length<3)errors.push('Missing consolidated material '+slug);if(slug.startsWith('compare-')&&item.find('.rd-comparison-v34 tbody tr').length!==2)errors.push('Incomplete merged comparison '+slug);if(slug.startsWith('material-')&&item.find('.rd-editorial-facts-v34>div').length!==3)errors.push('Incomplete merged material facts '+slug);}
const planner=load(await readFile(join(output,'contact','index.html'),'utf8'));if(planner('[data-estimate]').length!==1||planner('[data-request]').length!==1)errors.push('Unified quote tools missing');if(planner('[data-project-workspace]').length!==1||planner('[name=services]').length!==17||planner('[data-project-quantity-service] option').length!==17||planner('[data-project-form] fieldset').length!==6)errors.push('V3.6 project workspace incomplete');
for(const slug of ["lighting-planning","wall-preparation","budget-planning","handover-checklist","maintenance-guide","small-space-planning","contractor-selection","quotation-review","measurement-planning","renovation-sequence","contract-scope","sample-approval","site-readiness","aftercare-planning"])if(planner('[data-merged-project-guide="'+slug+'"]').length!==1)errors.push('Missing consolidated project guide '+slug);
const contactV37=load(await readFile(join(output,'contact','index.html'),'utf8'));if(contactV37('[data-quote-step]').length!==2||contactV37('[data-quote-progress]').length!==3||contactV37('[name=request_type] option').length!==2||contactV37('[data-quote-consent]').length!==1)errors.push('V3.7 commercial request form incomplete');
const seo=JSON.parse(await readFile(join(output,'seo-audit.json'),'utf8'));if(seo.pages!==audit.editorialPages||seo.articles!==64||seo.duplicateTitles.length||seo.missingAlt)errors.push('V3.8 SEO completeness failure');
for (const entry of seo.entries) {
    const $ = load(await readFile(join(output, entry.path, 'index.html'), 'utf8'));
    const image = $('meta[property="og:image"]').attr('content');
    const expected = {
        'twitter:card': image ? 'summary_large_image' : 'summary',
        'twitter:title': entry.title,
        'twitter:description': entry.description,
        ...(image ? {'twitter:image': image} : {}),
    };
    if ($('meta[property="og:locale"][content="ar_SA"]').length !== 1) errors.push('Invalid social locale: ' + entry.path);
    for (const [name, value] of Object.entries(expected)) {
        const meta = $('meta[name="' + name + '"]');
        if (meta.length !== 1 || meta.attr('content') !== value) errors.push('Invalid ' + name + ': ' + entry.path);
    }
}
for(const entry of seo.entries){if(!entry.title||!entry.description||!entry.h1||!entry.canonical.startsWith('https://'))errors.push('Missing SEO fields: '+entry.path);if(entry.path!=='/'&&!entry.types.includes('BreadcrumbList'))errors.push('Missing breadcrumb schema: '+entry.path);if(entry.path.startsWith('/services/')&&entry.path!=='/services/'&&!entry.types.includes('Service'))errors.push('Missing service schema: '+entry.path);}
if(seo.duplicateDescriptions.length)errors.push('Duplicate SEO descriptions');
const canonicalSet=new Set();
for(const entry of seo.entries){
    if(canonicalSet.has(entry.canonical))errors.push('Duplicate canonical '+entry.path);
    canonicalSet.add(entry.canonical);
}
if(seo.entries.filter(x=>x.types.includes('Article')).length!==64)errors.push('Article structured data incomplete');
const seoIndex=load(await readFile(join(output,'sitemap-index.xml'),'utf8'),{xml:true});if(seoIndex('sitemap loc').length!==2)errors.push('SEO sitemap index incomplete');
console.log('V38_SEO_AUDIT '+JSON.stringify({pages:seo.pages,articles:seo.articles,duplicateTitles:seo.duplicateTitles.length,duplicateDescriptions:seo.duplicateDescriptions.length,missingAlt:seo.missingAlt}));
const heroPreload=home('link[rel=preload][as=image]');
if(heroPreload.length!==1 || heroPreload.attr('imagesrcset')!==home('.rd-hero-image').attr('srcset') || heroPreload.attr('imagesizes')!==home('.rd-hero-image').attr('sizes'))errors.push('RC12.6 responsive hero preload mismatch');
const heroOriginal=await readFile('riyadh-decor/assets/majlis.webp');
const heroOptimized=await readFile('riyadh-decor/assets/majlis-desktop-opt.webp');
if(heroOptimized.length>=heroOriginal.length)errors.push('Hero optimization did not reduce bytes');
if(!home('.rd-hero-image').attr('srcset')?.includes('majlis-desktop-opt.webp'))errors.push('Optimized hero not connected');
const notFound = load(await readFile(join(output,'404.html'),'utf8'));
if(notFound('html').attr('dir')!=='rtl'||notFound('main h1').length!==1)errors.push('RC12.6 invalid 404 layout');
if(notFound('meta[name=robots]').attr('content')!=='noindex,follow')errors.push('RC12.6 missing 404 noindex');
if(notFound('link[rel=stylesheet]').length!==2)errors.push('RC12.6 missing 404 font or theme stylesheet');
if(notFound('script').length)errors.push('RC12.6 unnecessary 404 script');
const fonts = await readFile(join(output, 'wp-content/themes/riyadh-decor/assets/fonts.css'), 'utf8');
for (const match of fonts.matchAll(/url\(([^)]+)\)/g)) {
    const file = match[1].replace(/['"]/g, '');
    if (/^(https?:|data:)/.test(file)) continue;
    try { if (!(await stat(join(output, 'wp-content/themes/riyadh-decor/assets', file))).isFile()) throw new Error(); checked++; }
    catch { errors.push('Missing font: ' + file); }
}
const originals = 'riyadh-decor/assets';
const exported = join(output, 'wp-content/themes/riyadh-decor/assets');
let preserved = 0;
for (const name of await readdir(originals)) {
    if (!/\.(jpg|jpeg|png|webp|gif|svg)$/i.test(name)) continue;
    const hash = data => createHash('sha256').update(data).digest('hex');
    try {
        if (hash(await readFile(join(originals,name))) !== hash(await readFile(join(exported,name)))) throw Error();
        preserved++;
    } catch { errors.push('Original image changed or missing: ' + name); }
}
console.log('Byte-identical original images: ' + preserved);
await mkdir('qa-report',{recursive:true});
await writeFile('qa-report/image-delivery-audit.json',JSON.stringify(imageAudit,null,2));
await writeFile('qa-report/static-security.json',JSON.stringify(security,null,2));errors.push(...security.unsafe);
errors.push(...imageAudit.highPriorityLazy.map(x=>'Conflicting image priorities '+x));
errors.push(...imageAudit.invalidGalleryDescriptions.map(x=>'Invalid gallery image description '+x));
console.log('RC108_IMAGE_AUDIT '+JSON.stringify({pages:imageAudit.pages,images:imageAudit.images,lazy:imageAudit.lazy,eager:imageAudit.eager,missingDimensions:imageAudit.missingDimensions.length,missingAlt:imageAudit.missingAlt.length}));
if (checked < 200 || errors.length) {
    console.error([...new Set(errors)].slice(0, 35).join('\n'));
    process.exit(1);
}
console.log(`Verified ${checked} links and assets under a GitHub Pages project prefix.`);
