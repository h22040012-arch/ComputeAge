
const fs=require('fs'),assert=require('node:assert/strict'),{chromium}=require('playwright'),path=require('path'),vm=require('vm');
const src=fs.readFileSync(path.join(__dirname,'../game/company.js'),'utf8');
const g={window:{}};
const hardware=fs.readFileSync(path.join(__dirname,'../game/hardware.js'),'utf8');
vm.runInNewContext(hardware,g);
vm.runInNewContext(src,g);
const {create,summary,advance,recruit,purchase,quote,award}=g.window.Company;
for(const m of g.window.GameGPU.items){
 const account=create();account.cents=1e9;
 if(!m.rph)assert(!purchase(account,m.index,1,1));
 assert(purchase(account,m.index,1,m.rph?1:0));
 advance(account,7);
 assert.equal(summary(account).gpus,8+m.cards);
 assert.equal(account.orders.length,0);
 assert.equal(account.ai[m.index],(m.index===0?3:0)+(m.rph?1:0));
 assert(Number.isSafeInteger(quote(account).net));
}
const c=create(),d=create();
assert.equal(summary(c).gpus,8);
assert(!purchase(c,1,1,4));
assert(!purchase(c,0,-2,4));
assert(purchase(c,0,1,4));assert(!purchase(c,0,1,4));
advance(c,1);assert.equal(summary(c).gpus,8);
advance(c,1);assert.equal(summary(c).gpus,16);assert.equal(c.ai[0],7);
for(let i=1;i<=3;i++){assert(award(c,i)>0);assert.equal(award(c,i),0)}
assert(!award(c,4));assert(!award(c,1.5));
assert(recruit(c,0,true));assert(!recruit(c,0,true));
const scaled=quote(c);recruit(c,0,false);assert(quote(c).capacity<scaled.capacity);
for(let i=0;i<7;i++)advance(d,30);
console.log('starter 7 months',summary(d));
assert(purchase(d,1,1,4));
for(let i=0;i<18;i++)advance(d,30);
assert(purchase(d,2,1,4));
const e=JSON.parse(JSON.stringify(d));advance(d,30);for(let i=0;i<30;i++)advance(e,1);
assert.equal(d.cents,e.cents);assert.deepEqual(d.stock.slice().join(),e.stock.join());
for(let i=0;i<300;i++){
 const k=i%3;
 if(i%7===0)purchase(d,k,Math.min(12,1+Math.floor(i/20)),k*4);
 d.api=(i+1)%3;d.cloud=k;
 d.ai=d.stock.map(n=>n*(i%9));
 const q=quote(d);assert(q.hours<=(q.gpus-q.ai)*24);assert(q.load>=0&&q.load<=1);
 assert(q.calls<=q.need&&q.calls<=q.capacity);assert(q.api===q.input+q.output);
 const b=advance(d,30);assert(b.days===30);
 assert.equal(d.cents,23800000+d.net+d.grants-d.paid);assert(Number.isSafeInteger(d.cents));
 assert(d.log.length<=80&&d.history.length<=30);
}
console.log('9,000 days',summary(d));
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
 const page=await browser.newPage({viewport:{width:1280,height:720}});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.stack));page.setDefaultTimeout(2000);
 const folder=path.resolve(__dirname,'../game');
 const css=fs.readFileSync(path.join(__dirname,'../game/company.css'),'utf8').replace('url(rack.png)','url(data:image/png;base64,'+fs.readFileSync(path.join(folder,'rack.png')).toString('base64')+')');
 await page.setContent('<dialog id="dialog" style="width:1140px"><div id="caption">公司经营</div><div id="content"></div></dialog>');
 for(const f of ['game.css','panels.css'])await page.addStyleTag({path:path.join(folder,f)});
 await page.addStyleTag({content:css});
 await page.addStyleTag({path:path.join(folder,'field.css')});
 await page.addScriptTag({content:hardware});
 await page.addScriptTag({content:src});
 await page.evaluate(()=>{
  window.c=Company.create();window.saves=0;
  window.mount=tab=>Company.mount(document.getElementById('content'),c,{save(){window.saved=JSON.stringify(c);window.saves++},tab});
  window.closeCo=mount('overview');document.querySelector('dialog').showModal();
 });
 const act=a=>page.locator(`[data-co="${a}"]`).first().click();
 const verify=async expr=>assert(await page.evaluate(expr),expr);
 const layout=async name=>{
  const size=await page.evaluate(()=>{const el=document.querySelector('#content');return [el.scrollWidth-el.clientWidth,el.scrollHeight-el.clientHeight,el.clientHeight]});
  console.log(name,size);assert.equal(size[0],0);
  if(process.argv.includes(name))console.log('IMAGE:'+(await page.screenshot({type:'jpeg',quality:85})).toString('base64'));
 };
 await layout('home');
 await act('tab:shop');await layout('shop');
 await act('askbuy');await act('cancel');await verify('c.orders.length===0');
 await act('askbuy');await act('buy');await verify('c.orders.length===1 && c.cents===1800000');
 await act('next:1');await verify('c.stock[0]===1');await act('next:1');await verify('c.stock[0]===2');
 await act('tab:cloud');await layout('cloud');
 await act('rate:2');await act('split:0');await act('next:7');await verify('!c.log[0].bill.api&&c.log[0].bill.cloud>0');
 await act('tab:api');await act('split:2');await act('next:1');await verify('!c.log[0].bill.cloud && c.log[0].bill.api>0');
 await act('alloc:0:-1');await verify('c.ai[0]===15');
 await page.locator('input').press('ArrowLeft');await verify('c.ai[0]===14');
 await layout('api');
 await act('tab:team');await layout('team');
 await act('hire:2');await act('askfire:2');await act('cancel');await verify('c.hired[2]');
 await act('askfire:2');await act('fire:2');await verify('!c.hired[2]');
 await act('next:30');await layout('after');
 await page.evaluate(()=>{closeCo();window.c=JSON.parse(saved);window.closeCo=mount('ledger')});
 await layout('ledger');
 await page.evaluate(()=>{c.stock=[25,25,25];c.ai=[100,100,100]});
 for(const w of [1280,1024,900]){
  await page.setViewportSize({width:w,height:720});
  for(const tab of ['overview','shop','cloud','api','team','ledger']){await act('tab:'+tab);await layout(w+tab)}
 }
 assert.deepEqual(errors,[]);
 console.log('PASS');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
