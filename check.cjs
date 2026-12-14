const fs=require('fs'),http=require('http'),{chromium}=require('playwright'),redirect=require('./redirects.json')
const files=new Map(fs.readdirSync('dist',{recursive:true}).map(p=>p.replaceAll('\\','/')).filter(p=>fs.statSync('dist/'+p).isFile()).map(p=>['/'+p.replace(/index\.html$/,''),p]))
const pages=[...files.keys()].filter(u=>u.endsWith('/')||u==='/404.html')
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,'http://localhost').pathname.replace(/index\.html$/,'')
 const p=files.get(u)
 if(!p){console.log('missing',u);return res.writeHead(404).end()}
 res.setHeader('Content-Type',({html:'text/html',css:'text/css',js:'application/javascript',json:'application/json',woff2:'font/woff2',jpg:'image/jpeg',webp:'image/webp',mp4:'video/mp4',png:'image/png'})[p.split('.').pop()]||'text/plain')
 fs.createReadStream('dist/'+p).pipe(res)
})
async function pool(queue,n,fn){
 await Promise.all(Array.from({length:n},async()=>{while(queue.length)await fn(queue.shift())}))
}
async function live(){
 const rows=[]
 await pool([...files.keys()].filter(u=>u!=='/.htaccess'),5,async u=>{
 try{
 const r=await fetch('https://riyadh-decor.kyan-soft.com'+u,{signal:AbortSignal.timeout(25000)})
 const b=Buffer.from(await r.arrayBuffer())
 rows.push({u,status:r.status,raw:pages.includes(u)&&/raw(?:cdn)?\.(githack|githubusercontent)/i.test(b.toString()),same:b.equals(fs.readFileSync('dist/'+files.get(u)))})
 }catch(e){rows.push({u,error:e.message})}
 })
 fs.writeFileSync('results-live.json',JSON.stringify(rows,null,2))
 console.log(rows.length,rows.filter(x=>x.status!==200).length,'failed',rows.filter(x=>x.raw).length,'raw',rows.filter(x=>x.same).length,'identical')
}
async function test(){
 const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome'})
 server.listen(0,'127.0.0.1')
 await require('events').once(server,'listening')
 const base='http://127.0.0.1:'+server.address().port
 const errors=[],rows=[]
 for(const width of [1440,390]){
 const context=await browser.newContext({viewport:{width,height:900},isMobile:width===390,hasTouch:width===390})
 const queue=[...pages]
 await Promise.all(Array.from({length:5},async()=>{
 const page=await context.newPage()
 let u
 const fail=e=>errors.push([width,u,String(e)])
 page.on('console',m=>{if(m.type()==='error')fail(m.text())})
 page.on('pageerror',fail)
 page.on('request',r=>{if(/^https?:/.test(r.url())&&new URL(r.url()).origin!==base)fail(r.url())})
 page.on('response',r=>{if(r.status()>=400)fail(r.url())})
 page.on('requestfailed',r=>{if(r.failure().errorText!=='net::ERR_ABORTED')fail(r.url())})
 while(queue.length){
 u=queue.shift()
 try{
 await page.goto(base+u+(u==='/search/'?'?s=mirrors':''),{waitUntil:'commit'})
 await page.waitForURL(base+(redirect[u]||u)+'*',{timeout:8000})
 await page.waitForLoadState('load')
 const result=await page.evaluate(async()=>{
 await document.fonts.ready
 const images=Array.from(document.images).filter(i=>i.getAttribute('src'))
 await Promise.all(images.map(i=>{i.loading='eager';return i.decode().catch(()=>{})}))
 return {path:location.pathname,bad:images.filter(i=>!i.naturalWidth).map(i=>i.src),overflow:document.documentElement.scrollWidth>innerWidth+2}
 })
 if(result.bad.length||result.path!==(redirect[u]||u)||result.overflow)fail(JSON.stringify(result))
 if(u==='/contact/'||u==='/'){
 const form=page.locator('form[data-request]').first()
 await form.evaluate(f=>{
 for(const [k,v] of Object.entries({customer:'اختبار محلي',area:'الياسمين',budget:'3000',details:'طلب تجريبي لتفصيل المرايا في الرياض'}))f.elements[k].value=v
 f.elements.service.selectedIndex=1
 f.elements.service.dispatchEvent(new Event('change',{bubbles:true}))
 f.requestSubmit()
 })
 const link=await form.locator('[data-request-send]').getAttribute('href')
 if(!link?.startsWith('https://wa.me/')||!link.includes('text='))fail('quote review')
 }
 rows.push({width,u,...result})
 }catch(e){fail(e)}
 }
 }))
 await context.close()
 console.log(width,rows.length,errors.length,errors.slice(0,2))
 }
 fs.writeFileSync('results-local.json',JSON.stringify({rows,errors},null,2))
 await browser.close()
 server.close()
 if(errors.length)process.exitCode=1
}
(process.argv.includes('--live')?live():test()).catch(e=>{console.error(e);process.exit(1)})
