'use strict';

const smallScreen = window.matchMedia('(max-width: 780px)');
const compactHeader = window.matchMedia('(max-width: 1199px)');
const menuToggle = document.querySelector('.rd-menu-toggle');
const navigation = document.querySelector('#rd-navigation');
const serviceNav = document.querySelector('.rd-service-nav');
const navDisclosures = [...document.querySelectorAll('[data-nav-disclosure]')];
for(const panel of navDisclosures) panel.addEventListener('toggle',()=>{if(panel.open)for(const other of navDisclosures)if(other!==panel)other.open=false;});

if (menuToggle && navigation) {
    const setMenu = (open) => {
        menuToggle.hidden = !compactHeader.matches;
        navigation.hidden = compactHeader.matches && !open;
        menuToggle.setAttribute('aria-expanded', String(compactHeader.matches && open));
        if (!open) for(const panel of navDisclosures)panel.open=false;
    };

    setMenu(false);
    navigation.removeAttribute("data-initial-menu");
    compactHeader.addEventListener('change', () => {
        const restoreFocus = compactHeader.matches && navigation.contains(document.activeElement);
        setMenu(false);
        if (restoreFocus) menuToggle.focus();
    });
    menuToggle.addEventListener('click', () => setMenu(navigation.hidden));
    navigation.addEventListener('click', (event) => {
        if (compactHeader.matches && event.target.closest('a[href]')) setMenu(false);
    });
    document.addEventListener('keydown', (event) => {
        if (event.key !== 'Escape' || navigation.hidden) return;
        const activePanel=navDisclosures.find(panel=>panel.open);
        if (activePanel) {
            activePanel.open = false;
            activePanel.querySelector('summary').focus();
        } else if (compactHeader.matches) {
            setMenu(false);
            menuToggle.focus();
        }
    });
    document.addEventListener('click', (event) => {
        for(const panel of navDisclosures)if(panel.open&&!panel.contains(event.target))panel.open=false;
    });
}

function normalizeServiceSearch(text) {
    return text.trim().toLocaleLowerCase('ar')
        .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
        .replace(/[أإآٱ]/g, 'ا')
        .replace(/ى/g, 'ي')
        .replace(/ة/g, 'ه');
}

for (const list of document.querySelectorAll('[data-service-list]')) {
    const filters = list.querySelector('[data-service-filters]');
    if (!filters) continue;

    const search = filters.querySelector('[data-service-search]');
    const groups = [...filters.querySelectorAll('[data-service-group]')];
    const status = filters.querySelector('[data-service-status]');
    const empty = list.querySelector('[data-service-empty]');
    const clear = filters.querySelector('[data-service-clear]');
    const cards = [...list.querySelectorAll('[data-service-card]')].map((card) => ({
        element: card,
        group: card.dataset.serviceCard,
        text: normalizeServiceSearch(card.dataset.serviceName + ' ' + card.querySelector('.rd-card-body').textContent),
    }));
    const requestedGroup = new URLSearchParams(location.search).get('group');
    let activeGroup = groups.some(button => button.dataset.serviceGroup === requestedGroup) ? requestedGroup : 'all';
    for (const button of groups) button.setAttribute('aria-pressed', String(button.dataset.serviceGroup === activeGroup));

    const update = () => {
        const words = [...new Set(normalizeServiceSearch(search.value).split(/\s+/).filter(Boolean))];
        let count = 0;
        for (const { element, group, text } of cards) {
            const matchesGroup = activeGroup === 'all' || group === activeGroup;
            const visible = matchesGroup && words.every((word) => text.includes(word));
            if(element.hidden===visible)element.hidden = !visible;
            if (visible) count++;
        }
        empty.hidden = count > 0;
        if (clear) clear.hidden = !search.value.trim() && activeGroup === 'all';
        status.textContent = count ? 'عدد النتائج: ' + count.toLocaleString('ar-SA') : 'لا توجد نتائج مطابقة.';
    };

    for (const button of groups) {
        button.addEventListener('click', () => {
            activeGroup = button.dataset.serviceGroup;
            for (const item of groups) item.setAttribute('aria-pressed', String(item === button));
            update();
        });
    }
    search.addEventListener('input', update);
    search.addEventListener('keydown', event => {
        if (event.key === 'Escape' && search.value) {
            event.preventDefault();
            search.value = '';
            update();
        }
    });
    clear?.addEventListener('click', () => { search.value = ''; groups[0].click(); search.focus(); });
    empty.querySelector('[data-service-reset]').addEventListener('click', () => {
        search.value = '';
        groups[0].click();
        groups[0].focus();
    });
    update();
    filters.hidden = false;
}

