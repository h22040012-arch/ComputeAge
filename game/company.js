(function(){

'use strict';
// All balances and bills are integer US cents. All game time advances on demand.
const catalog=window.GameGPU,machines=catalog.items;
const allocated=(m,n,ratio)=>m.rph?Math.floor(n*m.cards*ratio/2):0;
const defaults=()=>({text:'',brand:'all',group:'all',sort:'default',kind:'all',mem:0});
function upgrade(c){
 if(c.version===2&&c.stock.length===machines.length&&c.ai.length===machines.length)return c;
 c.stock=machines.map((_,i)=>c.stock[i]||0);
 c.ai=machines.map((m,i)=>m.rph?Math.min(c.ai[i]||0,c.stock[i]*m.cards):0);
 c.version=2;return c;
}
const engineers = [
 {name:'陈映',role:'推理工程师',badge:'api',wage:15000,skill:'连续批处理',effect:'每卡 API 吞吐 +28%',note:'请求量超过产能时，能从同一批卡接下更多订单。'},
 {name:'周启',role:'云平台工程师',badge:'cloud',wage:13000,skill:'弹性调度',effect:'可出租时间 94% → 99%',note:'加快镜像切换和实例回收，同时增加 20% 的云租需求。'},
 {name:'许南',role:'解决方案工程师',badge:'team',wage:18000,skill:'企业接入',effect:'API 客户需求 +45%',note:'对接企业知识库和客服系统，适合推理卡有富余的团队。'},
 {name:'陆遥',role:'机房工程师',badge:'bolt',wage:10000,skill:'冷通道封闭',effect:'机房 PUE 1.35 → 1.15',note:'降低制冷耗电，协调托管合同，让机位费下降约 39%。'}
];
const bonus=[1200000,2200000,3600000], start=23800000, MAX=1250;
const plans=['引流价','标准价','高价'], mult=[.8,1,1.25], demand=[1.65,1,.50];
const tabs={overview:'公司总览',cloud:'云算力出租',api:'AI 服务',shop:'显卡商店',team:'工程师',ledger:'财务账本'};
const keys=['hours','calls','cloud','api','power','wages','rent','net','wh','input','output'];
const blank=()=>Object.fromEntries(keys.map(x=>[x,0]));
const sum=a=>a.reduce((x,y)=>x+y,0);
const gpu=c=>sum(c.stock.map((n,i)=>n*machines[i].cards));
const total=c=>sum(c.stock)+sum(c.orders.map(x=>x.count));
const wage=c=>sum(engineers.map((e,i)=>+c.hired[i]*e.wage));
function create(){
 return {version:2,day:1,cents:start,stock:machines.map((_,i)=>i?0:1),ai:machines.map((_,i)=>i?0:3),orders:[],hired:[false,false,false,false],
  cloud:1,api:1,rewards:[false,false,false],turnover:0,net:0,paid:0,grants:0,
  log:[{day:1,title:'创立公司 · 自有 DGX H100 × 1',amount:start,balance:start}],history:[]};
}
function summary(c){return {day:c.day,cash:c.cents/100,gpus:gpu(c),staff:c.hired.filter(Boolean).length}}
function entry(c,title,amount,bill){
 c.cents+=amount;
 c.log.unshift({day:c.day,title,amount,balance:c.cents,bill});
 if(c.log.length>80)c.log.length=80;
}
function award(c,level){
 if(!Number.isInteger(level)||level<1||level>3||c.rewards[level-1])return 0;
 const amount=bonus[level-1];
 c.rewards[level-1]=true;c.grants+=amount;
 entry(c,`第 ${level} 关 · 实训奖金`,amount);
 return amount/100;
}
function quote(c){
 const q=blank(), d=c.day;
 const [inference,ops,sales,facility]=c.hired;
 q.nodes=sum(c.stock);q.gpus=gpu(c);q.ai=sum(c.ai);q.pue=facility?1.15:1.35;
 q.disc=mult[c.cloud];q.inRate=Math.round(40*mult[c.api]);q.outRate=3*q.inRate;
 // Repeat customers are acquired with completed work only.
 q.market=1+Math.pow(c.turnover/19000000,.76)*.90;
 q.capacity=0;q.rentalCap=0;q.requests=0;
 q.items=machines.map((m,i)=>{
  const count=(c.stock[i]||0)*m.cards, ai=m.rph?Math.min(c.ai[i]||0,count):0, cloud=count-ai;
  const maxH=Math.floor(cloud*24*(ops?.99:.94)), rate=Math.round(m.hr*q.disc);
  const bids=Math.round(Math.max(m.bids*q.market,count*5)*(1+.13*Math.sin(d*.34+i)+.08*Math.cos(d*.067+i))*demand[c.cloud]*(ops?1.2:1));
  const hours=Math.min(maxH,bids), calls=Math.floor(ai*m.rph*(inference?1.28:1)*24*.96);
  q.hours+=hours;q.cloud+=hours*rate;q.capacity+=calls;q.rentalCap+=maxH;
  if(count)q.requests+=bids;
  return {count,ai,cloud,maxH,rate,bids,hours,calls};
 });
 q.need=Math.round(348000*q.market*(1+.14*Math.sin(d*.18)+.12*Math.cos(d*.69))*demand[c.api]*(sales?1.45:1));
 q.calls=Math.min(q.need,q.capacity);
 q.input=Math.round(q.calls*q.inRate/500);q.output=Math.round(q.calls*q.outRate/2000);
 q.api=q.input+q.output;
 const apiUse=(q.calls/(q.capacity||1))*.96;
 q.load=(q.hours/24+q.ai*apiUse)/q.gpus;
 q.items.forEach((item,i)=>{
  const used=item.hours/24+item.ai*apiUse;
  const avg=machines[i].kW*(item.count*.18+used*.72)/machines[i].cards;
  q.wh+=Math.round(avg*24000*q.pue);
 });
 q.power=Math.round(q.wh*12/1000);
 q.rent=sum(c.stock.map((n,i)=>n*Math.round(machines[i].fee*(facility?23/38:1))));
 q.wages=wage(c);
 q.net=q.cloud+q.api-q.power-q.rent-q.wages;
 return q;
}
function advance(c,n){
 if(![1,7,30].includes(n))return;
 const b=blank();b.start=c.day;b.arrived=0;
 for(let j=0;j<n;j++){
  const q=quote(c);
  if(c.cents+b.net<0&&q.net<=0)break;
  for(const k of keys)b[k]+=q[k];
  c.turnover+=q.cloud+q.api;c.net+=q.net;
  c.history.push({day:c.day,net:q.net});
  if(c.history.length>30)c.history.shift();
  c.day++;
  c.orders=c.orders.filter(o=>{
   if(o.due>c.day)return true;
   c.stock[o.i]+=o.count;c.ai[o.i]+=o.ai;b.arrived+=o.count;
   return false;
  });
  if(c.cents+b.net<0&&q.net<0)break;
 }
 b.days=c.day-b.start;
 if(b.days)entry(c,`D${b.start}${b.days>1?' – '+(c.day-1):''} · 经营结算${b.arrived?' · 上架 '+b.arrived+' 台':''}`,b.net,b);
 return b;
}
function purchase(c,i,count,ai){
 const m=machines[i];
 if(!m||!Number.isInteger(i)||!Number.isInteger(count)||count<1||count>MAX-total(c)||!Number.isInteger(ai)||ai<0||ai>count*m.cards||(!m.rph&&ai>0)||m.price*count>c.cents)return false;
 const due=c.day+m.lead, same=c.orders.find(o=>o.due===due&&o.i===i);
 if(same){same.count+=count;same.ai+=ai}else c.orders.push({due,i,count,ai});
 c.paid+=count*m.price;
 entry(c,`采购 ${m.label} × ${count} · D${due} 上架`,-m.price*count);
 return true;
}
function recruit(c,i,on){
 const e=engineers[i];
 if(!e||c.hired[i]===on||(on&&c.cents<2*e.wage))return false;
 c.hired[i]=on;
 const cost=on?2*e.wage:0;
 c.paid+=cost;
 entry(c,(on?'聘用 · ':'解聘 · ')+e.name+' / '+e.role,-cost);
 return true;
}

const paths={
 overview:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 cloud:'M7 18H6a4.5 4.5 0 0 1-.5-9 6.8 6.8 0 0 1 13.1 0A4.5 4.5 0 0 1 18 18h-1M12 21V11m-4 4 4-4 4 4',
 api:'M8 5 2 12l6 7m8-14 6 7-6 7m-2-16-4 18',
 shop:'M3 3h2l3 13h11l3-9H6M11 20a1 1 0 1 1-2 0 1 1 0 1 1 2 0m8 0a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
 team:'M12 8a4 4 0 1 0-8 0 4 4 0 1 0 8 0M1.5 21a6.5 6.5 0 0 1 13 0M16 5a3.5 3.5 0 0 1 0 7m1 3q5 0 5 6',
 ledger:'M5 3h14v19l-3-2-4 2-4-2-3 2ZM9 8h6M9 12h6M9 16h3',
 bolt:'M14 2 4 14h7l-1 8 10-13h-7Z',go:'m9 5 7 7-7 7',add:'M4 12h16M12 4v16',
 rack:'M3 4h18v6H3zM3 14h18v6H3zM7 7h3m-3 10h3m6-10h1m-1 10h1',
 trend:'M3 19 9 11l4 4 8-10m-6 0h6v6',
 skip:'M3 4l8 8-8 8M12 4l8 8-8 8',
 check:'M3 12l6 6L21 5'
};
const svg=(id,n=17)=>`<svg width="${n}" height="${n}" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[id]}"/></svg>`;
const num=(x,d=0)=>x.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d});
const money=(x,d=2)=>`${x<0?'−':''}$${num(Math.abs(x)/100,d)}`;
const plus=(x,d=2)=>`${x>0?'+':''}${money(x,d)}`;
const tone=x=>x<0?'co-loss':'co-win';
const percent=x=>Math.round(x*100)+'%';
const btn=(a,t,k='',off=false,extra='')=>`<button type="button" data-co="${a}" class="co-btn ${k}" ${off?'disabled':''} ${extra}>${t}</button>`;
const title=(t,r='')=>`<div class="co-title"><strong>${t}</strong>${r}</div>`;
const line=(t,v,k='')=>`<div class="co-line"><span>${t}</span><b class="${k}">${v}</b></div>`;
const stat=(t,v,k='')=>`<div class="co-stat"><span>${t}</span><b class="${k}">${v}</b></div>`;
const countLabel=(n)=>`${num(n)} 张`;
const tab=(t,title)=>btn('tab:'+t,title+svg('go',13),'co-link');
const metric=(name,value,label)=>`<div class="co-metric"><span>${name}</span><b>${value}</b><span>${label}</span></div>`;
function guide(c,q,t){
 if(c.cents<0)return '公司出现欠款。先解聘收益低于日薪的员工，切到云算力出租，选全部出租和引流价，日净额转正后再结算。';
 const byPage={
  overview: c.day===1?'我们已有一台 8 卡 H100。先点「推进 30 天」收款，再去显卡商店扩容。两项业务共用这 8 张卡，随时可以改分配。':
    c.orders.length?'设备到货当天自动上架。订单指定的卡数会分给 AI，其他卡会出租。可在两项业务里重新分配。':
    q.net<0?'工资和机房托管按天支付。看一看财务账本，精简团队，或把闲卡调到订单多的业务。':'公司只在你推进日期时结算。对照两项业务的需求调价，再用结余采购新节点。受托班次只发一次通关奖金。',
  shop:'先按场景筛选，再核对每台有几张卡。单卡显存决定单副本能否装下，点击「显存试算」计算实际预算。',
  team:'先看「日净额变化」，这里已经扣除了日薪。推理产能不足和客户订单不足，要找不同的工程师。',
  cloud:'出租一张卡一小时就是一个卡时。看各型号的订单和可租卡时，供不应求时可以提价，空闲太多时试试降价。',
  api:'客户使用我们的模型，每次请求分别计收输入和输出费用。客户多就加推理卡，算力有余就降价争取更多请求。',
  ledger:'点开每笔经营结算核对计量和费用。采购、入职费和实训奖金会改变现金余额，单独记账。'
 };return byPage[t];
}
function toolbar(c,q,t){
 return `<div class="co-tabs">${Object.entries(tabs).map(([a,n])=>btn('tab:'+a,svg(a)+n,t===a?'co-active':'',false,`aria-pressed="${t===a}"`)).join('')}</div>
 <div class="co-top">
 ${stat('公司现金 · 美元',money(c.cents),'co-cash '+(c.cents<0?'co-loss':''))}
 ${stat('今日预计净额',plus(q.net),tone(q.net))}
 ${stat('自有 GPU · 在线',countLabel(q.gpus),'co-blue')}
 ${stat('经营日',`D${num(c.day)}`)}
 <div class="co-actions">${btn('next:1','推进 1 天')}${btn('next:7','7 天')}${btn('next:30',svg('skip',16)+'推进 30 天','co-fill')}</div>
 </div><div data-co-mentor></div>`;
}
function profit(q){
 const cost=q.rent+q.wages+q.power;
 return `${line('GPU 出租',plus(q.cloud),'co-blue')}${line('AI 推理',plus(q.api),'co-win')}
 ${line(`电费 · ${num(q.wh/1000,1)} kWh`,money(-q.power))}
 ${line('机位与带宽',money(-q.rent))}${line('团队工资',money(-q.wages))}
 <div class="co-total">${line('经营净额',plus(q.net),tone(q.net))}</div>`;
}
function series(c){
 if(!c.history.length)return `<div class="co-start">${svg('trend',22)}<span>先推进一天，查看实际收支曲线</span></div>`;
 const values=c.history.map(h=>h.net);
 const hi=Math.max(1,...values),lo=Math.min(0,...values), span=hi-lo;
 const zero=100*hi/span;
 return `<div class="co-bars">${c.history.map(h=>`<div title="D${h.day}  ${plus(h.net)}" style="height:${Math.max(.5,100*Math.abs(h.net)/span)}%;top:${zero-Math.max(h.net,0)*100/span}%" class="${tone(h.net)}"></div>`).join('')}</div>`;
}
function overview(c,q){
 const period=c.history.length,last=c.log[0];
 const goal=c.stock[2]||c.orders.some(o=>o.i===2)?null:c.stock[1]||c.orders.some(o=>o.i===1)?machines[2]:machines[1];
 return `<div class="co-dash">
 <div class="co-panel co-status">
 ${title('算力分配',tab('shop',`已上架 ${num(q.nodes)} 台 · 扩容`))}
 <div class="co-wheel-row">
 <div class="co-wheel" style="--arc:${q.ai/q.gpus}turn"><div><b>${percent(q.load)}</b><span>利用率</span></div></div>
 <div class="co-split">
 ${btn('tab:cloud',`<i></i>云算力出租 <b>${countLabel(q.gpus-q.ai)}</b>${svg('go',14)}`,'co-jump')}
 ${btn('tab:api',`<i></i>AI 推理服务 <b>${countLabel(q.ai)}</b>${svg('go',14)}`,'co-jump')}
 </div></div>
 <div class="co-racklist">${machines.map((m,i)=>c.stock[i]?line(m.label,num(c.stock[i])+' 台 · '+num(c.stock[i]*m.cards)+' 卡'):'').join('')}</div>
 </div>
 <div class="co-panel">
 ${title('今日收支预估',tab('ledger','账本'))}${profit(q)}
 <div class="co-foot">PUE ${q.pue}　·　电价 $0.12 / kWh</div></div>
 <div class="co-panel co-history">
 ${title('经营净额',`<span>${period?'最近 '+period+' 天':'待结算'}</span>`)}
 <div class="co-headnum ${tone(sum(c.history.map(h=>h.net)))}">${plus(sum(c.history.map(h=>h.net)))}</div>
 ${series(c)}
 <div class="co-goal">${c.orders.length?`${title(`在途 ${sum(c.orders.map(o=>o.count))} 台`,tab('shop','查订单'))}<span>下一批在 D${Math.min(...c.orders.map(o=>o.due))} 自动上架</span>`:goal?`${title('扩容目标 · '+goal.id,tab('shop','去商店'))}
 <div class="co-progress"><i style="width:${Math.min(100,Math.max(0,c.cents/goal.price*100))}%"></i></div>
 ${c.cents<goal.price?'还差 '+money(goal.price-c.cents):'现金充足，可以采购'}`:`${title('累计营业收入',tab('team',`团队 ${summary(c).staff} 人`))}<b>${money(c.turnover)}</b>`}</div>
 </div></div>
 <div class="co-note">${svg('ledger')}<span>最近一笔　${last.title}</span><b class="${tone(last.amount)}">${plus(last.amount)}</b>${tab('ledger','查明细')}</div>`;
}

