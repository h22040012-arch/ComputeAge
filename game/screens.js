'use strict';
const panelNames={
 field:['book','工程实训 · 故障工单',1110],sizing:['chip','单卡容量规划',1110],
 pod:['chip','分区详情',740],monitor:['monitor','集群监控',930],logs:['log','事件日志',700],
 details:['tune','高级设置',790],help:['book','操作手册',810],lab:['lab','训练实验室',1000],
 script:['terminal','集群作业工作台',1100],term:['terminal','集群作业工作台',1100],studio:['lab','模型工程实验室',1100],academy:['book','工程案例实训',1020],company:['layers','公司经营',1140],shop:['layers','公司经营',1140],team:['layers','公司经营',1140],cloud:['layers','公司经营',1140],api:['layers','公司经营',1140],settings:['gear','游戏设置',535],levels:['layers','选择班次',810],
 confirm:['flag','交接班确认',490],end:['flag','班次结算',750],bench:['chip','容量试算',830],review:['monitor','调度复盘',900]
};
const actions=(...items)=>`<div class="flex footer">${items.join('')}</div>`;
const chooseBtn=(a,txt)=>button(a,txt+icon('arrow',16),'primary');
const section=(title,body)=>`<div class="block"><h3>${title}</h3>${body}</div>`;
function clearPanel(){
 if(typeof cleanModal==='function')cleanModal();
 cleanModal=null;$('content').replaceChildren();
}
function closePanel(){
 clearPanel();if(dlg.open)dlg.close();screen='';
 if(!jobsIn(tab).length&&jobsIn(1).length)switchTab(1);
 save();render();
}
function show(which,n){
 if(!panelNames[which])return;
 clearPanel();screen=which;
 const [ic,name,w]=panelNames[which];
 dlg.style.width=w+'px';
 $('caption').innerHTML=icon(ic,21)+`<strong>${name}</strong><span>${s.finished?'本班已结算':'模拟时钟暂停'} &nbsp; / &nbsp; ${time(s.minute)}</span>`+ib('close','close','关闭 [Esc]');
 const h=$('content');
 h.className='panel-'+which;
 if(!dlg.open)dlg.showModal();
 roomTone();
 h.scrollTop=0;
 const j=active(),st=Sim.stats(s);
 switch(which){
 case 'field':case 'sizing':cleanModal=mountField(h,which==='sizing'?n:null);break;
 case 'lab':cleanModal=mountLab(h);break;
 case 'term':case 'script':cleanModal=mountTerminal(h,s,{id:selected,gpus,policy,pref,cp,mode:which==='script'?'script':'shell',onChange:()=>{trackStep('terminal');save();}});break;
 case 'studio':cleanModal=mountStudio(h);break;
 case 'academy':course(Number.isInteger(n)?n:0);break;
 case 'company':case 'shop':case 'team':case 'cloud':case 'api':
 cleanModal=Company.mount(h,career.company,{save,tab:which==='company'?'overview':which,sku:which==='shop'&&Number.isInteger(n)?n:0});break;
 case 'details':details(h,j);break;
 case 'bench':benchmark(h);break;
 case 'review':review(h);break;
 case 'pod':podPanel(h,s.pods[n]);break;
 case 'monitor':monitor(h,st);break;
 case 'logs':h.innerHTML=`<div class="flex legend">最新事件在前 <span>保留最近 100 条</span></div>`+s.logs.map(l=>`<div class="event flex ${l.kind}"><time>${time(l.minute)}</time>${icon(({warn:'warn',good:'check',info:'info'})[l.kind],16)}<span>${l.text}</span></div>`).join('');break;
 case 'levels':h.innerHTML=`<div class="intro"><small>北辰智算中心 &nbsp; / &nbsp; 班次选择</small><h2>每一单都在倒计时</h2><p>接管 1,280 台计算节点，按时交付并在结算时保持资金非负。每班均可直接挑战。班次是托管业务，首次通过可领公司奖金。</p></div>`+
 [1,2,3].map(level=>{
 const l=Sim.create(level);
 return button('confirm:'+level,`<b>0${level}</b><div><strong>${l.title} &nbsp; <small>${l.level===s.level?'本班 · ':''}${l.duration/60} 小时 &nbsp; / &nbsp; ${l.target} 单</small></strong><p>${l.brief}</p></div><small class="${career.scores[level]!==undefined?'mint':''}">${career.scores[level]!==undefined?'最高 '+N(career.scores[level])+' CR':['入门','进阶','专家'][level-1]}</small>${icon('right')}</span>`,'level flex');}).join('')+actions(button('bench',icon('chip')+' 自由试算','secondary'),chooseBtn('close','返回本班'));break;
 case 'confirm':h.innerHTML=`<h2>开始「${Sim.create(n).title}」？</h2><p>当前进度会被新班次覆盖，各班最高结余将保留。</p>`+actions(button('levels','返回选择','secondary'),chooseBtn('new:'+n,'开始新班次'));break;
 case 'end':{
 const worst=s.jobs.filter(a=>a.status==='failed');
 h.innerHTML=`<div class="intro ${s.won?'':'loss'}"><small>SHIFT 0${s.level} &nbsp; / &nbsp; ${s.title}</small><h2>${s.won?'交付达标，顺利交班':'未通过本班考核'}</h2><p>${s.won?'已在 '+s.minute+' 分钟内完成目标，剩余任务由下一班接手。':s.done<s.target?'本班已无法完成 '+s.target+' 单。下次先查看截止时间，给易受故障影响的长单多留一些余量。':'交付数量达标，运营资金不足。尝试减少空耗与违约扣款。'}</p></div>
 <div class="forecast">${measure('按时交付',s.done+' / '+s.target)+measure('逾期',s.failed,'单')+measure('总能耗',fixed(st.energy,2),'MWh')+measure('最终结余',N(s.credits),'CR',s.credits<0?'red':'mint')}</div>
 ${ledger(st)}
 ${s.award?'<p class="mint">本班首次通过，已向公司账户发放 $'+N(s.award)+' 实训奖金。</p>':''}
 ${worst.length?section('逾期订单',worst.map(a=>`<p>${a.name}　进度 ${pct(a.progress)}　·　截止 ${time(a.deadline)}　·　扣款 ${N(a.reward*.25)} CR</p>`).join('')):''}`+
 actions(button('company','公司账户','secondary'),button('review','调度复盘','secondary'),button('logs','事件日志','secondary'),button('new:'+s.level,'重试本班','secondary'),s.won&&s.level<3?chooseBtn('new:'+(s.level+1),'下一班'):chooseBtn('levels','选择班次'));break;
 }
 case 'settings':h.innerHTML=`<div class="kicker">COMPUTE AGE &nbsp; / &nbsp; 0.2</div>`+
 [['sound','游戏音效总开关'],['ambient','运行时播放机房风声'],['hints','显示工程师指导'],['autostop','来单、预警和故障时暂停']].map(([k,v])=>button('option:'+k,`${v}<i class="${(career[k]??true)?'yes':''}"></i>`,'setting flex')).join('')+
 `<p>${savable?'自动保存已开启，重新启动将从暂停状态继续。':'存档不可用，请检查本机存储权限。'}<br>按 F11 切换全屏。训练实验进度仅在本次运行内保留。</p>`+
 actions(button('levels','更换或重开班次','secondary'),window.chrome?.webview?button('quit','退出游戏','secondary'):'',chooseBtn('close','返回'));break;
 case 'help':manual(h);break;
 }
 extraCoach(which,h,n);
}
function optionHTML(values,cur,fn){
 return values.map(v=>`<option value="${v}" ${v===cur?'selected':''}>${fn(v)}</option>`).join('');
}
function details(h,j){
 const prior=optionHTML([-1,...s.pods.map(p=>p.id)],pref,i=>i===-1?'自动选区':pod(i)+' · '+(1280-s.pods[i].used-s.pods[i].offline)+' 卡可用');
 const cps=optionHTML([0,5,10,15,30,60],cp,v=>v?'每 '+v+' 分钟':'关闭自动保存');
 h.innerHTML=`<div class="detailTitle flex"><img src="${art(j.kind)}" alt=""><div><h2>${j.name} · ${j.kind}</h2><p>${j.id}　${j.desc}</p></div></div>
 <div class="formrow flex"><label>首选分区<select id="priority">${prior}</select></label><label>检查点间隔<select id="checkpoint">${cps}</select></label></div>
 <p>检查点能保留训练进度。频繁保存会降低效率，间隔过长则会在故障时损失更多进度。</p><div id="comparison"></div>
 <details class="ca-estimate"><summary>核算显存、步时与通信　·　展开计算过程</summary>
 <div class="formrow flex"><label>使用 GPU 数量<select id="calc-gpu">${optionHTML(j.options,gpus,v=>N(v)+' 卡 · '+N(v/8)+' 个节点')}</select></label></div>
 <div id="calc-info"></div></details>`+
 actions(button('close','取消','secondary'),chooseBtn('apply','应用配置'));
 function recalc(){
  let pi=+$('priority').value,ck=+$('checkpoint').value;
  const count=+$('calc-gpu').value,p=Sim.preview(s,j.id,count,policy,pi,ck);
  const b=p.breakdown,step=(b.compute+0.32*b.transfer)*(1+b.save);
  $('calc-info').innerHTML=`
    <p><b>并行分组</b>　模型并行 M = ${b.shards}，数据并行 D = ${count} ÷ ${b.shards} = ${b.replicas}。每步全局批次 ${b.batch*100} 万 token。</p>
    <p><b>单卡显存</b>　BF16 权重与 FP32 梯度占 ${fixed(b.modelGB,2)} GB，分片优化器状态占 ${fixed(b.optimizerGB,2)} GB，激活和工作区预留 ${b.workspace} GB。<br>
    ${b.workspace} + (6 + 12 ÷ ${b.replicas}) × ${j.params} ÷ ${b.shards} = <b class="${p.mem>80?'red':'mint'}">${fixed(p.mem,2)} GB / 80 GB</b></p>
    <p><b>梯度同步</b>　每卡梯度 ${fixed(b.payload,2)} GB，按环形 AllReduce 等效传输 ${fixed(b.ringGB,2)} GB。在 ${fixed(p.bandwidth,2)} GB/s 下约需 ${fixed(b.transfer,3)} s，假设 68% 可与计算重叠。</p>
    <p><b>平均步时</b>　按 6 × 参数量 × 每步 token 数及每卡 ${b.tflops} TFLOP/s 估算。<br>
    (计算 ${fixed(b.compute,3)} s + 等待通信 ${fixed(0.32*b.transfer,3)} s) × (1 + 保存开销 ${fixed(b.save*100,2)}%) ≈ <b>${fixed(step,3)} s</b></p>
    <p>${p.mem>80?'超出显存上限，本档步时仅供理论比较。':p.missing?'空位不足，步时按空闲集群估计。':''}此处为调度模型的估算，实际运行需对照显存峰值、通信追踪和多步计时。</p>`;
  $('comparison').innerHTML=table(['GPU','单卡显存','分区','扩展效率','增量功率','预计交付'],j.options.map(v=>{
   const a=Sim.preview(s,j.id,v,policy,pi,ck);
   return [v===count?`<b class="mint">◆ ${v}</b>`:v,fixed(a.mem)+' GB',a.zones,pct(a.eff),fixed(a.power,2)+' MW',!a.ok?'<span class="red">'+(a.mem>80?'显存溢出':'无可用位置')+'</span>':`<span class="${s.minute+a.eta>j.deadline?'gold':'mint'}">${time(s.minute+a.eta)}</span>`];
  }))+`<p class="${!p.ok?'red':s.minute+p.eta>j.deadline?'gold':'mint'}">${p.tip}</p><p>按当前${policy==='pack'?'紧凑':'分散'}放置估计，截止时间 ${time(j.deadline)}。展开下方计算过程可切换卡数。空位不足的行按资源释放后估算。</p>`;
 }
 $('priority').onchange=$('checkpoint').onchange=$('calc-gpu').onchange=recalc;recalc();
}
function table(labels,rows){
 return `<table><thead><tr>${labels.map(v=>'<th>'+v+'</th>').join('')}</tr></thead><tbody>${rows.map(row=>'<tr>'+row.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')}</tbody></table>`;
}
function ledger(st){
 return `<div class="money flex">初始 ${N(s.initialCredits)} <span class="mint">收入 +${N(st.earned)}</span><span>电费 −${N(st.cost)}</span><span>违约 −${N(s.penalties)}</span><b>余额 ${N(s.credits)} CR</b></div>`;
}
function monitor(h,st){
 const samples=s.telemetry||[];
 const bar=(n,c)=>`<div class="meter"><div style="width:${100*n}%;background:${c}"></div></div>`;
 h.innerHTML=`<div class="flex legend">北辰智算中心 · 1,280 节点 <span>每卡 80 GB &nbsp; / &nbsp; 电价 ${fixed(s.tariff,2)} CR/kWh</span></div>
 <div class="forecast">${measure('已分配',pct(st.used/10240),'','mint')+measure('空闲 GPU',N(10240-st.used-st.offline))+measure('离线 GPU',N(st.offline),'',st.offline?'red':'')+measure('累计用电',fixed(st.energy,2),'MWh')+measure('运营余额',N(s.credits),'CR')}</div>
 <div class="podgrid">${s.pods.map(p=>button('pod:'+p.id,`<div class="flex"><b>${pod(p.id)}</b><small class="${p.fault?'red':''}">${p.fault?'离线':p.used+' / 1280'}</small></div>${bar(p.fault?1:p.used/1280,p.fault?'var(--red)':'var(--mint)')}<small>${p.fault||fixed(p.power,2)+' MW'}</small>`)).join('')}</div>
 ${samples.length>1?chart(samples):''}
 ${jobsIn(1).length?section('作业通信与训练',table(['作业','GPU','分区数','有效带宽','进度','预计交付','截止时间'],jobsIn(1).map(a=>[a.name,N(a.gpus),a.zones,fixed(a.bandwidth)+' GB/s',pct(a.progress),`<span class="${a.eta+s.minute>a.deadline?'gold':'mint'}">${time(s.minute+a.eta)}</span>`,time(a.deadline)]))):''}
 ${ledger(st)}`+actions(button('logs','事件日志','secondary'),button('review','调度复盘','secondary'),chooseBtn('bench','容量试算'));
}
function chart(samples){
 const d=samples.map(([u],i)=>`${i?'L':'M'}${i/(samples.length-1)*800},${80-u/128}`).join(' ');
 return `<div class="tele"><div class="flex legend">GPU 分配率 <span>${time(s.minute-samples.length+1)} — ${time(s.minute)}</span></div><svg viewBox="0 0 800 82" preserveAspectRatio="none" width="100%" height="76"><path d="M0 20H800 M0 40H800 M0 60H800" stroke="#304049" stroke-dasharray="3 3"/><path d="${d}V82H0Z" fill="#70efbe19"/><path d="${d}" fill="none" stroke="#70efbe" stroke-width="2"/></svg></div>`;
}
function podPanel(h,r){
 const live=jobsIn(1).filter(a=>a.placement[r.id]),free=1280-r.used-r.offline;
 let nodes=[],colors=['#73efbf','#80bfff','#ffc17b','#d6a7ff','#ade882','#52e4ed'];
 live.forEach((j,k)=>{for(let i=0;i<j.placement[r.id]/8;i++)nodes.push(`<i title="${j.id} · ${j.name}" style="background:${colors[k%6]}"></i>`);});
 while(nodes.length<160)nodes.push(`<i title="${r.fault?'离线':'空闲'}" class="${r.fault?'down':''}"></i>`);
 h.innerHTML=`<div class="legend flex"><h2>${pod(r.id)} &nbsp; / &nbsp; 计算分区</h2><span class="${r.fault||danger(r)?'red':'mint'}">${r.fault|| (danger(r)?'即将下线':'运行正常')}</span></div>
 <div class="forecast">${measure('使用中',N(r.used),'卡')+measure('可分配',N(free),'卡')+measure('设施功率',fixed(r.power,2),'MW')+measure('节点总数',160,'台')}</div>
 <div class="cells">${nodes.join('')}</div>
 <p>每格代表一个 8 卡节点。按作业分组显示，灰色为空闲节点。</p>
 ${live.map((j,k)=>`<div class="podjob flex"><i style="background:${colors[k%6]}"></i><b>${j.name}</b><span>本区占用 ${j.placement[r.id]} 卡 · 进度 ${pct(j.progress)}</span>${button('migrate:'+j.id,'保存并暂停整单','secondary','暂停后可在其他分区续跑',s.finished)}</div>`).join('')}
 ${r.fault?`<p class="gold">${r.repair?'维修中，还需 '+r.repair+' 分钟。':'维修需要 '+r.repairTime+' 分钟。等待期间可换区恢复暂停的任务。'}</p>`:''}`+
 actions(button('monitor','集群监控','secondary'),r.fault?button('repair:'+r.id,r.repair?'正在维修':'安排维修','primary','',!!r.repair||s.finished):
 ready(active())?button('prior:'+r.id,'优先在此部署 '+active().name,'primary','',!free||s.finished):chooseBtn('close','返回机房'));
}
function benchmark(h){
 const empty=Sim.create(1);empty.jobs.filter(a=>a.status==='running').forEach(a=>Sim.pause(empty,a.id));
 h.innerHTML=`<h2>独立训练预算</h2><p>在一座空闲的同规模机房试算指定训练量，比较不同卡数和放置方式。此处不改变班次进度，也不实际训练模型。</p>
 <div class="formrow flex"><label>参数量<select id="size">${optionHTML([14,34,70,110,180,405],70,n=>n+'B')}</select></label><label>训练量（十亿 token）<input type="number" min="0.1" max="10000" step="0.1" value="2.4" id="tokens"></label><label>放置方式<select id="place"><option value="pack">紧凑</option><option value="spread">分散</option></select></label></div>
 <div id="results"></div><p>扩展效率包含跨区同步与每 15 分钟存档的开销。电费按本班电价 ${fixed(s.tariff,2)} CR/kWh 计算，仅统计任务相对空闲机房新增的用电。模型规模以十亿参数为单位。</p>`+
 actions(button('monitor','集群监控','secondary'),chooseBtn('close','返回机房'));
 const run=()=>{
  const amount=+$('tokens').value,j=empty.jobs.find(a=>a.params===+$('size').value);
  if(amount<.1||amount>10000||!Number.isFinite(amount)){$('results').textContent='请输入 0.1 至 10,000 的训练量。';return;}
  Object.assign(j,{tokens:amount,status:'queued',progress:0,arrival:0});
  $('results').innerHTML=table(['GPU','单卡显存','扩展效率','预计耗时','GPU·小时','增量电费'],j.options.map(n=>{
   const a=Sim.preview(empty,j.id,n,$('place').value);
   return [n,fixed(a.mem)+' GB',a.ok?pct(a.eff):'—',a.ok?N(a.eta)+' 分钟':'<span class="red">显存溢出</span>',a.ok?N(a.eta*n/60):'—',a.ok?N(a.power*a.eta/60*s.tariff*1000)+' CR':'—'];
  }));
 };
 h.querySelectorAll('select,input').forEach(e=>e.addEventListener('input',run));run();
}
function manual(h){
 h.innerHTML=actions(button('tour','跟林澈学派单','secondary'),button('company','自营公司','secondary'),button('academy','工程案例','secondary'),chooseBtn('studio','训练与部署'))+`<div class="intro"><small>值班手册 &nbsp; / &nbsp; 01</small><h2>先交付一单，再尝试迁移</h2><p>每班从 08:00 开始。当前目标为${s.goal} CR。${s.brief}</p></div>
 ${section('01　接单与放置',`<p>选中待调度任务，右上角带三角标记的卡数是建议起点。先看单卡显存是否低于 80 GB，再对照截止时间。「sbatch」可编辑提交脚本。「提交作业」走模拟快速通道，自动开始计时。资源不足时可申请排队，PD 表示等待资源。任务执行期间，其他作业会影响它的带宽和预计耗时。</p><p>机房标签显示 GPU 分配率。薄荷色边框预览本单位置，点击分区可指定优先位置。紧凑放置尽量减少跨区同步，分散放置会使用更多分区。「互联」显示所选作业的逻辑同步路径。</p>`)}
 ${section('02　故障与交付',`<p>告警后，点击分区，保存并暂停整单。给它换一个空闲分区并重新部署。故障发生后点击离线区安排维修。若未及时迁移，整单将回退到最近一次检查点。高级设置可以修改保存间隔。</p><p>逾期订单扣除报酬的 25%，未调度的订单也会逾期。运营资金可短暂为负。完成交付目标且结余非负时立即通过。没有足够剩余订单时会提前判负。</p>`)}
 ${section('03　模拟与真实训练',`<p>每个区包含 160 个八卡节点。机房按稠密模型每个 token 约 6 倍参数量的浮点运算、优化器分片、集合通信与保存开销估算训练片段。405B 等标签表示模型参数规模。所有机房读数均为教学估算，不能提供真实 GPU 或替代生产压测。</p><p>「模型工程」用真实 CSV 数据和本机 CPU 训练分类模型。先核对数据、划分和训练参数，再读验证集指标、导出权重和测试推理。下方另有简化的神经网络可视化课。</p>`)}
 ${section('快捷键',`<p>空格 暂停或恢复　·　1 / 2 / 3 切换速度　·　Enter 部署　·　T 终端　·　L 模型工程　·　B 公司　·　G 显卡商店　·　M 监控　·　J 日志　·　Esc 返回或设置　·　F11 全屏</p><p>滚轮缩放，放大后拖动机房。点击左上角班次名可切换关卡。默认在来单和告警时暂停，可以在设置中更改。</p>`)}`+
 actions(button('bench','容量试算','secondary'),button('lab','神经网络入门','secondary'),chooseBtn('close','我知道了'));
}