for (const form of document.querySelectorAll('[data-request]')) {
    const review = form.querySelector('[data-request-review]');
    const send = form.querySelector('[data-request-send]');
    const submit = form.querySelector('[type="submit"]');
    const fields = form.querySelector('[data-request-fields]');
    const detailsCount = form.querySelector('[data-details-count]');
    const errorStatus = form.querySelector('[data-request-error]');
    const messageNode = form.querySelector('[data-request-message]');
    const copyStatus = form.querySelector('[data-request-copy-status]');
    const budgetField = form.elements.budget;
    const updateBudgetRequirement = () => {
        budgetField.required = form.elements.request_type.value === 'quote';
    };
    form.addEventListener('input', updateBudgetRequirement);
    form.addEventListener('change', updateBudgetRequirement);
    form.addEventListener('reset', () => queueMicrotask(updateBudgetRequirement));
    window.addEventListener('pageshow', updateBudgetRequirement);
    updateBudgetRequirement();
    let reviewedSnapshot=null;
    let reviewRevision = 0;
    const snapshot=()=>JSON.stringify([...new FormData(form)].filter(([key])=>key!=='quote_consent'));
    const setProgress=step=>{form.querySelectorAll('[data-quote-progress]').forEach(x=>x.removeAttribute('aria-current'));form.querySelector('[data-quote-progress="'+step+'"]')?.setAttribute('aria-current','step');};
    const invalidateReview = () => { reviewRevision++;copyStatus.textContent='';reviewedSnapshot=null;review.hidden=true;send.removeAttribute('href');messageNode.textContent='';if(form.querySelector('[data-quote-progress="3"][aria-current]'))setProgress('1'); };
    const verifyReview=event=>{
        if(reviewedSnapshot===null||snapshot()!==reviewedSnapshot){event.preventDefault();event.stopImmediatePropagation();showError('تغيرت بيانات الطلب. راجع الطلب مجددًا قبل الإرسال.');submit.focus();return;}
        const available=new Set(rdReadFavorites().map(rdFavoriteId));
        if(new FormData(form).getAll('selected_design').some(id=>!available.has(id))){event.preventDefault();event.stopImmediatePropagation();showError('تغيرت التصاميم المختارة. راجع الطلب مجددًا.');submit.focus();}
    };
    send.addEventListener('click',verifyReview,true);
    form.querySelector('[data-request-copy]').addEventListener('click', async event => {
        verifyReview(event);
        if (event.defaultPrevented) return;

        const revision = reviewRevision;
        try {
            await navigator.clipboard.writeText(messageNode.textContent);
            if (revision === reviewRevision) copyStatus.textContent = 'تم نسخ الرسالة.';
        } catch {
            if (revision !== reviewRevision) return;
            const selection = window.getSelection();
            const range = document.createRange();
            range.selectNodeContents(messageNode);
            selection.removeAllRanges();
            selection.addRange(range);
            copyStatus.textContent = 'تم تحديد نص الرسالة. استخدم أمر النسخ في جهازك.';
        }
    });
    const showError = text => { invalidateReview(); if(errorStatus){errorStatus.textContent=text;errorStatus.hidden=false;} };
    const clearError = () => { if(errorStatus){errorStatus.textContent='';errorStatus.hidden=true;} };
    const localDate = () => new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);
    form.elements.visit_date.min=localDate();
    const countDetails = () => { if (detailsCount) detailsCount.textContent = form.elements.details.value.length + ' / 1000'; };
    form.elements.details.addEventListener('input',countDetails);
    countDetails();
    const requestedService = new URLSearchParams(location.search).get('service');
    if (requestedService) {
        const option = Array.from(form.elements.service.options).find((item) => item.dataset.serviceKey === requestedService);
        if (option) option.selected = true;
    }

    form.addEventListener('input', (event) => {
        if (event.target.setCustomValidity) event.target.setCustomValidity('');
        invalidateReview();clearError();
    });
    form.addEventListener('change',event=>{if(event.target.setCustomValidity)event.target.setCustomValidity('');invalidateReview();clearError();countDetails();});
    form.addEventListener('reset',()=>{invalidateReview();clearError();setProgress('1');queueMicrotask(()=>{for(const field of form.elements)if(field.setCustomValidity)field.setCustomValidity('');countDetails();form.elements.visit_date.min=localDate();});});
    window.addEventListener('pageshow',event=>{if(event.persisted){invalidateReview();clearError();countDetails();form.elements.visit_date.min=localDate();}});
    const recheckDesigns=()=>{if(reviewedSnapshot!==null&&new FormData(form).getAll('selected_design').some(id=>!rdReadFavorites().some(entry=>rdFavoriteId(entry)===id)))invalidateReview();};
    window.addEventListener('rd-favorites-change',recheckDesigns);
    window.addEventListener('storage',event=>{if(event.key===rdFavoriteKey||event.key===null)recheckDesigns();});
    form.addEventListener('invalid', event => {
        invalidateReview();
        const parent = event.target.closest('details');
        if (parent) parent.open = true;
    }, true);
    form.addEventListener('submit', (event) => {
        event.preventDefault();
        invalidateReview();clearError();
        form.elements.visit_date.min=localDate();
        const data = new FormData(form);
        const allowedServices=new Set([...form.elements.service.options].map(o=>o.value).filter(Boolean));
        if(!allowedServices.has(data.get('service'))||data.getAll('extra_service').some(x=>!allowedServices.has(x))){showError('اختر خدمة صالحة من القائمة.');return;}
        for(const name of ['request_type','property_type','contact_time','site_state','stage']){
            if(![...form.elements[name].options].some(o=>o.value===data.get(name))){showError('راجع خيارات نطاق الطلب.');return;}
        }
        const budget = data.get('budget');
        if ((budget || data.get('request_type') === 'quote') &&
            (!Number.isSafeInteger(Number(budget)) || Number(budget) < Number(budgetField.min))) {
            showError('أدخل ميزانية لا تقل عن ١٬٠٠٠ ريال سعودي.');
            budgetField.focus();
            return;
        }
        const availableDesigns=new Set(rdReadFavorites().map(rdFavoriteId));
        const selectedDesigns=[...new Set(data.getAll('selected_design'))];
        if(selectedDesigns.length>10||selectedDesigns.some(id=>!rdValidDesignId(id)||!availableDesigns.has(id))){showError('راجع التصاميم المختارة، بحد أقصى عشرة.');return;}
        for(const [key,max] of [['customer',90],['area',100],['details',1000]]){
            const value=data.get(key);
            if(typeof value!=='string'||value.length>max){showError('تجاوز أحد الحقول الطول المسموح.');return;}
        }
        if(data.get('request_type')==='visit'&&data.get('visit_date')&&data.get('visit_date')<localDate()){form.elements.visit_date.setCustomValidity('اختر تاريخًا غير سابق.');form.elements.visit_date.reportValidity();return;}
        for (const key of ['customer', 'area', 'details']) {
            if (!data.get(key).trim()) {
                form.elements[key].setCustomValidity('اكتب التفاصيل المطلوبة.');
                form.elements[key].reportValidity();
                return;
            }
        }

        const lines = [
            data.get('request_type')==='visit'?'السلام عليكم، أود طلب موعد معاينة من ديكورات الرياض (بانتظار التأكيد).':'السلام عليكم، أود طلب عرض سعر من ديكورات الرياض.',
            'الاسم: ' + data.get('customer').trim(),
            'الحي أو المنطقة: ' + data.get('area').trim(),
            'الخدمة: ' + data.get('service'),
            ...(data.get('property_type')?['نوع العقار: '+data.get('property_type')]:[]),
            ...(budget ? ['ميزانية المشروع: ' + Number(budget).toLocaleString('ar-SA') + ' ريال سعودي'] : []),
            ...(data.get('contact_time')?['وقت التواصل المفضل: '+data.get('contact_time')]:[]),
            ...(data.get('request_type')==='visit'&&data.get('visit_date')?['تاريخ المعاينة المقترح: '+data.get('visit_date')]:[]),
            ...([...new Set(data.getAll('extra_service'))].filter(x=>x!==data.get('service')).length?['خدمات إضافية: '+[...new Set(data.getAll('extra_service'))].filter(x=>x!==data.get('service')).join('، ')]:[]),
            ...(selectedDesigns.length?['مراجع التصاميم: '+selectedDesigns.join('، ')]:[]),
            ...(data.get('site_state') ? ['حالة الموقع: '+data.get('site_state')] : []),
            ...(data.get('stage') ? ['مرحلة المشروع: '+data.get('stage')] : []),
            'التفاصيل والمقاسات: ' + data.get('details').trim(),
        ];
        const message = lines.join('\n');
        let whatsapp;
        try { whatsapp = new URL(form.dataset.whatsapp); } catch { showError('تعذر تجهيز رابط واتساب. استخدم الاتصال المباشر.');return; }
        if(whatsapp.protocol!=='https:'||whatsapp.hostname!=='wa.me'||whatsapp.username||whatsapp.password||whatsapp.port||!/^\/[1-9]\d{7,14}\/?$/.test(whatsapp.pathname)){showError('تعذر تجهيز رابط واتساب. استخدم الاتصال المباشر.');return;}
        whatsapp.search='';whatsapp.hash='';
        whatsapp.searchParams.set('text', message);
        form.querySelector('[data-request-message]').textContent = message;
        send.href = whatsapp.href;
        reviewedSnapshot=snapshot();
        review.hidden = false;
        setProgress('3');
        rdConversionCountV37('review');
        send.focus();
    });
    form.querySelector('[data-request-edit]').addEventListener('click', () => {
        invalidateReview();clearError();
        setProgress('1');
        form.elements.customer.focus();
    });
    fields.disabled = false;
    submit.hidden = false;
}