function allocations(c,q){
 return `<div class="co-panel">
 ${title('分配在线卡',`<span>${countLabel(q.gpus)} · 互斥分配</span>`)}
 <div class="co-row co-labels"><b class="co-blue">${svg('cloud')} 出租 ${q.gpus-q.ai}</b><b class="co-win">推理 ${q.ai} ${svg('api')}</b></div>
 <div class="co-mixes">${q.items.map((it,i)=>!it.count?'':`<div class="co-mix">
 <div><b>${machines[i].id}</b><span>${countLabel(it.count)}${machines[i].rph?'':' · 仅租'}</span></div>
 ${btn('alloc:'+i+':-1','−','co-square',!it.ai,`aria-label="少分一张 ${machines[i].id} 给 AI"`)}
 <div class="co-slider"><input type="range" data-co-range="${i}" aria-label="${machines[i].id} 推理卡数" min="0" max="${it.count}" ${machines[i].rph?'':'disabled'} step="1" value="${it.ai}" style="--pct:${it.ai*100/it.count}%">
 <div class="co-row"><b class="co-blue">${it.cloud}</b><b class="co-win">${it.ai}</b></div></div>
 ${btn('alloc:'+i+':1','+','co-square',!machines[i].rph||it.ai===it.count,`aria-label="多分一张 ${machines[i].id} 给 AI"`)}
 </div>`).join('')}
 </div><div class="co-actions co-stretch">${['全部出租','可用卡各半','可用卡推理'].map((v,i)=>btn('split:'+i,v)).join('')}</div>
 <div class="co-foot">32B FP16 按单卡部署。显存不够的卡会保留出租。</div>
 </div>`;
}
function services(c,q,t){
 const cloud=t==='cloud',filled=cloud?q.hours:q.calls,needed=cloud?q.requests:q.need,cap=cloud?q.rentalCap:q.capacity;
 const fee=cloud?q.cloud:q.api,unit=cloud?' 卡时':' 次';
 const rates=plans.map((v,i)=>btn('rate:'+i,`${v} <b>${percent(mult[i])}</b>`,c[t]===i?'co-picked':'',false,`aria-pressed="${c[t]===i}"`)).join('');
 return `<div class="co-service">${allocations(c,q)}
 <div class="co-panel">
 ${title(cloud?'按 GPU 卡时计费':'自研模型 · 星澜 32B',`<span>今日预计收入　<b class="${cloud?'co-blue':'co-win'}">${money(fee)}</b></span>`)}
 <div class="co-actions co-stretch">${rates}</div>
 ${cloud?`<div class="co-pricing">${['型号','每卡时','客户需求','可租卡时','计费卡时'].map(x=>`<span>${x}</span>`).join('')}
 ${q.items.map((it,i)=>!it.count?'':`<b>${machines[i].id}</b><b>${money(it.rate)}</b><b>${num(it.bids)}</b><b>${num(it.maxH)}</b><b class="${it.hours?'co-blue':'co-dim'}">${num(it.hours)}</b>`).join('')}</div>
 <div class="co-foot">可租时间 ${c.hired[1]?99:94}%　·　各型号独立接单，闲置卡时不收费</div>`:
 `<div class="co-pricing co-token"><span>方向</span><span>美元 / 百万 tokens</span><span>计费 tokens</span><span>应收</span>
 <b>输入</b><b>${money(q.inRate)}</b><b>${num(q.calls*2000)}</b><b class="co-win">${money(q.input)}</b>
 <b>输出</b><b>${money(q.outRate)}</b><b>${num(q.calls*500)}</b><b class="co-win">${money(q.output)}</b></div>
 <div class="co-foot">每次请求含 2,000 输入和 500 输出 tokens。模拟批处理，可用时间 96%。</div>`}
 <div class="co-orderstats">${metric(cloud?'已部署型号需求':'请求需求',num(needed),unit.trim())}
 ${metric('可供给',num(cap),unit.trim())}
 ${metric('实际计费预估',num(filled),unit.trim())}</div>
 </div></div>
 <div class="co-note">${svg('trend')}<span>${!cap?'当前没有分配算力。':filled<cap?`还有 ${num(cap-filled)}${unit} 可用，试试降低报价或转移闲卡。`:`已用完产能，另有 ${num(needed-filled)}${unit} 未能接单。`}</span>${tab(cloud?'api':'cloud',cloud?'查看 AI 服务':'查看云租')}${tab('team','组建团队')}</div>`;
}
function deviceArt(m){
 const color=m.brand==='AMD'?'#ff957c':m.brand==='Intel'?'#88c8ff':'#84f0cc';
 const fan=cx=>`<g transform="translate(${cx} 47)"><circle r="30" fill="#071012" stroke="#5a6b72" stroke-width="2"/>
 ${Array.from({length:11},(_,i)=>`<path transform="rotate(${i*360/11})" d="M-3 -8 Q-17 -23 -6 -28 L-1 -28 Q-8 -19 2 -9Z" fill="url(#blade)"/>`).join('')}<circle r="10" fill="#18242e" stroke="${color}"/><circle r="6" fill="#28353a"/></g>`;
 const board=m.group===2?`<path fill="url(#shellGPU)" stroke="#788896" d="M11 11H203L214 20V72L201 84H17L10 76Z"/><path fill="${color}" d="M28 11h60l-8 3H21zm112 70h54l6-4h-55z"/>${[48,112,176].map(fan).join('')}`:
 m.group===1?`<rect x="11" y="12" width="201" height="70" rx="4" fill="url(#shellGPU)" stroke="#758795"/><path d="M13 23H149L120 70H13Z" fill="#10191c"/><path fill="#bda780" d="M13 17H143L136 22H13zm0 54h118l-6 5H13z"/>${fan(176)}`:
 `<rect x="11" y="13" width="201" height="67" rx="3" fill="url(#shellGPU)" stroke="#68707a"/>${Array.from({length:45},(_,i)=>`<rect x="${16+i*4.22}" y="21" width="2" height="50" fill="#090f14"/>`).join('')}<path fill="${color}" d="M11 18h201v4H11zM11 70h201v3H11z"/>`;
 return `<svg class="co-gpu-art" viewBox="0 0 225 98" aria-label="显卡外形示意"><defs><linearGradient id="shellGPU" x2=".43" y2="1"><stop stop-color="#626e72"/><stop offset=".48" stop-color="#273238"/><stop offset="1" stop-color="#10171b"/></linearGradient><linearGradient id="blade" x2=".75" y2="1"><stop stop-color="#58676f"/><stop offset=".6" stop-color="#2b373f"/><stop offset="1" stop-color="#141e26"/></linearGradient></defs><path d="M11 3H2v4h5v85h5" fill="#8699a2"/><path d="M22 79v11h18v-4h3v4h88v-11" fill="#bf9a5b"/>${board}</svg>`;
}
function matches(c,filter){
 const text=filter.text.trim().toLowerCase().replace(/[\s-]/g,'');
 let list=machines.filter(m=>(filter.group==='all'||String(m.group)===filter.group)
  &&(filter.brand==='all'||m.brand===filter.brand)&&m.mem>=filter.mem
  &&(filter.kind!=='fit'||m.rph)&&(filter.kind!=='own'||c.stock[m.index]||c.orders.some(o=>o.i===m.index))
  &&(filter.kind!=='cash'||c.cents>=m.price)
  &&[m.brand,m.label,m.arch,m.mem+'GB',m.type,m.backend,m.form,m.group===2&&m.brand==='NVIDIA'?'GeForce':''].join(' ').toLowerCase().replace(/[\s-]/g,'').includes(text));
 if(filter.sort==='mem')list.sort((a,b)=>b.mem-a.mem||a.price/a.cards-b.price/b.cards);
 if(filter.sort==='price')list.sort((a,b)=>a.price-b.price);
 if(filter.sort==='rent')list.sort((a,b)=>a.price/a.cards/a.hr-b.price/b.cards/b.hr);
 return list;
}
function filters(f,numFound){
 const field=(name,label,entries)=>`<select aria-label="${label}" data-filter="${name}">${entries.map(([k,t])=>`<option value="${k}" ${String(f[name])===String(k)?'selected':''}>${t}</option>`).join('')}</select>`;
 return `<div class="co-filters">
 <b>${numFound} / ${machines.length} 款</b>
 <input type="search" autocomplete="off" maxlength="52" aria-label="搜索显卡" placeholder="搜索型号 / 架构 / 显存" data-search>
 ${field('group','用途',[['all','全部用途'],...catalog.groups.map((t,i)=>[i,t])])}
 ${field('brand','厂商',[['all','全部厂商'],...['NVIDIA','AMD','Intel'].map(t=>[t,t])])}
 ${field('mem','最低显存',[0,8,12,16,24,32,48,80,96,128,192,256].map(x=>[x,x?'≥ '+x+' GB':'单卡显存']))}
 ${field('kind','经营筛选',[['all','全部状态'],['fit','可跑 32B'],['cash','预算内'],['own','已购买']])}
 ${field('sort','排序',[['default','推荐顺序'],['mem','显存优先'],['price','采购价 ↑'],['rent','满租回本 ↑']])}
 ${btn('clear','重置','co-link')}</div>`;
}
function compare(a,b){
 const metric=m=>[m.label,m.mem+' GB',m.cards+' 卡',money(m.price/m.cards,0),money(m.hr),num(m.price/m.cards/m.hr,0)+' h',m.rph?'可部署':'显存不足'];
 const values=metric(a),cur=metric(b);
 return `<div class="co-compare">${['机型','单卡显存','每台','每卡成本','卡时费','满租毛回本','32B FP16'].map((t,i)=>`<span>${t}<b>${values[i]}</b><b>${cur[i]}</b></span>`).join('')}${btn('pin','移除','co-link')}</div>`;
}
function shop(c,q,i,count,ratio,confirming,f,pinned){
 const list=matches(c,f),m=machines[i],orders=c.orders.slice().sort((a,b)=>a.due-b.due);
 const top=filters(f,list.length);
 if(!list.length)return top+`<div class="co-panel co-empty">没有符合条件的设备。降低显存下限或清除筛选后再试。${btn('clear','显示所有机型','co-fill')}</div>`;
 const cost=m.price*count,short=cost-c.cents,ai=allocated(m,count,ratio),full=count>MAX-total(c);
 const left=MAX-total(c),ref=machines[pinned],mem=catalog.estimate(m,2,2500);
 return top+`<div class="co-shop">
 <div class="co-catalog" aria-label="GPU 型号">${list.map(s=>btn('model:'+s.index,`<div><small class="co-vendor" data-brand="${s.brand}">${s.brand}</small><strong>${s.label}</strong><span>${s.mem} GB</span></div>
 <div><span>${s.cards} 卡 · ${s.type}</span><b>${money(s.price,0)}</b></div>`,s.index===i?'co-picked':'',false,`aria-pressed="${s.index===i}"`)).join('')}</div>
 <div class="co-panel co-product">
 <div class="co-rack-art ${m.cards===1?'co-single':''}">${m.cards===1?deviceArt(m):''}<div><span>${m.brand}　/　${catalog.groups[m.group]}</span><strong>${m.label}</strong></div><small>外观示意</small></div>
 ${line('架构',m.arch)}
 ${line('显存 / 卡',m.mem+' GB '+m.type)}
 ${line('交付配置',m.cards+' × GPU · '+m.form)}
 ${m.cpu?line('整机上限 / 网络',m.kW+' kW · 8 × '+m.net+' Gb/s')+line('CPU / 主存','2 × Xeon '+m.cpu+' / 2 TB'):line('单卡标称功耗',m.w+' W')+line('软件生态',m.backend+' · 需核对版本')}
 <div class="co-row co-art-actions">${btn('pin',ref?'取消对比':'＋ 加入对比','co-link')}<button class="co-btn co-link" data-a="sizing:${i}">显存试算 ›</button></div>
 <details class="co-ref"><summary>规格来源与计价口径</summary><span>${m.source}</span>厂商值按所列版本。${m.cpu?'整机上限包含主机。':'节点另计主机，模拟总功率 '+num(m.kW,3)+' kW。'}模拟节点价格含主机，非市场报价。工作站与桌面卡的兼容性、托管及商用授权请按具体环境核验。</details>
 </div>
 <div class="co-panel co-buy">
 ${title(confirming?'核对采购单':'采购'+m.form,`<span>D${c.day+m.lead} 上架 · ${m.lead} 天</span>`)}
 ${confirming?`${line('设备',m.label+' × '+count)}${line('上架分配',`出租 ${count*m.cards-ai} / 推理 ${ai}`)}${line('立即支付',money(cost),'co-amber')}${line('支付后余额',money(c.cents-cost))}<div class="co-foot">确认后无法撤销。到货前不计收入和电费，交付日自动上线。</div>
 <div class="co-actions co-stretch">${btn('cancel','取消') }${btn('buy',svg('check')+'确认付款','co-fill',short>0||full)}</div>`:
 `${line('标准出租价',`${money(m.hr)} / 卡时`)}
 ${line('32B 推理',m.rph?num(m.rph)+' 次 / 卡时':'仅支持出租',m.rph?'co-win':'co-amber')}
 <div class="co-row co-qty"><span>采购数量</span>${btn('qty:-1','−','co-square',count<=1)}<b>${count} 台</b>${btn('qty:1','+','co-square',count>=left||count>=32)}</div>
 <div class="co-actions co-stretch">${['全部出租','各半','全部推理'].map((x,k)=>btn('ratio:'+k,x,k===ratio?'co-picked':'',k>0&&(!m.rph||(k===1&&count*m.cards<2)))).join('')}</div>
 ${line('交付后','出租 '+(m.cards*count-ai)+' / 推理 '+ai)}
 ${line('应付合计',money(cost,0),'co-amber')}
 ${btn('askbuy',full?'园区机位不足':short>0?'还差 '+money(short):svg('shop')+' 下单采购','co-fill',short>0||full)}
 <div class="co-foot">${m.rph?'交付和经营数值均为模拟。':'32B 单卡预算缺 '+num(-mem.free,1)+' GiB。可出租或试算更小模型。'}</div>`}
 </div></div>
 ${ref?ref.index===i?' <div class="co-note">已固定 '+m.label+'。选另一款设备对比单卡成本和满租回本时数。</div>':compare(ref,m):''}
 <div class="co-note">${svg('rack')}<span>在途 ${sum(orders.map(o=>o.count))} 台　·　剩余机位 ${left} 台　·　所选机型在线 ${c.stock[i]} 台</span>${orders.length?'到货后自动上架':tab('cloud','设置云租价格')}</div>
 ${orders.length?`<div class="co-manifest">${orders.map(o=>line(`D${o.due}　${machines[o.i].label} × ${o.count}`,`出租 ${o.count*machines[o.i].cards-o.ai} 张　/　推理 ${o.ai} 张`)).join('')}</div>`:''}`;
}
function team(c,q,fire){
 return `<div class="co-team">${engineers.map((e,i)=>{
  const on=c.hired[i], temp={...c,hired:c.hired.slice()};
  temp.hired[i]=!on;
  const delta=quote(temp).net-q.net;
  return `<div class="co-panel co-person ${on?'co-employed':''}">
  <div class="co-identity"><div class="co-pass">${svg(e.badge,27)}</div><div><strong>${e.name}</strong><span>${e.role}</span></div><small>${on?'在岗':'可聘用'}</small></div>
  <b>${e.skill}</b><div class="co-effect">${e.effect}</div>
  <div class="co-copy">${e.note}</div>
  ${line('日薪',money(e.wage,0))}${line(on?'解聘后日净额变化':'聘用后日净额变化',plus(delta),tone(delta))}
  ${fire===i?`<div class="co-actions co-stretch">${btn('cancel','保留')}${btn('fire:'+i,'确认解聘','co-fire')}</div>`:on?btn('askfire:'+i,'解聘工程师','co-dismiss'):btn('hire:'+i,`聘用 · ${money(e.wage*2,0)}`,'co-hire',c.cents<2*e.wage)}
  </div>`;
 }).join('')}</div>
 <div class="co-note">${svg('team')}<span>在岗 ${summary(c).staff} 人　·　日薪合计 ${money(q.wages,0)}</span>入职费为两天日薪，工资另按日结算。人员调整立即生效。</div>`;
}

