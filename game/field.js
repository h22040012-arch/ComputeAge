// Local exercises. Draft scripts are inert text. Only passes are persisted.
(function(){
'use strict';
const {items,profiles,estimate}=GameGPU;
const names=['推理选卡','训练显存','多机启动','通信卡死','接口验收'];
const job={id:'ddp-smoke',options:[16]};
const script=HPC.build(job,16).replace('nproc-per-node=8','nproc-per-node=16').replace('$ADDR:','localhost:');
const samples=[5.1,3.5,1.4,.2,6.5,3,5.8,2.2];
const fresh=()=>[
 {gpu:items.findIndex(m=>m.id==='RTX 4060 Ti'),profile:0,len:32768,n:4},
 {peak:0,mode:0,acc:0},{text:script},{seq:0,fix:0},
 {text:`{\n  "inputs": [{\n    "name": "features", "datatype": "FP64",\n    "shape": [1, 4],\n    "data": [${samples.join(', ')}]\n  }]\n}`}
];
let active=0,model,busy=false,failure='';
const drafts=fresh();
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const cmd=(act,label,c='')=>`<button class="${c}" data-ed="${act}">${label}</button>`;
const pick=(d,key,label,list)=>`<label>${label}<select data-param="${key}">${list.map((v,i)=>`<option value="${i}" ${i===d[key]?'selected':''}>${v}</option>`).join('')}</select></label>`;
const nums=(d,k,l,vs)=>pick({[k]:vs.indexOf(d[k])},k,l,vs).replace(/value="(\d+)"/g,(_,i)=>`value="${vs[i]}"`);
const row=(...a)=>'<div class="ed-row">'+a.join('')+'</div>';
const stat=(k,v)=>`<div class="ed-stat">${k}<b>${v}</b></div>`;
const log=t=>`<pre>${esc(t)}</pre>`;
const editor=(d,label,h)=>`<textarea aria-label="${label}" style="height:${h}px" spellcheck="false" maxlength="12000">${esc(d.text)}</textarea>`;
const checks=a=>a.map(([ok,t])=>`<div class="ed-rule ${ok?'yes':''}">${ok?'✓':'○'}　${t}</div>`).join('');
const gi=n=>n.toFixed(2)+' GiB';
function size(d){
 const m=items[d.gpu],p=profiles[d.profile],r=estimate(m,d.profile,d.len,d.n);
 const hardware=m.brand==='NVIDIA'&&m.cards===1&&['Ampere','Ada Lovelace','Blackwell'].includes(m.arch);
 const rules=[[hardware,'单卡节点 · NVIDIA Ampere 或更新'],[m.price<=300000,'整机预算 ≤ $3,000'],[!d.profile&&d.len===8192&&d.n===4,'7B · 4 路 × 8192 tokens'],[r.state==='fit','全部请求可同时驻留']];
 const tips={
 weights:'仅权重和运行时就超出 '+gi(r.weights+r.runtime-r.usable)+'。减并发也无效，换更大显存或另做量化验证。',
 length:'一条完整请求也放不下。剩余 KV 预算只有 '+r.budget+' tokens，先缩短上下文或换卡。',
 batch:'一条能放下，满长同时驻留最多 '+r.max+' 路。降低并发或增加显存，排队要另测尾延迟。',
 fit:'容量初筛通过，余量 '+gi(r.free)+'。上线前仍要用真实输入测首字延迟、吞吐和峰值。'};
 const ok=rules.every(([v])=>v);
 return {title:d.free?'单卡容量试算':'给四路客服请求挑选推理卡',kind:'容量估算',ok:!d.free&&ok,
 goal:d.free?'自由改模型、单请求总长度和同时驻留数。每张卡独立加载完整权重。':'从商店挑一台满足合同的节点。请求不共享前缀，长度含输入和输出，权重与 KV 均按 FP16。',
 body:row(pick(d,'gpu','GPU · 单卡容量',items.map(v=>v.label+' · '+v.mem+' GB')),pick(d,'profile','模型',profiles.map(v=>v.name)))+
 row(nums(d,'len','最大总长度',[2048,2500,4096,8192,16384,32768]),nums(d,'n','并发序列',[1,2,4,8,16,32,64]),stat('节点模拟价','$'+N(m.price/100)),stat('可用上限',gi(r.usable)))+
 `<div class="ed-meter">${[r.weights,r.runtime,r.cache].map(x=>`<i style="width:${100*x/Math.max(r.used,r.usable)}%"></i>`).join('')}</div>`+
 row(stat('权重',gi(r.weights)),stat('运行时预留',gi(r.runtime)),stat('KV 缓存',gi(r.cache)),stat(r.free<0?'超出':'剩余',gi(Math.abs(r.free))))+
 log(`${r.state==='fit'?'PASS':'CAPACITY LIMIT'}   KV budget = ${r.budget} tokens   |   full sequences ≤ ${r.max}\n${m.backend} · ${p.name} · ${r.stride/1024} KiB/token`)+
 `<p>保守约定：标称 GB 按十进制换算后取 90%，另留 2 GiB。每序列按 16 tokens 向上取整。未验证驱动与内核支持。</p>`,
 proof:d.free?button('shop:'+m.index,'返回该机型 ↗'):checks(rules),
 tip:tips[r.state]+(d.free||!rules[3][0]||ok?'':' 再逐项检查右侧合同。'),
 help:`每 token 的字节数 = K、V 两份 × ${p.layers} 层 × ${p.kv} 个 KV 头 × ${p.dim} 维 × 2 字节。权重按 ${p.params}B 参数估计。${d.free?'比较长上下文与高并发。':'先设回 7B、8192、4 路，再试 RTX 3090，对比 16 GB 和 24 GB 的差额。'}`,
 source:'vLLM #7195 的原始报错是最大长度 32768 超过缓存 22032。本题另用 Qwen 配置估算，未运行 vLLM。',
 urls:['https://github.com/vllm-project/vllm/issues/7195','https://huggingface.co/Qwen/'+p.name+'/blob/main/config.json']};
}
function train(d){
 const parts=[1.2,1.2,2.4,d.mode===2?0:1.2],total=parts.reduce((a,b)=>a+b,0);
 const rules=[[d.peak===3,'定位原始峰值阶段'],[total<=5,'已列张量小计 ≤ 5 GB'],[d.acc===1,'保留四次梯度累积语义']];
 return {title:'反向结束后，为什么还会 OOM？',kind:'公开剖析记录 · 简化复算',ok:rules.every(r=>r[0]),
 goal:'单卡 Adam 已经预热。团队要求每四个微批更新一次，先把更新阶段已知张量压到 5 GB 内，再安排复测。',
 body:log('教学合成轨迹 / GB · 同一次迭代\nforward           4.35   activations live\nbackward          4.75   gradients accumulating\noptimizer.step    6.00   foreach temporaries\nzero_grad         3.60   set_to_none=True')+
 pick(d,'peak','原始峰值出现在哪一步？',['待分析','forward','backward','optimizer.step','zero_grad'])+
 row(pick(d,'mode','优先做哪个对照实验？',['保持 foreach=True','微批减半，保留 foreach','Adam(..., foreach=False)']),pick(d,'acc','何时 step 并清梯度？',['待确认','每 4 个微批后','每个微批后']))+
 row(...parts.map((x,i)=>stat(['参数','梯度','一阶与二阶矩','foreach 临时量'][i],x.toFixed(1)+' GB')))+
 log('optimizer.step  |  已列张量 ≈ '+total.toFixed(1)+' GB  ·  不含分配器与其他工作区'),
 proof:checks(rules),tip:d.peak!==3?'沿时间线找最大值。前向激活已经释放，哪次调用又申请了和参数同量级的临时空间？':d.mode!==2?'减微批主要减激活。Adam 的两组状态仍在，先只改 foreach，对照速度和峰值。':d.acc!==1?'每个微批都更新会改变优化轨迹。累积四次再更新，等大小微批的平均损失要按 4 缩放。':'4.8 GB 是小计。用相同输入预热并重置峰值统计，比较 max_memory_allocated() 与每步耗时。',
 help:'先选 optimizer.step，再关 foreach。累积窗口开始时清梯度，依次反传四次再更新。教程还演示了在反向中更新，不能直接照搬到这条累积链路。',
 source:'PyTorch 教程给出约 1.2 GB 参数、1.2 GB 梯度、2.4 GB 状态和 1.2 GB 临时量。其余阶段数值与预算是教学设定。',
 urls:['https://docs.pytorch.org/tutorials/intermediate/optimizer_step_in_backward_tutorial.html']};
}
function launch(d){
 const t=HPC.check(d.text,job);
 return {title:'让两台主机加入同一个进程组',kind:'Slurm 模板静态检查',
 goal:'已分配 2 台各 8 卡的节点。修复脚本，使每张卡对应一个进程，所有进程使用同一会合地址。这里不会执行脚本。',
 body:editor(d,'提交脚本',322),
 proof:log(t.ok?`PASS   nodes=${t.nodes}\nWORLD_SIZE=${t.gpus}   port=${t.port}`:`L${t.line}  ${t.error}`)+cmd('locate','定位诊断行'),
 ok:t.ok,tip:t.ok?'静态检查通过。实机还要确认两台机器能解析首节点地址、端口可达，并从每个进程打印 RANK 和 LOCAL_RANK。':t.error,
 help:'先看 #SBATCH 分配，再看 srun。这里每机一个 torchrun，--nproc-per-node 应为 8。localhost 指向各自机器，改为 --rdzv-endpoint="$ADDR:$PORT"。模板限定写法，真实 Slurm 支持更多配置。',
 source:'按 PyTorch 多机启动约定编排。脚本草稿只在本页保留。',
 urls:['https://docs.pytorch.org/docs/stable/elastic/run.html','https://slurm.schedmd.com/sbatch.html']};
}
function trace(d){
 const ops=Array.from({length:4},(_,i)=>['3×4','3×4',...(d.fix===1||!i?['4×5']:[]),'3×4']);
 const mismatch=ops[0].findIndex((shape,i)=>ops.some(a=>a[i]!==shape));
 const original=d.seq===3;
 const variant=['if rank == 0:\n    dist.all_reduce(b)','dist.all_reduce(b)\nif rank == 0:\n    print(b)','if rank == 0:\n    dist.all_reduce(b)  # timeout raised'][d.fix];
 return {title:'找出最早分叉的 collective',kind:'通信序列回放',
 goal:'四个 rank，默认进程组。原始日志里只有 rank 0 多做一次规约。定位第一次不一致的调用，保留 b 的全组求和。',
 body:log('原始记录 · ALL_REDUCE  输入形状\nseq           1      2      3      4\nrank 0       3×4    3×4    4×5    3×4\nrank 1–3     3×4    3×4    3×4     —')+
 row(pick(d,'seq','最早分叉的序号',['待定位','1','2','3','4']),pick(d,'fix','修改后重放',['保留 rank 0 分支','全组规约，只让 rank 0 打印','延长超时，保持分支']))+
 log('for _ in range(2): dist.all_reduce(a)\n'+variant+'\ndist.all_reduce(a)')+
 log(ops.map((a,i)=>'rank '+i+'   '+a.join('   →   ')).join('\n')),
 proof:checks([[original,'找到原始分叉'],[mismatch<0,'修复后调用顺序和形状一致']])+log(mismatch<0?'PASS · 4 ranks aligned':'MISMATCH · seq '+(mismatch+1)),
 ok:original&&mismatch<0,tip:!original?'按列看同一个序号。第 4 列的空位是后果，往前找第一对元素个数不同的输入。':mismatch>=0?'第 3 次调用中，rank 0 发 20 个元素，其余只发 12 个。延长超时改变不了通信顺序。':'只给打印加条件。真实排查还要逐组核对算子、dtype、调用栈和进入时间，不能单凭超时判定网络坏了。',
 help:'先标第 3 次。把 all_reduce(b) 移到 if 外，所有参与者都要有同形状的 b，只有日志保留条件。',
 source:'改编自 PyTorch Flight Recorder 的故障注入例子。序号从 1 开始，显示计划调用，未启动 NCCL。',
 urls:['https://docs.pytorch.org/tutorials/unstable/flight_recorder_tutorial.html']};
}
function api(d){
 const labels=d.out?.outputs.find(o=>o.name==='labels'),probs=d.out?.outputs.find(o=>o.name==='probabilities');
 const ok=!!(d.same&&labels&&probs&&[0,3].every(i=>Math.abs(probs.data.slice(i,i+3).reduce((a,b)=>a+b,0)-1)<1e-8));
 return {title:'修复批量预测的请求体',kind:'本机 CPU 实训 · 内存调用',ok,
 goal:'用 Iris 训练分类器并核对 SHA-256。保持原有 8 个测量值和顺序，提交两条样本，取回两组概率和标签。',
 body:row(cmd('fit',busy?'训练中…':model?'重新训练':'训练并校验','ed-hot'),stat('classifier · SHA-256',model?model.sha256.slice(0,16)+'…':'未加载'))+
 editor(d,'推理请求 JSON',145)+log(failure||d.error||(d.out?JSON.stringify(d.out,null,1):'inputs: features  FP64  [-1,4]\noutputs: probabilities  [-1,3]   labels  [-1,1]')),
 proof:checks([[!!model,'权重校验通过'],[d.same,'两行原始输入保持不变'],[ok,'返回标签且每行概率和约为 1']]),
 tip:!model?'先点「训练并校验」。同一版本的均值、标准差和权重必须一起加载，线上不可重新拟合标准化参数。':d.error?'先读请求错误。输入名为 features，FP64，第二维固定为 4。行数 × 4 必须等于一维 data 的长度。':ok?'两条预测已通过。协议正确不等于模型准确，下一步用独立测试集检查误判。':d.out?'检查有没有删掉样本或通过 outputs 过滤了字段。两行数据和两种输出都要保留。':'先按原样发送一次，观察模型拒绝请求的原因。只修请求即可，无需重训。',
 help:'保留 data，把 shape 从 [1, 4] 改为 [2, 4]，再发一次。返回的 [2, 3] 表示两条样本各有三类概率。若改坏了可以重置。',
 source:'采用 KServe V2 JSON 子集，调用与模型实验室相同的训练和推理代码。没有发出网络请求。数据来源见 game/studio.md。',
 urls:['https://kserve.github.io/website/docs/concepts/architecture/data-plane/v2-protocol']};
}
window.mountField=(host,sku)=>{
 if(Number.isInteger(sku)&&items[sku]){
  active=0;drafts[0]={gpu:sku,profile:2,len:2500,n:1,free:true};
 }
 career.fieldDone??={};
 const done=career.fieldDone;
 const root=document.createElement('div');
 root.className='ed-lab';host.replaceChildren(root);
 let live=true;
 function render(attempt=false){
  if(!live)return;
  const d=drafts[active],info=[size,train,launch,trace,api][active](d);
  if(attempt&&info.ok){done[active]=true;save()}
  const passed=attempt&&info.ok;
  root.innerHTML=`<div class="ed-tabs">${names.map((v,i)=>cmd('tab:'+i,(done[i]?'✓ ':'0'+(i+1)+'　')+v,i===active?'ed-on':'')).join('')}<b>${names.filter((_,i)=>done[i]).length} / 5 已通过</b></div>
   <div class="ed-grid"><section><small>${info.kind}</small><h2>${info.title}</h2><p>${info.goal}</p>${info.body}</section>
   <aside><div class="ed-coach"></div><div class="ed-card"><small>${d.free?'采购':'工单验收'}</small>${info.proof}
   <div class="ed-actions">${d.free?cmd('reset','进入选卡工单','ed-hot'):cmd('verify',active===4?'发送并验收':active===2?'预检脚本':'验收方案','ed-hot')+cmd('reset','重置')}
   ${passed&&active<4?cmd('tab:'+(active+1),'下一单 →'):passed?button('studio','模型实验室 ↗'):''}</div>
   <strong role="status">${attempt?(passed?'✓ 本次验收通过':active===4&&!model?'需要先训练并校验':'未通过 · 对照诊断继续修改'):''}</strong>
   </div><details class="ed-card"><summary>卡住了？展开操作步骤</summary><p>${esc(info.help)}</p></details>
   <details class="ed-card"><summary>案例来源与模拟范围</summary><p>${info.source}</p>${info.urls.map(u=>log(u)).join('')}</details></aside></div>`;
  mentor(root.querySelector('.ed-coach'),info.tip);
 }
 root.onchange=e=>{
  const k=e.target.dataset.param;if(!k)return;
  drafts[active][k]=Number(e.target.value);render();
  root.querySelector('[data-param="'+k+'"]')?.focus({preventScroll:true});
 };
 root.oninput=e=>{
  if(e.target.tagName!=='TEXTAREA')return;
  const d=drafts[active];d.text=e.target.value;
  delete d.error;delete d.out;delete d.same;
  root.querySelector('[role=status]').textContent='草稿已修改，等待重新验收';
  root.querySelector('.ed-card').classList.add('ed-stale');
  root.querySelector('.ed-coach').replaceChildren();
  if(active===4)root.querySelector('section pre').textContent='等待发送…';
 };
 root.onclick=async e=>{
  const action=e.target.closest('[data-ed]')?.dataset.ed;if(!action)return;
  const [op,arg]=action.split(':'),d=drafts[active];
  if(op==='tab'){active=+arg;host.scrollTop=0}
  if(op==='reset'){drafts[active]=fresh()[active];if(active===4){model=null;failure=''}host.scrollTop=0}
  if(op==='locate'){
   const t=HPC.check(d.text,job),a=root.querySelector('textarea');
   const start=d.text.split('\n').slice(0,(t.line||1)-1).join('\n').length+(t.line>1?1:0);
   a.focus();a.setSelectionRange(start,d.text.indexOf('\n',start)<0?d.text.length:d.text.indexOf('\n',start));
   a.scrollTop=Math.max(0,((t.line||1)-5)*19);return;
  }
  if(op==='fit'){
   if(busy)return;
   busy=true;model=null;failure='';delete d.out;delete d.error;delete d.same;render();
   try{const a=await FieldML.validate((await FieldML.fit()).artifact);if(d===drafts[4])model=a}
   catch(err){failure=err.message}
   finally{busy=false}
  }
  if(op==='verify'&&active===4&&model){
   try{
    const q=FieldML.parseRequest(d.text);d.out=FieldML.infer(model,q);
    d.same=JSON.stringify(q.inputs[0].data)===JSON.stringify(samples);delete d.error;
   }catch(err){d.error=err.message;delete d.out;delete d.same}
  }
  render(op==='verify');
 };
 render();return ()=>{live=false};
};
})();
