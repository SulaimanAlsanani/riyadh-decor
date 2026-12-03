import { mkdir, rm, writeFile, cp, readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { load } from 'cheerio';

const [localAddress, publicAddress] = process.argv.slice(2);
const origin = new URL(localAddress);
const target = new URL(publicAddress);
const base = target.pathname.replace(/\/+$/, '');
const output = resolve('dist');
const allowedAssets = new Set(['.css', '.js', '.svg', '.gif', '.png', '.webp', '.jpg', '.jpeg', '.woff', '.woff2', '.mp4']);
const assets = new Set();
const createdDirectories = new Set();
const articles = [];
const seoPages=[];
const redirects=JSON.parse(await readFile('riyadh-decor/inc/redirects.json','utf8'));

function absolute(path) {
    return new URL(base + path, target.origin).href;
}

function relative(from, outputPath) {
    const fromParts = from.split('/').filter(Boolean);
    const outputParts = outputPath.split('/').filter(Boolean);
    while (fromParts.length && fromParts[0] === outputParts[0]) {
        fromParts.shift();
        outputParts.shift();
    }
    const path = '../'.repeat(fromParts.length) + outputParts.join('/');
    return (path || '.') + (outputPath.endsWith('/') ? '/' : '');
}

async function read(path) {
    for (let attempt=1; attempt<=3; attempt++) {
        try {
            const response=await fetch(new URL(path,origin),{signal:AbortSignal.timeout(90000)});
            if(!response.ok) {
                if(response.status<500) throw Object.assign(new Error(`HTTP ${response.status}: ${path}`),{permanent:true});
                throw new Error(`HTTP ${response.status}: ${path}`);
            }
            // Consume inside the timed retry, rather than returning a potentially stalled body.
            const body=await response.arrayBuffer();
            return new Response(body,{status:response.status,headers:response.headers});
        } catch(error) {
            console.error(`Export fetch attempt ${attempt}: ${path}: ${error.message}`);
            if(error.permanent||attempt===3) throw new Error(`Export failed: ${path}`,{cause:error});
            await new Promise(resolve=>setTimeout(resolve,attempt*1500));
        }
    }
}

async function save(path, body) {
    const file = resolve(output, path.replace(/^\//, ''));
    if (!file.startsWith(output + '/')) throw new Error(`Invalid output path: ${path}`);
    const directory = dirname(file);
    if (!createdDirectories.has(directory)) {
        await mkdir(directory, { recursive: true });
        createdDirectories.add(directory);
    }
    await writeFile(file, body);
}

function filePath(path) {
    return path.endsWith('/') ? path + 'index.html' : path;
}

function destination(url) {
    if (url.pathname === '/guides/' && url.searchParams.has('guide_page')) {
        const number = Number(url.searchParams.get('guide_page'));
        return number > 1 ? `/guides/page/${number}/` : '/guides/';
    }
    if (url.pathname.startsWith('/wp-includes/') || url.pathname.startsWith('/wp-content/')) {
        if (allowedAssets.has(url.pathname.slice(url.pathname.lastIndexOf('.')).toLowerCase())) {
            assets.add(url.pathname);
            return url.pathname;
        }
        return '';
    }
    return redirects[url.pathname] ?? url.pathname;
}

function rewrite(raw, current, forMetadata = false) {
    if (!raw || /^(#|data:|mailto:|tel:|javascript:)/i.test(raw)) return raw;
    const url = new URL(raw, origin);
    if (url.origin !== origin.origin) return raw;
    const path = destination(url);
    if (!path) return raw;
    const query = url.pathname === '/guides/' && url.searchParams.has('guide_page') ? '' : url.search;
    return (forMetadata ? absolute(path) : relative(current, path)) + query + url.hash;
}

await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });

const sitemap = load(await (await read('/wp-sitemap.xml')).text(), { xml: true });
const maps = sitemap('sitemap > loc').toArray().map((e) => new URL(sitemap(e).text()).pathname);
const routes = new Map([['/', '/']]);
const articlePaths = new Set();
const editorialPaths = new Set(['/']);
for (const map of maps.filter((path) => /wp-sitemap-(posts|taxonomies)-/.test(path))) {
    const submap = load(await (await read(map)).text(), { xml: true });
    for (const location of submap('url > loc').toArray()) {
        const path = new URL(submap(location).text()).pathname;
        routes.set(path, path);
        if (map.includes('posts-post-')) articlePaths.add(path);
        if(map.includes('posts-post-')||map.includes('posts-page-'))editorialPaths.add(path);
    }
}

const guidesPages = Math.ceil(articlePaths.size / 6);
for (let p = 2; p <= guidesPages; p++) routes.set(`/guides/page/${p}/`, `/guides/?guide_page=${p}`);
routes.set('/search/', '/?s=riyadh-decor-internal-placeholder');
for (const required of ['/services/', '/services/mirrors/', '/gallery/', '/contact/']) {
    if (!routes.has(required)) throw new Error(`The WordPress sitemap is missing ${required}`);
}

for(const [from,to] of Object.entries(redirects)){
    if(from===to || redirects[to] || !routes.has(to)) throw new Error('Invalid redirect '+from);
    routes.delete(from); editorialPaths.delete(from); articlePaths.delete(from);
    const anchors={'/service-finder/':'#service-finder','/estimate/':'#estimate','/project-planning/':'#project-planner'};
    const dest=relative(from,to)+(anchors[from]||'');
    await save(filePath(from), `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="robots" content="noindex,follow"><link rel="canonical" href="${absolute(to)}"><meta http-equiv="refresh" content="1;url=${dest}"><script src="${relative(from,'/legacy-redirect.js')}" defer></script><title>انتقال إلى الصفحة المحدثة</title></head><body><main><h1>انتقال إلى الصفحة المحدثة</h1><a href="${dest}">متابعة</a></main></body></html>`);
}
await save('/redirects.json',JSON.stringify(redirects,null,2));
await save('/legacy-redirect.js', `const link=document.querySelector('main a');if(link){const url=new URL(link.href);url.search=location.search;if(location.hash)url.hash=location.hash;location.replace(url.href);}`);
let routeNumber=0;
for (const [path, source] of routes) {
    console.log(`Rendering ${++routeNumber}/${routes.size}: ${path}`);
    const $ = load(await (await read(source)).text());
    if ($('#content h1').length !== 1) throw new Error(`Invalid page: ${source}`);

    $('link[rel="https://api.w.org/"],link[rel="wlwmanifest"],link[rel="EditURI"],link[rel="shortlink"],link[rel="pingback"],link[rel="alternate"][type],link[rel="dns-prefetch"],a[href*="/feed/"],script#wp-emoji-settings,script#wp-emoji-settings + script,script#wp-emoji-loader,style#wp-emoji-styles-inline-css').remove();
    $('link[rel="alternate"][href*="/wp-json/"],script[src*="s.w.org"]').remove();

    if (path === '/contact/' || path === '/gallery/' || path === '/services/' || articlePaths.has(path) || (path.startsWith('/services/') && path !== '/services/') || $('#content .rd-space-content,#content .rd-library-content').length) {
        const title = $('#content h1').first().text().trim();
        const excerpt = $('meta[name="description"]').attr('content') || $('#content p').first().text().trim();
        articles.push({ path, title, excerpt, kind:articlePaths.has(path)?'article':path.startsWith('/services/')?'service':'guide', text: $('#content').text().replace(/\s+/g, ' ').trim() });
    }

    if (path === '/search/') {
        $('#content h1').text('البحث في الموقع');
        $('#content .rd-crumb [aria-current]').text('البحث');
        $('#content .rd-section > p').remove();
        $('#rd-search-field').val('');
        $('#content .rd-section').append('<div id="rd-search-results" aria-live="polite"></div>');
        $('head').append('<meta name="robots" content="noindex,follow">');
        $('title').text('البحث في الموقع | ديكورات الرياض');
    }
    if (path.startsWith('/guides/page/')) {
        $('link[rel="canonical"]').remove();
        $('head').append($('<link rel="canonical">').attr('href', absolute(path)));
    }

    $('[href],[src],[action],[poster],[data-contact]').each((_, element) => {
        for (const attr of ['href','src','action','poster','data-contact']) {
            const value = $(element).attr(attr);
            if (!value) continue;
            const mustBeAbsolute = element.name === 'link' && $(element).attr('rel') === 'canonical';
            $(element).attr(attr, rewrite(value, path, mustBeAbsolute));
        }
    });
    $('form.rd-search').attr('action', relative(path, '/search/'));
    $('[srcset],[imagesrcset]').each((_, element) => {
      for (const attr of ['srcset','imagesrcset']) {
        const value = $(element).attr(attr);
        if (!value || value.startsWith('data:')) continue;
        $(element).attr(attr, value.split(',').map((item) => {
            const [sourceUrl, descriptor] = item.trim().split(/\s+/, 2);
            return [rewrite(sourceUrl, path), descriptor].filter(Boolean).join(' ');
        }).join(', '));
      }
    });
    $('meta[property^="og:"],meta[name="twitter:image"]').each((_, element) => {
        const value = $(element).attr('content');
        if (value?.startsWith(origin.origin)) $(element).attr('content', rewrite(value, path, true));
    });
    $('script[type="application/ld+json"]').each((_, element) => {
        const schema = JSON.parse($(element).text());
        const clean = JSON.stringify(schema, (_key, value) =>
            typeof value === 'string' ? value.replaceAll(origin.origin, target.origin + base) : value);
        $(element).text(clean.replaceAll('<', '\\u003c'));
    });

    if (path === '/search/') {
        $('body').append($('<script defer></script>').attr('src', relative(path, '/site-search.js')));
    }
    if(editorialPaths.has(path)){
        const title=$('title').text().trim(),h1=$('#content h1').text().trim();
        let description=$('meta[name=description]').first().attr('content')?.trim()||$('#content p').first().text().trim()||h1+' — دليل ديكورات الرياض للخدمات والتصاميم.';
        $('meta[name=description],link[rel=canonical]').remove();
        $('head').append($('<meta name="description">').attr('content',description),$('<link rel="canonical">').attr('href',absolute(path)));
        for(const [property,value] of Object.entries({'og:title':title,'og:description':description,'og:url':absolute(path)})){ $('meta[property="'+property+'"]').remove();$('head').append($('<meta>').attr('property',property).attr('content',value)); }
        const socialImage = $('meta[property="og:image"]').first().attr('content');
        const socialMetadata = {
            'twitter:card': socialImage ? 'summary_large_image' : 'summary',
            'twitter:title': title,
            'twitter:description': description,
            ...(socialImage ? {'twitter:image': socialImage} : {}),
        };
        $('meta[property="og:locale"],meta[name^="twitter:"]').remove();
        $('head').append($('<meta property="og:locale" content="ar_SA">'));
        for (const [name, content] of Object.entries(socialMetadata)) {
            $('head').append($('<meta>').attr({ name, content }));
        }
        const images=$('#content img').toArray(),missingAlt=images.filter(e=>$(e).attr('alt')===undefined).length;
        const types=[];for(const e of $('script[type="application/ld+json"]').toArray()){const data=JSON.parse($(e).text());for(const item of data['@graph']||[data])if(item['@type'])types.push(item['@type']);}
        seoPages.push({path,title,description,canonical:absolute(path),h1,images:images.length,missingAlt,decorativeAlt:images.filter(e=>$(e).attr('alt')==='').length,types});
    }
    await save(filePath(path), $.html());
}

const themeAssets = '/wp-content/themes/riyadh-decor/assets/';
const themeFolder = resolve('riyadh-decor/assets');
await cp(themeFolder, resolve(output, '.' + themeAssets), { recursive: true });
for (const path of assets) {
    if (path.startsWith(themeAssets)) continue;
    const response = await read(path);
    await save(path, Buffer.from(await response.arrayBuffer()));
}

const searchScript = await readFile('scripts/search.js');
await save('/site-search.js', searchScript);
await save('/search-index.json', JSON.stringify(articles));
await save('/.nojekyll', '');
await save('/robots.txt', `User-agent: *\nAllow: /\nSitemap: ${absolute('/sitemap-index.xml')}\n`);
function xml(value) { return value.replace(/&/g, '&amp;').replace(/</g, '&lt;'); }
await save('/sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    [...routes.keys()].filter((path) => path !== '/search/' && !path.startsWith('/guides/page/'))
        .map((path) => '<url><loc>' + xml(absolute(path)) + '</loc></url>').join('') + '</urlset>');

const missing = load('<!doctype html><html lang="ar" dir="rtl"><head></head><body></body></html>');
missing('meta[name="description"],meta[property^="og:"],link[rel="canonical"]').remove();
missing('title').text('الصفحة غير موجودة | ديكورات الرياض');
missing('head').append('<meta name="robots" content="noindex,follow">');
missing('head').html(`<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,follow"><title>الصفحة غير موجودة | ديكورات الرياض</title><link rel="stylesheet" href="${absolute('/wp-content/themes/riyadh-decor/assets/fonts.css')}"><link rel="stylesheet" href="${absolute('/wp-content/themes/riyadh-decor/style.css')}">`);
missing('body').html(`<main class="rd-shell rd-section"><h1>الصفحة غير موجودة</h1><p><a href="${absolute('/')}">العودة إلى الرئيسية</a></p></main>`);
await save('/404.html', missing.html());
const sitemapGroups={pages:[...editorialPaths].filter(p=>!articlePaths.has(p)),articles:[...articlePaths]};
for(const [name,paths] of Object.entries(sitemapGroups))await save('/sitemap-'+name+'.xml','<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+paths.map(p=>'<url><loc>'+xml(absolute(p))+'</loc></url>').join('')+'</urlset>');
await save('/sitemap-index.xml','<?xml version="1.0" encoding="UTF-8"?><sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+Object.keys(sitemapGroups).map(name=>'<sitemap><loc>'+xml(absolute('/sitemap-'+name+'.xml'))+'</loc></sitemap>').join('')+'</sitemapindex>');
const duplicate=(field)=>{const map=new Map();for(const p of seoPages){const value=p[field];if(!map.has(value))map.set(value,[]);map.get(value).push(p.path);}return [...map].filter(([,paths])=>paths.length>1).map(([value,paths])=>({value,paths}));};
await save('/seo-audit.json',JSON.stringify({target:target.href,pages:seoPages.length,articles:articlePaths.size,duplicateTitles:duplicate('title'),duplicateDescriptions:duplicate('description'),missingAlt:seoPages.reduce((n,p)=>n+p.missingAlt,0),entries:seoPages},null,2));
await save('/content-audit.json',JSON.stringify({editorialPages:editorialPaths.size,articleCount:articlePaths.size,redirectCount:Object.keys(redirects).length,technicalRoutes:routes.size-editorialPaths.size,exportedRoutes:routes.size,editorialPaths:[...editorialPaths]},null,2));
console.log(`Editorial content audit: ${editorialPaths.size} published page/post routes, ${articlePaths.size} articles (technical routes excluded).`);
console.log(`Exported ${routes.size} routes, ${articles.length} searchable entries and ${assets.size} referenced assets.`);
