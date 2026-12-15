'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
require('../game/hardware');
const {items,estimate}=GameGPU;
assert.equal(new Set(items.map(m=>m.id)).size,50);
assert.deepEqual([0,1,2].map(g=>items.filter(m=>m.group===g).length),[14,5,31]);
const card=items.find(m=>m.id==='RTX 3090');
assert.equal(estimate(card,0,8192,4).cache,1.75);
assert.equal(estimate(card,0,8192,4).state,'fit');
assert.equal(estimate(card,0,8192,12).state,'batch');
assert.equal(estimate(card,2,2500).state,'weights');
assert.equal(estimate(card,0,2500).slot,2512);
assert.throws(()=>estimate(card,0,-10));
for(const m of items){
 assert.match(m.source,/^https:\/\//);
 assert(m.price>0&&m.kW>0&&[1,8].includes(m.cards));
 assert.equal(!!m.rph,estimate(m,2,2500).state==='fit',m.id);
}
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true});
 const page=await b.newPage({viewport:{width:1280,height:720}});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.setDefaultTimeout(4200);
 const click=q=>page.click(q),ed=a=>click('[data-ed="'+a+'"]'),co=a=>click('[data-co="'+a+'"]');
 const set=(k,v)=>page.selectOption('[data-param="'+k+'"]',String(v));
 const validate=async ok=>{
  await ed('verify');
  assert.equal((await page.textContent('.ed-lab [role=status]')).includes('通过')&&
   (await page.textContent('.ed-lab [role=status]')).includes('✓'),ok);
 };
 try{
  await page.goto(pathToFileURL(path.resolve(__dirname,'../game/index.html')).href);
  const old=await page.evaluate(()=>{
   const c=career.company;
   c.version=1;c.stock=[1,2,0];c.ai=[3,1,0];
   c.orders=[{i:2,due:7,count:1,ai:4}];
   const raw=JSON.stringify({s,career});
   localStorage.setItem('computeAge.v2.0',raw);
   localStorage.removeItem('computeAge.v3.0');return raw;
  });
  await page.reload();
  assert.deepEqual(await page.evaluate(()=>[career.company.stock.length,career.company.stock[1],career.company.orders[0].i]),[50,2,2]);
  await page.keyboard.press('g');
  assert.equal(await page.locator('.co-catalog [data-co]').count(),50);
  await page.fill('[data-search]','3090');await co('model:'+card.index);await co('pin');
  await page.fill('[data-search]','4090');await co('model:'+items.find(m=>m.id==='RTX 4090').index);
  assert.match(await page.textContent('.co-compare'),/3090/);
  await co('clear');await page.selectOption('[data-filter=brand]','AMD');
  assert.equal(await page.locator('.co-catalog [data-co]').count(),9);
  await click('[data-a^="sizing:"]');assert.equal(await page.inputValue('[data-param=profile]'),'2');
  await ed('reset');await validate(false);await set('gpu',card.index);await set('len',8192);await validate(true);
  await ed('tab:1');await set('peak',3);await set('acc',1);await validate(false);await set('mode',2);await validate(true);
  await ed('tab:2');await validate(false);await ed('locate');
  const area='.ed-lab textarea';
  const half=(await page.inputValue(area)).replace('nproc-per-node=16','nproc-per-node=8');
  await page.fill(area,half);await validate(false);assert.match(await page.textContent('.ed-coach'),/localhost/);
  await page.fill(area,half.replace('localhost:','$ADDR:'));await validate(true);
  await ed('tab:3');await set('seq',3);await set('fix',2);await validate(false);await set('fix',1);await validate(true);
  await ed('tab:4');await ed('fit');await page.waitForFunction(()=>document.querySelector('[data-ed=fit]').textContent==='重新训练');
  await validate(false);assert.match(await page.textContent('.ed-lab section pre'),/4 个/);
  const fix=JSON.parse(await page.inputValue(area));fix.inputs[0].shape[0]=2;
  await page.fill(area,JSON.stringify({...fix,outputs:[{name:'labels'}]}));await validate(false);
  await page.fill(area,JSON.stringify(fix));await validate(true);
  assert.match(await page.textContent('.ed-lab section pre'),/probabilities/);
  await click('.ed-coach button');await page.reload();await page.keyboard.press('k');
  assert.match(await page.textContent('.ed-tabs'),/5 \/ 5/);assert.equal(await page.locator('.ed-coach img').count(),0);
  assert.equal(await page.evaluate(()=>localStorage.getItem('computeAge.v2.0')),old);
  for(const width of [1100,1280,1440]){
   await page.setViewportSize({width,height:720});
   for(const view of ['shop','field']){
    await page.evaluate(v=>show(v),view);
    assert(await page.evaluate(()=>$('content').scrollWidth<=$('content').clientWidth+1),view+' width '+width);
   }
  }
  assert.deepEqual(errors,[]);
  console.log('PASS · 50 GPU specifications, sizing, migration, shop and 5 engineering exercises');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