function ledger(c){
 return `<div class="co-account">
 ${stat('累计营业收入',money(c.turnover))}
 ${stat('累计经营净额',plus(c.net),tone(c.net))}
 ${stat('累计采购与入职费',money(c.paid))}
 ${stat('实训奖金',money(c.grants),'co-amber')}
 </div>
 <div class="co-book">
 <div class="co-entry co-column"><span>记账日</span><span>明细 · 最近 80 笔</span><span>收支</span><span>结余</span></div>
 ${c.log.map((e,i)=>{
 const b=e.bill;
 const row=`<div class="co-entry"><span>D${e.day}</span><span>${e.title}</span><b class="${tone(e.amount)}">${plus(e.amount)}</b><b>${money(e.balance)}</b></div>`;
 return b?`<details ${i===c.log.findIndex(x=>x.bill)?'open':''}><summary>${row}</summary>
 <div class="co-bill"><div>${line('出租卡时',num(b.hours))}
 ${line('处理请求',num(b.calls))}${line('输入 tokens',num(2000*b.calls))}${line('输出 tokens',num(500*b.calls))}
 ${line('输入 / 输出收入',money(b.input)+' / '+money(b.output))}</div>
 <div>${profit(b)}</div></div></details>`:row;
 }).join('')}</div>
 <div class="co-foot">每次推进记一笔，按日累计至美分。创立资金 ${money(start,0)}，加经营净额和奖金，再减采购与入职费，即为现金余额。</div>`;
}
function mount(host,c,{save=()=>{},tab:initial='overview',sku=0}={}){
 upgrade(c);
 const root=document.createElement('div');
 root.className='co-root';
 host.replaceChildren(root);
 let page=Object.hasOwn(tabs,initial)?initial:'overview',selected=0,count=1,ratio=1,buying=false,fire=-1,notice='',alert=false,dispose=()=>{};
 let lastTab=null,filter=defaults(),pinned=-1;
 function select(i){
  selected=i;count=1;ratio=machines[i].rph&&machines[i].cards>1?1:0;buying=false;
 }
 select(machines[sku]?sku:0);
 function updateFilter(){
  const list=matches(c,filter);
  if(!list.some(m=>m.index===selected))select(list[0]?.index??0);
  buying=false;notice='';render();
  const el=root.querySelector('.co-catalog');if(el)el.scrollTop=0;
 }
 root.addEventListener('input',e=>{
  if(!e.target.matches('[data-search]'))return;
  const pos=e.target.selectionStart;filter.text=e.target.value;updateFilter();
  const el=root.querySelector('[data-search]');el.focus({preventScroll:true});el.setSelectionRange(pos,pos);
 });
 root.addEventListener('change',e=>{
  const k=e.target.dataset.filter;if(!k)return;
  filter[k]=e.target.value;updateFilter();
 });
 function render(){
  const offset=root.querySelector('.co-catalog')?.scrollTop||0;
  const q=quote(c);
  if(page==='shop'){
   const l=matches(c,filter);
   if(l.length&&!l.some(m=>m.index===selected))select(l[0].index);
  }
  const body=page==='overview'?overview(c,q):page==='ledger'?ledger(c):page==='shop'?shop(c,q,selected,count,ratio,buying,filter,pinned):page==='team'?team(c,q,fire):services(c,q,page);
  let t=guide(c,q,page);
  const m=machines[selected];
  if(page==='shop'&&matches(c,filter).length){
   const e=catalog.estimate(m,2,2500);
   t=buying?'核对采购台数、每台卡数与交付日。付款马上扣除，收入从上架日开始。':
    !m.rph?m.label+' 单卡可用 '+num(e.usable,1)+' GiB。32B 的 FP16 权重就要 '+num(e.weights,1)+' GiB。多买几台不会自动合并显存，点「显存试算」换小模型。':
    m.cards===8?'这里一台含 8 卡。32B 单副本预计占 '+num(e.used,1)+' GiB，单卡预算 '+num(e.usable,1)+' GiB。点「加入对比」比较每卡成本，再试算长上下文。':'这台工作站只有一张卡。单卡预算足够装下 32B，先检查可用余量和客户需求，再决定是否转给 AI。';
  }else if(page==='api'&&q.ai>0)t=q.capacity>q.need?'预计有 '+num(q.capacity-q.need)+' 次推理产能闲置。先调低报价，或转一张卡给出租，观察上方日净额。':'还有 '+num(q.need-q.calls)+' 个请求没接到。增加一张推理卡前，先记下出租收入和日净额，移动后复核是否赚得更多。';
  const focused=document.activeElement;
  const focus=focused&&root.contains(focused)&&focused.matches(':focus-visible')?focused.dataset:null;
  dispose();dispose=()=>{};
  root.innerHTML=toolbar(c,q,page)+`<div class="co-body">${notice?`<div role="status" class="co-toast ${alert?'co-caution':''}">${notice}</div>`:''}${body}</div>`;
  const search=root.querySelector('[data-search]');if(search)search.value=filter.text;
  const list=root.querySelector('.co-catalog');if(list){
   list.scrollTop=offset;
   const row=list.querySelector('.co-picked');
   if(row&&page!==lastTab)list.scrollTop=row.offsetTop-list.offsetTop;
  }
  const bar=root.querySelector('[data-co-mentor]');
  if(typeof window.mentor==='function'){
   const off=window.mentor(bar,t);
   if(typeof off==='function')dispose=off;
  }else bar.innerHTML=`<div class="co-hint"><b>林澈</b>${t}</div>`;
  if(page!==lastTab){host.scrollTop=0;lastTab=page;}
  if(focus){
   const to=[...root.querySelectorAll('[data-co], [data-co-range]')].find(el=>focus.co?el.dataset.co===focus.co:focus.coRange!==undefined&&el.dataset.coRange===focus.coRange);
   to?.focus({preventScroll:true});
  }
 }
 function act(a){
  const [op,arg,diff]=a.split(':'), v=Number(arg);
  let changed=false;
  notice='';alert=false;
  if(op!=='buy')buying=false;
  if(op!=='fire')fire=-1;
  switch(op){
   case 'tab':if(Object.hasOwn(tabs,arg))page=arg;break;
   case 'model':if(machines[v])select(v);break;
   case 'pin':pinned=pinned<0?selected:-1;break;
   case 'clear':filter=defaults();select(0);updateFilter();return;
   case 'qty':count=Math.max(1,Math.min(32,MAX-total(c),count+v));if(count===1&&machines[selected].cards===1&&ratio===1)ratio=0;break;
   case 'ratio':ratio=v;break;
   case 'askbuy':buying=true;break;
   case 'buy':
    if(!buying)return;
    buying=false;
    changed=purchase(c,selected,count,allocated(machines[selected],count,ratio));
    if(changed){notice=`已支付 ${money(machines[selected].price*count,0)}　·　${count} 台 ${machines[selected].label} 将在 D${c.day+machines[selected].lead} 自动上架`;select(selected);}
    break;
   case 'hire':
    changed=recruit(c,v,true);
    if(changed)notice=`${engineers[v].name} 已入职，今天起每天支付 ${money(engineers[v].wage,0)}。`;
    break;
   case 'askfire':fire=v;notice=`确定解聘${engineers[v].name}？解聘后立即停止付薪，相关加成同时失效。`;alert=true;break;
   case 'fire':
    if(fire!==v)return;
    changed=recruit(c,v,false);fire=-1;
    if(changed)notice=`${engineers[v].name} 已离职。`;
    break;
   case 'alloc':
    if(!machines[v]||!Number.isInteger(Number(diff)))return;
    c.ai[v]=Math.max(0,Math.min(machines[v].rph?c.stock[v]*machines[v].cards:0,c.ai[v]+Number(diff)));changed=true;break;
   case 'split':
    if(![0,1,2].includes(v))return;
    c.ai=c.stock.map((n,i)=>allocated(machines[i],n,v));changed=true;break;
   case 'rate':
    if(![0,1,2].includes(v)||!['api','cloud'].includes(page))return;
    c[page]=v;changed=true;break;
   case 'next':{
    const b=advance(c,v);if(!b)return;
    changed=b.days>0;alert=c.cents<0||b.net<0;
    notice=`已结算 ${b.days} 天　·　收入 ${money(b.cloud+b.api)}　·　支出 ${money(b.rent+b.wages+b.power)}　·　净额 ${plus(b.net)}${b.arrived?'　·　新上架 '+b.arrived+' 台':''}`;
    if(c.cents<0)notice+='　·　欠款时仅能推进盈利日，请调整配置。';
    break;}
  }
  if(changed)save();
  render();
 }
 root.addEventListener('click',e=>{
  const node=e.target.closest('[data-co]');
  if(node&&root.contains(node)&&!node.disabled)act(node.dataset.co);
 });
 root.addEventListener('input',e=>{
  if(!e.target.matches('input[data-co-range]'))return;
  const slider=e.target,n=Number(slider.value),max=Number(slider.max),labels=slider.parentNode.querySelectorAll('b');
  slider.style.setProperty('--pct',n*100/max+'%');
  labels[0].textContent=max-n;labels[1].textContent=n;
 });
 root.addEventListener('change',e=>{
  const i=Number(e.target.dataset.coRange);
  if(Number.isInteger(i)&&machines[i])act('alloc:'+i+':'+(Number(e.target.value)-c.ai[i]));
 });
 render();
 return ()=>{dispose();root.remove();};
}
window.Company=Object.freeze({create,summary,award,mount,upgrade,quote,purchase,advance,recruit});
})();
