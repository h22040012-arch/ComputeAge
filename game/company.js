(function(){

'use strict';
// All balances and bills are integer US cents. All game time advances on demand.
const machines = [
 {id:'H100',arch:'Hopper',cpu:'8480C',mem:80,net:400,kW:10.2,ru:8,price:22000000,lead:2,hr:399,rph:3800},
 {id:'B200',arch:'Blackwell',cpu:'8570',mem:180,net:400,kW:14.3,ru:10,price:36000000,lead:4,hr:929,rph:8200},
 {id:'B300',arch:'Blackwell Ultra',cpu:'6776P',mem:288,net:800,kW:15,ru:10,price:49000000,lead:6,hr:1149,rph:11600}
];
const engineers = [
 {name:'陈映',role:'推理工程师',badge:'api',wage:15000,skill:'连续批处理',effect:'每卡 API 吞吐 +28%',note:'请求量超过产能时，能从同一批卡接下更多订单。'},
 {name:'周启',role:'云平台工程师',badge:'cloud',wage:13000,skill:'弹性调度',effect:'可出租时间 94% → 99%',note:'加快镜像切换和实例回收，同时增加 20% 的云租需求。'},
 {name:'许南',role:'解决方案工程师',badge:'team',wage:18000,skill:'企业接入',effect:'API 客户需求 +45%',note:'对接企业知识库和客服系统，适合推理卡有富余的团队。'},
 {name:'陆遥',role:'机房工程师',badge:'bolt',wage:10000,skill:'冷通道封闭',effect:'机房 PUE 1.35 → 1.15',note:'降低制冷耗电，协调托管合同，让每台日租减少 15 美元。'}
];
const bonus=[1200000,2200000,3600000], start=23800000, MAX=1250;
const plans=['引流价','标准价','高价'], mult=[.8,1,1.25], demand=[1.65,1,.50];
const tabs={overview:'公司总览',cloud:'云算力出租',api:'AI 服务',shop:'显卡商店',team:'工程师',ledger:'财务账本'};
const keys=['hours','calls','cloud','api','power','wages','rent','net','wh','input','output'];
const blank=()=>Object.fromEntries(keys.map(x=>[x,0]));
const sum=a=>a.reduce((x,y)=>x+y,0);
const gpu=c=>sum(c.stock)*8;
const total=c=>sum(c.stock)+sum(c.orders.map(x=>x.count));
const wage=c=>sum(engineers.map((e,i)=>+c.hired[i]*e.wage));
function create(){
 return {version:1,day:1,cents:start,stock:[1,0,0],ai:[3,0,0],orders:[],hired:[false,false,false,false],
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
 q.nodes=sum(c.stock);q.gpus=q.nodes*8;q.ai=sum(c.ai);q.pue=facility?1.15:1.35;
 q.disc=mult[c.cloud];q.inRate=Math.round(40*mult[c.api]);q.outRate=3*q.inRate;
 // Repeat customers are acquired with completed work only.
 q.market=1+Math.pow(c.turnover/19000000,.76)*.90;
 q.capacity=0;q.rentalCap=0;q.requests=0;
 q.items=machines.map((m,i)=>{
  const count=c.stock[i]*8, ai=c.ai[i], cloud=count-ai;
  const maxH=Math.floor(cloud*24*(ops?.99:.94)), rate=Math.round(m.hr*q.disc);
  const bids=Math.round(Math.max([154,143,128][i]*q.market,count*5)*(1+.13*Math.sin(d*.34+i)+.08*Math.cos(d*.067+i))*demand[c.cloud]*(ops?1.2:1));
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
  const avg=machines[i].kW*(item.count*.18+used*.72)/8;
  q.wh+=Math.round(avg*24000*q.pue);
 });
 q.power=Math.round(q.wh*12/1000);
 q.rent=q.nodes*(facility?2300:3800);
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
 if(!m||!Number.isInteger(i)||!Number.isInteger(count)||count<1||count>MAX-total(c)||!Number.isInteger(ai)||ai<0||ai>count*8||m.price*count>c.cents)return false;
 const due=c.day+m.lead, same=c.orders.find(o=>o.due===due&&o.i===i);
 if(same){same.count+=count;same.ai+=ai}else c.orders.push({due,i,count,ai});
 c.paid+=count*m.price;
 entry(c,`采购 DGX ${m.id} × ${count} · D${due} 上架`,-m.price*count);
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
  shop:'这里按 8 卡整机采购。下单立即扣款，交付后自动上架。先比每卡租金和推理产能，再决定把新卡分给哪项业务。',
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
 <div class="co-racklist">${machines.map((m,i)=>line(`DGX ${m.id}`,c.stock[i]?`${num(c.stock[i])} 台 · ${num(c.stock[i]*8)} 卡`:'未部署',c.stock[i]?'':'co-dim')).join('')}</div>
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
 ${q.items.map((it,i)=>!it.count?'':`<div class="co-mix">
 <div><b>${machines[i].id}</b><span>${countLabel(it.count)}</span></div>
 ${btn('alloc:'+i+':-1','−','co-square',!it.ai,`aria-label="少分一张 ${machines[i].id} 给 AI"`)}
 <div class="co-slider"><input type="range" data-co-range="${i}" aria-label="${machines[i].id} 推理卡数" min="0" max="${it.count}" step="1" value="${it.ai}" style="--pct:${it.ai*100/it.count}%">
 <div class="co-row"><b class="co-blue">${it.cloud}</b><b class="co-win">${it.ai}</b></div></div>
 ${btn('alloc:'+i+':1','+','co-square',it.ai===it.count,`aria-label="多分一张 ${machines[i].id} 给 AI"`)}
 </div>`).join('')}
 <div class="co-actions co-stretch">${['全部出租','各半','全部推理'].map((v,i)=>btn('split:'+i,v)).join('')}</div>
 <div class="co-foot">向右拖动，把出租卡转给 AI。松开即更新预估。</div>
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
 ${q.items.map((it,i)=>`<b>${machines[i].id}</b><b>${money(it.rate)}</b><b>${num(it.bids)}</b><b>${num(it.maxH)}</b><b class="${it.hours?'co-blue':'co-dim'}">${num(it.hours)}</b>`).join('')}</div>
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
function shop(c,q,i,count,ratio,confirming){
 const m=machines[i],cost=m.price*count,short=cost-c.cents,ai=count*ratio*4,full=count>MAX-total(c);
 const orders=c.orders.slice().sort((a,b)=>a.due-b.due);
 const left=MAX-total(c);
 return `<div class="co-shop">
 <div class="co-catalog">${machines.map((s,j)=>btn('model:'+j,`<div>${svg('rack',20)}<strong>DGX ${s.id}</strong>${svg('go',15)}</div>
 <span>${s.arch}　·　${s.ru}U</span><div><b>${money(s.price,0)}</b><span>已购 ${c.stock[j]+sum(orders.filter(o=>o.i===j).map(o=>o.count))}</span></div>`,j===i?'co-picked':'')).join('')}</div>
 <div class="co-panel co-product">
 <div class="co-rack-art"><div><span>NVIDIA</span><strong>DGX ${m.id}</strong></div><small>硬件示意</small></div>
 ${line('GPU 配置',`8 × ${m.id} · 单卡 ${m.mem} GB`)}
 ${line('总显存 / 整机上限',`${num(m.mem*8)} GB / ${m.kW} kW`)}
 ${line('CPU / 内存',`2 × Xeon ${m.cpu} / 2 TB`)}
 ${line('集群网络',`8 × ${m.net} Gb/s`)}
 <div class="co-foot">规格来源　NVIDIA DGX 用户手册</div>
 </div>
 <div class="co-panel co-buy">
 ${title(confirming?'核对采购单':'采购整机',`<span>${m.lead} 天交付 · D${c.day+m.lead} 上架</span>`)}
 ${confirming?`${line('设备',`DGX ${m.id} × ${count}`)}${line('上架分配',`出租 ${count*8-ai} / 推理 ${ai}`)}${line('立即支付',money(cost),'co-amber')}${line('支付后余额',money(c.cents-cost))}<div class="co-foot">下单后无法撤销。到货前不计收入和电费，交付日自动上线。</div>
 <div class="co-actions co-stretch">${btn('cancel','取消')}${btn('buy',svg('check')+'确认付款','co-fill',short>0||full)}</div>`:
 `${line('标准出租价',`${money(m.hr)} / 卡时`)}
 ${line('推理基准产能',`${num(m.rph)} 次 / 卡时`)}
 <div class="co-row co-qty"><span>采购数量</span>${btn('qty:-1','−','co-square',count<=1)}<b>${count} 台</b>${btn('qty:1','+','co-square',count>=left||count>=32)}</div>
 <div class="co-actions co-stretch">${['全部出租','各半','全部推理'].map((x,k)=>btn('ratio:'+k,x,k===ratio?'co-picked':'')).join('')}</div>
 ${line('应付合计',money(cost,0),'co-amber')}
 ${btn('askbuy',full?'园区机位不足':short>0?'还差 '+money(short):svg('shop')+' 下单采购','co-fill',short>0||full)}
 <div class="co-foot">金额、交期及推理产能均为游戏设定</div>`}
 </div></div>
 <div class="co-note">${svg('rack')}<span>在途 ${sum(orders.map(o=>o.count))} 台　·　剩余机位 ${left} 台</span>${orders.length?'到货后自动上架':tab('cloud','设置云租价格')}</div>
 ${orders.length?`<div class="co-manifest">${orders.map(o=>line(`D${o.due}　DGX ${machines[o.i].id} × ${o.count}`,`出租 ${o.count*8-o.ai} 张　/　推理 ${o.ai} 张`)).join('')}</div>`:''}`;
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
function mount(host,c,{save=()=>{},tab:initial='overview'}={}){
 const root=document.createElement('div');
 root.className='co-root';
 host.replaceChildren(root);
 let page=Object.hasOwn(tabs,initial)?initial:'overview',selected=0,count=1,ratio=1,buying=false,fire=-1,notice='',alert=false,dispose=()=>{};
 let lastTab=null;
 function render(){
  const q=quote(c);
  const body=page==='overview'?overview(c,q):page==='ledger'?ledger(c):page==='shop'?shop(c,q,selected,count,ratio,buying):page==='team'?team(c,q,fire):services(c,q,page);
  const t=guide(c,q,page);
  const focused=document.activeElement;
  const focus=focused&&root.contains(focused)&&focused.matches(':focus-visible')?focused.dataset:null;
  dispose();dispose=()=>{};
  root.innerHTML=toolbar(c,q,page)+`<div class="co-body">${notice?`<div role="status" class="co-toast ${alert?'co-caution':''}">${notice}</div>`:''}${body}</div>`;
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
   case 'model':if(machines[v])selected=v;break;
   case 'qty':count=Math.max(1,Math.min(32,MAX-total(c),count+v));break;
   case 'ratio':ratio=v;break;
   case 'askbuy':buying=true;break;
   case 'buy':
    if(!buying)return;
    buying=false;
    changed=purchase(c,selected,count,count*ratio*4);
    if(changed){notice=`已支付 ${money(machines[selected].price*count,0)}　·　${count} 台 DGX ${machines[selected].id} 将在 D${c.day+machines[selected].lead} 自动上架`;count=1;}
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
    c.ai[v]=Math.max(0,Math.min(c.stock[v]*8,c.ai[v]+Number(diff)));changed=true;break;
   case 'split':
    if(![0,1,2].includes(v))return;
    c.ai=c.stock.map(n=>n*4*v);changed=true;break;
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
window.Company=Object.freeze({create,summary,award,mount});
})();