if (typeof HTMLDialogElement !== 'undefined') {
    const lightbox = document.createElement('dialog');
    lightbox.className = 'rd-dialog';
    lightbox.setAttribute('aria-label', 'عارض صور المعرض');
    lightbox.innerHTML = '<figure><img alt=""><figcaption aria-live="polite" aria-atomic="true"></figcaption></figure><p class="rd-dialog-image-status" role="status" hidden></p>' +
        '<div class="rd-dialog-thumbs" role="group" aria-label="صور المعرض"></div><div class="rd-dialog-controls"><button class="rd-button rd-button-light" type="button" data-prev>السابق</button>' +
        '<button class="rd-button rd-button-light" type="button" data-close>إغلاق</button>' +
        '<button class="rd-button rd-button-light" type="button" data-next>التالي</button><button class="rd-button rd-button-light" type="button" data-zoom aria-pressed="false">تكبير</button><button class="rd-button rd-button-light" type="button" data-share-design>مشاركة</button><a class="rd-button rd-button-light" data-design-inquiry target="_blank" rel="noopener">استفسار</a></div><p class="rd-dialog-share-status" role="status"></p><div class="rd-dialog-similar" data-similar></div>';
    document.body.append(lightbox);
    const image = lightbox.querySelector('img');
    const caption = lightbox.querySelector('figcaption');
    const imageStatus = lightbox.querySelector('.rd-dialog-image-status');
    const close = lightbox.querySelector('[data-close]');
    image.addEventListener('load', () => { imageStatus.hidden = true; });
    image.addEventListener('error', () => {
        if (!lightbox.open) return;
        imageStatus.textContent = 'تعذّر تحميل الصورة. يمكنك الانتقال إلى صورة أخرى أو إعادة فتحها.';
        imageStatus.hidden = false;
    });
    const thumbs = lightbox.querySelector('.rd-dialog-thumbs');
    let items = [];
    let current = 0;
    let source;
    let galleryTags = [];
    const readTags = item => rdCleanTags(item.closest('.rd-photo')?.dataset.designTags);

    const show = (index) => {
        if (!items.length) return;
        current = (index + items.length) % items.length;
        imageStatus.hidden = true;
        image.decoding = 'async';
        image.src = items[current].href;
        for (const button of lightbox.querySelectorAll('[data-prev],[data-next]')) button.disabled = items.length < 2;
        lightbox.classList.remove('rd-dialog-zoomed');lightbox.querySelector('[data-zoom]').setAttribute('aria-pressed','false');
        const similar=lightbox.querySelector('[data-similar]');similar.replaceChildren();const tags=galleryTags[current]||{};const candidates=galleryTags.map((other,i)=>({i,score:Object.keys(tags).reduce((n,k)=>n+(Array.isArray(tags[k])?tags[k]:[]).filter(t=>Array.isArray(other[k])&&other[k].includes(t)).length,0)})).filter(x=>x.i!==current&&x.score>0).sort((a,b)=>b.score-a.score).slice(0,3);if(candidates.length){const label=document.createElement('strong');label.textContent='تصاميم مشابهة حسب الوصف';similar.append(label);for(const x of candidates){const button=document.createElement('button');button.type='button';button.textContent=items[x.i].dataset.caption;button.addEventListener('click',()=>show(x.i));similar.append(button);}}
        image.alt = items[current].dataset.caption;
        const inquiry=lightbox.querySelector('[data-design-inquiry]');inquiry.href=items[current].dataset.inquiry;lightbox.querySelector('.rd-dialog-share-status').textContent='';
        for (const [i,button] of Array.from(thumbs.children).entries()) button.setAttribute('aria-pressed',String(i===current));
        caption.textContent = (current + 1).toLocaleString('ar-SA') + ' / ' + items.length.toLocaleString('ar-SA') + ' — ' + items[current].dataset.caption;
    };

    for (const gallery of document.querySelectorAll('[data-gallery]')) {
        gallery.addEventListener('click', (event) => {
            const link = event.target.closest('[data-gallery-image]');
            if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            source = link;
            items = Array.from(gallery.querySelectorAll('[data-gallery-image]')).filter(item=>!item.closest('.rd-photo')?.hidden);
            galleryTags = items.map(readTags);
            thumbs.replaceChildren(...items.map((item, index) => {
                const button = document.createElement('button');
                button.type = 'button';
                button.setAttribute('aria-label', item.dataset.caption);
                const thumbnail = document.createElement('img');
                const tile = item.querySelector('img');
                const smallCandidate = tile.getAttribute('srcset')?.split(',')[0].trim();
                thumbnail.loading = 'lazy';
                thumbnail.decoding = 'async';
                thumbnail.width = thumbnail.height = 48;
                thumbnail.alt = '';
                thumbnail.src = smallCandidate?.endsWith(' 480w')
                    ? smallCandidate.slice(0, -5) : tile.currentSrc || item.href;
                button.append(thumbnail);
                button.addEventListener('click', () => show(index));
                return button;
            }));
            show(items.indexOf(link));
            lightbox.showModal();
            close.focus();
        });
    }
    lightbox.querySelector('[data-zoom]').addEventListener('click',e=>{const active=lightbox.classList.toggle('rd-dialog-zoomed');e.currentTarget.setAttribute('aria-pressed',String(active));});
    lightbox.querySelector('[data-share-design]').addEventListener('click',async()=>{
        if(!items[current])return;const figure=items[current].closest('.rd-photo'),url=new URL(location.href),title=items[current].dataset.caption,status=lightbox.querySelector('.rd-dialog-share-status');url.hash=figure.id;
        try{if(navigator.share){await navigator.share({title,url:url.href});status.textContent='تمت المشاركة.';}else if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(url.href);status.textContent='تم نسخ الرابط.';}else window.prompt('انسخ رابط التصميم',url.href);}catch(error){if(error.name!=='AbortError')window.prompt('انسخ رابط التصميم',url.href);}
    });
    const clearGallery = () => {
        image.removeAttribute('src');
        image.alt = '';
        caption.textContent = '';
        imageStatus.hidden = true;
        thumbs.replaceChildren();
        lightbox.querySelector('[data-similar]').replaceChildren();
        lightbox.classList.remove('rd-dialog-zoomed');
        lightbox.querySelector('[data-zoom]').setAttribute('aria-pressed','false');
        items = []; galleryTags = []; current = 0;
        const previousSource = source; source = null;
        if (previousSource?.isConnected) previousSource.focus();
    };
    const closeGallery = () => {
        if (lightbox.open) lightbox.close();
        clearGallery();
    };
    close.addEventListener('click', closeGallery);
    lightbox.addEventListener('cancel', event => { event.preventDefault(); closeGallery(); });
    lightbox.querySelector('[data-prev]').addEventListener('click', () => show(current - 1));
    lightbox.querySelector('[data-next]').addEventListener('click', () => show(current + 1));
    lightbox.addEventListener('keydown', (event) => {
        if (event.key === 'Home' || event.key === 'End') {
            event.preventDefault(); show(event.key === 'Home' ? 0 : items.length - 1); return;
        }
        if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
            event.preventDefault();
            show(current + (event.key === 'ArrowLeft' ? 1 : -1));
        }
    });
    lightbox.addEventListener('click', (event) => {
        if (event.target === lightbox) closeGallery();
    });
    // Native/programmatic close fallback; ignore a queued close event after reopening.
    lightbox.addEventListener('close', () => { if (!lightbox.open && source) clearGallery(); });
}

