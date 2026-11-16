import {readFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {chromium} from '@playwright/test';
const folder=new URL('./app/src/main/res/drawable-xhdpi/',import.meta.url);
await mkdir(folder,{recursive:true});
const svg=await readFile(new URL('../design/assets/apaz-bird.svg',import.meta.url),'utf8');
const browser=await chromium.launch({channel:'msedge',headless:true});
try{
 const page=await browser.newPage({viewport:{width:320,height:180},deviceScaleFactor:1});
 await page.setContent('<style>body{margin:0;width:320px;height:180px;display:flex;flex-direction:column;align-items:center;justify-content:center;background:radial-gradient(ellipse at 50% 0,#1d4968,#081423 80%);color:#f5f9ff;font-family:Arial,sans-serif}svg{width:70px;height:64px;margin-bottom:8px}strong{font-size:32px;letter-spacing:-1.3px}span{font-weight:400;color:#b7cfde}</style>'+svg+'<strong>apaz<span>player</span></strong>');
 await page.screenshot({path:fileURLToPath(new URL('apaz_tv_banner.png',folder))});
}finally{await browser.close();}
