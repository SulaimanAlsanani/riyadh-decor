const fs=require('fs'),assert=require('assert'),base='https://riyadh-decor.kyan-soft.com'
const files=fs.readdirSync('.',{recursive:true}).map(p=>p.replaceAll('\\','/')).filter(p=>!/^([.]git|node_modules|dist|results|package)/.test(p)&&(/\.(html|css|js|xml|json|txt|woff2|webp|png|jpg|mp4)$/.test(p)||p==='.htaccess'))
const paths=new Set(files.map(p=>'/'+p.replace(/index\.html$/,'')))
const redirects=require('./redirects.json'),errors=new Set()
const banned=/raw(?:cdn)?\.(?:githack\.com|githubusercontent\.com)|sulaimanalsanani\.github\.io/i
function check(value,u){
 if(!value||/^(mailto|tel|data|javascript):/.test(value))return
 const url=new URL(value,base+u)
 if(url.origin===base&&!paths.has(url.pathname.replace(/index\.html$/,'')))errors.add(url.pathname)
}
const read=p=>fs.readFileSync(p,'utf8')
const locs=p=>[...read(p).matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1])
const map=new Set(locs('sitemap.xml'))
assert.deepStrictEqual(map,new Set([...locs('sitemap-pages.xml'),...locs('sitemap-articles.xml')]))
for(const [u,target] of Object.entries(redirects)){
 assert(paths.has(u)&&paths.has(target)&&!redirects[target]&&read('.htaccess').includes('RewriteRule ^'+u.slice(1)+'?$ '+target+' [R=301,L]'),u)
}
for(const p of files){
 if(!/\.(html|css|js|json|xml|txt)$/.test(p)&&p!=='.htaccess')continue
 const s=read(p),u='/'+p.replace(/index\.html$/,'')
 assert(!banned.test(s),p)
 if(p.endsWith('.json'))JSON.parse(s)
 if(p.endsWith('.xml'))for(const url of locs(p)){assert(url.startsWith(base+'/'));check(url,u)}
 if(p.endsWith('.html')&&p!='404.html'){
 if(!s.includes('rel="canonical" href="'+base+(redirects[u]||u)+'"')||map.has(base+u)===s.includes('noindex'))errors.add(u+' SEO')
 }
 if(!p.endsWith(".js")) for(const m of s.matchAll(/\b(?:href|src|poster|action|content)=["']([^"']+)["']|url\(["']?([^"')]+)|(?:image)?srcset="([^"]+)"/gi)){
 if(m[0].startsWith('content=')&&!m[1].startsWith(base))continue
 for(const v of m[3]?m[3].split(',').map(x=>x.trim().split(' ')[0]):[m[1]||m[2]]) check(v,u)
 }
}
for(const item of require('./search-index.json'))check(item.path,'/')
assert(read('services/mirrors/index.html').includes('تفصيل المرايا العادية أو المعتّقة حسب الطلب'))
if(errors.size){console.log(errors);process.exit(1)}
fs.rmSync('dist',{recursive:true,force:true})
for(const p of files){
 fs.mkdirSync(require('path').dirname('dist/'+p),{recursive:true})
 fs.copyFileSync(p,'dist/'+p)
}
console.log(files.length,'files',map.size,'indexed',Object.keys(redirects).length,'redirects')