for (const container of document.querySelectorAll('[data-film]')) {
    const video = container.querySelector('video');
    const toggle = container.querySelector('[data-film-toggle]');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let manuallyControlled = false;

    toggle.hidden = false;
    video.addEventListener('play', () => { toggle.textContent = 'أوقف المشهد'; });
    video.addEventListener('pause', () => { toggle.textContent = 'شغّل المشهد'; });
    toggle.addEventListener('click', () => {
        manuallyControlled = true;
        if (video.paused) video.play().catch(() => {});
        else video.pause();
    });

    if ('IntersectionObserver' in window) {
        const observer = new IntersectionObserver(([entry]) => {
            if (manuallyControlled || reducedMotion.matches) return;
            if (entry.isIntersecting) video.play().catch(() => {});
            else video.pause();
        }, { threshold: 0.4 });
        observer.observe(video);
    }
    reducedMotion.addEventListener('change', ({ matches }) => {
        if (matches && !manuallyControlled) video.pause();
    });
}

for (const rail of document.querySelectorAll('[data-rail]')) {
    const strip = rail.querySelector('[data-rail-track]');
    const controls = rail.querySelector('.rd-rail-controls');
    controls.hidden = false;
    controls.addEventListener('click', (event) => {
        const button = event.target.closest('[data-rail-step]');
        if (!button) return;
        const width = strip.firstElementChild.getBoundingClientRect().width;
        strip.scrollBy({
            left: -Number(button.dataset.railStep) * (width + 18),
            behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
        });
    });
}

const guideList = document.querySelector('[data-guide-list]');
const guidePages = document.querySelector('[data-guide-pagination]');
const guideStatus = document.querySelector('[data-guide-status]');

