#!/usr/bin/env node
// Read-only project summary and scoped regression runner. Run from any directory.
'use strict';
const {execFileSync,spawnSync}=require('node:child_process');
const fs=require('node:fs');
process.chdir(require('node:path').resolve(__dirname,'..'));
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trimEnd();
const flags=new Set(process.argv.slice(2));
if([...flags].some(k=>!['--status','--all','--plan'].includes(k))){
 console.error('node tools/dev.cjs [--status | --plan | --all]');process.exit(2);
}
const all=['sim-test','studio-test','terminal-test','company-test','decoder-test','v2test','field-test'];
const files=[...new Set([git('diff','HEAD','--name-only','-z'),git('ls-files','--others','--exclude-standard','-z')].join('\0').split('\0').filter(Boolean))];
const routes=[
 [/^game\/(company|hardware)\./,['company-test','field-test','v2test']],
 [/^game\/field\./,['field-test','v2test','company-test']],
 [/^game\/terminal\./,['terminal-test','field-test','v2test']],
 [/^game\/studio\.|^engineering\/iris\//,['studio-test','field-test','v2test']],
 [/^game\/(decoder(-ui)?|lm-builtin)\.|^engineering\/lm\//,['decoder-test','v2test']],
 [/^game\/(academy|map|review|screens|icons|lab)\./,['v2test','field-test','terminal-test','company-test','decoder-test']],
 [/^native\//,['studio-test','v2test','field-test']],
 [/^(docs\/|releases\/)|^[^/]+\.(md|txt)$/i,[]]
];
function related(path){
 const t=path.match(/^tests\/(.+)\.js$/)?.[1];
 if(all.includes(t))return [t];
 return routes.find(([re])=>re.test(path))?.[1]??all;
}
const selected=flags.has('--all')?all:[...new Set(files.flatMap(related))];
if(flags.has('--status')){
 console.log(git('status','-sb','--untracked-files=normal').split('\n').slice(0,15).join('\n'));
 console.log(git('log','-3','--format=%h %s').split('\n').map(s=>s.slice(0,110)).join('\n'));
 if(fs.existsSync('NEXT.md'))console.log(fs.readFileSync('NEXT.md','utf8').slice(0,1200).trim());
}
console.log(files.length+' changed · '+(selected.join(', ')||'no affected JS checks · --all for full suite'));
if(files.some(p=>p.startsWith('native/')))console.log('Native changes · also run .\\native\\build.ps1 -Test on Windows');
if(files.some(p=>p.startsWith('engineering/')))console.log('Engineering changes · separately verify relevant Python/model outputs per GUIDE.md');
if(flags.has('--status')||flags.has('--plan'))process.exit(0);
for(const name of selected){
 const start=Date.now();
 const r=spawnSync(process.execPath,['tests/'+name+'.js'],{encoding:'utf8',timeout:180000,maxBuffer:4*1024*1024});
 const pass=r.status===0;
 console.log((pass?'PASS ':'FAIL ')+name+' '+((Date.now()-start)/1000).toFixed(1)+'s');
 if(!pass){
  console.error([r.error?.message,r.stdout,r.stderr].filter(Boolean).join('\n').slice(-1600));
  process.exitCode=1;
 }
}
