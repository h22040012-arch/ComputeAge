'use strict';
// The main floor and all modal panels share one persisted mentor preference.
function mentor(host,text){
 if(!host)return;
 host.replaceChildren();
 if(!career.hints)return;
 const row=document.createElement('div');row.className='ca-coach';
 row.innerHTML='<img alt="" src="mei.png"><b>林澈</b><span></span><button type="button" aria-label="关闭向导" title="全局关闭向导，可在设置中重新开启">×</button>';
 row.querySelector('span').textContent=text;
 row.querySelector('button').onclick=e=>{
   e.stopPropagation();career.hints=false;save();row.remove();advise();
 };
 host.append(row);
 return ()=>row.remove();
}
function extraCoach(which,h,n){
 if(!career.hints)return;
 const r=s.pods[n],t={
  pod:r?(r.fault?'分区下线会让整单暂停。安排维修后，先在别的分区续跑，再从事件日志确认本区恢复。':danger(r)?'预警来自教学脚本。先查清受影响的作业，保存并暂停整单，再选另一个有足够空位的分区。':'每个小格对应一台八卡节点。先看同一区是否有足够节点，尽量避免跨区同步。'):'',
  details:'先排除单卡超过 80 GB 的方案，再对照截止时间。检查点越频繁，故障损失越小，保存的开销越大。',
  monitor:'分配率只表示卡有没有被占用。查看扩展效率和有效带宽，才能判断作业是否可能在等通信。',
  bench:'把训练量保持不变，在紧凑和分散之间切换。对比 GPU·小时与完工时间，找出多花的成本。',
  logs:'先对照异常前后的时间，再按作业和分区定位。中断后要核对保存点，避免把重新启动当作原地继续。',
  end:'查看调度复盘，分别比较等待、运行和回退时间。第一次通过班次可以给自营公司带来一次性奖金。',
  review:'尝试定位耗时最长的订单。等待时间过长要调整优先级，训练过慢则要看并行规模与带宽。'
 }[which];
 if(t){const bar=document.createElement('div');bar.className='ca-extra';h.prepend(bar);mentor(bar,t);}
}
function trackStep(op,value){
 if(!career.hints||!career.tour)return;
 const j=active(),step=career.mentorTrack;
 if(!j||s.level!==1)return;
 if(j.id==='J104'){
  if(op==='gpus'&&value==='32'&&step===0)career.mentorTrack=1;
  if(op==='gpus'&&value==='1280'&&step===1)career.mentorTrack=2;
  if(op==='policy'&&value==='spread'&&step===2)career.mentorTrack=3;
  if(op==='policy'&&value==='pack'&&step===3)career.mentorTrack=4;
 }
 if(op==='monitor'&&step===5)career.mentorTrack=6;
}
function advise(){
 const co=Company.summary(career.company);
 put('firm',button('company',`<span>${icon('layers',15)} 公司账户 · D${co.day}</span><b>$${N(co.cash)}</b>`,'firmcash','打开公司总览')+button('team',`<b>${co.gpus} GPU</b><span>工程师 ${co.staff} 人　›</span>`,'firmteam','招聘工程师'));
 const visible=career.hints;
 $('guide').hidden=!visible;$('call').hidden=visible;
 const old=document.querySelector('.ca-next');if(old)old.classList.remove('ca-next');
 if(!visible)return;
 const bad=s.pods.find(p=>p.fault&&!p.repair),risk=s.pods.find(danger),j=active(),demo=s.jobs.find(a=>a.id==='J104');
 let label='值班指导',txt='',focus='',go='help',stop=false;
 if(career.tour===undefined)career.tour=true;
 if(s.finished){txt='这班结束了。查看调度复盘，找到最值得优化的订单。';go='end';}
 else if(bad){txt=pod(bad.id)+' 出现'+bad.fault+'。点分区安排维修，再换区恢复暂停的作业。';go=focus='pod:'+bad.id;label='故障响应';}
 else if(risk){txt=pod(risk.id)+' 即将下线。点分区查作业，保存进度再迁移。看不到任务就不必迁移。';go=focus='pod:'+risk.id;label='提前预警';}
 else if(j?.status==='paused'){
  label='恢复训练';txt=j.name+' 已保存 '+pct(j.saved)+'。先换到可用区，检查预计交付时间，再提交新作业。';go='details';
 }else if(j?.status==='pending'){
  label='等待资源';txt='作业 '+j.jobId+' 暂未分到 GPU。点这里运行 squeue，或按空格推进时钟，等待空位。';go=focus='term';
 }else if(career.tour&&s.level===1&&demo?.status==='queued'&&j===demo&&s.minute<40){
  const steps=[
   ['gpus:32','先点 32 卡，看看极光 70B 的单卡显存能否放进 H100。'],
   ['gpus:1280','32 卡时每卡需要 82.5 GB，超出 80 GB。改成 1280 卡，让更多副本分摊优化器状态。'],
   ['policy:spread','记下当前耗时，再点「分散放置」。相同卡数下，跨区通信会怎样影响交付？'],
   ['policy:pack','分散后要跨区同步。切回「紧凑放置」，看看耗时和扩展效率如何变化。'],
   ['script','打开 sbatch。确认 160 个节点、每节点 8 个进程，预检后提交。也可以直接点「提交作业」。']
  ];
  const k=Math.min(4,career.mentorTrack);
  [focus,txt]=steps[k];
  if(gpus===32&&k!==1){focus='gpus:1280';txt='现在每卡要 82.5 GB，超过 80 GB。切到 1280 卡，比较优化器状态分摊后的差值。';}
  if(k===4&&policy!=='pack'){focus='policy:pack';txt='先切回紧凑放置，检查扩展效率和预计交付时间。';}
  if(k>1&&gpus!==1280){focus='gpus:1280';txt='先回到 1280 卡，这样可以在相同规模下比较放置策略。';}
  label='首单实训　0'+(k+1)+' / 06';go=focus;stop=true;
 }else if(career.tour&&demo?.status==='running'&&career.mentorTrack<6){
  career.mentorTrack=5;label='首单实训　06 / 06';focus=go='monitor';stop=true;
  txt='作业 '+demo.jobId+' 已分配 '+N(demo.gpus)+' 卡。打开集群监控，核对带宽和交付时间。';
 }else if(career.tour&&s.level===1&&demo?.status==='queued'&&s.minute<30&&j!==demo){
  go=focus=tab===0?'job:J104':'tab:0';stop=true;label='首单实训';txt='你可以自由调度。想继续首单练习，点这里回到「极光 70B」。';
 }else if(ready(j)){
  const p=preview();go='details';
  if(p.mem>80){
   const feasible=j.options.find(n=>Sim.preview(s,j.id,n,policy,pref,cp).mem<=80);
   txt='每卡超出 '+fixed(p.mem-80,2)+' GB。点此展开「核算显存」，比较 '+gpus+' 卡与 '+feasible+' 卡的优化器状态。';
  }else if(!p.ok)txt=p.waitable?p.reason+'。可以提交排队，等待期间仍会消耗交付时间。':p.reason+'。点这里比较各档位。';
  else txt=p.tip+(speed?' 打开高级设置，对比不同资源档位。':' 可提交作业或按空格推进时钟。');
 }else if(!speed){txt='时钟已暂停。按空格继续；进入「作业工作台」可用 squeue 检查已提交的作业。';go='term';}
 else if(jobsIn(0).some(ready)){txt='仍有客户工单未处理。对照截止时间和空位，先安排交付余量最小的任务。';go='tab:0';}
 else{txt='先让任务运行。点这里看看自营公司如何通过云算力出租和 AI 服务赚取收入。';go='company';}
 put('advice',`<div class="ca-name"><b>林澈</b><small>${label}</small>${button('field','实训 ↗','ca-training','故障工单与工程带教 [K]')}${stop?button('dismissTour','跳过','ca-skip','跳过首单实训，保留日常指导'):''}</div>`+button(go,`<span>${txt}</span>`,'ca-tip','执行指导中的下一步'));
 if(focus)document.querySelector('#shell [data-a="'+focus+'"]:not(#advice button)')?.classList.add('ca-next');
}
const lessons=[
 {tag:'01　并行配置',title:'一张表，四种并行维度',brand:'Meta · Llama 3 405B',source:'The Llama 3 Herd of Models · § 3.3.2 / 表 4',
  url:'https://arxiv.org/pdf/2407.21783#page=10',
  intro:'研究团队公布了三种真实训练配置。请复核进程分组，再根据实测吞吐比较扩容收益。',
  evidence:'论文数值摘录  ·  BF16  /  405B',
  trace:['GPUs     TP    CP    PP    DP    SeqLen    TF/s/GPU    MFU',
         '8192      8     1    16    64      8192         430    43%',
         '16384     8     1    16   128      8192         400    41%',
         '16384     8    16    16     8    131072         380    38%'],
  tasks:[
   ['最后一行有多少个数据并行副本？','TP 是张量并行，CP 是上下文并行，PP 是流水线并行。将进程总数除以这三个维度的乘积。',['128 个','8 个','16 个'],1,'8 × 16 × 16 × 8 = 16,384。忽略上下文并行会把 DP 高估 16 倍。'],
   ['对比前两行，第二组的总计算吞吐是第一组的几倍？','先算两组的 GPU 数量乘以每卡 TFLOP/s。不要把每卡性能和全局吞吐混为一谈。',['约 1.86 倍原吞吐','正好 2 倍原吞吐','约 0.93 倍原吞吐'],0,'16,384 × 400 ÷ (8,192 × 430) ≈ 1.86。模型收敛速度还受批次和优化器等因素影响。'],
   ['能否用这份表直接承诺其他集群的性能？','看清模型、上下文长度、拓扑和实际并行维度。',['用 43% 做所有任务的保底值','以 GPU 占用率代替 MFU','用实际环境测吞吐并复核口径'],2,'论文 MFU 衡量模型计算相对硬件峰值的利用程度。游戏里的扩展效率有不同的基准，不能直接互换。']
  ],next:'bench',nextTitle:'进入容量试算'},
 {tag:'02　通信排障',title:'为什么所有卡都在等？',brand:'Meta · 慢进程案例',source:'The Llama 3 Herd of Models · § 3.3.4 / PyTorch Flight Recorder',
  url:'https://arxiv.org/pdf/2407.21783#page=14',
  intro:'Meta 在 54 天预训练观察期内记录了 419 次意外中断，团队还描述了单个慢进程拖累大量 GPU 的情形。下方是为定位问题生成的缩小案例。',
  evidence:'练习数据  ·  已对齐时钟，单机 8 进程，选取 4 个 rank',
  trace:['step=1892   group=dp0   seq=734   op=ALLREDUCE   size=64 MiB',
         'rank   batch_wait_ms    enter_ms    exit_ms   collective_ms',
         '   0         4              207        854             647',
         '   1         5              209        855             646',
         '   2       633              836        855              19',
         '   3         4              207        855             648'],
  tasks:[
   ['哪一个 rank 应优先调查？','先找最晚进入同一个集合通信的进程。等待时间最长的可能只是最早到的进程。',['rank 3，集合耗时最长','rank 2，比同伴晚进入约 629 ms','先更换全部网卡'],1,'rank 2 的集合耗时很短，但到达得很晚。其余进程在等它完成前置工作。'],
   ['哪些证据可用来定位延迟？','输入耗时偏高只是一条线索。把前后多步的输入、计算和集合事件按 rank 对齐。',['直接把超时阈值调高','只查 rank 0 的平均 GPU 利用率','检查 rank 2 的取数耗时、存储延迟与同组的追踪记录'],2,'先确认是否持续晚到，再用数据加载和存储指标验证。单次慢集合不能证明网络故障。'],
   ['怎样验证处理是否有效？','保持模型、数据规模、批次和拓扑不变。',['复测多步吞吐和尾延迟，比较各 rank 到达时间差','只看训练进程是否存在','只看单步最高吞吐'],0,'追踪进程到达偏差、吞吐与 P95/P99 步时，持续对照基线。记录处置时间与剩余异常。']
  ],next:'term',nextTitle:'查看作业工作台'},
 {tag:'03　故障恢复',title:'一次受控范围的显存错误',brand:'NVIDIA · Xid 94',source:'NVIDIA Xid Catalog · Xid 94 / GPU Memory Error Management',
  url:'https://docs.nvidia.com/deploy/xid-errors/latest/analyzing-xid-catalog.html',
  intro:'设备报告了 Xid 94，错误被限制在受影响应用中。以下为假设在固定进程规模的分布式训练中，一个进程退出后的演练。',
  evidence:'练习事件  ·  非真实设备日志，字段已简化',
  trace:['11:40:00   checkpoint  step=2400   status=COMMITTED  hash=ok',
         '11:44:30   checkpoint  step=2450   status=WRITING',
         '11:44:34   gpu-07      device=3    Xid=94  contained ECC',
         '11:44:35   worker      rank=59     exit=1',
         '11:44:36   trainer     job=4316    status=FAILED'],
  tasks:[
   ['Xid 94 能说明什么？','区分单应用受影响与整台机器的状态。',['节点上全部作业都已损坏','受影响应用需要重启，其他应用未必受影响','全部训练权重都可以直接沿用'],1,'NVIDIA 将该类错误归为已限制范围的错误。记录设备、进程和错误时间，并按所在站点的健康管理规程处理。'],
   ['从哪一个检查点恢复？','检查是否写完、各分片能否读取，以及元数据是否匹配。',['2450，步数最大','不检查，加载时间最新的文件夹','2400，完整且校验通过'],2,'未提交完成的检查点可能缺少分片。应在恢复前核对模型、优化器、步数、数据游标与随机状态。'],
   ['恢复后，应核对什么？','进程存活不等于训练恢复。',['各进程一致的恢复步、后续指标与新检查点可读性','只要能看到 GPU 显存占用即可','直接跳过 50 步'],0,'验证训练步数持续增长、损失为有限值、数据进度一致，并试读新保存的检查点。']
  ],next:'monitor',nextTitle:'检查集群状态'},
 {tag:'04　服务成本',title:'API 收入与卡时收入',brand:'公司 · 经营演算',source:'Together AI 公开计价方式 / 游戏标准价情境',
  url:'https://www.together.ai/pricing',
  intro:'按公司模拟合同复算一小时，不计税。输入与输出按实际处理的 token 分开计价。以下价格及需求只用于练习。',
  evidence:'练习账单  ·  1 张卡，1 小时，全部请求成功',
  trace:['rental alternative    $3.99 / GPU-hour    occupancy=100%',
         'requests               3,000',
         'tokens / request       input=2,000        output=500',
         'price / 1M tokens      input=$0.40        output=$1.20',
         'AI-only service cost   $0.32              shared costs excluded'],
  tasks:[
   ['这一小时处理了多少收费 token？','请求量乘以每个请求的计费量，输入输出分别算。',['输入 600 万，输出 150 万','输入 150 万，输出 600 万','输入 200 万，输出 50 万'],0,'3,000 × 2,000 = 6,000,000。输出为 3,000 × 500 = 1,500,000。'],
   ['未扣成本的 API 收入是多少？','把每一项换成百万 token 后乘以对应单价。',['$3.00','$4.20','$3.99'],1,'6 × 0.40 + 1.5 × 1.20 = 4.20 美元。这是收入，还要看成本。'],
   ['假设其他成本相同，选择哪项业务？','比较扣除增量成本后的贡献。这里的一小时已满租，真实需求未必如此。',['API 的收入更高，一定选 API','两项相同','出租，多 $0.11'],2,'4.20 − 0.32 = 3.88 美元，低于 3.99 美元。这里的增量成本是假设项，不会重复计入公司账本。']
  ],next:'company',nextTitle:'查看公司账本'}
];
let courseIndex=0;
function course(idx=0,feedback=null){
 if(!lessons[idx])return;
 courseIndex=idx;
 const h=$('content'),l=lessons[idx],i=career.lessons[idx]||0,task=l.tasks[i];
 const index=lessons.map((a,k)=>button('course:'+k,(career.lessons[k]===a.tasks.length?'✓ ':'')+a.tag,k===idx?'chosen':'')).join('');
 h.innerHTML=`<div class="ca-navbar">${index}</div><div class="ca-case">
  <div class="ca-evidence"><small>${l.brand}</small><h2>${l.title}</h2><p>${l.intro}</p>
   <div class="ca-elabel">${l.evidence}</div><pre>${l.trace.join('\n')}</pre>
   <details><summary>查看公开资料与出处</summary><p>${l.source}</p><code>${l.url}</code>${idx===1?'<code>https://docs.pytorch.org/tutorials/unstable/flight_recorder_tutorial.html</code>':''}</details>
  </div><div class="ca-quiz">
   <small>工程判断　${Math.min(3,i+1)} / 3</small>
   <h3>${task?task[0]:'本案例已完成'}</h3>
   ${task?task[2].map((a,k)=>button('trycase:'+k,`<b>${String.fromCharCode(65+k)}</b>${a}`,feedback?.wrong===k?'wrong':'')).join(''):''}
   ${feedback?`<div class="ca-feedback ${feedback.wrong===undefined?'':'no'}">${feedback.txt}</div>`:!task?`<div class="ca-feedback">${l.tasks.at(-1)[4]}</div>`:''}
   ${!task?actions(button('restartcase:'+idx,'再练一次','secondary'),chooseBtn(l.next,l.nextTitle)):''}
  </div></div><div class="ca-foot"></div>`;
 mentor(h.querySelector('.ca-foot'),task?task[1]:'答对了。切换案例继续，或到工作区把这次学到的判断用于实际操作。');
}
function answerCase(v){
 const n=courseIndex,k=career.lessons[n]||0,task=lessons[n].tasks[k];if(!task)return;
 if(+v!==task[3])course(n,{wrong:+v,txt:'再核对一下。'+task[1]});
 else{career.lessons[n]=k+1;save();sound('good');course(n,{txt:'第 '+(k+1)+' 题正确。'+task[4]});}
}

