/* Append-only SKU list. Indices are persisted in version 0.2 saves.
   mem, memory technology and board power are vendor specifications.
   Node price, host allowance, demand, rates and throughput are scenario assumptions. */
(function(root){
'use strict';
const G=1024**3;
const profiles=[
 {name:'Qwen2.5-7B-Instruct',params:7.61,layers:28,kv:4,dim:128},
 {name:'Qwen2.5-14B-Instruct',params:14.7,layers:48,kv:8,dim:128},
 {name:'Qwen2.5-32B-Instruct',params:32.5,layers:64,kv:8,dim:128}
];
function estimate(m,profile=0,length=8192,streams=1) {
 const p=profiles[profile];
 if(!p||!Number.isInteger(length)||length<1||length>32768||!Number.isInteger(streams)||streams<1||streams>256)throw RangeError('参数超出练习范围');
 // Single GPU, FP16 parameters & KV, no shared prefix, 16-token blocks.
 const weights=p.params*1e9*2/G, runtime=2, usable=m.mem*1e9*.90/G;
 const stride=2*p.layers*p.kv*p.dim*2;
 const slot=Math.ceil(length/16)*16, cache=slot*stride*streams/G;
 const budget=Math.max(0,Math.floor((usable-weights-runtime)*G/stride/16)*16);
 const max=Math.floor(budget/slot),used=weights+runtime+cache;
 const state=weights+runtime>usable?'weights':max===0?'length':max<streams?'batch':'fit';
 return {weights,runtime,usable,cache,stride,slot,budget,max,used,free:usable-used,state};
}
const nvidia='https://www.nvidia.com/en-us/',nvdc=nvidia+'data-center/',amd='https://www.amd.com/en/products/';
const geforce=nvidia+'geforce/graphics-cards/compare/',pro=nvidia+'products/workstations/professional-desktop-gpus/';
const groups=['数据中心','工作站','桌面独显'],items=[];
function add(id,brand,group,arch,mem,type,w,source,usd,rate,extra={}){
 const cards=extra.cards||1, index=items.length, dgx=!!extra.cpu;
 const form=dgx?'DGX 整机':cards===8?'八卡节点':'单卡节点';
 const m={id,brand,group,arch,mem,type,w,source,cards,form,price:usd*100,hr:rate,
  bids:[154,143,128][index]||Math.round(cards*(group===0?16:group===1?13:10)),
  lead:cards===8?4:group===0?3:group===1?2:1,
  kW:(w*cards+(cards===8?1650:130))/1000,fee:cards===8?3800:group===0?410:group===1?260:145,
  rph:0,backend:brand==='AMD'?'ROCm':brand==='Intel'?'XPU / oneAPI':'CUDA',
  label:dgx?'DGX '+id:id,index,...extra};
 if(m.rph&&estimate(m,2,2500,1).state!=='fit')throw Error(id+' does not fit the service');
 items.push(Object.freeze(m));
}
function dgx(id,arch,mem,type,kW,cpu,net,ru,usd,hr,lead,rph){
 const key='dgx'+id.toLowerCase();
 add(id,'NVIDIA',0,arch,mem,type,null,'https://docs.nvidia.com/dgx/'+key+'-user-guide/introduction-to-'+key+'.html',usd,hr,{cards:8,kW,cpu,net,ru,lead,rph});
}
dgx('H100','Hopper',80,'HBM3',10.2,'8480C',400,8,220000,399,2,3800);
dgx('B200','Blackwell',180,'HBM3e',14.3,'8570',400,10,360000,929,4,8200);
dgx('B300','Blackwell Ultra',288,'HBM3e',15,'6776P',800,10,490000,1149,6,11600);
add('H200 SXM','NVIDIA',0,'Hopper',141,'HBM3e',700,nvdc+'h200/',275000,525,{cards:8,rph:5100});
add('A100 SXM','NVIDIA',0,'Ampere',80,'HBM2e',400,nvdc+'a100/',107000,215,{cards:8,rph:1950});
add('L40S','NVIDIA',0,'Ada Lovelace',48,'GDDR6',350,nvdc+'l40s/',10500,136);
add('L4','NVIDIA',0,'Ada Lovelace',24,'GDDR6',72,nvdc+'l4/',3200,58);
add('A40','NVIDIA',0,'Ampere',48,'GDDR6',300,nvdc+'a40/',5800,90);
add('A10','NVIDIA',0,'Ampere',24,'GDDR6',150,nvdc+'products/a10-gpu/',3400,53);
add('Tesla T4','NVIDIA',0,'Turing',16,'GDDR6',70,'https://www.nvidia.com/content/dam/en-zz/Solutions/Data-Center/tesla-product-literature/T4%20Product%20Brief.pdf',1400,32);
add('Tesla V100 SXM2','NVIDIA',0,'Volta',32,'HBM2',300,'https://images.nvidia.com/content/technologies/volta/pdf/tesla-volta-v100-datasheet.pdf',31500,82,{cards:8});
function instinct(id,mem,type,w,usd,hr,rph){
 const newest=id==='MI355X';
 add('Instinct '+id,'AMD',0,newest?'CDNA 4':'CDNA 3',mem,type,w,amd+'accelerators/instinct/'+(newest?'mi350':'mi300')+'/'+id.toLowerCase()+'.html',usd,hr,{cards:8,rph,lead:5});
}
instinct('MI300X',192,'HBM3',750,192000,345,3600);
instinct('MI325X',256,'HBM3e',1000,247000,426,4450);
instinct('MI355X',288,'HBM3e',1400,322000,610,6550);
function ws(id,arch,mem,type,w,usd,rate,rph=0){add(id,'NVIDIA',1,arch,mem,type,w,pro,usd,rate,{rph})}
ws('RTX PRO 6000 Blackwell','Blackwell · Workstation Edition',96,'GDDR7 ECC',600,10900,223,2120);
ws('RTX 6000 Ada','Ada Lovelace',48,'GDDR6 ECC',300,6900,126);
ws('RTX A6000','Ampere',48,'GDDR6 ECC',300,4950,82);
ws('RTX A5000','Ampere',24,'GDDR6 ECC',230,2430,52);
ws('RTX A4000','Ampere',16,'GDDR6 ECC',140,1450,34);
function gf(name,mem,w,usd,rate,type){
 const gen=name.slice(0,2),arch=({'50':'Blackwell','40':'Ada Lovelace','30':'Ampere','20':'Turing','16':'Turing'})[gen];
 add((gen==='16'?'GTX ':'RTX ')+name,'NVIDIA',2,arch,mem,type||(gen==='50'?'GDDR7':'GDDR6'),w,geforce,usd,rate);
}
gf('5090',32,575,3650,105);gf('5080',16,360,2020,65);gf('5070 Ti',16,300,1630,54);
gf('5070',12,250,1190,39);gf('5060 Ti',16,180,1020,36);gf('5060',8,145,840,24);
gf('4090',24,450,2650,84,'GDDR6X');gf('4080 SUPER',16,320,1660,54,'GDDR6X');
gf('4080',16,320,1590,52,'GDDR6X');gf('4070 Ti SUPER',16,285,1450,49,'GDDR6X');
gf('4070 Ti',12,285,1340,42,'GDDR6X');gf('4070 SUPER',12,220,1120,39,'GDDR6X');
gf('4070',12,200,1040,35,'GDDR6X');gf('4060 Ti',16,165,960,34);gf('4060',8,115,760,22);
gf('3090',24,350,1480,53,'GDDR6X');gf('3080',10,320,980,32,'GDDR6X');
gf('3070',8,220,790,24);gf('3060 Ti',8,200,740,22);gf('3060',12,170,690,24);
gf('3050',8,130,590,16);gf('2060',6,160,500,13);gf('1660 SUPER',6,125,445,12);
gf('1650',4,75,390,9,'GDDR5');
function rx(id,mem,w,usd,rate,slug){
 const gen=id[0];
 add('RX '+id,'AMD',2,'RDNA '+({'9':4,'7':3,'6':2})[gen],mem,'GDDR6',w,
  amd+'graphics/desktops/radeon/'+gen+'000-series/amd-radeon-rx-'+slug+'.html',usd,rate);
}
rx('9070 XT',16,304,1380,44,'9070xt');rx('7900 XTX',24,355,1510,49,'7900xtx');
rx('7800 XT',16,263,1040,32,'7800-xt');rx('7600',8,165,710,20,'7600');
rx('6700 XT',12,230,730,21,'6700-xt');rx('6600',8,132,550,15,'6600');
add('Arc B580','Intel',2,'Xe2',12,'GDDR6',190,'https://www.intel.com/content/www/us/en/products/sku/241598/intel-arc-b580-graphics/specifications.html',730,24);
if(items.length!==50||new Set(items.map(m=>m.id)).size!==50)throw Error('GPU catalog check failed');
root.GameGPU=Object.freeze({items:Object.freeze(items),profiles,groups,estimate});
})(typeof window==='undefined'?globalThis:window);
