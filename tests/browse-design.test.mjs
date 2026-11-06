import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {chromium} from '@playwright/test';

test('header tools, carousel arrows and real category filtering work at desktop and mobile sizes',async()=>{
 const root=resolve('design'),source='a'.repeat(32),requests=[],errors=[];
 const items=kind=>Array.from({length:kind==='movies'?3:2},(_,i)=>({id:(kind==='movies'?'b':'c').repeat(23)+(i+1),name:(kind==='movies'?'Film ':'Série ')+(i+1),category:kind==='movies'?(i?'Action':'Découverte'):'Drame',year:'2026',hasPoster:true}));
 const server=createServer(async(req,res)=>{try{const path=new URL(req.url,'http://localhost').pathname;const file=resolve(root,'.'+(path==='/'?'/index.html':path));if(!file.startsWith(root))throw Error();res.setHeader('Content-Type',({'.js':'text/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml'})[extname(file)]||'application/octet-stream');res.end(await readFile(file));}catch{res.statusCode=404;res.end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
  const context=await browser.newContext({viewport:{width:1920,height:1080}});
  await context.addInitScript(id=>localStorage.setItem('apaz-active-source',JSON.stringify(id)),source);
  await context.route('**/api/**',route=>{const path=new URL(route.request().url());requests.push(path.pathname+path.search);if(path.pathname.endsWith('/poster'))return route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="600" height="900"><defs><linearGradient id="g"><stop stop-color="#174a65"/><stop offset="1" stop-color="#a97862"/></linearGradient></defs><path fill="url(#g)" d="M0 0h600v900H0z"/></svg>'});if(path.pathname==='/api/sources')return route.fulfill({json:{sources:[{id:source,name:'Source de contrôle',type:'xtream',channelCount:2,categories:[{name:'France',count:2}]}]}});const kind=path.pathname.split('/').pop();let list=kind==='channels'?[{id:'d'.repeat(24),name:'Chaîne de contrôle',category:'France'}]:items(kind);if(path.searchParams.get('category'))list=list.filter(i=>i.category===path.searchParams.get('category'));return route.fulfill({json:{items:list,categories:kind==='movies'?[{name:'Découverte',count:1},{name:'Action',count:2}]:[{name:'Drame',count:2}],total:list.length,catalogueTotal:list.length,page:1,pageSize:50}});});
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));await page.goto(url);await page.locator('.feature-copy h1').filter({hasText:'Film 1'}).waitFor();
  assert.equal(await page.locator('.avatar').count(),0);assert.equal(await page.locator('#category-shortcut circle').count(),9);
  const header=await page.locator('.sidebar').boundingBox(),clock=await page.locator('#clock').boundingBox();assert.ok(clock.y>=header.y&&clock.y+clock.height<=header.y+header.height);
  await page.getByRole('button',{name:'Sélection suivante',exact:true}).click();assert.equal(await page.locator('.feature-copy h1').innerText(),'Film 2');
  await page.getByRole('button',{name:'Sélection précédente',exact:true}).click();assert.equal(await page.locator('.feature-copy h1').innerText(),'Film 1');
  await page.getByRole('button',{name:'Sélection précédente',exact:true}).click();assert.equal(await page.locator('.feature-copy h1').innerText(),'Série 2');
  await page.getByRole('button',{name:'Sélection suivante',exact:true}).focus();await page.keyboard.press('Enter');assert.equal(await page.locator('.feature-copy h1').innerText(),'Film 1');
  await mkdir('.local/design-preview',{recursive:true});await page.screenshot({path:'.local/design-preview/home-desktop.png'});
  await page.getByRole('button',{name:'Explorer les catégories'}).click();await page.locator('.category-card[data-name="Action"]').waitFor();assert.equal(await page.locator('#category-shortcut').getAttribute('aria-current'),'page');
  await page.locator('#category-search').fill('drame');assert.equal(await page.locator('.category-card').count(),1);await page.locator('#category-search').fill('');
  await page.screenshot({path:'.local/design-preview/categories-desktop.png'});
  await page.locator('.category-card[data-kind="movies"][data-name="Action"]').click();await page.waitForFunction(()=>document.getElementById('library-category')?.value==='Action');assert.ok(requests.some(p=>p.includes('/movies?')&&p.includes('category=Action')));
  await page.getByRole('button',{name:'Explorer les catégories'}).click();await page.locator('.category-card[data-name="France"]').click();await page.waitForFunction(()=>document.getElementById('source-category')?.value==='France');assert.ok(requests.some(p=>p.includes('/channels?')&&p.includes('category=France')));
  for(const width of [1280,1024,390,360]){await page.setViewportSize({width,height:900});await page.locator('.nav-button[data-id="accueil"]').click();await page.locator('.feature-hero').waitFor();assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));const button=await page.locator('#category-shortcut').boundingBox();assert.ok(button.x>=0&&button.x+button.width<=width);await page.getByRole('button',{name:'Sélection suivante',exact:true}).click();await page.getByRole('button',{name:'Explorer les catégories'}).click();await page.locator('.category-card').first().waitFor();assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));if(width===390)await page.screenshot({path:'.local/design-preview/categories-mobile.png'});}
  await page.locator('.mobile-more').click();
  await page.locator('#dialog').getByRole('button',{name:'Paramètres',exact:true}).click();
  assert.equal(await page.locator('#platform-select,#live-player-select,#vod-player-select').count(),0);
  await page.getByRole('button',{name:'Violet',exact:true}).click();
  assert.equal(await page.getByRole('button',{name:'Violet',exact:true}).getAttribute('aria-pressed'),'true');
  assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()),'#b18cff');
  await page.reload();
  await page.locator('.feature-hero').waitFor();
  assert.equal(await page.locator('html').getAttribute('data-theme'),'violet');
  await page.getByRole('button',{name:'Explorer les catégories'}).click();
  await page.locator('.category-card[data-name="Action"]').waitFor();
  await page.locator('.mobile-more').click();
  await page.locator('#dialog').getByRole('button',{name:'Paramètres',exact:true}).click();
  assert.equal(await page.getByRole('button',{name:'Violet',exact:true}).getAttribute('aria-pressed'),'true');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await page.screenshot({path:'.local/design-preview/settings-mobile.png'});
  await page.setViewportSize({width:1920,height:1080});
  await page.screenshot({path:'.local/design-preview/settings-desktop.png'});
  assert.deepEqual(errors,[]);
 }finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
});
