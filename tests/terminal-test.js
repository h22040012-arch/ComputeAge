const fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const game=process.argv.find(v=>v.startsWith('--game='))?.slice(7)||path.join(__dirname,'../game');
const read=(f,dir=game)=>fs.readFileSync(path.join(dir,f),'utf8');
require(path.join(game,'sim.js'));require('../game/terminal.js');
const {chromium}=require('playwright');
const sel=(s,id)=>s.jobs.find(j=>j.id===id);
for(let i=1;i<=3;i++){
 const s=Sim.create(i);
 for(const j of s.jobs)for(const n of j.options){
   const code=HPC.build(j,n);
   assert.equal(HPC.check(code,j).gpus,n);
   for(const bad of [code+'\necho no',code.replace('PORT=29500','PORT=0'),code.replace('torchrun','bash'),code.replace('nproc-per-node=8','nproc-per-node=7'),code.replace('OMP_NUM_THREADS=2','OMP_NUM_THREADS=10')])assert(!HPC.check(bad,j).ok);
 }
}
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
 const page=await browser.newPage({viewport:{width:1280,height:720}});
 page.setDefaultTimeout(4000);
 const errors=[];
 page.on('pageerror',e=>{console.error(e);errors.push(String(e))});
 await page.setContent('<!DOCTYPE html><meta charset="utf-8"><style>'+read('game.css',game)+read('panels.css',game)+read('terminal.css')+'</style><dialog open style="width:min(1100px,94vw)"><div id="caption">集群作业工作台</div><div id="content" class="panel-term"></div></dialog><script>'+read('sim.js',game)+'</script><script>'+read('terminal.js')+'</script>');
 await page.evaluate(()=>{
  window.mentor=(h,t)=>{h.textContent=t;h.style.cssText='min-height:58px;padding:10px 16px;background:#1b2a32'};
  window.s=Sim.create();window.count=0;
  window.mount=(id='J104',mode='script')=>window.cleanup=mountTerminal(document.getElementById('content'),s,{id,gpus:1024,mode,policy:'spread',cp:12,pref:1,onChange:()=>window.count++});
  mount();
 });
 const q=x=>page.locator(x),click=k=>q('[data-do="'+k+'"]').click();
 const run=async c=>{await q('input').fill(c);await q('input').press('Enter');return q('.hpc-output').last().textContent()};
 if(process.argv.includes('--image')){
  if(process.argv.includes('--shell'))await click('shell');
  process.stdout.write((await q('dialog').screenshot({type:'jpeg',quality:85})).toString('base64'));return;
 }
 assert.match(await q('textarea').inputValue(),/nodes=128/);
 for(const x of ['order','task','workers','endpoint','cpu']){
  await q('.hpc-practice').selectOption(x);
  assert(await q('[data-do=submit]').isDisabled());
  await click('reset');
  assert(await q('[data-do=submit]').isEnabled());
 }
 for(const tab of ['sample','python','batch']){
  await click(tab);
  const dl=page.waitForEvent('download');await click('save');
  const saved=await dl;
  assert.equal(fs.readFileSync(await saved.path(),'utf8'),await q('textarea').inputValue());
 }
 await click('check');assert.match(await q('.hpc-output').last().textContent(),/未提交作业/);
 assert.doesNotMatch(await run('squeue'),/J104/);
 const before=await page.evaluate(()=>JSON.stringify(s));
 for(const c of ['sbatch J107.sbatch','sbatch J104.sbatch; rm','<b>x</b>','sbatch --gres=gpu:1 J104.sbatch','sbatch -N3 J104.sbatch','sbatch -N2 -N3 J104.sbatch'])await run(c);
 assert.equal(await page.evaluate(()=>JSON.stringify(s)),before);
 await click('script');await click('submit');
 const id=await page.evaluate(()=>s.jobs[3].jobId);
 assert.match(await run('squeue -j'+id),/J104/);
 assert.match(await run('scontrol show job '+id),/RUNNING/);
 assert.match(await run('tail -n 10 slurm-'+id+'.out'),/workers=1024/);
 assert.deepEqual(await page.evaluate(()=>[s.jobs[3].strategy,s.jobs[3].checkpoint,count]),['spread',12,1]);
 assert.match(await run('sbatch -N 640 J105.sbatch'),/PD \(Resources\)/);
 const pid=await page.evaluate(()=>s.jobs[4].jobId);
 assert.match(await run('scancel '+pid),/CANCELLED/);
 assert.match(await run('sacct -X -j '+pid),/CANCELLED/);
 assert.match(await run('sbatch -N 640 J105.sbatch'),/PD \(Resources\)/);
 const id2=await page.evaluate(()=>s.jobs[4].jobId);
 await page.evaluate(()=>{Sim.pause(s,'J101');cleanup();mount('J105','shell')});
 assert.match(await run('squeue -j'+id2),/J105\s+R\s/);
 await run('help');
 for(const width of [1280,920,740,460,360]){
  await page.setViewportSize({width,height:720});
  for(const mode of ['script','shell']){
   await click(mode);
   const sizes=await q('.hpc-work').evaluate(x=>[x.clientWidth,x.scrollWidth,x.clientHeight,x.parentElement.scrollHeight-x.parentElement.clientHeight]);
   console.log(width,mode,...sizes);assert.equal(sizes[0],sizes[1]);
  }
 }
 assert.deepEqual(errors,[]);console.log('PASS');
 } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