if (guideList && guidePages && guideStatus) {
    let loading = false;
    guidePages.addEventListener('click', async (event) => {
        const more = event.target.closest('[data-guide-more]');
        if (!more || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        if (loading) return;

        loading = true;
        more.setAttribute('aria-disabled', 'true');
        guideStatus.textContent = 'جارٍ تحميل الأدلة.';
        try {
            const nextURL=rdLocalURL(more.href);if(!nextURL)throw new Error('Invalid guide URL');
            const response = await fetch(nextURL.href, { credentials: 'same-origin', redirect:'error' });
            if (!response.ok) throw new Error('Guide request failed');
            if(!rdLocalURL(response.url)||!/^text\/html(?:;|$)/i.test(response.headers.get('content-type')||''))throw new Error('Invalid guide response');
            const body=await response.text();
            if(body.length>2000000)throw new Error('Guide response exceeds limit');
            const nextPage = new DOMParser().parseFromString(body, 'text/html');
            const nextItems = Array.from(nextPage.querySelectorAll('[data-guide-list] article'));
            if (!nextItems.length||nextItems.length>100) throw new Error('Invalid guide page size');
            for (const item of nextItems) {
                for(const element of item.querySelectorAll('script,iframe,object,embed,form,base,meta,link,style,svg,math'))element.remove();
                for(const element of [item,...item.querySelectorAll('*')]){
                    for(const attr of [...element.attributes]){
                        if(/^on/i.test(attr.name)||['style','srcdoc','formaction','action','ping','poster','background','xlink:href'].includes(attr.name.toLowerCase()))element.removeAttribute(attr.name);
                    }
                }
                for (const element of item.querySelectorAll('[href],[src],[srcset]')) {
                    for (const attr of ['href','src']) {
                        const value = element.getAttribute(attr);
                        if(value){const url=rdLocalURL(new URL(value,response.url).href);if(!url)throw new Error('Unsafe guide resource');element.setAttribute(attr,url.href);}
                    }
                    const srcset = element.getAttribute('srcset');
                    if (srcset) element.setAttribute('srcset', srcset.split(',').map(candidate => {
                        const [url, size] = candidate.trim().split(/\s+/, 2);
                        const resource=rdLocalURL(new URL(url,response.url).href);if(!resource)throw new Error('Unsafe guide source');return [resource.href,size].filter(Boolean).join(' ');
                    }).join(', '));
                }
            }
            const nextLink = nextPage.querySelector('[data-guide-more]');
            const continuation=nextLink?rdLocalURL(new URL(nextLink.getAttribute('href'),response.url).href):null;
            if(nextLink&&(!continuation||continuation.href===nextURL.href))throw new Error('Invalid next guide URL');
            guideList.append(...nextItems);
            if (continuation) {
                more.href=continuation.href;
            } else {
                more.remove();
                nextItems[0].querySelector('h3 a')?.focus();
            }
            guideStatus.textContent = 'تم إضافة مقالات إلى القائمة.';
        } catch {
            guideStatus.textContent='تعذر تحميل الأدلة. حاول مرة أخرى أو افتح رابط الصفحة مباشرة.';
        } finally {
            loading = false;
            more.removeAttribute('aria-disabled');
        }
    });
}

/* Mobile quote shortcut: visible only when the actual quote form is off-screen. */
const quoteShortcut = document.querySelector('[data-mobile-quote]');
const quoteTarget = document.querySelector('#request');
const quickTarget = document.querySelector('#quick-quote');
if (quoteShortcut && quoteTarget && 'IntersectionObserver' in window) {
 const visibility = new Map();
 const targets = [quoteTarget,quickTarget,document.querySelector('.rd-hero'),document.querySelector('.rd-footer')].filter(Boolean);
 const mobile = matchMedia('(max-width:780px)');
 const sync = () => { quoteShortcut.hidden = !mobile.matches || targets.some(t=>visibility.get(t) !== false); };
 const observer = new IntersectionObserver(entries=>{for(const entry of entries)visibility.set(entry.target,entry.isIntersecting);sync();},{threshold:0});
 targets.forEach(t=>observer.observe(t));
 mobile.addEventListener('change',sync);
 sync();
}

for(const finder of document.querySelectorAll('[data-finder]')) {const select=finder.querySelector('[data-finder-space]');const update=()=>{let count=0;for(const card of finder.querySelectorAll('[data-finder-card]')){const need=finder.querySelector('[data-finder-need]')?.value||'all';card.hidden=(select.value!=='all'&&!card.dataset.finderCard.split(' ').includes(select.value))||(need!=='all'&&!need.split(' ').includes(card.dataset.finderKey));if(!card.hidden)count++;}finder.querySelector('[data-finder-status]').textContent='الخدمات المناسبة: '+count;};select.addEventListener('change',update);finder.querySelector('[data-finder-need]')?.addEventListener('change',update);update();}
/* RC11.0: share the same validity and quantity calculation for preview and submission. */
function rdEstimateValues(form){
 const fields=['length','width','quantity','waste'].map(name=>form.elements.namedItem(name));
 if(fields.some(field=>!field||!field.value.trim()||!field.validity.valid))return null;
 const [length,width,quantity,waste]=fields.map(field=>Number(field.value));
 if(![length,width,quantity,waste].every(Number.isFinite)||length<=0||width<=0||!Number.isInteger(quantity)||quantity<=0||waste<0||waste>50)return null;
 const area=length*width*quantity,total=area*(1+waste/100);
 return Number.isFinite(total)&&area>0?{length,width,quantity,waste,area,total}:null;
}
for(const form of document.querySelectorAll('[data-estimate]')){
 const result=form.querySelector('[data-estimate-result]');
 const update=()=>{const v=rdEstimateValues(form);result.textContent=v?'المساحة التقريبية: '+v.area.toLocaleString('ar-SA',{maximumFractionDigits:2})+' م²؛ كمية تقديرية مع الهدر: '+v.total.toFixed(2)+' م²':'أدخل مقاسات صحيحة.';return v;};
 form.addEventListener('input',update);form.addEventListener('change',update);
 form.addEventListener('submit',e=>{
  e.preventDefault();const v=update();if(!v||!form.checkValidity())return;
  const url=rdLocalURL(form.action),service=form.elements.service.value;
  if(!url||!rdValidService(service)||![...form.elements.service.options].some(o=>o.value===service)){result.textContent='تعذر نقل التقدير إلى الطلب.';return;}
  url.searchParams.set('service',service);
  url.searchParams.set('dimensions',v.length+' × '+v.width+' م، العدد '+v.quantity+'، المساحة التقريبية '+v.area.toFixed(2)+' م²، الهدر '+v.waste+'%، كمية تقديرية '+v.total.toFixed(2)+' م²');
  location.assign(url.href);
 });
}
for(const form of document.querySelectorAll('[data-request]')){const dimensions=new URLSearchParams(location.search).get('dimensions');if(dimensions&&!form.elements.details.value){form.elements.details.value=dimensions.slice(0,200);form.elements.details.dispatchEvent(new Event('input',{bubbles:true}));}}

/* V1.7.0: filter captions without changing the lightbox source order. */
for (const tools of document.querySelectorAll('[data-gallery-tools]')) {
    const gallery=tools.parentElement.querySelector('[data-gallery]');
    if (!gallery) continue;
    const input=tools.querySelector('[data-gallery-search]');
    const filters=[...tools.querySelectorAll('[data-gallery-filter]')];
    const status=tools.parentElement.querySelector('[data-gallery-results]');
    const items=[...gallery.querySelectorAll('.rd-photo')].map(item=>({
        item, tags:rdCleanTags(item.dataset.designTags),
        hay:normalizeServiceSearch(item.querySelector('.rd-photo-caption').textContent+' '+item.querySelector('.rd-design-reference').textContent)
    }));
    const update=()=>{
        const words=[...new Set(normalizeServiceSearch(input.value).split(/\s+/).filter(Boolean))];
        const selected=filters.filter(f=>f.value).map(f=>[f.dataset.galleryFilter,f.value]);
        let count=0;
        for (const {item,tags,hay} of items) {
            const hidden=!words.every(word=>hay.includes(word))||selected.some(([key,value])=>!(tags[key]||[]).includes(value));
            if(item.hidden!==hidden)item.hidden=hidden;
            if(!hidden)count++;
        }
        status.textContent=count ? count.toLocaleString('ar-SA')+' صورة' : 'لا توجد صور مطابقة.';
    };
    input.addEventListener('input',update);
    filters.forEach(f=>f.addEventListener('change',update));
    tools.querySelector('[data-gallery-clear]').addEventListener('click',()=>{input.value='';filters.forEach(f=>f.value='');update();input.focus();});
    tools.hidden=false;update();
}
for(const form of document.querySelectorAll('[data-estimate]')){const service=new URLSearchParams(location.search).get('service');if(service&&Array.from(form.elements.service.options).some(o=>o.value===service))form.elements.service.value=service;}

/* V2: carry the selected gallery reference into the editable quote. */
for(const form of document.querySelectorAll('[data-request]')){const design=new URLSearchParams(location.search).get('design');if(design&&/^[a-z0-9-]+\.(jpg|webp)$/i.test(design)&&!form.elements.details.value){form.elements.details.value='مرجع التصميم: '+design;form.elements.details.dispatchEvent(new Event('input',{bubbles:true}));}}

/* V2.9: local design shortlist, explicit quote selection; no personal data stored. */
const rdFavoriteKey='rd-favorites-v1';
/* RC11.0: bounded, schema-checked storage reads; never retain arbitrary stored fields. */
function rdCleanTags(source){
    try{
        if(typeof source!=='string'||source.length>16000)return {};
        const raw=JSON.parse(source);if(!raw||typeof raw!=='object'||Array.isArray(raw))return {};
        const tags=Object.create(null);
        for(const [key,value] of Object.entries(raw).slice(0,30)){
            if(!/^[a-zA-Z0-9_-]{1,64}$/.test(key)||['__proto__','constructor','prototype'].includes(key)||!Array.isArray(value))continue;
            tags[key]=[...new Set(value.filter(x=>typeof x==='string'&&x.length<=160))].slice(0,30);
        }
        return tags;
    }catch{return {};}
}
function rdReadStoredJSON(storage,key,limit=100000){
    const raw=storage.getItem(key);
    if(raw===null||raw.length>limit)return null;
    return JSON.parse(raw);
}
function rdLocalURL(value){
    if(typeof value!=='string'||!value.trim()||/[\u0000-\u001f\u007f\\]/.test(value))return null;
    try{const url=new URL(value,location.href);return /^https?:$/.test(url.protocol)&&url.origin===location.origin&&!url.username&&!url.password?url:null;}catch{return null;}
}
const rdValidService=value=>typeof value==='string'&&value.length<=64&&/^[a-z0-9-]+$/.test(value);
const rdValidDesign=value=>typeof value==='string'&&value.length<=160&&/^[a-z0-9-]+\.(jpg|webp)$/i.test(value);
function rdValidDesignId(value){if(typeof value!=='string'||value.length>225)return false;const parts=value.split(':');return parts.length===2&&rdValidService(parts[0])&&rdValidDesign(parts[1]);}
function rdCleanFavorites(value){
    if(!Array.isArray(value))return [];
    const seen=new Set(),result=[];
    for(const x of value){
        if(!x||!rdValidService(x.service)||!rdValidDesign(x.design)||typeof x.caption!=='string'||x.caption.length>300)continue;
        const id=x.service+':'+x.design;
        if(seen.has(id))continue;
        seen.add(id);result.push({service:x.service,design:x.design,caption:x.caption});
        if(result.length===50)break;
    }
    return result;
}
function rdReadFavorites(){try{return rdCleanFavorites(rdReadStoredJSON(localStorage,rdFavoriteKey));}catch{return [];}}
function rdWriteFavorites(items){try{localStorage.setItem(rdFavoriteKey,JSON.stringify(rdCleanFavorites(items)));window.dispatchEvent(new Event('rd-favorites-change'));return true;}catch{return false;}}
const rdFavoriteId=x=>x.service+':'+x.design;
for(const button of document.querySelectorAll('[data-favorite]')){
 const item={service:button.dataset.service,design:button.dataset.design,caption:button.closest('.rd-photo').querySelector('.rd-photo-caption').textContent.trim()};
 const sync=()=>{const saved=rdReadFavorites().some(x=>rdFavoriteId(x)===rdFavoriteId(item));button.setAttribute('aria-pressed',String(saved));const label=saved?'إزالة من المفضلة':'حفظ التصميم';button.setAttribute('aria-label',label);button.title=label;button.textContent=saved?'تم الحفظ':'حفظ';};
 button.hidden=false;sync();window.addEventListener('storage',e=>{if(e.key===rdFavoriteKey||e.key===null)sync();});window.addEventListener('rd-favorites-change',sync);button.addEventListener('click',()=>{let list=rdReadFavorites();const exists=list.some(x=>rdFavoriteId(x)===rdFavoriteId(item));if(!exists&&list.length>=50){button.closest('.rd-photo').querySelector('.rd-share-status').textContent='الحد الأقصى 50 تصميمًا.';return;}list=exists?list.filter(x=>rdFavoriteId(x)!==rdFavoriteId(item)):[...list,item];if(rdWriteFavorites(list))sync();else button.closest('.rd-photo').querySelector('.rd-share-status').textContent='تعذر الحفظ في هذا المتصفح.';});
}
/* Favorite cards use the current trusted catalog, never URLs or HTML from storage. */
for(const panel of document.querySelectorAll('[data-favorites-list]')){
 const items=panel.querySelector('[data-favorites-items]'),status=panel.querySelector('[data-favorites-status]');
 const catalog=new Map([...panel.querySelectorAll('template[data-favorite-template]')].map(t=>[t.dataset.favoriteTemplate,t]));
 function render(){
   const saved=rdReadFavorites(),cards=[];
   for(const entry of saved){
     const template=catalog.get(rdFavoriteId(entry));if(!template)continue;
     const card=template.content.cloneNode(true);
     const quote=card.querySelector('[data-favorites-quote]');
     const url=rdLocalURL(panel.dataset.contact);if(!url)continue;
     url.searchParams.set('service',entry.service);url.searchParams.append('designs',rdFavoriteId(entry));
     quote.href=url.href;cards.push(card);
   }
   items.replaceChildren(...cards);
   status.textContent=cards.length?'التصاميم المحفوظة: '+cards.length:'لم تحفظ أي تصميم بعد.';
 }
 render();
 window.addEventListener('storage',e=>{if(e.key===rdFavoriteKey||e.key===null)render();});
 window.addEventListener('rd-favorites-change',render);
}
for(const form of document.querySelectorAll('[data-request]')){
 const selected=new URLSearchParams(location.search).getAll('designs').slice(0,10),saved=rdReadFavorites(),panel=form.querySelector('[data-quote-designs]'),list=form.querySelector('[data-quote-design-list]');
 for(const id of new Set(selected)){const entry=saved.find(x=>rdFavoriteId(x)===id);if(!entry)continue;const option=[...form.elements.service.options].find(x=>x.dataset.serviceKey===entry.service);if(!option)continue;const label=document.createElement('label'),input=document.createElement('input');input.type='checkbox';input.name='selected_design';input.value=id;input.checked=true;label.append(input,document.createTextNode(entry.caption));list.append(label);for(const extra of form.querySelectorAll('[name=extra_service]'))if(extra.value===option.value&&extra.value!==form.elements.service.value)extra.checked=true;panel.hidden=false;}
}
for(const tool of document.querySelectorAll('[data-compare-tool]')){const selects=[...tool.querySelectorAll('[data-compare]')],output=tool.querySelector('[data-compare-output]');if(selects[1].options.length>1)selects[1].selectedIndex=1;function render(){output.replaceChildren();for(const select of selects){const template=[...tool.querySelectorAll('template[data-material]')].find(t=>t.dataset.material===select.value);if(template)output.append(template.content.cloneNode(true));}}selects.forEach(s=>s.addEventListener('change',render));render();}

/* V3.1: keep floating contacts clear of the active form and footer. */
const rdContactDock=document.querySelector('.rd-float');
if(rdContactDock&&'IntersectionObserver' in window){const targets=[...document.querySelectorAll('[data-request],.rd-footer-bottom')];const visible=new Map();const mobile=matchMedia('(max-width:780px)');const sync=()=>{rdContactDock.hidden=mobile.matches&&[...visible.values()].some(Boolean);};const observer=new IntersectionObserver(entries=>{for(const e of entries)visible.set(e.target,e.isIntersecting);sync();},{threshold:0});targets.forEach(t=>observer.observe(t));mobile.addEventListener('change',sync);}

/* V3.5 mobile dock uses existing exported links and local favorites. */
const rdMobileNav=document.querySelector('.rd-mobile-nav-v35');
if(rdMobileNav){
 const current=location.pathname.replace(/index\.html$/,'').replace(/\/$/,'');
 const links=[...rdMobileNav.querySelectorAll('a')];
 for(const link of links){const target=new URL(link.href).pathname.replace(/index\.html$/,'').replace(/\/$/,'');if(current===target||(link.dataset.mobileRoute&&current.startsWith(target+'/')))link.setAttribute('aria-current','page');}
 const count=rdMobileNav.querySelector('[data-mobile-favorite-count]');
 const updateCount=()=>{const n=rdReadFavorites().length;count.textContent=String(n);count.hidden=!n;};
 updateCount();window.addEventListener('storage',e=>{if(e.key===rdFavoriteKey||e.key===null)updateCount();});window.addEventListener('rd-favorites-change',updateCount);
 const sync=()=>{rdMobileNav.hidden=!smallScreen.matches;};sync();smallScreen.addEventListener('change',sync);
}
const rdTouchDialog=document.querySelector('.rd-dialog');
if(rdTouchDialog){let start=null;const figure=rdTouchDialog.querySelector('figure');figure.addEventListener('touchstart',e=>{if(e.touches.length===1&&!rdTouchDialog.classList.contains('rd-dialog-zoomed'))start={x:e.touches[0].clientX,y:e.touches[0].clientY};else start=null;},{passive:true});figure.addEventListener('touchend',e=>{if(!start)return;const t=e.changedTouches[0],dx=t.clientX-start.x,dy=t.clientY-start.y;start=null;if(Math.abs(dx)>60&&Math.abs(dx)>Math.abs(dy)*1.5)rdTouchDialog.querySelector(dx>0?'[data-next]':'[data-prev]').click();},{passive:true});figure.addEventListener('touchcancel',()=>start=null,{passive:true});}

/* V3.6 local project planner; never stores quote identity or contact data. */
for(const workspace of document.querySelectorAll('[data-project-workspace]')){
 const form=workspace.querySelector('[data-project-form]'),status=workspace.querySelector('[data-project-status]'),summary=workspace.querySelector('[data-project-summary]'),quantities=workspace.querySelector('[data-project-quantities]'),designs=workspace.querySelector('[data-project-designs]'),printDesigns=workspace.querySelector('[data-project-print-designs]'),storageKey='rd-project-draft-v1';
 const fields=name=>[...form.querySelectorAll('[name="'+name+'"]')],checked=name=>fields(name).filter(x=>x.checked).map(x=>x.value),label=x=>x.closest('label')?.textContent.trim()||x.value;
 const allowed=name=>new Set(fields(name).map(x=>x.value)),selectValue=name=>form.elements[name].value,selectLabel=name=>form.elements[name].selectedOptions[0]?.textContent||'';
 const serviceLabels=new Map(fields('services').map(x=>[x.value,label(x)])),photos=new Map([...workspace.querySelectorAll('template[data-project-photo]')].map(x=>[x.dataset.projectPhoto,x]));
 let rows=[],selectedDesigns=[];
 const refs=()=>rdReadFavorites().filter(x=>photos.has(rdFavoriteId(x)));
 const validRows=raw=>Array.isArray(raw)?raw.filter(r=>r&&serviceLabels.has(r.service)&&['area','linear','count'].includes(r.unit)&&Number.isFinite(r.length)&&r.length>=.1&&r.length<=1000&&Number.isFinite(r.width)&&r.width>=.1&&r.width<=1000&&Number.isInteger(r.count)&&r.count>=1&&r.count<=100&&Number.isInteger(r.waste)&&r.waste>=0&&r.waste<=50).slice(0,40):[];
 const quantity=r=>(r.unit==='count'?r.count:r.unit==='linear'?r.length*r.count:r.length*r.width*r.count)*(1+r.waste/100);
 const unitLabel={area:'م²',linear:'م طولي',count:'وحدة'};
 const snapshot=()=>({title:form.elements.project_title.value.slice(0,80),property:selectValue('property'),style:selectValue('style'),rooms:checked('rooms'),materials:checked('materials'),services:checked('services'),checks:checked('checks'),colors:[0,1,2].map(i=>form.elements['color'+i].value),requirements:form.elements.requirements.value.slice(0,600),rows,designs:selectedDesigns.slice(0,10)});
 function renderDesigns(){designs.replaceChildren();for(const ref of refs()){const id=rdFavoriteId(ref),card=document.createElement('label'),input=document.createElement('input'),caption=document.createElement('span');input.type='checkbox';input.checked=selectedDesigns.includes(id);caption.textContent=ref.caption;const template=photos.get(id);card.append(template.content.cloneNode(true),input,caption);input.addEventListener('change',()=>{if(input.checked&&selectedDesigns.length>=10){input.checked=false;status.textContent='اختر عشرة تصاميم أو أقل.';return;}selectedDesigns=input.checked?[...selectedDesigns,id]:selectedDesigns.filter(x=>x!==id);render();});designs.append(card);}if(!designs.children.length)designs.textContent='احفظ تصاميم من المعرض أولًا.';}
 function render(){const p=snapshot();quantities.replaceChildren();for(const [i,row] of rows.entries()){const line=document.createElement('div'),text=document.createElement('span'),remove=document.createElement('button');line.className='rd-project-row-v36';text.textContent=serviceLabels.get(row.service)+' — '+quantity(row).toFixed(2)+' '+unitLabel[row.unit]+' (هدر '+row.waste+'%)';remove.type='button';remove.textContent='حذف البند';remove.addEventListener('click',()=>{rows.splice(i,1);render();});line.append(text,remove);quantities.append(line);}
 const roomKeys=p.rooms.join(' '),suggest=new Set();if(/bedroom/.test(roomKeys))['bedrooms','wardrobes','mirrors','painting'].forEach(x=>suggest.add(x));if(/outdoor|rooftop/.test(roomKeys))['shades-and-screens','rooftop-annexes'].forEach(x=>suggest.add(x));if(/majlis|living|dining|entrance/.test(roomKeys))['tv-walls','wood-partitions','foam-trim','flooring'].forEach(x=>suggest.add(x));workspace.querySelector('[data-project-recommendations]').textContent=suggest.size?'اقتراحات للمراجعة: '+[...suggest].map(x=>serviceLabels.get(x)).join('، '):'اختر المساحات لتظهر اقتراحات الخدمات.';
 const lines=[p.title||'مشروع ديكور','العقار: '+selectLabel('property'),'المساحات: '+fields('rooms').filter(x=>x.checked).map(label).join('، '),'النمط: '+selectLabel('style'),'الخامات: '+fields('materials').filter(x=>x.checked).map(label).join('، '),'الألوان: '+p.colors.join('، '),'الخدمات: '+p.services.map(x=>serviceLabels.get(x)).join('، '),...rows.map(r=>serviceLabels.get(r.service)+': '+quantity(r).toFixed(2)+' '+unitLabel[r.unit]+'؛ الهدر '+r.waste+'%'),'مراجع التصاميم: '+selectedDesigns.join('، '),'متطلبات: '+p.requirements,'مراجعة: '+fields('checks').filter(x=>x.checked).map(label).join('، ')];summary.textContent=lines.join('\n');printDesigns.replaceChildren();for(const id of selectedDesigns){const t=photos.get(id);if(t)printDesigns.append(t.content.cloneNode(true));}}
 const el=key=>workspace.querySelector('[data-project-'+key+']');
 el('quantity-service').addEventListener('change',()=>{el('unit').value=el('quantity-service').selectedOptions[0].dataset.unit;});el('unit').value=el('quantity-service').selectedOptions[0].dataset.unit;
 el('add').addEventListener('click',()=>{const r={service:el('quantity-service').value,unit:el('unit').value,length:Number(el('length').value),width:Number(el('width').value),count:Number(el('count').value),waste:Number(el('waste').value)};if(rows.length>=40||!validRows([r]).length){status.textContent='راجع حدود المقاسات والكميات والهدر.';return;}rows.push(r);const c=fields('services').find(x=>x.value===r.service);if(c)c.checked=true;render();});
 form.addEventListener('submit',e=>e.preventDefault());form.addEventListener('input',render);form.addEventListener('change',render);
 function restore(raw){if(!raw||typeof raw!=='object'||Array.isArray(raw))return false;for(const name of ['rooms','materials','services','checks']){const values=Array.isArray(raw[name])?raw[name]:[];fields(name).forEach(x=>x.checked=values.includes(x.value));}for(const name of ['property','style']){const select=form.elements[name];select.value=[...select.options].some(o=>o.value===raw[name])?raw[name]:'';}form.elements.project_title.value=typeof raw.title==='string'?raw.title.slice(0,80):'';form.elements.requirements.value=typeof raw.requirements==='string'?raw.requirements.slice(0,600):'';for(let i=0;i<3;i++)if(/^#[a-f0-9]{6}$/i.test(raw.colors?.[i]||''))form.elements['color'+i].value=raw.colors[i];rows=validRows(raw.rows);selectedDesigns=Array.isArray(raw.designs)?[...new Set(raw.designs)].filter(id=>refs().some(x=>rdFavoriteId(x)===id)).slice(0,10):[];renderDesigns();render();return true;}
 el('save').addEventListener('click',()=>{try{localStorage.setItem(storageKey,JSON.stringify(snapshot()));status.textContent='تم حفظ المسودة محليًا.';}catch{status.textContent='تعذر حفظ المسودة.';}});
 el('restore').addEventListener('click',()=>{try{status.textContent=restore(rdReadStoredJSON(localStorage,storageKey))?'تمت استعادة المسودة.':'لا توجد مسودة صالحة.';}catch{status.textContent='تعذر قراءة المسودة.';}});
 el('clear').addEventListener('click',()=>{try{localStorage.removeItem(storageKey);status.textContent='تم حذف المسودة المحفوظة.';}catch{status.textContent='تعذر حذف المسودة.';}});
 el('share').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(summary.textContent);status.textContent='تم نسخ ملخص المشروع.';}catch{window.prompt('انسخ الملخص',summary.textContent);}});
 el('print').addEventListener('click',()=>{document.body.classList.add('rd-print-project-v36');window.print();});window.addEventListener('afterprint',()=>document.body.classList.remove('rd-print-project-v36'));
 el('quote').addEventListener('click',e=>{e.preventDefault();const p=snapshot(),keys=[...new Set([...p.services,...selectedDesigns.map(x=>x.split(':')[0])])].filter(x=>serviceLabels.has(x));if(!keys.length){status.textContent='اختر خدمة أولًا.';return;}const url=rdLocalURL(el('quote').href);if(!url){status.textContent='تعذر فتح صفحة الطلب داخل الموقع.';return;}try{sessionStorage.setItem('rd-project-quote-v1',JSON.stringify({services:keys,details:summary.textContent.slice(0,1000)}));}catch{status.textContent='تعذر نقل الملخص؛ انسخه يدويًا.';return;}url.searchParams.set('service',keys[0]);url.searchParams.set('project','1');selectedDesigns.forEach(id=>url.searchParams.append('designs',id));location.assign(url.href);});
 renderDesigns();render();
}
if(new URLSearchParams(location.search).get('project')==='1'){try{const raw=rdReadStoredJSON(sessionStorage,'rd-project-quote-v1',16000);if(raw&&Array.isArray(raw.services)&&raw.services.length<=50&&raw.services.every(rdValidService)&&typeof raw.details==='string'){for(const form of document.querySelectorAll('[data-request]')){const opts=[...form.elements.service.options];const first=opts.find(o=>o.dataset.serviceKey===raw.services[0]);if(first)form.elements.service.value=first.value;for(const input of form.querySelectorAll('[name=extra_service]')){const option=opts.find(o=>o.value===input.value);input.checked=Boolean(option&&raw.services.includes(option.dataset.serviceKey)&&input.value!==form.elements.service.value);}form.elements.details.value=raw.details.slice(0,1000);form.elements.details.dispatchEvent(new Event('input',{bubbles:true}));}}sessionStorage.removeItem('rd-project-quote-v1');}catch{try{sessionStorage.removeItem('rd-project-quote-v1');}catch{}}}

