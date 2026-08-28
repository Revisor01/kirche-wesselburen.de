const { chromium } = require('playwright-core');
const fs = require('fs');
const EXEC = process.env.HOME + '/Library/Caches/ms-playwright/chromium-1234/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing';

const urls = fs.readFileSync('scrape/meta/urls.txt','utf8').trim().split('\n');
const slugOf = u => (u.replace('https://www.kirche-wesselburen.de','').replace(/^\//,'').replace(/\//g,'__')) || 'index';

(async () => {
  const browser = await chromium.launch({ executablePath: EXEC, headless: true });
  const ctx = await browser.newContext({ viewport:{width:1440,height:900}, locale:'de-DE',
    userAgent:'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36' });
  // Cookie-Consent vorab setzen
  await ctx.addCookies([{name:'CookieConsent',value:'{stamp:%27x%27%2Cnecessary:true%2Cpreferences:true%2Cstatistics:true%2Cmarketing:true%2Cver:1}',domain:'.kirche-wesselburen.de',path:'/'}]);

  const api = [];
  ctx.on('request', r => {
    const u = r.url();
    if (/churchdesk|api|\.json|losung/i.test(u) && !/\.(png|jpe?g|webp|svg|css|woff2?|gif|ico)/i.test(u))
      api.push({page:'', method:r.method(), url:u});
  });

  const out = [];
  for (const url of urls) {
    const slug = slugOf(url);
    const page = await ctx.newPage();
    const apiStart = api.length;
    let err = null;
    try {
      await page.goto(url, { waitUntil:'networkidle', timeout:60000 });
    } catch(e){ err = String(e).slice(0,150); }
    await page.waitForTimeout(2500);
    // Consent-Dialog killen falls doch da
    await page.evaluate(() => { const d=document.getElementById('CybotCookiebotDialog'); if(d) d.remove();
      document.querySelectorAll('#CybotCookiebotDialogBodyUnderlay').forEach(e=>e.remove()); }).catch(()=>{});
    // "Mehr laden" mehrfach klicken
    for (let i=0;i<8;i++){
      const clicked = await page.evaluate(() => {
        const b=[...document.querySelectorAll('button,a')].find(x=>/mehr laden|weitere termine laden/i.test(x.textContent||''));
        if(b && b.offsetParent!==null){ b.click(); return true;} return false;
      }).catch(()=>false);
      if(!clicked) break;
      await page.waitForTimeout(1800);
    }
    await page.waitForTimeout(1200);

    const html = await page.content();
    fs.writeFileSync(`scrape/html/${slug}.rendered.html`, html);

    const data = await page.evaluate(() => {
      const gt = e => (e?.innerText||'').replace(/\n{3,}/g,'\n\n').trim();
      const meta = n => document.querySelector(`meta[name="${n}"]`)?.content || '';
      return {
        title: document.title,
        description: meta('description'),
        h: [...document.querySelectorAll('h1,h2,h3,h4')].map(h=>[h.tagName,h.innerText.trim()]).filter(x=>x[1]),
        text: gt(document.body),
        imgs: [...document.querySelectorAll('img')].map(i=>({src:i.currentSrc||i.src, alt:i.alt, w:i.naturalWidth, h:i.naturalHeight})).filter(i=>i.src),
        links: [...new Set([...document.querySelectorAll('a[href]')].map(a=>a.href))],
        height: document.body.scrollHeight
      };
    });

    fs.writeFileSync(`scrape/text/${slug}.rendered.txt`,
      `URL: ${url}\nTITLE: ${data.title}\nDESC: ${data.description}\nHEIGHT: ${data.height}px\n${'='.repeat(70)}\n${data.text}\n`);

    try {
      await page.screenshot({ path:`scrape/screens/${slug}.png`, fullPage:true });
    } catch(e){}

    for(let i=apiStart;i<api.length;i++) api[i].page = slug;
    out.push({slug, url, err, ...data, text: undefined, textLen: data.text.length});
    console.log(`${slug.padEnd(40)} ${String(data.text.length).padStart(6)} Zeichen  ${String(data.imgs.length).padStart(3)} Bilder  ${data.height}px ${err?'ERR:'+err:''}`);
    await page.close();
  }
  fs.writeFileSync('scrape/meta/pages-rendered.json', JSON.stringify(out,null,1));
  fs.writeFileSync('scrape/meta/api-calls.json', JSON.stringify(api,null,1));
  await browser.close();
  console.log('FERTIG');
})();
