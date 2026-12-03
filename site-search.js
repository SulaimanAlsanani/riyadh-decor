'use strict';

const results = document.querySelector('#rd-search-results');
const input = document.querySelector('#rd-search-field');
const scriptBase = new URL('.', document.currentScript.src);
const searchIndex = new URL('search-index.json', scriptBase);
const query = (new URLSearchParams(window.location.search).get('s') || '').trim().slice(0,200);
input.value = query;

function normalize(value) {
    return value.toLowerCase().replace(/[\u064b-\u065f\u0670\u0640]/g, '')
        .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g,'ه');
}

async function search() {
    const words = [...new Set(normalize(query).split(/\s+/).filter(Boolean))];
    if (!words.length) {
        results.textContent = 'اكتب كلمة للبحث في الخدمات والأدلة.';
        return;
    }
    results.setAttribute('aria-busy','true');
    results.textContent = 'جارٍ البحث…';
    try {
        const response = await fetch(searchIndex, {signal: AbortSignal.timeout(15000)});
        if (!response.ok) throw new Error();
        const payload = await response.json();
        if (!Array.isArray(payload)) throw new Error('Invalid search index');
        const entries = [];
        const seen = new Set();
        for (const item of payload) {
            if (!item || typeof item.path !== 'string' || typeof item.title !== 'string' || typeof item.text !== 'string') continue;
            if (!/^\/[a-z0-9-]+(?:\/[a-z0-9-]+)*\/$/i.test(item.path) || seen.has(item.path)) continue;
            const title = normalize(item.title);
            const content = title + ' ' + normalize(item.text);
            if (!words.every(word => content.includes(word))) continue;
            seen.add(item.path);
            const score = words.reduce((sum,word)=>sum+(title.includes(word)?3:0),0);
            entries.push({...item,score});
        }
        entries.sort((a,b)=>b.score-a.score);
        const overview = document.createElement('p');
        overview.textContent = entries.length ? `النتائج (${entries.length})` : 'ما وجدنا نتائج مطابقة.';
        if (!entries.length) {
            results.replaceChildren(overview);
            return;
        }
        const filters=document.createElement('div');filters.className='rd-search-filters';
        filters.setAttribute('role', 'group');
        filters.setAttribute('aria-label', 'تصفية نتائج البحث');
const types=[['all','الكل'],['service','الخدمات'],['guide','الأدلة'],['article','المقالات']];const list = document.createElement('ul');
        for (const entry of entries) {
            const item = document.createElement('li');
            item.className='rd-search-card';
            const link = document.createElement('a');
            const result = new URL(entry.path.replace(/^\//, ''), scriptBase);
            if(result.origin!==scriptBase.origin||!result.pathname.startsWith(scriptBase.pathname)||!/^\/[a-z0-9-]+(?:\/[a-z0-9-]+)*\/$/i.test(entry.path))continue;
            if (location.pathname.endsWith('/index.html')) result.pathname += 'index.html';
            link.href = result.href;
            link.textContent = 'عرض التفاصيل';link.setAttribute('aria-label','عرض التفاصيل: '+entry.title);
            item.dataset.kind=types.some(x=>x[0]===entry.kind&&x[0]!=='all')?entry.kind:'guide';const category=document.createElement('small');category.textContent=types.find(x=>x[0]===item.dataset.kind)?.[1]||'الأدلة';const heading=document.createElement('h2');heading.textContent=entry.title;item.append(category,heading);
            const excerpt = document.createElement('span');
            excerpt.className = 'rd-card-description';
            excerpt.textContent = (typeof entry.excerpt === 'string' && entry.excerpt.trim()) || entry.text.trim();
            item.append(excerpt);const actions=document.createElement('div');actions.className='rd-icon-actions';actions.append(link);item.append(actions);
            list.append(item);
        }
        for(const [kind,label] of types){const button=document.createElement('button');button.type='button';button.textContent=label;button.setAttribute('aria-pressed',String(kind==='all'));button.addEventListener('click',()=>{for(const other of filters.children)other.setAttribute('aria-pressed',String(other===button));let count=0;for(const item of list.children){item.hidden=kind!=='all'&&item.dataset.kind!==kind;if(!item.hidden)count++;}overview.textContent='النتائج ('+count+')';});filters.append(button);}results.replaceChildren(overview,filters,list);
    } catch {
        results.textContent = 'تعذّر تحميل نتائج البحث. أعد المحاولة.';
        const retry = document.createElement('button');
        retry.type = 'button';
        retry.className = 'rd-button rd-button-line';
        retry.textContent = 'إعادة المحاولة';
        retry.addEventListener('click', search, { once: true });
        results.append(retry);
    } finally { results.removeAttribute('aria-busy'); }
}

search();