/* V3.7: consent-based, scope-only draft; aggregate local interaction counters. */
function rdConversionCountV37(event){if(!['review','whatsapp_open'].includes(event))return;try{const key='rd-conversion-counts-v1',raw=rdReadStoredJSON(sessionStorage,key,4096);const counts={review:Math.max(0,Math.min(10000,Math.trunc(Number(raw?.review)||0))),whatsapp_open:Math.max(0,Math.min(10000,Math.trunc(Number(raw?.whatsapp_open)||0)))};counts[event]=Math.min(10000,counts[event]+1);sessionStorage.setItem(key,JSON.stringify(counts));}catch{}}
for(const form of document.querySelectorAll('.rd-quote-v37')){
 const key='rd-quote-scope-v1',consent=form.querySelector('[data-quote-consent]'),status=form.querySelector('[data-quote-status]'),names=['request_type','property_type','service','budget','contact_time','site_state','stage'];
 const setStatus=text=>{status.textContent=text;};
 form.querySelector('[data-quote-save]').addEventListener('click',()=>{if(!consent.checked){setStatus('وافق على الحفظ المحلي أولًا.');return;}try{const data={};for(const name of names)data[name]=form.elements[name].value;data.extra=[...form.querySelectorAll('[name=extra_service]:checked')].map(x=>x.value);localStorage.setItem(key,JSON.stringify(data));setStatus('تم حفظ نطاق المشروع دون البيانات الشخصية.');}catch{setStatus('تعذر حفظ المسودة.');}});
 form.querySelector('[data-quote-restore]').addEventListener('click',()=>{try{const raw=rdReadStoredJSON(localStorage,key,16000);if(!raw||typeof raw!=='object'||Array.isArray(raw)){setStatus('لا توجد مسودة صالحة.');return;}for(const name of names){const field=form.elements[name];if(name==='budget'){field.value=typeof raw.budget==='string'&&/^\d+$/.test(raw.budget)&&Number.isSafeInteger(Number(raw.budget))&&Number(raw.budget)>=Number(field.min)?raw.budget:'';}else if([...field.options].some(o=>o.value===raw[name]))field.value=raw[name];}for(const item of form.querySelectorAll('[name=extra_service]'))item.checked=Array.isArray(raw.extra)&&raw.extra.includes(item.value)&&item.value!==form.elements.service.value;form.dispatchEvent(new Event('input',{bubbles:true}));setStatus('تمت استعادة نطاق المشروع.');}catch{setStatus('تعذر قراءة المسودة.');}});
 form.querySelector('[data-quote-clear]').addEventListener('click',()=>{try{localStorage.removeItem(key);consent.checked=false;setStatus('تم حذف المسودة.');}catch{setStatus('تعذر حذف المسودة.');}});
 form.querySelector('[data-request-send]').addEventListener('click',e=>{if(e.currentTarget.hasAttribute('href'))rdConversionCountV37('whatsapp_open');});
 form.addEventListener('focusin',e=>{const step=e.target.closest('[data-quote-step]');if(step){form.querySelectorAll('[data-quote-progress]').forEach(x=>x.removeAttribute('aria-current'));form.querySelector('[data-quote-progress="'+step.dataset.quoteStep+'"]').setAttribute('aria-current','step');}});
}

