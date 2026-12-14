'use strict';
const {chromium}=require('playwright'),path=require('node:path'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
const api=require('../game/decoder.js'), a=require('../engineering/lm/decoder.json');
(async()=>{
 await api.validate(a);
 const bad=structuredClone(a);bad.tensors['pos.weight'][0]=0;await assert.rejects(api.validate(bad));
 const records=api.parseTrace(a.trace);
 assert.equal(records.steps.length,240);assert.deepEqual(records.resumes,[120]);
 const broken=structuredClone(a.trace);broken[7].step=22;assert.throws(()=>api.parseTrace(broken));
 for(const s of a.samples){
  const r=api.generate(a,s.prompt);
  assert.equal(r.output,s.output);assert(Math.abs(r.trace[0].p-s.first_probability)<1e-5);
 }
 const browser=await chromium.launch({channel:'chrome',headless:true});
 const page=await browser.newPage({viewport:{width:1440,height:900}});page.setDefaultTimeout(5000);
 const errors=[];page.on('pageerror',e=>{console.error(e);errors.push(e.stack)});
 try{
 await page.goto(pathToFileURL(path.join(__dirname,'../game/index.html')).href);
 await page.keyboard.press('l');await page.click('[data-ml=page3]');
 await page.waitForSelector('.lm-output button');await page.mouse.move(10,10);
 if(process.argv[2])await page.screenshot({path:process.argv[2]});
 const out=()=>page.locator('.lm-output').innerText().then(x=>x.replace(/\s/g,''));
 assert.equal(await out(),'queue↵');
 await page.click('[data-state="CD"]');assert.equal(await out(),'archive↵');
 await page.locator('.lm-output button').nth(1).click();
 assert.equal(await page.locator('.lm-top b').first().textContent(),'r');
 await page.fill('.lm-prompt','job=8024 state=R next=');await page.click('[data-lm=run]');assert.equal(await out(),'monitor↵');
 await page.setViewportSize({width:1280,height:720});
 const load=filename=>page.setInputFiles('[data-lm=file]',path.join(__dirname,'../engineering/lm',filename));
 await load('train.jsonl');await page.waitForSelector('.ml-empty');await load('decoder.json');
 await page.waitForSelector('.lm-output button');assert.equal(await out(),'monitor↵');
 await page.locator('[data-lm=slider]').press('Home');assert.match(await page.locator('[data-lm=step]').innerText(),/STEP 1 /);
 await page.click('[data-ml=page0]');await page.click('[data-ml=train]');await page.waitForSelector('.ml-chart');
 assert.deepEqual(errors,[]);console.log('PASS PyTorch/JS parity + import + inference UI + re-train Iris');
 }finally{await browser.close()}
})();
