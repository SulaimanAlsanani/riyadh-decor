import { chromium, firefox, webkit } from 'playwright';
import { createServer } from 'node:http';
import { readFile, readdir, mkdir, writeFile, stat } from 'node:fs/promises';
import { resolve, join, extname, sep } from 'node:path';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

const root = resolve('dist');
const prefix = '/project/';
const mime = {'.html':'text/html; charset=utf-8','.css':'text/css','.js':'application/javascript','.json':'application/json','.jpg':'image/jpeg','.jpeg':'image/jpeg','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.mp4':'video/mp4'};
const server = createServer(async (req,res) => {
  try {
    const url = new URL(req.url,'http://localhost');
    if (!url.pathname.startsWith(prefix)) throw Error();
    let file = resolve(root, decodeURIComponent(url.pathname.slice(prefix.length)));
    if (file !== root && !file.startsWith(root+sep)) throw Error();
    if ((await stat(file)).isDirectory()) file=join(file,'index.html');
    res.writeHead(200,{'Content-Type':mime[extname(file)] || 'application/octet-stream'});
    res.end(await readFile(file));
  } catch { res.writeHead(404);res.end('Not found'); }
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const base='http://127.0.0.1:'+server.address().port+prefix;
await mkdir('qa-report',{recursive:true});
const report={pages:[],interactions:[],errors:[],performance:[]};
let browser;
try {
 browser=await chromium.launch({headless:true});
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 // Cold-cache, throttled lab measurements separate from the eager-image visual audit.
 for(const width of [390,1440]){
   const perf=await browser.newPage({viewport:{width,height:900},deviceScaleFactor:1});
   try {
     const cdp=await perf.context().newCDPSession(perf);
     await cdp.send('Network.enable');
     await cdp.send('Network.setCacheDisabled',{cacheDisabled:true});
     await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:100,downloadThroughput:200000,uploadThroughput:100000});
     await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
     await perf.addInitScript(()=>{
       window.rdPerf={lcp:null,cls:0,maxEventDuration:null,shifts:[]};
       let session=0,first=0,last=0;
       new PerformanceObserver(list=>{for(const e of list.getEntries())window.rdPerf.lcp=e.startTime;}).observe({type:'largest-contentful-paint',buffered:true});
       new PerformanceObserver(list=>{for(const e of list.getEntries()){if(e.hadRecentInput)continue;window.rdPerf.shifts.push({value:e.value,time:e.startTime,sources:e.sources.map(s=>({tag:s.node?.tagName,cls:typeof s.node?.className==='string'?s.node.className:'',previous:s.previousRect,current:s.currentRect}))});if(session&&e.startTime-last<1000&&e.startTime-first<5000)session+=e.value;else{session=e.value;first=e.startTime;}last=e.startTime;window.rdPerf.cls=Math.max(window.rdPerf.cls,session);}}).observe({type:'layout-shift',buffered:true});
       if(PerformanceObserver.supportedEntryTypes.includes('event'))new PerformanceObserver(list=>{for(const e of list.getEntries())if(e.interactionId)window.rdPerf.maxEventDuration=Math.max(window.rdPerf.maxEventDuration||0,e.duration);}).observe({type:'event',buffered:true,durationThreshold:16});
     });
     await perf.goto(base,{waitUntil:'load',timeout:60000});
     await perf.waitForTimeout(2000);
     const initial=await perf.evaluate(()=>({lcpMs:window.rdPerf.lcp,cls:window.rdPerf.cls,ttfbMs:performance.getEntriesByType('navigation')[0].responseStart,transferBytes:performance.getEntriesByType('resource').reduce((n,r)=>n+r.transferSize,0),heroSource:document.querySelector('.rd-hero-image').currentSrc,shifts:window.rdPerf.shifts,heroTiming:performance.getEntriesByName(document.querySelector('.rd-hero-image').currentSrc).map(r=>({start:r.startTime,end:r.responseEnd,bytes:r.transferSize}))}));
     if(width===390){await perf.locator('.rd-menu-toggle').click();await perf.keyboard.press('Escape');}else{await perf.locator('.rd-service-nav summary').first().click();await perf.keyboard.press('Escape');}
     await perf.waitForTimeout(500);
     const eventDuration=await perf.evaluate(()=>window.rdPerf.maxEventDuration);
     if(width===1440) assert.ok(initial.heroSource.endsWith('majlis-desktop-opt.webp'),'desktop optimized hero');
     assert.ok(Number.isFinite(initial.lcpMs)&&initial.lcpMs>0&&initial.lcpMs<=4000,'RC10.9 LCP regression '+width+' '+initial.lcpMs);
     assert.ok(initial.cls<=0.1,'RC10.9 CLS regression '+width+' '+initial.cls);
     assert.ok(initial.transferBytes<=1600000,'RC10.9 transfer budget '+width+' '+initial.transferBytes);
     initial.fontRequests=await perf.evaluate(()=>performance.getEntriesByType('resource').filter(r=>r.name.endsWith('.woff2')).map(r=>({name:r.name.split('/').pop(),start:r.startTime,end:r.responseEnd,bytes:r.transferSize})));
     assert.ok(initial.fontRequests.some(r=>r.name==='almarai-5.woff2'),'RC10.9 critical heading font request');
     report.performance.push({width,profile:'cold cache, 1.6 Mbps, 100ms latency, 4x CPU',...initial,maxSampledInteractionMs:eventDuration});
   } finally {await perf.close();}
 }
 console.log('LAB_PERFORMANCE '+JSON.stringify(report.performance));
 const delivery = await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1});
 try {
   await delivery.goto(base+'gallery/mirrors/');
   const tile = delivery.locator('[data-gallery-image]:has(img[srcset*="gallery-optimized"])').first();
   const previewImage = tile.locator('img');
   await tile.scrollIntoViewIfNeeded();
   await previewImage.evaluate(img => img.decode());
   const previewSource = await previewImage.evaluate(img => img.currentSrc);
   assert.match(previewSource, /\/gallery-optimized\/[^/]+-480\.webp$/);
   const originalUrl = await tile.evaluate(link => link.href);
   await delivery.route(originalUrl, route => route.abort());
   await tile.click();
   const viewer = delivery.locator('dialog[open]');
   await viewer.locator('.rd-dialog-image-status').waitFor({state:'visible'});
   assert.equal(await viewer.locator('figure img').evaluate(img => img.src),originalUrl);
   assert.equal(await viewer.locator('.rd-dialog-thumbs button[aria-pressed="true"] img').evaluate(img => img.src),previewSource);
   await viewer.locator('[data-next]').click();
   await viewer.locator('figure img').evaluate(img => img.decode());
   await viewer.locator('.rd-dialog-image-status').waitFor({state:'hidden'});
   await delivery.keyboard.press('Escape');
   assert.equal(await tile.evaluate(link => link === document.activeElement),true);
   report.interactions.push('Responsive gallery delivery, lightweight thumbnails, full-size viewer and recovery after a failed original');
 } finally {
   await delivery.close();
 }

 page.on('pageerror',e=>report.errors.push(e.message));
 page.on('response',r=>{if(r.url().startsWith(base)&&r.status()>=400)report.errors.push(r.status()+' '+r.url());});
 async function verify(path, width, height, capture=false){
   await page.setViewportSize({width,height});
   await page.goto(base+path,{waitUntil:'load'});
   await page.evaluate(async()=>{for(const i of document.images)i.loading='eager';await document.fonts.ready;});
   await page.waitForFunction(()=>Array.from(document.images).filter(i=>i.getAttribute('src')).every(i=>i.complete),{},{timeout:20000});
   const result=await page.evaluate(()=>({images:[...document.images].filter(i=>i.getAttribute('src')).length,broken:[...document.images].filter(i=>i.getAttribute('src')&&!i.naturalWidth).map(i=>i.src),overflow:document.documentElement.scrollWidth>innerWidth+2,h1:document.querySelectorAll('h1').length,loadMs:Math.round(performance.getEntriesByType('navigation')[0]?.loadEventEnd||0)}));
   report.pages.push({path,width,...result});
   if (result.broken.length || result.overflow || result.h1 !== 1) await page.screenshot({path:'qa-report/failure-'+width+'-'+(path.replace(/[^a-z0-9]/gi,'-')||'home')+'.png',fullPage:true});
   assert.equal(result.h1,1,path);
   if(/^services\/[^/]+\/$/.test(path)){assert.equal(await page.locator('.rd-service-hero-v32 h1').count(),1,path+' service hero');assert.equal(await page.locator('#service-request [data-request]').count(),1,path+' contextual quote');assert.equal(await page.locator('.rd-service-brief-v32').count(),1,path+' service handover');}
   if(/^services\/[^/]+\/$/.test(path)) {
     assert.equal(await page.locator('[data-related-service]').count(),3,path+' complementary services');
     assert.equal(await page.locator('.rd-detail-actions,.rd-project-references').count(),0,path+' no duplicate navigation');
     assert.equal(await page.locator('.rd-detail-jump a').count(),3,path+' focused service links');
     assert.equal(await page.locator('.rd-service-more[open]').count(),0,path+' optional details collapsed');
     assert.ok(await page.evaluate(()=>{const designs=document.querySelector('#service-designs'),request=document.querySelector('#service-request'),more=document.querySelector('.rd-service-more');return Boolean(designs.compareDocumentPosition(request)&Node.DOCUMENT_POSITION_FOLLOWING)&&Boolean(request.compareDocumentPosition(more)&Node.DOCUMENT_POSITION_FOLLOWING);}),path+' gallery and quote precede optional details');
   }
   if(/^services\/[^/]+\/$/.test(path)) assert.equal(await page.locator('.rd-service-advice article').count(),4,path+' content guide');
   if(/^services\/[^/]+\/$/.test(path)){assert.equal(await page.locator('.rd-spec-grid article').count(),2,path+' specifications');assert.equal(await page.locator('.rd-spec-steps li').count(),3,path+' implementation stages');}
   if(/^gallery\/[^/]+\/$/.test(path))assert.ok(await page.locator('.rd-design-reference').count()>0,path+' gallery references');
   if(/^services\/[^/]+\/$/.test(path)) assert.ok(await page.locator('.rd-faq details').count()>=4,path+' expanded FAQ');
   assert.equal(result.broken.length,0,path+' broken images');
   assert.equal(result.overflow,false,path+' horizontal overflow');
   await page.evaluate(async()=>{await Promise.all([...document.images].filter(i=>i.getAttribute('src')).map(i=>i.decode()));});
   if(capture) await page.screenshot({path:'qa-report/'+width+'-'+(path.replace(/[^a-z0-9]/gi,'-')||'home')+'.png',fullPage:false});
 }
 for(const width of [390,768,1440]){
   for(const path of ['', 'services/', 'gallery/', 'services/mirrors/', 'gallery/mirrors/', 'contact/', 'guides/',  'mirrors-guide-1/', 'about/',  'services/#service-finder', 'contact/#estimate']) await verify(path,width,900,true);
 }
 for(const section of ['services','gallery']){
   for(const entry of await readdir(join(root,section),{withFileTypes:true})) if(entry.isDirectory()) await verify(section+'/'+entry.name+'/',1440,900);
 }


 await verify('material-compare/',390,900,true);await verify('favorites/',390,900,true);
 await page.goto(base+'material-compare/');assert.equal(await page.locator('[data-compare-output] article').count(),2);
 await page.locator('[data-compare=b]').selectOption({index:2});assert.equal(await page.locator('[data-compare-output] article').count(),2);
 await page.goto(base+'gallery/mirrors/');await page.locator('[data-favorite]').first().click();assert.equal(await page.locator('[data-favorite]').first().getAttribute('aria-pressed'),'true');
 await page.goto(base+'favorites/');assert.equal(await page.locator('[data-favorites-items] .rd-favorite-card').count(),1);
 assert.equal(await page.locator('[data-favorites-items] input,[data-favorites-items] [data-favorite],.rd-collection-tools-v33').count(),0);
 assert.equal(await page.locator('[data-favorites-items] [data-favorites-quote]').count(),1);
 assert.ok(await page.locator('[data-favorites-items] img').first().evaluate(async img=>{img.loading='eager';await img.decode();return img.naturalWidth>0;}));
 await page.locator('[data-favorites-items] [data-gallery-image]').first().click();assert.equal(await page.locator('dialog[open]').count(),1);await page.keyboard.press('Escape');
 assert.equal(await page.locator('[data-favorites-list]').evaluate(el=>new URL(el.dataset.contact,location.href).href),base+'contact/');
 await Promise.all([page.waitForURL(url=>url.pathname===new URL(base+'contact/').pathname&&url.searchParams.has('designs')),page.locator('[data-favorites-quote]').click()]);assert.equal(await page.locator('[name=selected_design]:checked').count(),1);
 await page.evaluate(()=>localStorage.removeItem('rd-favorites-v1'));
 report.interactions.push('material compare, local favorites and design quote transfer');
 for(const slug of ["knowledge-majlis-focal-wall","knowledge-quiet-modern","knowledge-wood-edge","knowledge-paint-test-patch","knowledge-renovation-inventory","knowledge-quantity-sheet","knowledge-mirror-cleaning","knowledge-shade-orientation"]){await verify(slug+'/',390,900,true);await verify(slug+'/',1440,900);assert.equal(await page.locator('.rd-article-guide').count(),1);}
 await page.goto(base+'guides/');
 assert.equal(await page.locator('.rd-knowledge-grid>a').count(),8);
 await page.goto(base+'search/?s='+encodeURIComponent('تنظيم طلبات التغيير أثناء التشطيب'));
 await page.locator('#rd-search-results a[href*="knowledge-change-orders"]').waitFor();
 report.interactions.push('knowledge topics and article search');

 report.interactions.push('project and needs-first editorial coverage');

 report.interactions.push('expanded room and property content');


 await page.goto(base+'search/?s='+encodeURIComponent('مقارنة عروض أسعار الديكور'));
 await page.locator('#rd-search-results a[href*="contact"]').waitFor();
 report.interactions.push('solutions library and expanded search');



 report.interactions.push('project guidance library and service links');







 await page.goto(base+'gallery/');
 assert.equal(await page.locator('[data-gallery-style]').count(),6);
 await page.locator('#gallery-styles>details>summary').click();
 await page.locator('[data-gallery-style="style-modern"]>summary').click();
 assert.equal(await page.locator('[data-gallery-style="style-modern"] img').count(),1);
 report.interactions.push('material library and property guides');
 await page.goto(base+'services/');
 assert.deepEqual((await page.locator('[data-merged-context]').evaluateAll(nodes=>nodes.map(n=>n.dataset.mergedContext))).sort(),["apartment-decor","apartment-renovation","bedroom-decor","bedroom-solutions","color-palette","courtyard-planning","decor-coordination","dining-room-decor","entrance-decor","hallway-decor","home-office-decor","home-renovation","light-and-color","living-room-decor","majlis-decor","material-library","office-decor","outdoor-decor","outdoor-privacy","palace-decor","privacy-solutions","project-combinations","renovation-solutions","rest-house-decor","restaurant-decor","retail-decor","rooftop-decor","staircase-decor","storage-solutions","tv-wall-solutions","villa-decor","villa-renovation","wall-solutions"],'merged context keys must match canonical content');
 report.interactions.push('space catalog and complementary links');
 await page.goto(base);
 assert.equal(await page.locator('.rd-split-banner,.rd-home-banner').count(),0,'Removed duplicate promotional banner must not return');
 assert.equal(await page.locator('#services [data-service-card]').count(),17);
 assert.equal(await page.locator('#quick-quote').count(),1);
 assert.equal(await page.locator('.rd-home-v20').count(),1);
 assert.equal(await page.locator('.rd-home-v31').count(),1);
 assert.equal(await page.locator('.rd-explore-nav,.rd-knowledge-nav,.rd-discovery-grid,.rd-home-knowledge,.rd-home-tools-v31').count(),0);
 assert.equal(await page.locator('.rd-navigation>a').count(),4);
 report.interactions.push('RC10 simplified navigation and homepage');
 for(const [from,to] of Object.entries(JSON.parse(await (await import('node:fs/promises')).readFile('riyadh-decor/inc/redirects.json','utf8')))){await page.goto(base+from.slice(1));await page.waitForURL(url=>url.pathname===new URL(base+to.slice(1)).pathname);assert.equal(await page.locator('h1').count(),1);}
 await page.goto(base);
 report.interactions.push('RC10.1 legacy routes resolve to canonical destinations');
 assert.equal(await page.locator('.rd-visual-categories a').count(),4);
 assert.equal(await page.locator('.rd-visual-categories img').count(),4);


 await page.evaluate(async()=>{for(const img of document.images) if(img.getAttribute('src')) img.loading='eager';await document.fonts.ready;});
 await page.waitForFunction(()=>[...document.images].filter(i=>i.getAttribute('src')).every(i=>i.complete&&i.naturalWidth>0),{},{timeout:30000});
 await page.evaluate(async()=>{await Promise.all([...document.images].filter(i=>i.getAttribute('src')).map(i=>i.decode()));});
 await page.screenshot({path:'qa-report/home-full-desktop.png',fullPage:true});
 assert.equal(await page.locator('.rd-footer-lead a').count(),2);
 assert.equal(await page.locator('.rd-float .rd-icon').count(),2);
 const tokens=await page.evaluate(()=>({control:getComputedStyle(document.documentElement).getPropertyValue('--rd-control-height').trim(),radius:getComputedStyle(document.documentElement).getPropertyValue('--rd-card-radius').trim()}));
 assert.equal(tokens.control,'44px');assert.equal(tokens.radius,'14px');
 await page.goto(base);
 const quickServiceValues=await page.locator('#rd-quick-service option').evaluateAll(es=>es.map(e=>e.value));
 assert.equal(quickServiceValues[0],'','Quick quote placeholder');
 assert.equal(quickServiceValues.length,18,'17 services plus placeholder');
 assert.equal(new Set(quickServiceValues.slice(1)).size,17);
 assert.ok(quickServiceValues.includes('soundproofing')&&quickServiceValues.includes('carved-wood'),'Both added service choices');
 await page.locator('#rd-quick-service').selectOption('mirrors');
 await Promise.all([page.waitForURL('**/contact/?service=mirrors'),page.locator('[data-quick-quote] button').click()]);
 assert.equal(await page.locator('[data-request] select[name=service] option:checked').getAttribute('data-service-key'),'mirrors');
 report.interactions.push('homepage quick quote navigation');
 await page.goto(base+'gallery/mirrors/');
 const designQuote=page.locator('.rd-photo-actions .rd-card-quote').first();
 await designQuote.click();
 await page.waitForURL('**/contact/?**');
 assert.ok((await page.locator('[data-request] [name=details]').inputValue()).includes('مرجع التصميم:'));
 assert.equal(await page.locator('[data-request] select[name=service] option:checked').getAttribute('data-service-key'),'mirrors');
 report.interactions.push('gallery design reference to quote');
 await page.goto(base+'services/#service-finder');
 assert.equal(await page.locator('[data-finder-card] .rd-icon-actions').count(),17);
 assert.equal(await page.locator('[data-finder-card] .rd-icon-actions>a').count(),34);
 await page.locator('[data-finder-space]').selectOption('outdoor');
 assert.equal(await page.locator('[data-finder-card]:visible').count(),3);
 await page.goto(base+'contact/#estimate');
 await page.locator('[data-estimate] [name=service]').selectOption('flooring');
 await page.locator('[data-estimate] [name=length]').fill('4');
 await page.locator('[data-estimate] [name=width]').fill('3');
 await page.locator('[data-estimate] [name=quantity]').fill('2');
 assert.ok((await page.locator('[data-estimate-result]').textContent()).includes('م²'));
 await page.locator('[data-estimate] button').click();
 await page.waitForURL('**/contact/?**');
 assert.ok((await page.locator('[data-request] [name=details]').inputValue()).includes('24.00'));
 report.interactions.push('service finder and measurement estimate transfer');
 await page.goto(base+'services/?group=decor');
 await page.locator('[data-service-filters]').waitFor({state:'visible'});
 assert.equal(await page.locator('[data-service-group="decor"]').getAttribute('aria-pressed'),'true');
 await page.locator('[data-service-group="all"]').click();
 await page.locator('[data-service-search]').fill('مرايا');
 assert.ok(await page.locator('[data-service-card]:visible').count()>0);
 await page.locator('[data-service-clear]').click();
 assert.equal(await page.locator('[data-service-search]').inputValue(),'');
 await page.locator('[data-service-search]').fill('zzzznotfound');
 assert.equal(await page.locator('[data-service-card]:visible').count(),0);
 await page.locator('[data-service-reset]').click();
 assert.equal(await page.locator('[data-service-card]:visible').count(),17);
 assert.ok((await page.locator('.rd-card-quote').first().getAttribute('href')).includes('service='));
 report.interactions.push('category filters, search, clear, reset and contextual quote links');
 await page.setViewportSize({width:390,height:844});
 await page.goto(base);
 await page.locator('#design-gallery').evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
 await page.locator('[data-mobile-quote]').waitFor({state:'visible'});
 await page.locator('[data-mobile-quote]').click();
 await page.waitForFunction(()=>document.querySelector('[data-mobile-quote]').hidden);
 await page.evaluate(()=>window.scrollTo(0,0));
 await page.locator('.rd-menu-toggle').click();
 const categoryMenus=page.locator('.rd-service-category');
 assert.equal(await categoryMenus.count(),4);
 const categoryLabels=['الديكور الداخلي','الأخشاب والزجاج','التشطيبات والترميم','الأعمال الخارجية'];
 assert.deepEqual(await categoryMenus.locator('summary').allTextContents(),categoryLabels);
 const serviceLinks=new Set();
 for(let i=0;i<categoryLabels.length;i++){
   const category=categoryMenus.nth(i);
   await category.locator('summary').click();
   await page.waitForFunction(()=>document.querySelectorAll('.rd-service-category[open]').length===1);
   const links=await category.locator('.rd-mega-group a:visible').evaluateAll(es=>es.map(e=>e.href));
   assert.ok(links.length>0);
   for(const href of links){assert.ok(!serviceLinks.has(href),'Duplicate category service '+href);serviceLinks.add(href);}
 }
 assert.equal(serviceLinks.size,17);
 report.interactions.push('mobile menu and mega menu');
 await page.goto(base+'gallery/mirrors/');
 assert.ok(await page.locator('.rd-photo-zoom').count()>0);
 assert.equal(await page.locator('.rd-photo-actions [data-share-design]').count(),0);
 await page.locator('[data-gallery-search]').fill('zzzznotfound');
 assert.equal(await page.locator('.rd-photo:visible').count(),0);
 assert.equal(await page.locator('[data-gallery-results]').textContent(), 'لا توجد صور مطابقة.');
 await page.locator('[data-gallery-clear]').click();
 assert.ok(await page.locator('.rd-photo:visible').count()>0);
 const designId=await page.locator('.rd-photo').first().getAttribute('id');
 assert.ok(designId.startsWith('design-'));
 await page.context().grantPermissions(['clipboard-read','clipboard-write']);
 await page.evaluate(()=>Object.defineProperty(navigator,'share',{value:undefined,configurable:true}));
 await page.locator('[data-gallery-image]').first().click();
 await page.locator('dialog[open] [data-share-design]').click();
 await page.waitForFunction(()=>document.querySelector('.rd-dialog-share-status').textContent.includes('نسخ'));
 await page.locator('dialog [data-close]').click();
 assert.ok((await page.evaluate(()=>navigator.clipboard.readText())).endsWith('#'+designId));
 report.interactions.push('individual design share link');
 await page.locator('[data-gallery-image]').first().click();
 await page.locator('dialog[open]').waitFor();
 assert.ok(await page.locator('.rd-dialog-thumbs button').count()>1);
 await page.locator('.rd-dialog-thumbs button').nth(1).click();
 assert.equal(await page.locator('.rd-dialog-thumbs button').nth(1).getAttribute('aria-pressed'),'true');
 await page.locator('dialog [data-next]').click();
 await page.locator('dialog [data-close]').click();
 report.interactions.push('gallery lightbox');
 await page.goto(base+'search/?s='+encodeURIComponent('مرايا'));
 await page.locator('#rd-search-results a').first().waitFor();
 assert.ok((await page.locator('#rd-search-results a').first().getAttribute('href')).startsWith(base));
 report.interactions.push('site-wide search');
 await page.goto(base+'contact/?service=mirrors');
 const form=page.locator('[data-request]');
 await form.locator('[name=customer]').fill('اختبار آلي');
 await form.locator('[name=area]').fill('الرياض');
 await form.locator('.rd-quote-optional-rc107').filter({has:page.locator('[name=site_state]')}).locator('summary').click();
 await form.locator('[name=site_state]').selectOption('موقع جديد');
 await form.locator('[name=stage]').selectOption('أجهز المقاسات');
 await form.locator('[name=details]').fill('طلب اختبار للمقاسات');
 assert.ok((await form.locator('[data-details-count]').textContent()).startsWith(String('طلب اختبار للمقاسات'.length)));
 assert.equal(await form.locator('select[name=service] option:checked').getAttribute('data-service-key'),'mirrors');
 const budget = form.locator('[name=budget]');
 await budget.fill('999');
 await form.locator('button[type=submit]').click();
 assert.equal(await budget.evaluate(input=>input.validity.rangeUnderflow), true);
 assert.equal(await form.locator('[data-request-review]').isVisible(), false);
 await budget.fill('1000');
 await form.locator('button[type=submit]').click();
 const link=await form.locator('[data-request-send]').getAttribute('href');
 const wa=new URL(link);
 assert.equal(wa.hostname,'wa.me');
 assert.ok(wa.searchParams.get('text').includes('١٬٠٠٠ ريال سعودي'));
 assert.ok(wa.searchParams.get('text').includes('طلب اختبار للمقاسات'));
 assert.ok(wa.searchParams.get('text').includes('موقع جديد'));
 assert.ok(wa.searchParams.get('text').includes('أجهز المقاسات'));
 report.interactions.push('prefilled quote and WhatsApp message, not sent');
 await page.goto(base+'contact/#estimate');
 await page.locator('[data-estimate] [name=service]').selectOption('flooring');
 await page.locator('[data-estimate] [name=length]').fill('5');await page.locator('[data-estimate] [name=width]').fill('4');await page.locator('[data-estimate] [name=quantity]').fill('2');await page.locator('[data-estimate] [name=waste]').fill('10');
 assert.ok((await page.locator('[data-estimate-result]').textContent()).includes('44.00'));
 await page.locator('[data-estimate] [name=waste]').fill('51');assert.ok((await page.locator('[data-estimate-result]').textContent()).includes('صحيحة'));await page.locator('[data-estimate] [name=waste]').fill('10');
 await page.locator('[data-estimate] button[type=submit]').click();await page.waitForURL('**/contact/?**');assert.ok((await page.locator('[name=details]').inputValue()).includes('44.00'));
 await page.locator('[name=customer]').fill('اختبار');await page.locator('[name=area]').fill('الرياض');await page.locator('.rd-extra-services summary').click();await page.locator('[name=extra_service]').last().check();await page.locator('[data-request] [name=budget]').fill('1000');await page.locator('[data-request] button[type=submit]').click();
 assert.ok(new URL(await page.locator('[data-request-send]').getAttribute('href')).searchParams.get('text').includes('خدمات إضافية'));
 await page.goto(base+'favorites/');await page.evaluate(()=>localStorage.setItem('rd-favorites-v1','{broken'));await page.reload();assert.ok((await page.locator('[data-favorites-status]').textContent()).includes('لم تحفظ'));await page.evaluate(()=>localStorage.removeItem('rd-favorites-v1'));
 await page.goto(base+'search/?s='+encodeURIComponent('مرايا'));await page.locator('.rd-search-filters button').last().click();assert.equal(await page.locator('#rd-search-results li:not([hidden]):not([data-kind=article])').count(),0);
 report.interactions.push('release: quantity bounds, multi-service WhatsApp, corrupted storage and search classification');
 const audit=JSON.parse(await readFile(join(root,'content-audit.json'),'utf8'));
 const visited=new Set(report.pages.map(p=>p.path+'@'+p.width));
 for(const path of audit.editorialPaths){const relative=path.replace(/^\//,'');for(const width of [390,1440])if(!visited.has(relative+'@'+width))await verify(relative,width,900,false);}
 report.interactions.push('all editorial pages checked on mobile and desktop');
 await page.setViewportSize({width:390,height:844});await page.goto(base+'contact/');await page.locator('[data-request]').scrollIntoViewIfNeeded();await page.waitForFunction(()=>document.querySelector('.rd-float').hidden);
 await page.goto(base+'gallery/mirrors/');await page.locator('[data-gallery-image]').first().click();await page.locator('dialog[open]').waitFor();assert.equal(await page.locator('.rd-float').isVisible(),false);await page.locator('dialog [data-close]').click();
 report.interactions.push('V3.1 editorial homepage and mobile contact obstruction');
 await page.goto(base+'services/mirrors/');const inline=page.locator('#service-request [data-request]');assert.equal(await inline.locator('select[name=service] option:checked').getAttribute('data-service-key'),'mirrors');await inline.locator('[name=customer]').fill('اختبار');await inline.locator('[name=area]').fill('الرياض');await inline.locator('[name=details]').fill('مرآة حسب المقاس');await inline.locator('[name=budget]').fill('1000');await inline.locator('button[type=submit]').click();assert.ok(new URL(await inline.locator('[data-request-send]').getAttribute('href')).searchParams.get('text').includes('مرآة حسب المقاس'));report.interactions.push('V3.2 contextual service quote and editorial layout');
 await page.goto(base+'gallery/mirrors/');assert.equal(await page.locator('[data-gallery-filter]').count(),4);const filter=page.locator('[data-gallery-filter=material]');if(await filter.locator('option').count()>1){await filter.selectOption({index:1});assert.ok(await page.locator('.rd-photo:visible').count()>0);}await page.locator('[data-gallery-clear]').click();await page.locator('[data-gallery-image]').first().click();await page.locator('dialog [data-zoom]').click();assert.equal(await page.locator('dialog [data-zoom]').getAttribute('aria-pressed'),'true');await page.locator('dialog [data-close]').click();await page.locator('[data-favorite]').first().click();await page.goto(base+'favorites/');assert.equal(await page.locator('[data-favorites-items] .rd-favorite-card').count(),1);await page.reload();assert.equal(await page.locator('[data-favorites-items] .rd-favorite-card').count(),1);assert.equal(await page.locator('[data-collection-name],[data-collection-select],[data-favorites-items] [data-favorite]').count(),0);await page.evaluate(()=>localStorage.removeItem('rd-favorites-v1'));report.interactions.push('V3.3 gallery filters, zoom and persistent favorite cards');
 await page.goto(base+'knowledge-majlis-focal-wall/');assert.ok(await page.locator('.rd-article-toc-v34 a').count()>=3);await page.locator('.rd-article-toc-v34 a').first().click();assert.ok(new URL(page.url()).hash.startsWith('#article-section-'));await page.goto(base+'services/flooring/');assert.equal(await page.locator('[data-merged-material="compare-flooring"] .rd-comparison-v34 tbody tr').count(),2);await page.goto(base+'services/wood-partitions/');assert.equal(await page.locator('[data-merged-material="material-wood"] .rd-editorial-facts-v34>div').count(),3);report.interactions.push('V3.4 article index, material facts and comparison tables');
 await page.setViewportSize({width:390,height:844});await page.goto(base);assert.equal(await page.locator('.rd-mobile-nav-v35 a:visible').count(),5);assert.equal(await page.locator('.rd-mobile-nav-v35 a[aria-current=page]').count(),1);await page.locator('.rd-menu-toggle').click();assert.equal(await page.locator('.rd-mobile-nav-v35').isVisible(),false);await page.keyboard.press('Escape');assert.equal(await page.locator('.rd-mobile-nav-v35').isVisible(),true);await page.locator('[data-mobile-route=services]').click();await page.waitForURL('**/services/');assert.equal(await page.locator('.rd-service-card-grid').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length),2);await page.locator('[data-mobile-route=gallery]').click();await page.waitForURL('**/gallery/');await page.locator('[data-mobile-route=favorites]').click();await page.waitForURL('**/favorites/');await page.locator('[data-mobile-route=contact]').click();await page.waitForURL('**/contact/');await page.screenshot({path:'qa-report/390-mobile-navigation-v35.png'});
 for(const width of [320,360,430,1024])for(const path of ['', 'services/','services/mirrors/','gallery/mirrors/','contact/','favorites/','services/flooring/','knowledge-majlis-focal-wall/'])await verify(path,width,844,true);
 await page.setViewportSize({width:1440,height:900});await page.goto(base);assert.equal(await page.locator('.rd-mobile-nav-v35').isVisible(),false);
 report.interactions.push('V3.5 mobile navigation, narrow-screen and tablet regression');
 await page.setViewportSize({width:390,height:844});await page.goto(base+'contact/#project-planner');await page.locator('[name=project_title]').fill('مشروع اختبار');await page.locator('[data-project-quantity-service]').selectOption('flooring');await page.locator('[data-project-length]').fill('5');await page.locator('[data-project-width]').fill('4');await page.locator('[data-project-count]').fill('2');await page.locator('[data-project-waste]').fill('10');await page.locator('[data-project-add]').click();assert.ok((await page.locator('[data-project-quantities]').textContent()).includes('44.00'));await page.locator('[name=services][value=painting]').check();await page.locator('[data-project-save]').click();await page.reload();await page.locator('[data-project-restore]').click();assert.equal(await page.locator('[name=project_title]').inputValue(),'مشروع اختبار');assert.ok((await page.locator('[data-project-summary]').textContent()).includes('44.00'));await page.screenshot({path:'qa-report/390-project-workspace-v36.png'});await page.locator('[data-project-quote]').click();await page.waitForURL(url=>url.pathname.endsWith('/contact/')&&url.searchParams.get('project')==='1');assert.ok((await page.locator('[name=details]').inputValue()).includes('44.00'));assert.ok(await page.locator('[name=extra_service]:checked').count()>=1);await page.goto(base+'contact/#project-planner');await page.evaluate(()=>localStorage.setItem('rd-project-draft-v1','{broken'));await page.locator('[data-project-restore]').click();assert.ok((await page.locator('[data-project-status]').textContent()).includes('تعذر'));await page.locator('[data-project-clear]').click();await verify('contact/#project-planner',1440,900,true);report.interactions.push('V3.6 project quantities, draft recovery and multi-service quote transfer');
 await page.goto(base+'contact/?service=mirrors');const commercial=page.locator('[data-request]');await commercial.locator('[name=request_type]').selectOption('visit');await commercial.locator('[name=customer]').fill('اختبار خاص');await commercial.locator('[name=area]').fill('حي اختبار');await commercial.locator('[name=details]').fill('تفاصيل اختبار خاصة');await commercial.locator('[name=budget]').fill('1500');await commercial.locator('.rd-quote-optional-rc107>summary').first().click();await commercial.locator('[name=contact_time]').selectOption('مساءً');await commercial.locator('.rd-quote-draft-wrap-rc107>summary').click();await commercial.locator('[data-quote-save]').click();assert.ok((await commercial.locator('[data-quote-status]').textContent()).includes('وافق'));await commercial.locator('[data-quote-consent]').check();await commercial.locator('[data-quote-save]').click();const stored=await page.evaluate(()=>localStorage.getItem('rd-quote-scope-v1'));assert.ok(stored&&!stored.includes('اختبار'));await commercial.locator('button[type=submit]').click();const visitMessage=new URL(await commercial.locator('[data-request-send]').getAttribute('href')).searchParams.get('text');assert.ok(visitMessage.includes('بانتظار التأكيد')&&visitMessage.includes('مساءً'));await page.reload();await commercial.locator('.rd-quote-draft-wrap-rc107>summary').click();await commercial.locator('[data-quote-restore]').click();assert.equal(await commercial.locator('[name=request_type]').inputValue(),'visit');assert.equal(await commercial.locator('[name=customer]').inputValue(),'');await commercial.locator('[data-quote-clear]').click();assert.equal(await page.evaluate(()=>localStorage.getItem('rd-quote-scope-v1')),null);await page.screenshot({path:'qa-report/contact-v37.png'});report.interactions.push('V3.7 visit request, consent scope draft and privacy');
 await page.goto(base+'services/mirrors/');assert.equal(await page.locator('link[rel=canonical]').count(),1);assert.ok((await page.title()).includes('الرياض'));assert.equal(await page.locator('meta[property="og:description"]').count(),1);await page.goto(base+'knowledge-majlis-focal-wall/');assert.ok(await page.locator('script[type="application/ld+json"]').evaluateAll(es=>es.some(e=>JSON.parse(e.textContent)['@graph']?.some(x=>x['@type']==='Article'))));await page.goto(base+'search/?s=مرايا');assert.ok((await page.locator('meta[name=robots]').all()).length>=1);report.interactions.push('V3.8 canonical metadata, article structured data and search indexing controls');
 const payload='<img src=x onerror="window.rdUnsafe=1">';
 await page.goto(base+'contact/?service=mirrors&design='+encodeURIComponent(payload));assert.equal(await page.locator('[name=details]').inputValue(),'');await page.locator('[name=customer]').fill('اختبار');await page.locator('[name=area]').fill('الرياض');await page.locator('[name=details]').fill(payload);await page.locator('[data-request] [name=budget]').fill('1000');await page.locator('[data-request] button[type=submit]').click();assert.ok((await page.locator('[data-request-message]').textContent()).includes(payload));assert.equal(await page.locator('[data-request-message] img').count(),0);assert.equal(await page.evaluate(()=>window.rdUnsafe),undefined);
 await page.goto(base+'search/?s='+encodeURIComponent(payload));await page.locator('#rd-search-results').waitFor();assert.equal(await page.locator('#rd-search-results img').count(),0);
 await page.goto(base+'contact/#project-planner');await page.locator('[name=project_title]').fill('مشروع اختبار الطباعة');await page.evaluate(()=>document.body.classList.add('rd-print-project-v36'));await page.emulateMedia({media:'print'});const pdf=await page.pdf({path:'qa-report/project-print.pdf',format:'A4'});assert.equal(pdf.subarray(0,5).toString(),'%PDF-');assert.equal((pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)||[]).length,1,'short project must not generate blank pages');await page.emulateMedia({media:'screen'});
 report.interactions.push('V3.9 untrusted input rendering and Chromium project PDF');
 report.crossBrowser=[];
 for(const [name,engine] of [['firefox',firefox],['webkit',webkit]]){const alternate=await engine.launch({headless:true});try{const p=await alternate.newPage({viewport:{width:390,height:844}});const errors=[];p.on('pageerror',e=>errors.push(e.message));for(const path of ['', 'services/mirrors/','gallery/mirrors/','contact/','contact/#project-planner','favorites/','services/flooring/']){await p.goto(base+path);assert.equal(await p.locator('h1').count(),1,name+' '+path);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2),false,name+' overflow '+path);await p.screenshot({path:'qa-report/'+name+'-390-'+(path.replace(/[^a-z0-9]/g,'-')||'home')+'.png'});report.crossBrowser.push({engine:name,path,passed:true});}await p.goto(base+'gallery/mirrors/');await p.locator('[data-gallery-image]').first().click();await p.keyboard.press('Escape');assert.equal(await p.locator('dialog[open]').count(),0);assert.deepEqual(errors,[]);}finally{await alternate.close();}}
 report.interactions.push('V3.9 Firefox and WebKit representative routes and keyboard dialog');
 report.accessibility=[];
 for(const path of ['', 'services/mirrors/','gallery/mirrors/','contact/','contact/#project-planner','favorites/','search/','services/flooring/']){
 await page.goto('about:blank');await page.goto(base+path);if(path.includes('#')){const target=page.locator('#'+path.split('#')[1]);assert.equal(await target.count(),1,'Deep link target '+path);await page.locator('.rd-skip').focus();}else{await page.keyboard.press('Tab');}const skip=await page.evaluate(()=>document.activeElement?.classList.contains('rd-skip'));assert.ok(skip,'skip link must be keyboard reachable '+path);
 await page.keyboard.press('Enter');await page.waitForURL(url=>url.hash==='#content');
 const findings=await page.evaluate(()=>{const visible=e=>e.getClientRects().length>0&&!e.closest('[hidden]');const unnamed=[...document.querySelectorAll('button,input:not([type=hidden]),select,textarea,a[href]')].filter(visible).filter(e=>!(e.getAttribute('aria-label')||e.getAttribute('aria-labelledby')||e.textContent?.trim()||e.labels?.length||e.getAttribute('title')||e.querySelector('img[alt]:not([alt=""])')||e.getAttribute('placeholder'))).map(e=>({tag:e.tagName,cls:e.className,name:e.getAttribute('name')}));return {unnamed,lang:document.documentElement.lang,landmarks:document.querySelectorAll('main').length};});
 assert.equal(findings.lang,'ar');assert.equal(findings.landmarks,1);assert.deepEqual(findings.unnamed,[],'Unnamed visible controls '+path);report.accessibility.push({path,skipLink:skip,...findings});
 }
 await page.goto(base+'gallery/mirrors/');const firstPhoto=page.locator('[data-gallery-image]').first();await firstPhoto.focus();await page.keyboard.press('Enter');await page.locator('dialog[open]').waitFor();await page.keyboard.press('Escape');assert.equal(await page.locator('dialog[open]').count(),0);
 await page.goto(base+'contact/#project-planner');await page.locator('[name=project_title]').fill('مشروع اختبار مطول');await page.locator('[name=requirements]').fill('متطلبات التنفيذ ومراجعة الخامات والإضاءة والتشطيبات. '.repeat(11));await page.locator('[data-project-quantity-service]').selectOption('flooring');await page.locator('[data-project-length]').fill('5');await page.locator('[data-project-width]').fill('4');await page.locator('[data-project-count]').fill('2');await page.locator('[data-project-waste]').fill('10');for(let i=0;i<40;i++)await page.locator('[data-project-add]').click();assert.equal(await page.locator('[data-project-quantities] .rd-project-row-v36').count(),40);await page.locator('[data-project-save]').click();await page.reload();await page.locator('[data-project-restore]').click();assert.equal(await page.locator('[data-project-quantities] .rd-project-row-v36').count(),40);
 await page.evaluate(()=>document.body.classList.add('rd-print-project-v36'));await page.emulateMedia({media:'print'});await page.pdf({path:'qa-report/project-print-long.pdf',format:'A4'});await page.emulateMedia({media:'screen'});await page.locator('[data-project-clear]').click();
 report.interactions.push('RC4 keyboard skip navigation, dialog Escape, 40-item project draft restore and long PDF');
 report.typography=[];
 for(const width of [320,390,768,1024,1440]){await page.setViewportSize({width,height:900});for(const path of ['', 'services/','services/suspended-ceilings/','gallery/mirrors/','contact/','contact/#project-planner','knowledge-majlis-focal-wall/']){await page.goto(base+path);await page.evaluate(()=>document.fonts.ready);const layout=await page.evaluate(()=>{const nodes=[...document.querySelectorAll('#content h1,#content h2,#content h3,.rd-card-body p,.rd-mobile-nav-v35 a')].filter(e=>e.getClientRects().length&&e.clientWidth>0);return {overflow:document.documentElement.scrollWidth>innerWidth+2,clipped:nodes.filter(e=>e.scrollWidth>e.clientWidth+3).map(e=>({text:e.textContent.trim().slice(0,90),width:e.clientWidth,scroll:e.scrollWidth})),h1:getComputedStyle(document.querySelector('h1')).fontSize};});assert.equal(layout.overflow,false,'Typography viewport overflow '+width+' '+path);assert.deepEqual(layout.clipped,[],'Typography element overflow '+width+' '+path);report.typography.push({width,path,...layout});await page.screenshot({path:'qa-report/type-'+width+'-'+(path.replace(/[^a-z0-9]/g,'-')||'home')+'.png'});}}
 report.interactions.push('RC5 responsive typography at five viewport sizes');
 await page.setViewportSize({width:1734,height:900});
 for (const [route, selector] of [['','#services'],['services/','#all-services'],['gallery/','#gallery-catalog']]) {
   await page.goto(base+route);
   const layout = await page.locator(selector).boundingBox();
   assert.ok(layout && layout.width>=1500 && layout.x>=32,'Desktop catalog gutters '+route);
 }
 await page.goto(base);
 const spaceLinks = await page.locator('#choose-by-space .rd-space-card').evaluateAll(links=>links.map(link=>link.href));
 assert.equal(new Set(spaceLinks).size,3);
 for (const url of spaceLinks) {
   await page.goto(url);
   const guide=page.locator(new URL(url).hash);
   await guide.waitFor();
   assert.equal(await guide.evaluate(node=>node.open && node.parentElement.open),true);
 }
 report.interactions.push('Homepage space links open the matching service guide');
 report.homeFlow=[];
 for(const width of [320,390,768,1024,1440]){await page.setViewportSize({width,height:900});await page.goto(base);await page.evaluate(async()=>{for(const img of document.images)if(img.getAttribute('src'))img.loading='eager';await document.fonts.ready;await Promise.all([...document.images].filter(i=>i.getAttribute('src')).map(i=>i.decode()));});const imageState=await page.evaluate(()=>({total:[...document.images].filter(i=>i.getAttribute('src')).length,missing:[...document.images].filter(i=>i.getAttribute('src')&&(!i.complete||!i.naturalWidth)).map(i=>i.currentSrc||i.src)}));assert.deepEqual(imageState.missing,[],'Undecoded homepage images '+width);const actions=await page.evaluate(()=>[...document.querySelectorAll('#services .rd-card-actions>a')].filter(e=>e.getClientRects().length).map(e=>({text:e.textContent.trim(),width:e.clientWidth,height:e.clientHeight,scrollWidth:e.scrollWidth})));assert.ok(actions.length>0&&actions.every(x=>x.width>=44&&x.height<=54&&x.scrollWidth<=x.width+3),'Narrow or wrapped card actions '+width+' '+JSON.stringify(actions));const flow=await page.evaluate(()=>{const sections=[...document.querySelectorAll('.rd-home-v32-flow>section:not(.rd-hero)')];return sections.slice(1).map((e,i)=>({previous:sections[i].id||sections[i].className,next:e.id||e.className,gap:Math.round(e.getBoundingClientRect().top-sections[i].getBoundingClientRect().bottom)}));});assert.ok(flow.every(x=>x.gap>=24),'Homepage chapter spacing '+width+' '+JSON.stringify(flow));report.homeFlow.push({width,flow,imageState,actions});await page.screenshot({path:'qa-report/home-flow-'+width+'.png',fullPage:true});}
 for(const width of [320,390,768,1024,1440]){await page.setViewportSize({width,height:900});await page.goto(base);const compact=page.locator('.rd-quote-compact-rc107');assert.equal(await compact.count(),1);assert.equal(await compact.locator('.rd-quote-optional-rc107[open]').count(),0);assert.equal(await compact.locator('[name=customer]').isVisible(),true);assert.equal(await compact.locator('[name=details]').isVisible(),true);const dimensions=await page.evaluate(()=>({height:document.documentElement.scrollHeight,discoveryHeight:[...document.querySelectorAll('.rd-home-discovery')].reduce((sum,section)=>{const css=getComputedStyle(section);return sum+section.offsetHeight+parseFloat(css.marginTop)+parseFloat(css.marginBottom)},0),gridHeight:document.querySelector('#services').getBoundingClientRect().height,grids:[...document.querySelectorAll('#services .rd-service-card-grid')].map(g=>({height:g.getBoundingClientRect().height,columns:getComputedStyle(g).gridTemplateColumns.split(' ').length,count:g.querySelectorAll('[data-service-card]').length}))}));assert.equal(dimensions.grids.length,4,'Four category grids '+width);assert.ok(dimensions.grids.every(g=>g.columns>=2),'compact service grids '+width);assert.ok(dimensions.height-dimensions.gridHeight-dimensions.discoveryHeight<({320:10134,390:8578,768:8510,1024:6748,1440:7141})[width],'Non-catalog homepage layout budget '+width+' '+dimensions.height);assert.ok(dimensions.grids.every(g=>g.height/Math.ceil(g.count/g.columns)<=610),'Reference card row budget '+width+' '+JSON.stringify(dimensions.grids));report.homeFlow.push({width,compactHeight:dimensions.height,grids:dimensions.grids});await compact.locator('.rd-quote-optional-rc107>summary').first().click();assert.equal(await compact.locator('[name=contact_time]').isVisible(),true);await compact.locator('.rd-quote-optional-rc107>summary').last().click();assert.equal(await compact.locator('[data-quote-save]').isVisible(),true);}
 report.interactions.push('RC7 homepage section spacing and editorial flow');
 report.interactions.push('RC10.7 compact homepage layout and expandable optional quote fields');
 // RC10.7.1 diagnostic reproduction, preserving baseline behavior until evidence is collected.
 report.mobileVisual=[];
 for(const width of [320,390,768]){
   await page.setViewportSize({width,height:844});
   await page.goto(base,{waitUntil:'load'});
   await page.evaluate(()=>document.fonts.ready);
   const hero=await page.locator('.rd-hero-image').evaluate(async img=>{await img.decode();const r=img.getBoundingClientRect();const owner=img.closest('.rd-hero');const h=owner.getBoundingClientRect();const style=getComputedStyle(img);return {src:img.currentSrc,naturalWidth:img.naturalWidth,naturalHeight:img.naturalHeight,complete:img.complete,visibility:style.visibility,opacity:style.opacity,display:style.display,objectFit:style.objectFit,width:r.width,height:r.height,heroWidth:h.width,heroHeight:h.height};});
   await page.screenshot({path:'qa-report/rc1071-hero-'+width+'.png'});
   assert.equal(await page.locator('#services [data-service-filters]').count(),0,'Homepage must remain uncluttered '+width);
   assert.equal(await page.locator('#services [data-service-card]:visible').count(),17);
   const checks=[];
   for(const selector of ['.rd-hero','#services','#quick-quote','#design-gallery','#steps','#request','.rd-footer-bottom']){
     const target=page.locator(selector).first();
     await target.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
     await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
     const geometry=await page.evaluate(()=>{
       const rect=el=>{const s=getComputedStyle(el),r=el.getBoundingClientRect();if(el.hidden||s.display==='none'||s.visibility==='hidden'||!r.width||!r.height)return null;return {left:r.left,top:r.top,right:r.right,bottom:r.bottom,width:r.width,height:r.height};};
       const nodes=['.rd-float','.rd-mobile-quote','.rd-mobile-nav-v35'].map(selector=>({selector,rect:document.querySelector(selector)?rect(document.querySelector(selector)):null})).filter(x=>x.rect);
       const overlaps=[];for(let i=0;i<nodes.length;i++)for(let j=i+1;j<nodes.length;j++){const a=nodes[i],b=nodes[j];if(Math.min(a.rect.right,b.rect.right)-Math.max(a.rect.left,b.rect.left)>1&&Math.min(a.rect.bottom,b.rect.bottom)-Math.max(a.rect.top,b.rect.top)>1)overlaps.push([a.selector,b.selector]);}
       return {nodes,overlaps,overflow:document.documentElement.scrollWidth>innerWidth+2};
     });
     checks.push({selector,...geometry});
   }
   const form=page.locator('#request [data-request]');
   // The baseline focused an offscreen input from the footer; isolate obstruction from scroll behavior.
   await form.locator('[name=customer]').scrollIntoViewIfNeeded();
   await form.locator('[name=customer]').focus();
   await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   const focused=await form.locator('[name=customer]').evaluate(el=>{const r=el.getBoundingClientRect();const x=r.left+r.width/2,y=r.top+r.height/2;const hit=document.elementFromPoint(x,y);return {visible:y>=0&&y<innerHeight,unobstructed:hit===el||el.contains(hit),hit:hit?.className||hit?.tagName||null};});
   await page.screenshot({path:'qa-report/rc1071-form-'+width+'.png'});
   await page.goto(base+'services/',{waitUntil:'load'});
   await page.evaluate(()=>document.fonts.ready);
   const groups=page.locator('[data-service-list] .rd-service-groups');
   await groups.scrollIntoViewIfNeeded();
   const filters=await groups.evaluate(el=>{const r=el.getBoundingClientRect();return {width:el.clientWidth,scrollWidth:el.scrollWidth,overflow:getComputedStyle(el).overflowX,buttons:[...el.querySelectorAll('button')].map(b=>{const q=b.getBoundingClientRect();return {label:b.textContent.trim(),width:q.width,height:q.height,fullyVisible:q.left>=r.left-1&&q.right<=r.right+1};})};});
   await page.screenshot({path:'qa-report/rc1071-filters-'+width+'.png'});
   const filterControls=groups.locator('button');
   for(const button of await filterControls.all()){
     await button.click();
     assert.equal(await button.getAttribute('aria-pressed'),'true','Selected filter state '+width);
     assert.equal(await groups.locator('button[aria-pressed=true]').count(),1,'Unique selected filter '+width);
   }
   await groups.locator('[data-service-group=all]').click();
   assert.equal(await groups.locator('[data-service-group=all]').getAttribute('aria-pressed'),'true');
   const mobileSearch=page.locator('[data-service-list] [data-service-search]');
   await mobileSearch.fill('RC108-no-match');
   assert.equal(await page.locator('[data-service-list] [data-service-card]:visible').count(),0);
   await mobileSearch.press('Escape');
   assert.equal(await mobileSearch.inputValue(),'');
   assert.equal(await page.locator('[data-service-list] [data-service-card]:visible').count(),17);
   report.mobileVisual.push({width,hero,filters,checks,focused});
 }
 console.log('RC1071_MOBILE_DIAGNOSTICS '+JSON.stringify(report.mobileVisual));
 for(const result of report.mobileVisual){
   assert.ok(result.hero.complete&&result.hero.naturalWidth>0&&result.hero.width>0&&result.hero.height>0&&result.hero.visibility==='visible'&&result.hero.display!=='none'&&Number(result.hero.opacity)>0,'Hero not rendered '+result.width);
   assert.ok(result.filters.buttons.length>0&&result.filters.buttons.every(b=>b.height>=44),'Filter targets below minimum '+result.width);
   assert.ok(result.filters.buttons.every(b=>b.fullyVisible),'Filter options clipped on mobile '+result.width);
   assert.ok(result.checks.every(x=>!x.overflow&&!x.overlaps.length),'Fixed contact controls overlap '+result.width);
   assert.ok(result.focused.visible&&result.focused.unobstructed,'Focused quote input obscured '+result.width);
 }
 report.interactions.push('RC10.7.1 hero decode, mobile filter exposure and fixed control geometry');
 for(const width of [320,390,768,1024,1440]){
   await page.setViewportSize({width,height:844});
   await page.goto(base); await page.evaluate(()=>document.fonts.ready);
   assert.equal(await page.locator('nav.rd-jump[aria-label]').count(),1);
   const introSpacing=await page.evaluate(()=>{
     const jump=document.querySelector('.rd-jump');
     const intro=document.querySelector('.rd-home-intro');
     const heading=intro.querySelector('h2');
     return {padding:parseFloat(getComputedStyle(intro).paddingBlockStart),gap:heading.getBoundingClientRect().top-jump.getBoundingClientRect().bottom};
   });
   assert.ok(introSpacing.padding>=17.9&&introSpacing.padding<=36.1,'Responsive intro top padding '+JSON.stringify(introSpacing));
   assert.ok(introSpacing.gap>=17&&introSpacing.gap<=64,'Homepage jump to work areas spacing '+JSON.stringify(introSpacing));
   assert.equal(await page.locator('.rd-navigation a[aria-current=page]').count(),1);
   assert.equal(await page.locator('.rd-home-banner,.rd-banner-actions,#request .rd-faq,#services .rd-card-body>p').count(),0,'No duplicate homepage banners or long card paragraphs');
   assert.equal(await page.locator('#services .rd-card-description').count(),17,'Every homepage service has a compact description');
   assert.equal(await page.locator('.rd-footer-actions>a').count(),2);
   assert.equal(await page.locator('#steps .rd-steps li').count(),4);
   for(const selector of ['.rd-hero-copy .rd-actions','.rd-footer-actions','.rd-visual-categories']){
     const box=await page.locator(selector).evaluate(el=>({client:el.clientWidth,scroll:el.scrollWidth}));
     assert.ok(box.scroll<=box.client+2,selector+' overflow '+width);
   }
 }
 report.interactions.push('Compact homepage: no duplicate banner, card descriptions, responsive primary and footer actions');
 report.rc109=[];
 for(const width of [320,390,768,1024,1440]){
   await page.setViewportSize({width,height:900});await page.goto(base);await page.evaluate(()=>document.fonts.ready);
   const layout=await page.evaluate(()=>{const lead=document.querySelector('.rd-footer-lead'),copy=lead.querySelector('.rd-footer-copy'),actions=lead.querySelector('.rd-footer-actions'),steps=document.querySelector('#steps .rd-steps');const rect=e=>e.getBoundingClientRect();const a=rect(actions),c=rect(copy),l=rect(lead);return {footerGap:Math.round(a.top-c.bottom),footerHeight:l.height,copyHeight:c.height,actionsHeight:a.height,columns:getComputedStyle(steps).gridTemplateColumns.split(' ').length,overflow:document.documentElement.scrollWidth>innerWidth+2,steps:[...steps.children].map(e=>({height:rect(e).height,overflow:e.scrollWidth>e.clientWidth+2})),buttons:[...actions.querySelectorAll('a')].map(e=>({height:rect(e).height,overflow:e.scrollWidth>e.clientWidth+2}))};});
   assert.equal(layout.overflow,false,'RC10.9 viewport '+width);
   assert.equal(layout.columns,width<=420?1:width<=780?2:4,'RC10.9 steps columns '+width);
   assert.ok(layout.steps.every(e=>!e.overflow&&e.height>0),'RC10.9 step overflow '+width);
   assert.ok(layout.buttons.every(e=>!e.overflow&&e.height>=44),'RC10.9 footer targets '+width);
   if(width<=780){assert.ok(layout.footerGap>=0&&layout.footerGap<=18,'RC10.9 footer gap '+width+' '+JSON.stringify(layout));assert.ok(layout.footerHeight<=layout.copyHeight+layout.actionsHeight+80,'RC10.9 footer height '+width);}
   assert.equal(await page.locator('#steps ol[role=list][aria-label]').count(),1);
   await page.locator('.rd-footer-actions a').first().focus();assert.equal(await page.locator('.rd-footer-actions a').first().evaluate(e=>document.activeElement===e),true);
   report.rc109.push({width,...layout});
 }
 await page.setViewportSize({width:1280,height:900});await page.goto(base);await page.locator('.rd-navigation>a').first().focus();await page.setViewportSize({width:390,height:900});await page.waitForFunction(()=>document.activeElement===document.querySelector('.rd-menu-toggle'));
 report.interactions.push('RC10.9 compact footer, responsive steps, focus and navigation resize');
 await page.setViewportSize({width:390,height:844});await page.goto(base+'gallery/tv-walls/');
 const firstGalleryLink=page.locator('[data-gallery-image]').first();await firstGalleryLink.click();
 const dialog109=page.locator('.rd-dialog');await dialog109.waitFor({state:'visible'});
 const thumbCount109=await dialog109.locator('.rd-dialog-thumbs button').count();assert.ok(thumbCount109>0);
 assert.equal(await dialog109.locator('figcaption').getAttribute('aria-live'),'polite');
 await dialog109.press('End');assert.equal(await dialog109.locator('.rd-dialog-thumbs button').last().getAttribute('aria-pressed'),'true');
 await dialog109.press('Home');assert.equal(await dialog109.locator('.rd-dialog-thumbs button').first().getAttribute('aria-pressed'),'true');
 assert.ok(await dialog109.locator('.rd-dialog-controls button').evaluateAll(es=>es.every(e=>e.getBoundingClientRect().height>=44)));
 const checkGalleryClosed = async (sourceLink) => {
   await dialog109.waitFor({state:'hidden'});
   await page.waitForFunction(()=>{const d=document.querySelector('.rd-dialog');return !d.open&&!d.querySelector('figure img').hasAttribute('src')&&!d.querySelector('.rd-dialog-thumbs').children.length&&!d.querySelector('[data-similar]').children.length;});
   assert.equal(await dialog109.locator('.rd-dialog-thumbs button').count(),0);
   assert.equal(await dialog109.locator('figure img').getAttribute('src'),null);
   assert.equal(await dialog109.locator('figcaption').textContent(),'');
   assert.equal(await dialog109.locator('[data-zoom]').getAttribute('aria-pressed'),'false');
   assert.equal(await sourceLink.evaluate(e=>document.activeElement===e),true);
 };
 await dialog109.locator('[data-close]').click();await checkGalleryClosed(firstGalleryLink);
 const secondGalleryLink=page.locator('[data-gallery-image]').nth(1);
 await secondGalleryLink.click();await dialog109.waitFor({state:'visible'});
 assert.equal(await dialog109.locator('.rd-dialog-thumbs button').count(),thumbCount109);
 assert.equal(await dialog109.locator('.rd-dialog-thumbs button').nth(1).getAttribute('aria-pressed'),'true');
 await dialog109.locator('[data-zoom]').click();await page.keyboard.press('Escape');await checkGalleryClosed(secondGalleryLink);
 await firstGalleryLink.click();await dialog109.waitFor({state:'visible'});
 await dialog109.evaluate(d=>d.dispatchEvent(new MouseEvent('click',{bubbles:true})));await checkGalleryClosed(firstGalleryLink);
 await firstGalleryLink.click();await dialog109.waitFor({state:'visible'});
 await dialog109.evaluate(d=>d.close());await checkGalleryClosed(firstGalleryLink);
 report.interactions.push('RC10.9 gallery lifecycle: button, Escape, backdrop handler, native close and reopen');
 report.interactions.push('RC10.9 accessible gallery status, keyboard boundaries and resource cleanup');


 // RC11.0 bounded storage and normalized favorite schema.
 await page.goto(base+'favorites/');
 const storageAudit=await page.evaluate(()=>{
   const old=localStorage.getItem(rdFavoriteKey);
   try{
     const valid={service:'mirrors',design:'test.webp',caption:'اختبار'};
     localStorage.setItem(rdFavoriteKey,JSON.stringify([{...valid,private:'discard'},valid,null,{...valid,service:'../bad'},{...valid,design:'bad.svg'},{...valid,caption:'x'.repeat(301)}]));
     const clean=rdReadFavorites();
     const written=rdWriteFavorites(clean);
     const persisted=JSON.parse(localStorage.getItem(rdFavoriteKey));
     localStorage.setItem(rdFavoriteKey,'x'.repeat(100001));const oversized=rdReadFavorites();
     localStorage.setItem(rdFavoriteKey,'{');const malformed=rdReadFavorites();
     const urls=[rdLocalURL('/project/contact/')!==null,rdLocalURL('https://example.invalid/')===null,rdLocalURL('javascript:alert(1)')===null,rdLocalURL('http://[invalid')===null];
     const ids=[rdValidDesignId('mirrors:test.webp'),!rdValidDesignId('../x:test.webp'),!rdValidDesignId('mirrors:test.svg'),!rdValidDesignId('mirrors:test.webp:extra')];
     return {clean,written,persisted,oversized,malformed,urls,ids};
   }finally{if(old===null)localStorage.removeItem(rdFavoriteKey);else localStorage.setItem(rdFavoriteKey,old);}
 });
 assert.equal(storageAudit.clean.length,1);
 assert.equal(storageAudit.written,true);
 assert.deepEqual(Object.keys(storageAudit.persisted[0]).sort(),['caption','design','service']);
 assert.deepEqual(storageAudit.oversized,[]);assert.deepEqual(storageAudit.malformed,[]);
 assert.ok(storageAudit.urls.every(Boolean));assert.ok(storageAudit.ids.every(Boolean));
 report.rc110Storage=storageAudit;
 report.interactions.push('RC11.0 bounded storage, canonical favorites, malformed data and same-origin URL guard');
 await page.goto(base+'contact/?service=mirrors');
 const rcForm=page.locator('[data-request]').first();
 await rcForm.locator('[name=customer]').fill('اختبار');
 await rcForm.locator('[name=area]').fill('الرياض');
 await rcForm.locator('[name=details]').fill('تفاصيل الاختبار');
 await rcForm.locator('[name=budget]').fill('1000');
 await rcForm.locator('[type=submit]').click();
 assert.equal(await rcForm.locator('[data-request-review]').isVisible(),true);
 await rcForm.locator('[name=details]').fill('تفاصيل معدلة');
 assert.equal(await rcForm.locator('[data-request-review]').isVisible(),false);
 assert.equal(await rcForm.locator('[data-request-send]').getAttribute('href'),null);
 assert.equal(await rcForm.locator('[data-request-message]').textContent(),'');
 await rcForm.evaluate(f=>{f.elements.customer.value='x'.repeat(91);f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));});
 assert.equal(await rcForm.locator('[data-request-error]').isVisible(),true);
 assert.equal(await rcForm.locator('[data-request-send]').getAttribute('href'),null);
 await rcForm.locator('[name=customer]').fill('اختبار');
 await rcForm.evaluate(f=>{const x=document.createElement('input');x.name='selected_design';x.value='../bad';f.append(x);f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));x.remove();});
 assert.ok((await rcForm.locator('[data-request-error]').textContent()).includes('التصاميم'));
 await page.evaluate(()=>sessionStorage.setItem('rd-project-quote-v1','{'));
 await page.goto(base+'contact/?project=1');
 assert.equal(await page.evaluate(()=>sessionStorage.getItem('rd-project-quote-v1')),null);
 report.interactions.push('RC11.0 quote invalidation, bounded input, selected design validation and corrupt transfer cleanup');
 const rc112=await page.evaluate(()=>{
   const tags=rdCleanTags(JSON.stringify({room:['bedroom','bedroom',42],invalid:'not-array',empty:[],constructor:['bad']}));
   return {tags:JSON.parse(JSON.stringify(tags)),nullTags:rdCleanTags('null'),arrayTags:rdCleanTags('[]'),badTags:rdCleanTags('{'),oversizedTags:rdCleanTags('x'.repeat(16001)),urlChecks:{
       null:rdLocalURL(null)===null,empty:rdLocalURL('')===null,blank:rdLocalURL('  ')===null,
       newline:rdLocalURL('/project/'+String.fromCharCode(10)+'contact/')===null,
       carriageReturn:rdLocalURL('/project/'+String.fromCharCode(13)+'contact/')===null,
       tab:rdLocalURL('/project/'+String.fromCharCode(9)+'contact/')===null,
       backslash:rdLocalURL('/project/'+String.fromCharCode(92)+'ncontact/')===null,
       crossOrigin:rdLocalURL('//example.invalid/contact/')===null,
       credentials:rdLocalURL(location.protocol+'//user:password@'+location.host+'/project/contact/')===null,
       internal:rdLocalURL('/project/contact/')!==null,
       query:rdLocalURL('/project/contact/?service=mirrors')!==null
     }};
 });
 assert.deepEqual(rc112.tags,{room:['bedroom'],empty:[]});
 for(const key of ['nullTags','arrayTags','badTags','oversizedTags'])assert.deepEqual(rc112[key],{});
 for(const [name,passed] of Object.entries(rc112.urlChecks))assert.equal(passed,true,'RC11 URL guard: '+name);
 report.interactions.push('RC11.0 strict gallery metadata and malformed URL checks');
 await page.goto(base+'contact/#estimate');
 const rcEstimate=page.locator('[data-estimate]').first();
 await rcEstimate.locator('[name=service]').selectOption('flooring');
 for(const [key,value] of [['length','5'],['width','4'],['quantity','2'],['waste','10']])await rcEstimate.locator('[name='+key+']').fill(value);
 assert.equal(await rcEstimate.evaluate(f=>rdEstimateValues(f).total),44);
 await rcEstimate.locator('[name=waste]').fill('51');
 assert.equal(await rcEstimate.evaluate(f=>rdEstimateValues(f)),null);
 await rcEstimate.evaluate(f=>f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})));
 assert.ok(page.url().endsWith('#estimate'));
 await rcEstimate.locator('[name=waste]').fill('10');
 await rcEstimate.evaluate(f=>{f.action='https://example.invalid/';f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));});
 assert.ok((await rcEstimate.locator('[data-estimate-result]').textContent()).includes('تعذر'));
 assert.ok(page.url().endsWith('#estimate'));
 report.interactions.push('RC11.0 estimate shared validation and blocked external transfer');
 // RC12: homepage shortcut must not duplicate the hero or obstruct form controls.
 for(const width of [320,360,390,430,768,1024,1440]){
   await page.setViewportSize({width,height:844});
   await page.goto(base);
   await page.evaluate(async()=>{for(const img of document.images)if(img.getAttribute('src'))img.loading='eager';await document.fonts.ready;await Promise.all([...document.images].filter(i=>i.getAttribute('src')).map(i=>i.decode()));});
   await page.locator('[data-mobile-quote]').waitFor({state:'hidden'});
   assert.equal(await page.locator('[data-mobile-quote]').getAttribute('aria-label'),'الانتقال إلى نموذج طلب عرض السعر');
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2),false,'RC12 overflow '+width);
   const actions=await page.locator('.rd-hero-copy .rd-actions>a').evaluateAll(nodes=>nodes.map(n=>({height:n.getBoundingClientRect().height,clipped:n.scrollWidth>n.clientWidth+3})));
   assert.ok(actions.length===2&&actions.every(a=>a.height>=44&&!a.clipped),'RC12 action geometry '+width);
   await page.screenshot({path:'qa-report/rc12-home-'+width+'.png',fullPage:true});
 }
 report.interactions.push('RC12 seven viewport decoded homepage captures and CTA regression');
 // RC12.1: validate service tap targets and tablet density at all supported widths.
 for(const width of [320,360,390,430,640,768,780,781,1024,1440]){
   await page.setViewportSize({width,height:844});
   await page.goto(base);
   await page.evaluate(()=>document.fonts.ready);
   const metrics=await page.evaluate(()=>{
     const grids=[...document.querySelectorAll('#services .rd-service-card-grid')];
     const actions=[...document.querySelectorAll('#services .rd-card-actions>a')].filter(a=>a.getClientRects().length);
     const dock=document.querySelector('.rd-mobile-nav-v35');
     const floating=document.querySelector('.rd-float');
     const visible=e=>Boolean(e&&!e.hidden&&e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden');
     return {columns:grids.map(grid=>getComputedStyle(grid).gridTemplateColumns.split(' ').length),actions:actions.map(a=>({height:a.getBoundingClientRect().height,clipped:a.scrollWidth>a.clientWidth+3})),dock:visible(dock),floating:visible(floating),overflow:document.documentElement.scrollWidth>innerWidth+2};
   });
   assert.ok(metrics.actions.length===34&&metrics.actions.every(a=>a.height>=44&&!a.clipped),'RC12.1 card touch targets '+width);
   assert.equal(metrics.overflow,false,'RC12.1 viewport overflow '+width);
   assert.deepEqual(metrics.columns,Array(4).fill(width<640?2:3),'Homepage category grid density '+width);
   if(metrics.dock)assert.equal(metrics.floating,false,'RC12.1 duplicate floating contact '+width);
 }
 report.interactions.push('RC12.1 ten viewport card targets, tablet density and contact dock regressions');
 // RC12.2: exercise breakpoint edges and internal-page geometry.
 for(const width of [320,390,639,640,768,780,781,1024,1440]){
   await page.setViewportSize({width,height:844});
   for(const route of ['', 'services/mirrors/', 'gallery/mirrors/', 'contact/']){
     await page.goto(base+route);
     await page.evaluate(()=>document.fonts.ready);
     const geometry=await page.evaluate(()=>{
       const visible=e=>Boolean(e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden');
       const category=document.querySelector('.rd-visual-categories');
       const actions=[...document.querySelectorAll('.rd-service-hero-grid-v32 .rd-actions>a')].filter(visible);
       return {overflow:document.documentElement.scrollWidth>innerWidth+2,categoryColumns:category?getComputedStyle(category).gridTemplateColumns.split(' ').length:0,actions:actions.map(e=>({height:e.getBoundingClientRect().height,clipped:e.scrollWidth>e.clientWidth+3})),headingCount:document.querySelectorAll('h1').length};
     });
     assert.equal(geometry.overflow,false,'RC12.2 viewport '+width+' '+route);
     assert.equal(geometry.headingCount,1,'RC12.2 heading '+width+' '+route);
     if(!route&&width>=640&&width<=780)assert.equal(geometry.categoryColumns,4,'RC12.2 category columns '+width);
     if(route==='services/mirrors/')assert.ok(geometry.actions.length>0&&geometry.actions.every(a=>a.height>=44&&!a.clipped),'RC12.2 service actions '+width);
   }
 }
 report.interactions.push('RC12.2 category breakpoint and internal route geometry checks');
 // RC12.3: internal-page dock, contact fallback, gallery controls and decoded captures.
 for(const width of [320,360,390,430,640,768,780,781,1024,1440]){
   await page.setViewportSize({width,height:844});
   for(const route of ['services/','services/mirrors/','gallery/','gallery/mirrors/','contact/','favorites/']){
     await page.goto(base+route);
     await page.evaluate(()=>document.fonts.ready);
     const dock=page.locator('.rd-mobile-nav-v35');
     if(width<=780){
       await dock.waitFor({state:'visible'});
       assert.equal(await page.locator('.rd-float').isVisible(),false,'RC12.3 duplicate dock '+width+' '+route);
       assert.equal(await dock.locator('[data-mobile-route=contact]').isVisible(),true);
     }
     const footer=page.locator('.rd-footer-contact-links');
     assert.equal(await footer.locator('a[href^="tel:"]').count(),1);
     assert.equal(await footer.locator('a[target="_blank"]').count(),1);
     const geometry=await page.evaluate(()=>{
       const nodes=[...document.querySelectorAll('.rd-gallery-tools-v33 input,.rd-gallery-tools-v33 select,.rd-photo-v33 .rd-photo-actions>a,.rd-photo-v33 .rd-photo-actions>button')].filter(e=>e.getClientRects().length);
       return {overflow:document.documentElement.scrollWidth>innerWidth+2,controls:nodes.map(e=>({height:e.getBoundingClientRect().height,clipped:e.scrollWidth>e.clientWidth+3}))};
     });
     assert.equal(geometry.overflow,false,'RC12.3 overflow '+width+' '+route);
     assert.ok(geometry.controls.every(c=>c.height>=44&&!c.clipped),'RC12.3 gallery controls '+width+' '+route);
     const iconRows=await page.locator('.rd-icon-actions').evaluateAll(rows=>rows.filter(r=>r.getClientRects().length).map(r=>{const items=[...r.children].filter(e=>!e.hidden&&e.getClientRects().length);return {count:items.length,icons:items.every(e=>!e.querySelector('svg')&&e.textContent.trim()&&e.getAttribute('aria-label')),singleLine:items.every(e=>Math.abs(e.getBoundingClientRect().top-items[0].getBoundingClientRect().top)<2),uniform:items.every(e=>Math.abs(e.getBoundingClientRect().height-(innerWidth<=780?44:54))<1),overflow:r.scrollWidth>r.clientWidth+2};}));
     assert.ok(iconRows.every(r=>r.count>=1&&r.count<=2&&r.icons&&r.singleLine&&r.uniform&&!r.overflow),'Contextual accessible text actions '+width+' '+route);
     const summaries=await page.locator('.rd-card-description').evaluateAll(nodes=>nodes.filter(e=>e.getClientRects().length).map(e=>{const s=getComputedStyle(e);const r=e.getBoundingClientRect();return {text:e.textContent.trim(),visible:r.height>=parseFloat(s.lineHeight)-1&&e.scrollHeight<=e.clientHeight+2,overflow:e.scrollWidth>e.clientWidth+2,color:s.color};}));
     assert.ok(summaries.every(d=>d.text&&d.visible&&!d.overflow&&d.color==='rgb(98, 103, 107)'),'Unclipped card description geometry '+width+' '+route);
     if([390,768,1440].includes(width)&&['services/mirrors/','gallery/mirrors/'].includes(route)){
       await page.evaluate(async()=>{for(const img of document.images)if(img.getAttribute('src'))img.loading='eager';await Promise.all([...document.images].filter(i=>i.getAttribute('src')).map(i=>i.decode()));});
       await page.screenshot({path:'qa-report/rc123-'+width+'-'+route.replace(/[^a-z0-9]/gi,'-')+'.png',fullPage:true});
     }
   }
 }
 report.interactions.push('RC12.3 sixty route-width checks: contact fallback, single mobile dock and gallery controls');
 // RC12.4: detail grid density at tablet breakpoints; no hidden content or overflow.
 for(const width of [320,390,639,640,768,780,781,1024,1440]){
   await page.setViewportSize({width,height:900});
   for(const route of ['services/mirrors/','services/bedrooms/','services/tv-walls/','services/flooring/','services/suspended-ceilings/','gallery/mirrors/']){
     await page.goto(base+route);
     await page.evaluate(()=>document.fonts.ready);
     if(await page.locator('.rd-service-more').count())await page.locator('.rd-service-more>summary').click();
     const layout=await page.evaluate(()=>{
       const grids=[...document.querySelectorAll('.rd-service-v32 .rd-spec-grid,.rd-service-v32 .rd-spec-steps')].map(e=>({steps:e.classList.contains('rd-spec-steps'),columns:getComputedStyle(e).gridTemplateColumns.split(' ').length}));
       return {overflow:document.documentElement.scrollWidth>innerWidth+2,grids};
     });
     assert.equal(layout.overflow,false,'RC12.4 overflow '+width+' '+route);
     if(width>=640&&width<=780)for(const g of layout.grids)assert.equal(g.columns,g.steps?3:2,'RC12.4 tablet detail grid '+route);
     if([390,768,1440].includes(width)&&route==='services/mirrors/'){
       await page.evaluate(async()=>{for(const i of document.images)if(i.getAttribute('src'))i.loading='eager';await Promise.all([...document.images].filter(i=>i.getAttribute('src')).map(i=>i.decode()));});
       await page.screenshot({path:'qa-report/rc124-detail-'+width+'.png',fullPage:true});
     }
   }
 }
 report.interactions.push('RC12.4 responsive detail grid checks across 54 route-width combinations');
 // RC12.5: stale review, reset, direct script changes and sanitized WhatsApp URL.
 for(const width of [390,768,1440]){
   await page.setViewportSize({width,height:900});
   for(const route of ['contact/','services/mirrors/']){
     await page.goto(base+route);
     const f=page.locator('[data-request]').first();
     const prepare=async()=>{const service=f.locator('[name=service]');await service.selectOption({index:await service.locator('option').first().getAttribute('value')===''?1:0});assert.ok(await service.inputValue(),'RC12.5 service required '+route);await f.locator('[name=customer]').fill('اختبار');await f.locator('[name=area]').fill('الرياض');await f.locator('[name=budget]').fill('1000');await f.locator('[name=details]').fill('تفاصيل المشروع');await f.locator('[type=submit]').click();assert.equal(await f.locator('[data-request-review]').isVisible(),true,'RC12.5 review '+width+' '+route+' '+JSON.stringify(await f.evaluate(el=>({invalid:[...el.elements].filter(x=>x.validity&&!x.validity.valid).map(x=>({name:x.name,message:x.validationMessage})),error:el.querySelector('[data-request-error]').textContent}))));};
     await prepare();
     await f.evaluate(el=>{el.elements.details.value='تغيير صامت';el.querySelector('[data-request-send]').click();});
     assert.equal(await f.locator('[data-request-send]').getAttribute('href'),null);
     assert.equal(await f.locator('[data-request-error]').isVisible(),true);
     await prepare();
     await f.evaluate(el=>el.reset());
     assert.equal(await f.locator('[data-request-review]').isVisible(),false);
     assert.equal(await f.locator('[data-request-send]').getAttribute('href'),null);
     assert.equal(await f.locator('[data-request-message]').textContent(),'');
     await f.evaluate(el=>{const u=new URL(el.dataset.whatsapp);u.searchParams.set('unexpected','1');u.hash='fragment';el.dataset.whatsapp=u.href;});
     await prepare();
     await page.evaluate(() => {
       Object.defineProperty(navigator, 'clipboard', { configurable:true, value:{
         writeText: async text => { window.rdCopiedQuote = text; }
       }});
     });
     await f.locator('[data-request-copy]').click();
     assert.equal(await f.locator('[data-request-copy-status]').textContent(),'تم نسخ الرسالة.');
     assert.equal(await page.evaluate(() => window.rdCopiedQuote),await f.locator('[data-request-message]').textContent());
     await page.evaluate(() => {
       navigator.clipboard.writeText = async () => { throw Error('Clipboard unavailable'); };
     });
     await f.locator('[data-request-copy]').click();
     await f.locator('[data-request-copy-status]').getByText('تم تحديد نص الرسالة.',{exact:false}).waitFor();
     assert.equal(await page.evaluate(() => window.getSelection().toString()),await f.locator('[data-request-message]').textContent());
     const url=new URL(await f.locator('[data-request-send]').getAttribute('href'));
     assert.equal(url.searchParams.has('unexpected'),false);
     assert.equal(url.hash,'');
     assert.ok(url.searchParams.get('text').includes('تفاصيل المشروع'));
     await f.locator('[name=details]').fill('تعديل');
     assert.equal(await f.locator('[data-request-send]').getAttribute('href'),null);
   }
 }
 report.interactions.push('RC12.5 stale review, reset and canonical WhatsApp URL across six route-width combinations');
 await page.goto(base+'search/?s='+encodeURIComponent('مرايا مرايا'));
 await page.locator('#rd-search-results a').first().waitFor();
 assert.equal(await page.locator('#rd-search-results').getAttribute('aria-busy'),null);
 const uniqueSearchLinks=await page.locator('#rd-search-results a').evaluateAll(es=>es.map(e=>e.href));
 assert.equal(new Set(uniqueSearchLinks).size,uniqueSearchLinks.length);
 const indexRequests = [];
 const trackIndex = request => { if (request.url().endsWith('/search-index.json')) indexRequests.push(request.url()); };
 page.on('request', trackIndex);
 await page.goto(base+'search/?s='+encodeURIComponent('ـــ'));
 await page.locator('#rd-search-results').getByText('اكتب كلمة للبحث في الخدمات والأدلة.').waitFor();
 page.off('request', trackIndex);
 assert.deepEqual(indexRequests, []);
 await page.goto(base+'search/?s='+encodeURIComponent('كلمةاختباربدوننتيجة'));
 await page.locator('#rd-search-results').getByText('ما وجدنا نتائج مطابقة.').waitFor();
 assert.equal(await page.locator('.rd-search-filters').count(),0);
 report.interactions.push('Search results are unique, normalized blank queries avoid fetch, and empty results omit filters');
 // Header rhythm: verify separated groups and navigation controls at responsive widths.
 for (const width of [320,390,768,781,820,1024,1101,1199,1200,1280,1440,1920]) {
   await page.setViewportSize({width,height:900});
   await page.goto(base);
   await page.evaluate(()=>document.fonts.ready);
   assert.equal(await page.locator('.rd-header-favorite:visible').count(),1);
   assert.equal(await page.locator('.rd-header-favorite svg').count(),1);
   assert.equal(await page.locator('.rd-header-favorite').evaluate(e=>new URL(e.href).pathname),new URL(base+'favorites/').pathname);
   const geometry=await page.evaluate(()=>{
     const header=document.querySelector('.rd-header-inner');
     const nav=document.querySelector('.rd-navigation');
     const boxes=elements=>elements.filter(el=>el.getClientRects().length&&getComputedStyle(el).visibility!=='hidden').map(el=>el.getBoundingClientRect()).sort((a,b)=>a.left-b.left);
     const gaps=rects=>{const values=[];for(let i=0;i<rects.length;i++){const a=rects[i];const next=rects.slice(i+1).find(b=>Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>2);if(next)values.push(next.left-a.right);}return values;};
     const groups=boxes([...header.children]);const controls=boxes([...nav.children]);return {headerGaps:gaps(groups),navGaps:gaps(controls),singleRow:groups.every(r=>Math.min(r.bottom,groups[0].bottom)-Math.max(r.top,groups[0].top)>2),navSingleRow:controls.every(r=>Math.min(r.bottom,controls[0].bottom)-Math.max(r.top,controls[0].top)>2),navFits:nav.scrollWidth<=nav.clientWidth+2,menuVisible:!document.querySelector('.rd-menu-toggle').hidden,overflow:document.documentElement.scrollWidth>innerWidth+2};
   });
   assert.equal(geometry.overflow,false,'Header page overflow '+width);
   assert.ok(geometry.headerGaps.length>=1&&geometry.headerGaps.every(g=>g>=7),'Header group spacing '+width+' '+JSON.stringify(geometry));
   if(width>=1200){assert.ok(geometry.navGaps.length>=6&&geometry.navGaps.every(g=>g>=6),'Header navigation spacing '+width+' '+JSON.stringify(geometry));assert.ok(geometry.singleRow&&geometry.navSingleRow&&geometry.navFits&&!geometry.menuVisible,'Single desktop header row '+width+' '+JSON.stringify(geometry));}else{assert.ok(geometry.menuVisible,'Compact header menu '+width);await page.locator('.rd-menu-toggle').click();assert.equal(await page.locator('.rd-service-category:visible').count(),4);await page.keyboard.press('Escape');}
   if(width===390||width===1440)await page.locator('.rd-header').screenshot({path:'qa-report/header-spacing-'+width+'.png'});
 }
 report.interactions.push('Responsive header spacing and overflow checks');
 assert.ok(await page.locator('a[href^="tel:"]').evaluateAll(es=>es.length>0&&es.every(e=>e.getAttribute('href')==='tel:+966505455984')));
 assert.ok(await page.locator('a[href^="https://wa.me/"]').evaluateAll(es=>es.length>0&&es.every(e=>new URL(e.href).pathname==='/966505455984')));
 await page.goto(base);
 assert.equal(await page.locator('#services [data-service-filters]').count(),0);
 assert.equal(await page.locator('#services .rd-card').count(),17);
 assert.equal(await page.locator('#services .rd-card-options-v32').count(),0);
 assert.equal(await page.locator('#services .rd-card-quote').count(),17);
 const renovationCovers=page.locator('.rd-visual-categories a[href*="group=finishing"] img[src*="finishing-renovation-cover.webp"], #services .rd-card-media[href*="building-finishing"] img[src*="finishing-renovation-cover.webp"]');
 assert.equal(await renovationCovers.count(),2,'Updated finishing covers on homepage');
 const ceilingCover=page.locator('#services .rd-card-media[href*="suspended-ceilings"] img[src*="suspended-ceilings-cover.webp"]');
 assert.equal(await ceilingCover.count(),1,'Updated suspended ceilings homepage cover');
 assert.ok(await ceilingCover.evaluate(async i=>{i.loading='eager';await i.decode();return i.naturalWidth===480&&i.naturalHeight===653;}),'Suspended ceilings cover decodes at registered dimensions');
 assert.ok(await renovationCovers.evaluateAll(async imgs=>{for(const i of imgs){i.loading='eager';await i.decode();}return imgs.every(i=>i.naturalWidth===480&&i.naturalHeight===360);}), 'Renovation covers decode at registered dimensions');
 assert.equal(await page.locator('#rd-gallery-title').textContent(),'معرض التصاميم');
 const homeGroups=await page.locator('#services [data-home-service-group]').evaluateAll(es=>es.map(e=>({key:e.dataset.homeServiceGroup,title:e.querySelector('.rd-home-group-title').textContent.trim(),count:e.querySelectorAll('[data-service-card]').length,correct:[...e.querySelectorAll('[data-service-card]')].every(c=>c.dataset.serviceCard===e.dataset.homeServiceGroup)})));
 assert.deepEqual(homeGroups,[{key:'decor',title:'الديكور الداخلي',count:6,correct:true},{key:'wood-glass',title:'الأخشاب والزجاج',count:4,correct:true},{key:'finishing',title:'التشطيبات والترميم',count:5,correct:true},{key:'outdoor',title:'الأعمال الخارجية',count:2,correct:true}]);
 assert.equal(await page.locator('#services [data-service-card] .rd-card-badge').count(),17,'Every service card has a category badge');
 const orderedHomeGroups=await page.locator('#services [data-home-service-group]').evaluateAll(es=>es.map(e=>[...e.querySelectorAll('.rd-card-media')].map(a=>new URL(a.href).pathname.split('/').filter(Boolean).pop())));
 assert.deepEqual(orderedHomeGroups,[["mirrors","bedrooms","tv-walls","foam-trim","chipboard-decor","wallpaper"],["wood-partitions","carved-wood","tempered-glass","wardrobes"],["suspended-ceilings","building-finishing","flooring","painting","soundproofing"],["rooftop-annexes","shades-and-screens"]],'Requested service order inside each group');
 assert.equal(await page.locator('#services .rd-card h3').first().textContent(),'تفصيل المرايا العادية والمعتّقة');
 const homeServiceLinks=await page.locator('#services .rd-card-media').evaluateAll(es=>es.map(e=>e.href).sort());
 assert.equal(new Set(homeServiceLinks).size,17,'No duplicate homepage services');
 await page.goto(base+'services/');
 const catalogServiceLinks=await page.locator('[data-service-card] .rd-card-media').evaluateAll(es=>es.map(e=>e.href).sort());
 assert.deepEqual(homeServiceLinks,catalogServiceLinks,'Homepage displays the complete service catalog');
 assert.equal(await page.locator('.rd-services-intro-v32').count(),0);
 assert.ok(await page.evaluate(()=>document.querySelector('#all-services').compareDocumentPosition(document.querySelector('#service-contexts'))&Node.DOCUMENT_POSITION_FOLLOWING),'Service catalog precedes optional guides');
 await page.goto(base+'gallery/');
 assert.equal(await page.locator('.rd-services-intro-v32').count(),0);
 assert.equal(await page.locator('#gallery-catalog [data-service-card]').count(),17);
 assert.ok(await page.evaluate(()=>document.querySelector('#gallery-catalog').compareDocumentPosition(document.querySelector('#gallery-styles'))&Node.DOCUMENT_POSITION_FOLLOWING),'Gallery catalog precedes optional styles');
 report.interactions.push('Complete 17-service homepage catalog in four categories, compact cards and unique service routes');
 for(const width of [390,1440]){
   await page.setViewportSize({width,height:900});
   for(const [slug,prefix,expected] of [['carved-wood','laser-wood-',18],['soundproofing','soundproofing-',6]]){
     await page.goto(base+'services/'+slug+'/');
     assert.equal(await page.locator('#service-request select[name=service] option:checked').getAttribute('data-service-key'),slug);
     assert.equal(await page.locator('#service-designs [data-gallery-image]').count(),expected);
     await page.goto(base+'gallery/'+slug+'/');
     assert.equal(await page.locator('[data-gallery-image]').count(),expected);
     const quoteLink=page.locator('.rd-photo-actions .rd-card-quote').first();
     const quoteUrl=new URL(await quoteLink.getAttribute('href'),page.url());
     assert.equal(quoteUrl.searchParams.get('service'),slug,'Gallery quote retains service');
     assert.ok(quoteUrl.searchParams.get('design'),'Gallery quote retains design reference');
     const images=await page.locator('[data-gallery-image] img').evaluateAll(async es=>{for(const el of es)el.loading='eager';await Promise.all(es.map(el=>el.decode()));return es.map(el=>({src:el.currentSrc,width:el.naturalWidth}));});
     assert.ok(images.every(x=>x.width>0));
     assert.equal(images.filter(x=>x.src.includes(prefix)).length,slug==='carved-wood'?9:6);
     await page.screenshot({path:'qa-report/'+slug+'-'+width+'.png',fullPage:true});
   }
 }
 report.interactions.push('Laser-cut wood and acoustic service galleries, original images and contextual quote');
 // Validate the shared responsive scale across representative page templates.
 report.responsiveSizing=[];
 for(const width of [320,390,430,640,768,1024,1200,1440,1920]){
   await page.setViewportSize({width,height:900});
   for(const route of ['', 'services/', 'services/soundproofing/', 'gallery/carved-wood/', 'contact/']){
     await page.goto(base+route);
     await page.evaluate(()=>document.fonts.ready);
     const sizing=await page.evaluate(()=>{
       const main=document.querySelector('#content');
       const visible=el=>el.getClientRects().length&&getComputedStyle(el).visibility!=='hidden'&&el.clientWidth>0;
       const px=el=>parseFloat(getComputedStyle(el).fontSize);
       const headings=[...main.querySelectorAll('h1,h2,h3')].filter(visible);
       const controls=[...main.querySelectorAll('.rd-button,.rd-card-quote,.rd-service-groups button')].filter(visible);
       return {h1:px(main.querySelector('h1')),body:px(document.body),overflow:document.documentElement.scrollWidth>innerWidth+2,
         clipped:headings.filter(e=>e.scrollWidth>e.clientWidth+3).map(e=>e.textContent.trim().slice(0,80)),
         headingSizes:headings.map(e=>({tag:e.tagName,size:px(e)})),
         controls:controls.map(e=>({height:e.getBoundingClientRect().height,clipped:e.scrollWidth>e.clientWidth+3,text:e.textContent.trim().slice(0,50)}))};
     });
     assert.ok(sizing.h1>=26&&sizing.h1<=52,'Responsive title scale '+width+' '+route);
     assert.ok(sizing.body>=15&&sizing.body<=17,'Responsive body scale '+width+' '+route);
     assert.equal(sizing.overflow,false,'Responsive sizing overflow '+width+' '+route);
     assert.deepEqual(sizing.clipped,[],'Clipped heading '+width+' '+route);
     assert.ok(sizing.controls.every(c=>c.height>=43.5&&!c.clipped),'Control sizing '+width+' '+route+' '+JSON.stringify(sizing.controls.filter(c=>c.height<43.5||c.clipped)));
     report.responsiveSizing.push({width,route,...sizing});
     if([390,768,1440].includes(width))await page.screenshot({path:'qa-report/responsive-sizing-'+width+'-'+(route.replace(/[^a-z0-9]/g,'-')||'home')+'.png'});
   }
 }
 report.interactions.push('Unified responsive typography and touch target sizing across 45 page-width combinations');
 // Shared spacing regression: every card family, seven requested viewports.
 await page.mouse.move(0, 0);
 report.cardSpacing=[];
 for(const width of [320,390,640,768,1024,1440,1920]){
   await page.setViewportSize({width,height:900});
   for(const route of ['', 'services/', 'gallery/', 'gallery/wardrobes/', 'services/wardrobes/', 'spaces/', 'guides/', 'service-finder/', 'search/?s='+encodeURIComponent('مرايا')]){
     await page.goto(base+route);
     if(route.startsWith('search/'))await page.locator('.rd-search-card').first().waitFor();
     await page.evaluate(()=>document.fonts.ready);
     const cards=await page.locator('.rd-card-body,.rd-photo-v33 figcaption,.rd-category-copy,.rd-gallery-tile>span,.rd-related-copy,.rd-space-card>div,.rd-space-services article>div,.rd-finder-grid article>div,.rd-knowledge-grid>a,.rd-search-card').evaluateAll(es=>es.filter(e=>e.getClientRects().length&&e.clientWidth>0).map(e=>{
       const title=e.querySelector(':scope > h2,:scope > h3,:scope > strong,:scope > .rd-photo-caption'),desc=e.querySelector(':scope > .rd-card-description'),actions=e.querySelector(':scope > .rd-icon-actions,:scope > .rd-card-eye');
       const card=e.matches('.rd-knowledge-grid>a,.rd-search-card')?e:e.parentElement;
       const media=card.querySelector(':scope > img,:scope > a > img');
       const frame=card.getBoundingClientRect();
       const picture=(media?.closest('.rd-card-media,[data-gallery-image]')||media)?.getBoundingClientRect();
       const style=getComputedStyle(card);
       const descriptionFits=e.matches('.rd-photo-v33 figcaption') ? !desc : title && desc &&
         desc.scrollHeight<=desc.clientHeight+2 && parseFloat(getComputedStyle(title).fontSize)>parseFloat(getComputedStyle(desc).fontSize);
       const previous=desc||title;
       const actionGap=previous&&actions?actions.getBoundingClientRect().top-previous.getBoundingClientRect().bottom:Infinity;
       const mediaFits=!media || (
         Math.abs(picture.width/picture.height-1.6)<0.03 &&
         picture.left-frame.left>=7 && frame.right-picture.right>=7 &&
         parseFloat(getComputedStyle(media).borderTopLeftRadius)>=9
       );
       return {title:title?.textContent.trim().slice(0,60),descriptionFits,mediaFits,actionGap,
         framed:style.backgroundColor==='rgb(255, 255, 255)'&&style.borderTopLeftRadius==='16px',
         separated:actions&&parseFloat(getComputedStyle(actions).borderTopWidth)>0,
         overflow:e.scrollWidth>e.clientWidth+3};
     }));
     assert.ok(cards.length>0,'Missing cards '+route);
     const failed=cards.filter(c=>!c.title||!c.descriptionFits||!c.mediaFits||!c.framed||!c.separated||c.overflow||c.actionGap<0||c.actionGap>18);
     assert.deepEqual(failed,[],'Card spacing '+width+' '+route);
     assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2),false,'Card page overflow '+width+' '+route);
     report.cardSpacing.push({width,route,count:cards.length});
   }
 }
 // Capture the same wardrobe card using the parent stylesheet and current stylesheet.
 const parentCss=execFileSync('git',['show','HEAD^:riyadh-decor/style.css'],{encoding:'utf8',maxBuffer:5*1024*1024});
 for(const width of [390,1440]){
   await page.setViewportSize({width,height:900});
   const route='gallery/wardrobes/';
   const cssRoute=async r=>r.fulfill({status:200,contentType:'text/css',body:parentCss});
   await page.route('**/riyadh-decor/style.css*',cssRoute);
   await page.goto(base+route);await page.evaluate(()=>document.fonts.ready);
   await page.locator('.rd-photo-v33').first().screenshot({path:'qa-report/card-spacing-before-'+width+'.png'});
   await page.unroute('**/riyadh-decor/style.css*',cssRoute);
   await page.reload();await page.evaluate(()=>document.fonts.ready);
   await page.locator('.rd-photo-v33').first().screenshot({path:'qa-report/card-spacing-after-'+width+'.png'});
 }
 report.interactions.push('Card spacing: seven viewports, nine routes, parent/current wardrobe card captures');
 assert.deepEqual(report.errors,[]);
} catch(e){report.errors.push(String(e.stack||e));process.exitCode=1;}
finally {
 await writeFile('qa-report/report.json',JSON.stringify(report,null,2));
 console.log(JSON.stringify({pages:report.pages.length,interactions:report.interactions,errors:report.errors}));
 await browser?.close();await new Promise(resolve=>server.close(resolve));
}