/* RC10.4: open optional tools on deep links without changing local draft storage. */
function rdOpenUnifiedTool(){const id=location.hash.slice(1);if(!id)return;const target=document.getElementById(id);if(!target)return;for(let el=target;el;el=el.parentElement)if(el.tagName==='DETAILS')el.open=true;if(target.closest('.rd-unified-tool,.rd-merged-context'))requestAnimationFrame(()=>target.scrollIntoView({block:'start'}));}
rdOpenUnifiedTool();window.addEventListener('hashchange',rdOpenUnifiedTool);

// Keep the primary call to action stable while the banner photos rotate.
const heroBanners = document.querySelector('[data-hero-banners]');
if (heroBanners) {
    let visibleImage = heroBanners.querySelector('.rd-hero-image');
    const photos = [
        visibleImage.cloneNode(),
        ...[...heroBanners.querySelectorAll('[data-hero-photo]')].map(template => template.content.querySelector('img')),
    ].filter(Boolean);
    const controls = heroBanners.querySelector('[data-hero-controls]');
    const counter = controls.querySelector('[data-hero-count]');
    const toggle = controls.querySelector('[data-hero-toggle]');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const formatNumber = new Intl.NumberFormat('ar-SA');
    let current = 0;
    let revision = 0;
    let timer;
    let playing = !reducedMotion.matches;

    function updateCounter() {
        counter.textContent = formatNumber.format(current + 1) + ' من ' + formatNumber.format(photos.length);
    }

    async function move(direction) {
        const request = ++revision;
        for (let offset = 1; offset < photos.length; offset++) {
            const index = (current + direction * offset + photos.length) % photos.length;
            const image = document.importNode(photos[index], false);
            image.loading = 'eager';
            image.fetchPriority = 'low';
            try {
                await image.decode();
            } catch {
                if (request !== revision) return;
                continue;
            }
            if (request !== revision) return;

            image.classList.add('rd-hero-enter');
            visibleImage.replaceWith(image);
            visibleImage = image;
            current = index;
            updateCounter();
            return;
        }
    }

    function scheduleRotation() {
        clearTimeout(timer);
        toggle.textContent = playing ? 'إيقاف العرض' : 'تشغيل العرض';
        if (!playing || document.hidden || heroBanners.matches(':hover, :focus-within')) return;
        timer = setTimeout(() => move(1).finally(scheduleRotation), 7000);
    }

    updateCounter();
    controls.hidden = photos.length < 2;
    controls.querySelectorAll('[data-hero-direction]').forEach(button => {
        button.addEventListener('click', () => {
            clearTimeout(timer);
            move(Number(button.dataset.heroDirection)).finally(scheduleRotation);
        });
    });
    toggle.addEventListener('click', () => {
        playing = !playing;
        if (playing) move(1);
        else revision++;
        scheduleRotation();
    });
    reducedMotion.addEventListener('change', () => {
        playing = !reducedMotion.matches;
        if (!playing) revision++;
        scheduleRotation();
    });
    ['mouseenter', 'mouseleave', 'focusin', 'focusout'].forEach(event => {
        heroBanners.addEventListener(event, () => queueMicrotask(scheduleRotation));
    });
    document.addEventListener('visibilitychange', scheduleRotation);
    if (photos.length > 1) scheduleRotation();
}
