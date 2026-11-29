import { readdir, readFile, stat, mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { load } from 'cheerio';

const output = 'dist';
const origin = 'https://test.invalid';
const mount = '/project';
const errors = [];
let checked = 0;
const security={pages:0,activeResources:0,unsafe:[]};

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
    security.pages++;
    for(const el of $('script[src],iframe[src],object[data],embed[src],form[action]').toArray()){const tag=el.name;const raw=$(el).attr(tag==='form'?'action':tag==='object'?'data':'src');if(!raw)continue;security.activeResources++;const dest=new URL(raw,origin+mount+'/');if(['iframe','object','embed'].includes(tag)||dest.origin!==origin||!['http:','https:'].includes(dest.protocol))security.unsafe.push(filename+' active resource '+raw);}
    for(const el of $('[href],[src],[action],[data-contact]').toArray())for(const attr of ['href','src','action','data-contact'])if(/^\s*javascript:/i.test($(el).attr(attr)||''))security.unsafe.push(filename+' javascript URL');
    for(const el of $('a[target="_blank"]').toArray())if(!/\b(noopener|noreferrer)\b/.test($(el).attr('rel')||''))security.unsafe.push(filename+' unsafe external tab');
    const location = mount + '/' + filename.slice(output.length + 1, -'index.html'.length);
    if ($('html').attr('dir') !== 'rtl' || $('h1').length !== 1) errors.push(`Invalid layout: ${filename}`);
    for (const element of $('[href],[src],[poster],[action],[srcset],[data-contact]').toArray()) {
        const urls = ['href', 'src', 'poster', 'action','data-contact'].map((attribute) => $(element).attr(attribute));
        const srcset = $(element).attr('srcset');
        if (srcset) urls.push(...srcset.split(',').map((value) => value.trim().split(/\s+/)[0]));
        for (const value of urls.filter(Boolean)) {
            if (value.startsWith('#')) {
                if (!$('[id]').toArray().some((item) => $(item).attr('id') === value.slice(1))) {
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
                if (!(await stat(local)).isFile()) throw new Error();
                checked++;
            } catch {
                errors.push(`${filename} → ${value}: missing ${local}`);
            }
        }
    }
}
await visit(output);
const home = load(await readFile(join(output, 'index.html'), 'utf8'));
for (const selector of ['.rd-home-intro', '.rd-home-banner img', '#design-gallery', '#request', '.rd-mega']) {
    if (!home(selector).length) errors.push('Homepage missing ' + selector);
}
if(home('.rd-home-v31').length!==1||home('.rd-home-tools-v31,.rd-style-grid-v31,.rd-explore-nav,.rd-knowledge-nav').length)errors.push('RC10 homepage not simplified');
if(home('#services [data-service-card]').length!==6) errors.push('Homepage must contain six featured services');
const serviceCatalog=load(await readFile(join(output,'services','index.html'),'utf8'));
if(serviceCatalog('[data-service-card]').length!==16) errors.push('Full service catalog must contain all sixteen services');
const index = JSON.parse(await readFile(join(output,'search-index.json'),'utf8'));
if(index.filter(x=>/guide-1\/$/.test(x.path)).length < 16) errors.push('Missing specialist articles');
for(const slug of ["spaces","majlis-decor","living-room-decor","bedroom-decor","entrance-decor","outdoor-decor","home-renovation","design-styles","material-library","decor-coordination","project-combinations"]) {try {const html=load(await readFile(join(output,slug,'index.html'),'utf8'));if(!html('.rd-space-content').length)errors.push('Missing space content: '+slug);}catch{errors.push('Missing space page: '+slug);}}
for(const slug of ["property-types","material-wood","material-glass","material-flooring","material-paint","material-ceiling","material-wallcovering","compare-flooring","compare-walls","compare-partitions","style-modern","style-classic","style-neoclassic","villa-decor","apartment-decor","villa-renovation","apartment-renovation"]) {try {const html=load(await readFile(join(output,slug,'index.html'),'utf8'));if(!html('.rd-library-content').length||!html('meta[name=description]').attr('content'))errors.push('Missing library content or metadata: '+slug);}catch{errors.push('Missing library page: '+slug);}}
for(const slug of ["solutions","privacy-solutions","storage-solutions","wall-solutions","compare-ceilings","compare-wall-panels","color-palette","light-and-color","courtyard-planning","outdoor-privacy","contractor-selection","quotation-review","project-guides","lighting-planning","wall-preparation","budget-planning","handover-checklist","maintenance-guide","small-space-planning"]) {const html=load(await readFile(join(output,slug,'index.html'),'utf8'));if(!html('.rd-library-content').length||!html('meta[name=description]').attr('content')||!index.some(x=>x.path==='/'+slug+'/'))errors.push('Missing guide content, SEO or search entry: '+slug);}
if(home('.rd-discovery-grid,.rd-home-knowledge').length)errors.push('RC10 redundant homepage content');
for(const slug of ["mirrors","bedrooms","tv-walls","foam-trim","wood-partitions","suspended-ceilings","building-finishing","carved-wood","tempered-glass","flooring","chipboard-decor","rooftop-annexes","shades-and-screens","wallpaper","wardrobes","painting"]){const detail=load(await readFile(join(output,'services',slug,'index.html'),'utf8'));const gallery=load(await readFile(join(output,'gallery',slug,'index.html'),'utf8'));if(detail('.rd-spec-grid article').length!==2||detail('.rd-spec-steps li').length!==3||!detail('meta[name=description]').attr('content'))errors.push('Incomplete service specifications: '+slug);if(!gallery('.rd-design-reference').length||gallery('.rd-design-reference').length!==gallery('[data-gallery-image]').length)errors.push('Missing gallery references: '+slug);}
for(const slug of ["dining-room-decor","hallway-decor","home-office-decor","staircase-decor","rooftop-decor","palace-decor","rest-house-decor","office-decor","retail-decor","restaurant-decor"]){const html=load(await readFile(join(output,slug,'index.html'),'utf8'));if(html('.rd-space-banner-v25 img').length!==1||html('.rd-space-services article').length<3||!html('meta[name=description]').attr('content')||!index.some(x=>x.path==='/'+slug+'/'))errors.push('Incomplete room or property page: '+slug);}
for(const slug of ["style-contemporary","style-minimalist","style-modern-arabic","material-parquet","material-vinyl","material-cement-board","material-foam-fiber","material-carved-wood","material-sandwich-panel","compare-mirrors","compare-paint-sheen","compare-shades"]){const html=load(await readFile(join(output,slug,'index.html'),'utf8'));if(!html('.rd-library-content').length||!html('meta[name=description]').attr('content')||!index.some(x=>x.path==='/'+slug+'/'))errors.push('Incomplete encyclopedia entry: '+slug);}
const materials=load(await readFile(join(output,'material-library','index.html'),'utf8'));if(materials('#material-guides .rd-space-card').length!==12||materials('#material-comparisons .rd-space-card').length!==8)errors.push('Encyclopedia material or comparison count mismatch');
const styles=load(await readFile(join(output,'design-styles','index.html'),'utf8'));if(styles('.rd-encyclopedia .rd-space-card').length!==6)errors.push('Style encyclopedia incomplete');
for(const slug of ["measurement-planning","renovation-sequence","contract-scope","sample-approval","site-readiness","aftercare-planning","bedroom-solutions","tv-wall-solutions","renovation-solutions"]){const html=load(await readFile(join(output,slug,'index.html'),'utf8'));if(!html('.rd-library-content').length||!html('meta[name=description]').attr('content')||!index.some(x=>x.path==='/'+slug+'/'))errors.push('Incomplete project or solution entry: '+slug);}
const solutionIndex=load(await readFile(join(output,'solutions','index.html'),'utf8'));if(solutionIndex('#solution-catalog .rd-space-card').length!==10)errors.push('Solution catalog count mismatch');
const projectIndex=load(await readFile(join(output,'project-guides','index.html'),'utf8'));if(projectIndex('#project-guide-catalog .rd-space-card').length!==12||projectIndex('#contract-guides .rd-space-card').length!==2)errors.push('Project guide catalog incomplete');
const indexedArticles=index.filter(x=>x.kind==='article');if(indexedArticles.length!==64||new Set(indexedArticles.map(x=>x.title)).size!==64)errors.push('Expected 64 uniquely titled articles');
for(const slug of ["knowledge-majlis-focal-wall","knowledge-entrance-reflection","knowledge-dining-wall","knowledge-bedside-layout","knowledge-hallway-depth","knowledge-living-storage","knowledge-quiet-modern","knowledge-classic-scale","knowledge-neoclassic-balance","knowledge-minimal-storage","knowledge-arabic-pattern","knowledge-contemporary-texture","knowledge-wood-edge","knowledge-glass-hardware","knowledge-parquet-direction","knowledge-vinyl-subfloor","knowledge-board-system","knowledge-wallpaper-repeat","knowledge-paint-test-patch","knowledge-ceiling-access","knowledge-trim-corners","knowledge-floor-transitions","knowledge-panel-outlets","knowledge-partition-clearance","knowledge-renovation-inventory","knowledge-occupied-home","knowledge-existing-paint","knowledge-old-floor","knowledge-rental-refresh","knowledge-villa-zones","knowledge-quantity-sheet","knowledge-quote-units","knowledge-change-orders","knowledge-storage-budget","knowledge-sample-cost","knowledge-delivery-scope","knowledge-mirror-cleaning","knowledge-floor-care","knowledge-wallpaper-care","knowledge-wood-care","knowledge-cabinet-inspection","knowledge-paint-touchups","knowledge-shade-orientation","knowledge-screen-sightlines","knowledge-roof-drainage","knowledge-panel-joints","knowledge-outdoor-surface","knowledge-shade-maintenance"]){const html=load(await readFile(join(output,slug,'index.html'),'utf8'));if(!html('.rd-article-guide').length||!html('.rd-article-topics a').length||!index.some(x=>x.path==='/'+slug+'/'&&x.kind==='article'))errors.push('Incomplete knowledge article: '+slug);}
const knowledge=load(await readFile(join(output,'guides','index.html'),'utf8'));if(knowledge('.rd-knowledge-grid>a').length!==8)errors.push('Knowledge topics incomplete');
for(const slug of ['favorites','material-compare']){const html=load(await readFile(join(output,slug,'index.html'),'utf8'));if(!html(slug==='favorites'?'[data-favorites-list]':'[data-compare-tool]').length)errors.push('Missing interactive tool: '+slug);}
const redirects=JSON.parse(await readFile('riyadh-decor/inc/redirects.json','utf8'));
const sitemap=await readFile(join(output,'sitemap.xml'),'utf8');
for(const [from,to] of Object.entries(redirects)){
    const html=load(await readFile(join(output,from.slice(1),'index.html'),'utf8'));
    if(html('meta[name=robots]').attr('content')!=='noindex,follow'||!html('meta[http-equiv=refresh]').length||!html('link[rel=canonical]').attr('href')?.endsWith(to)||index.some(x=>x.path===from)||sitemap.includes(origin+mount+from))errors.push('Invalid merged route: '+from);
}
const audit=JSON.parse(await readFile(join(output,'content-audit.json'),'utf8'));if(audit.articleCount!==64||new Set(audit.editorialPaths).size!==audit.editorialPages)errors.push('Editorial route integrity failure');
const topicCounts=new Map();for(const entry of indexedArticles){const html=load(await readFile(join(output,entry.path.replace(/^\//,''),'index.html'),'utf8'));const topics=html('.rd-article-topics a').toArray();if(topics.length!==1)errors.push('Article topic missing or ambiguous: '+entry.path);for(const el of topics){const name=html(el).text().trim();topicCounts.set(name,(topicCounts.get(name)||0)+1);}}if(topicCounts.size!==8||[...topicCounts.values()].some(n=>n!==8))errors.push('Expected eight topics with eight articles each');
console.log('EDITORIAL_RELEASE '+JSON.stringify({pages:audit.editorialPages,articles:audit.articleCount,topics:Object.fromEntries(topicCounts),technicalRoutes:audit.technicalRoutes}));
const favorites=load(await readFile(join(output,'favorites','index.html'),'utf8'));const contactTarget=favorites('[data-favorites-list]').attr('data-contact');if(!contactTarget||new URL(contactTarget,origin+mount+'/favorites/').pathname!==mount+'/contact/'||new URL(contactTarget,origin+mount+'/favorites/').origin!==origin)errors.push('Favorites quote target escaped static site');
for(const slug of ['mirrors','bedrooms','tv-walls','foam-trim','wood-partitions','suspended-ceilings','building-finishing','carved-wood','tempered-glass','flooring','chipboard-decor','rooftop-annexes','shades-and-screens','wallpaper','wardrobes','painting']){const html=load(await readFile(join(output,'services',slug,'index.html'),'utf8'));if(html('.rd-service-hero-v32 h1').length!==1||html('.rd-service-brief-v32').length!==1||html('#service-request [data-request]').length!==1||!html('#service-request option[selected][data-service-key="'+slug+'"]').length)errors.push('V3.2 service template incomplete: '+slug);}
for(const slug of ['mirrors','bedrooms','tv-walls','foam-trim','wood-partitions','suspended-ceilings','building-finishing','carved-wood','tempered-glass','flooring','chipboard-decor','rooftop-annexes','shades-and-screens','wallpaper','wardrobes','painting']){const html=load(await readFile(join(output,'gallery',slug,'index.html'),'utf8'));if(html('.rd-gallery-hero-v33 h1').length!==1||html('[data-gallery-filter]').length!==4||!html('.rd-photo[data-design-tags]').length)errors.push('V3.3 gallery incomplete: '+slug);}
const editorialAudit=JSON.parse(await readFile(join(output,'content-audit.json'),'utf8'));const titleMap=new Map(),bodyMap=new Map(),editorialWarnings=[];
for(const path of editorialAudit.editorialPaths){const html=load(await readFile(join(output,path.replace(/^\//,''),'index.html'),'utf8'));const title=html('title').text().trim();const h1=html('h1').text().trim();if(!title||!h1)errors.push('Missing editorial title '+path);if(titleMap.has(title))editorialWarnings.push({type:'duplicate-title',paths:[titleMap.get(title),path]});else titleMap.set(title,path);const content=html('.rd-article-body-v34').text().replace(/\s+/g,' ').trim();if(content){if(bodyMap.has(content))errors.push('Duplicate article body: '+path);bodyMap.set(content,path);if(!html('.rd-article-toc-v34 a').length)errors.push('Article index missing: '+path);}}
if(bodyMap.size!==64)errors.push('Expected 64 distinct article bodies');
for(const slug of ["material-wood","material-glass","material-flooring","material-paint","material-ceiling","material-wallcovering","material-parquet","material-vinyl","material-cement-board","material-foam-fiber","material-carved-wood","material-sandwich-panel"]){const html=load(await readFile(join(output,slug,'index.html'),'utf8'));if(html('.rd-editorial-facts-v34>div').length!==3)errors.push('Material facts missing '+slug);}
for(const slug of ["compare-flooring","compare-walls","compare-partitions","compare-ceilings","compare-wall-panels","compare-mirrors","compare-paint-sheen","compare-shades"]){const html=load(await readFile(join(output,slug,'index.html'),'utf8'));if(html('.rd-comparison-v34 tbody tr').length!==2)errors.push('Comparison table missing '+slug);}
for(const slug of ["style-modern","style-classic","style-neoclassic","style-contemporary","style-minimalist","style-modern-arabic"]){const html=load(await readFile(join(output,slug,'index.html'),'utf8'));if(html('.rd-editorial-facts-v34>div').length!==3)errors.push('Style guide missing '+slug);}
console.log('V34_EDITORIAL_REVIEW '+JSON.stringify({pages:editorialAudit.editorialPaths.length,distinctArticleBodies:bodyMap.size,duplicateTitleWarnings:editorialWarnings}));
if(home('.rd-mobile-nav-v35 a').length!==5||home('meta[name=viewport]').attr('content')?.includes('viewport-fit=cover')!==true)errors.push('V3.5 mobile navigation missing');
const planner=load(await readFile(join(output,'project-planning','index.html'),'utf8'));if(planner('[data-project-workspace]').length!==1||planner('[name=services]').length!==16||planner('[data-project-quantity-service] option').length!==16||planner('[data-project-form] fieldset').length!==6)errors.push('V3.6 project workspace incomplete');
const contactV37=load(await readFile(join(output,'contact','index.html'),'utf8'));if(contactV37('[data-quote-step]').length!==2||contactV37('[data-quote-progress]').length!==3||contactV37('[name=request_type] option').length!==2||contactV37('[data-quote-consent]').length!==1)errors.push('V3.7 commercial request form incomplete');
const seo=JSON.parse(await readFile(join(output,'seo-audit.json'),'utf8'));if(seo.pages!==audit.editorialPages||seo.articles!==64||seo.duplicateTitles.length||seo.missingAlt)errors.push('V3.8 SEO completeness failure');
for(const entry of seo.entries){if(!entry.title||!entry.description||!entry.h1||!entry.canonical.startsWith('https://'))errors.push('Missing SEO fields: '+entry.path);if(entry.path!=='/'&&!entry.types.includes('BreadcrumbList'))errors.push('Missing breadcrumb schema: '+entry.path);if(entry.path.startsWith('/services/')&&entry.path!=='/services/'&&!entry.types.includes('Service'))errors.push('Missing service schema: '+entry.path);}
if(seo.entries.filter(x=>x.types.includes('Article')).length!==64)errors.push('Article structured data incomplete');
const seoIndex=load(await readFile(join(output,'sitemap-index.xml'),'utf8'),{xml:true});if(seoIndex('sitemap loc').length!==2)errors.push('SEO sitemap index incomplete');
console.log('V38_SEO_AUDIT '+JSON.stringify({pages:seo.pages,articles:seo.articles,duplicateTitles:seo.duplicateTitles.length,duplicateDescriptions:seo.duplicateDescriptions.length,missingAlt:seo.missingAlt}));
const heroOriginal=await readFile('riyadh-decor/assets/majlis.webp');
const heroOptimized=await readFile('riyadh-decor/assets/majlis-desktop-opt.webp');
if(heroOptimized.length>=heroOriginal.length)errors.push('Hero optimization did not reduce bytes');
if(!home('.rd-hero-image').attr('srcset')?.includes('majlis-desktop-opt.webp'))errors.push('Optimized hero not connected');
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
await mkdir('qa-report',{recursive:true});await writeFile('qa-report/static-security.json',JSON.stringify(security,null,2));errors.push(...security.unsafe);
if (checked < 200 || errors.length) {
    console.error([...new Set(errors)].slice(0, 35).join('\n'));
    process.exit(1);
}
console.log(`Verified ${checked} links and assets under a GitHub Pages project prefix.`);
