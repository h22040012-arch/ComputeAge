'use strict';
const {chromium}=require('playwright'),path=require('node:path'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
(async()=>{
const browser=await chromium.launch({channel:'chrome',headless:true});
const page=await browser.newPage({viewport:{width:1280,height:720}});page.setDefaultTimeout(4500);
const errors=[];
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});page.on('pageerror',e=>errors.push(e.stack));
const click=async a=>page.locator((await page.locator("dialog[open]").count()?"#dialog ":"#shell ")+'[data-a="'+a+'"]:visible').last().click();
const check=async cond=>assert(await page.evaluate(cond),cond);
try {
 await page.goto(pathToFileURL(path.join(__dirname,'../game/index.html')).href);
 await check("s.level===1&&selected==='J104'&&!$('guide').hidden");
 await click('hideguide');await page.reload();await check("!career.hints&&$('guide').hidden");
 await click('showguide');await click('gpus:32');await check('preview().mem===82.5&&career.mentorTrack===1&&!preview().ok');
 await click('details');await page.click('.ca-estimate summary');await check("$('calc-info').innerText.includes('82.50 GB')");
 await page.selectOption('#calc-gpu','1280');await check("$('calc-info').innerText.includes('56.91 GB')");
 await page.selectOption('#checkpoint','5');await click('apply');await check('cp===5&&gpus===1280');
 await click('gpus:1280');await click('policy:spread');const spread=await page.evaluate(()=>preview().eta);
 await click('policy:pack');await check('career.mentorTrack===4&&preview().eta<'+spread);
 await click('script');await check("document.querySelector('textarea').value.includes('--nodes=160')");
 await page.click('[data-do=submit]');await check("s.jobs[3].status==='running'&&s.jobs[3].jobId>0");
 if(await page.locator('dialog[open]').count())await click('close');
 await click('monitor');await check('career.mentorTrack===6');await click('close');await page.evaluate(()=>setSpeed(0));
 await click('academy');await click('trycase:0');await check("!career.lessons[0]");
 for(let k=0;k<4;k++){await click('course:'+k);for(const n of await page.evaluate(k=>lessons[k].tasks.map(t=>t[3]),k)) await click('trycase:'+n)}
 await click('close');await page.reload();await check('Object.values(career.lessons).join()==="3,3,3,3"&&speed===0');
 await page.evaluate(()=>{fresh(1);while(!s.finished)eventTick()});await check('s.finished&&!s.won&&dlg.open');
 for(const i of [1,2,3,1]){
 await page.evaluate(level=>{
 fresh(level);let counter=0;while(!s.finished&&counter++<400){
 if(s.minute%5===0){
 for(const p of s.pods)if(p.fault&&!p.repair)act('repair:'+p.id);
 for(const j of jobsIn(0).filter(ready).sort((a,b)=>a.deadline-b.deadline)){
 const list=j.options.map(g=>({g,...Sim.preview(s,j.id,g)})).filter(v=>v.ok&&s.minute+v.eta<=j.deadline);
 const n=list.find(v=>s.minute+v.eta+9<=j.deadline)||list.at(-1);
 if(n){act('tab:0');act('job:'+j.id);act('gpus:'+n.g);act('deploy');}
 }}
 eventTick();
 }
 },i);
 console.log(await page.evaluate(()=>[s.title,s.done,s.minute,s.credits,s.won,s.award]));await check('s.won&&dlg.open&&screen==="end"');
 if(i===3){await click('review');await check('document.querySelectorAll("tbody tr").length>=14');await click('end')}
 }
 await page.reload();await check("s.won&&dlg.open&&screen==='end'&&s.award===0&&career.company.rewards.every(Boolean)");
 assert.deepEqual(errors,[]);console.log('Mentor, resource math, case studies, defeat, stages and awards passed.');
} catch(e){console.error(errors.slice(0,5));throw e}finally{await browser.close()}
})();
