(() => {
  'use strict';
  const trainPy = `"""DDP smoke test, synthetic regression only. PyTorch 2.x.
GPU: sbatch J104.sbatch (edit for your site). CPU: torchrun --standalone --nproc-per-node=2 train.py --cpu
"""
import argparse
import os
import socket
import torch
import torch.distributed as dist
from torch.nn.parallel import DistributedDataParallel as DDP


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--cpu", action="store_true")
    parser.add_argument("--local-rank", "--local_rank", type=int)
    args = parser.parse_args()
    local_rank = int(os.environ["LOCAL_RANK"])
    if args.cpu:
        device = torch.device("cpu")
    else:
        if not torch.cuda.is_available() or local_rank >= torch.cuda.device_count():
            raise RuntimeError("Check CUDA visibility and --nproc-per-node")
        torch.cuda.set_device(local_rank)
        device = torch.device("cuda", local_rank)
    dist.init_process_group(backend="gloo" if args.cpu else "nccl", init_method="env://")
    try:
        rank, world = dist.get_rank(), dist.get_world_size()
        if local_rank == 0:
            print(f"host={socket.gethostname()} rank={rank} world={world} backend={dist.get_backend()}", flush=True)
        # Independent check that every rank joined the same group.
        count = torch.ones(1, dtype=torch.int64, device=device)
        dist.all_reduce(count)
        if count.item() != world:
            raise RuntimeError("all_reduce participant count mismatch")
        torch.manual_seed(42)
        model = DDP(torch.nn.Linear(32, 1).to(device), device_ids=None if args.cpu else [local_rank])
        optimizer = torch.optim.SGD(model.parameters(), lr=0.05)
        torch.manual_seed(1000 + rank)
        for step in range(1, 11):
            x = torch.randn(64, 32, device=device)
            y = x.mean(dim=1, keepdim=True)
            optimizer.zero_grad(set_to_none=True)
            loss = torch.nn.functional.mse_loss(model(x), y)
            loss.backward()
            optimizer.step()
            if step in (1, 5, 10):
                metric = loss.detach().clone()
                dist.all_reduce(metric, op=dist.ReduceOp.SUM)
                if not torch.isfinite(metric).item():
                    raise RuntimeError("non-finite MSE")
                if rank == 0:
                    print(f"step={step} global_batch={64 * world} mse={metric.item() / world:.6g}", flush=True)
        dist.barrier()
        if rank == 0:
            print(f"DDP smoke test passed, world_size={world}", flush=True)
    finally:
        dist.destroy_process_group()


if __name__ == "__main__":
    main()
`;
  const CARDS=8, CAP=1280;
  const pad=n=>String(n).padStart(2,'0');
  const duration=m=>pad(Math.floor(m/60))+':'+pad(m%60)+':00';
  const clock=m=>pad(8+Math.floor(m/60))+':'+pad(m%60);
  const zone=i=>'P'+pad(i+1);
  const percent=v=>(100*v).toFixed(2)+'%';
  const jobId=j=>j?.jobId ?? (j?.began!=null ? 90000+Number(j.id.slice(1)) : null);
  const active=j=>j.status==='running'||j.status==='pending';
  const ready=j=>j.status==='queued'||j.status==='paused';
  const labels={queued:'未提交',pending:'排队中',paused:'待恢复',running:'运行中',done:'已交付',failed:'已逾期'};
  const gpusOf=j=>j.pending?.gpus||j.gpus||j.lastRequested||j.lastAllocation||j.recommended;
  const status=j=>j.status==='pending'?'PENDING':j.status==='running'?'RUNNING':j.stopReason||({done:'COMPLETED',paused:'CANCELLED',failed:'FAILED'})[j.status]||'CANCELLED';
  const addrLine='ADDR=$(scontrol show hostnames "$SLURM_JOB_NODELIST" | sed -n \'1p\')';
  const launcher='srun --ntasks="$SLURM_JOB_NUM_NODES" --ntasks-per-node=1';
  function build(j,gpus=gpusOf(j)) {
    return [
      '#!/bin/bash',
      '#SBATCH --job-name='+j.id,
      '#SBATCH --partition=gpu',
      '#SBATCH --nodes='+gpus/CARDS,
      '#SBATCH --ntasks-per-node=1',
      '#SBATCH --gpus-per-node=8',
      '#SBATCH --cpus-per-task=32',
      '#SBATCH --time=06:00:00',
      '#SBATCH --output=slurm-%j.out',
      '',
      'set -euo pipefail',
      'cd "$SLURM_SUBMIT_DIR"',
      addrLine,
      'PORT=29500',
      'export OMP_NUM_THREADS=2',
      '',
      launcher+' \\',
      '  --kill-on-bad-exit=1 torchrun \\',
      '  --nnodes="$SLURM_JOB_NUM_NODES" --nproc-per-node=8 \\',
      '  --rdzv-id="$SLURM_JOB_ID" --rdzv-backend=c10d \\',
      '  --rdzv-endpoint="$ADDR:$PORT" train.py',
      ''
    ].join('\n');
  }

  // Deliberately narrow grammar: no shell, filesystem, command substitution or evaluation.
  // The only substitutions in the allowed text are literal parts of a known template.
  function check(source,j,overrides={}) {
    const issue=(line,error)=>({ok:false,line,error,reason:error});
    if(typeof source!=='string'||source.length>12000) return issue(1,'脚本长度上限为 12,000 字符。');
    const lines=source.replace(/\r\n/g,'\n').split('\n');
    if(lines[0]!=='#!/bin/bash') return issue(1,'首行应为 #!/bin/bash，前面不能有空白。');
    if(lines.length>260) return issue(261,'请把练习脚本缩短到 260 行以内。');
    const keys=['job-name','partition','nodes','ntasks-per-node','gpus-per-node','cpus-per-task','time','output'];
    const dict=Object.create(null), at=Object.create(null), commands=[];
    let line=1, part='', from;
    for(let i=1;i<lines.length;i++){
      const raw=lines[i], t=raw.trim();
      line=i+1;
      if(!part&&t.startsWith('#SBATCH')){
        if(commands.length) return issue(line,'Slurm 在首条可执行命令后停止读取 #SBATCH。把资源声明移到 set 上方。');
        const m=/^#SBATCH[ \t]+(?:--([a-z-]+)(?:=|[ \t]+)|-N[ \t]*)([A-Za-z0-9_:%.-]+)$/.exec(raw.trimEnd());
        if(!m) return issue(line,'每行只写一条 #SBATCH --选项=值。请使用字面值，Slurm 不展开这部分的变量。');
        let key=m[1]||'nodes', value=m[2];
        if(key==='gres'&&/^gpu:\d+$/.test(value)) {key='gpus-per-node'; value=value.slice(4);}
        if(!keys.includes(key)) return issue(line,'练习模板不识别 --'+key+'，可还原模板查看支持的资源项。');
        if(key in dict) return issue(line,'重复声明 --'+key+'。本练习每项只保留一处。');
        dict[key]=value; at[key]=line;
      } else if(part||(t&&!t.startsWith('#'))){
        if(!part) from=line;
        if(raw.endsWith('\\')){part+=raw.slice(0,-1);continue;}
        const full=(part+raw).trim();
        commands.push({value:full,from,to:line});
        part='';
      }
    }
    if(part) return issue(from,'续行符后缺少参数。');
    const need=keys.find(key=>!(key in dict));
    if(need) return issue(2,'缺少模板项 #SBATCH --'+need+'。请在 set 上方补齐。');
    if(dict['job-name']!==j.id) return issue(at['job-name'],'本练习要求作业名称对应当前工单 '+j.id+'。');
    if(dict.partition!=='gpu') return issue(at.partition,'本局只有 gpu 分区。实机请查 sinfo。');
    const nodes=Number(overrides.nodes??dict.nodes);
    if(!/^[1-9]\d*$/.test(dict.nodes)||!j.options.includes(nodes*CARDS)) return issue(at.nodes,'可用节点数为 '+j.options.map(n=>n/CARDS).join(' / ')+'。每节点整配 8 卡。');
    if(dict['ntasks-per-node']!=='1') return issue(at['ntasks-per-node'],'每节点只需 1 个 Slurm 任务。torchrun 再派生 8 个进程，重复启动会造成 GPU 争用。');
    if((overrides.gpus??dict['gpus-per-node'])!=='8') return issue(at['gpus-per-node'],'请申请每节点 8 张 GPU，与 --nproc-per-node=8 对齐。');
    if(!/^[1-9]\d?$/.test(dict['cpus-per-task'])||+dict['cpus-per-task']>64) return issue(at['cpus-per-task'],'本练习站点限制每任务 1 至 64 个 CPU。');
    if(!/^0[0-6]:[0-5]\d:00$/.test(dict.time)||dict.time>'06:00:00'||dict.time==='00:00:00') return issue(at.time,'使用 HH:MM:00 格式，时限 1 分钟至 6 小时。');
    if(dict.output!=='slurm-%j.out') return issue(at.output,'练习使用 slurm-%j.out，%j 会替换成作业号。');
    const fixed=['set -euo pipefail','cd "$SLURM_SUBMIT_DIR"',addrLine];
    for(let i=0;i<3;i++){
      if(commands[i]?.value!==fixed[i])return issue(commands[i]?.from||line,'本模板要求依次设置 Bash、共享目录和首节点地址。此处应为 '+fixed[i]);
    }
    const port=/^PORT=([1-9]\d{3,4})$/.exec(commands[3]?.value);
    if(!port||+port[1]<1024||+port[1]>65535) return issue(commands[3]?.from||line,'使用统一的可达端口，例如 PORT=29500。实机先确认端口空闲。');
    const omp=/^export OMP_NUM_THREADS=([1-9]\d?)$/.exec(commands[4]?.value);
    if(!omp||+omp[1]*CARDS>+dict['cpus-per-task']) return issue(commands[4]?.from||line,'每节点 8 个进程，每进程的 OMP 线程数 × 8 不应超过 --cpus-per-task。');
    const step=commands[5];
    if(!step||commands.length>6)return issue(commands[6]?.from||line,'使用唯一的 srun 作业步。检查每处续行符，反斜线后不能有空白。');
    const words=step.value.split(/[ \t]+/);
    const bad=(key,msg)=>{
      const idx=lines.findIndex((l,i)=>i>=step.from-1&&l.includes(key));
      return issue(idx<0?step.from:idx+1,msg);
    };
    if(words[0]!=='srun')return bad('srun','应以 srun 在每个已分配节点启动 torchrun。');
    const split=words.indexOf('torchrun');
    if(split!==4||!['--ntasks="$SLURM_JOB_NUM_NODES"','--ntasks-per-node=1','--kill-on-bad-exit=1'].every(w=>words.slice(1,split).includes(w)))
      return bad('srun','请设置总任务数为节点数、每节点一个任务和 --kill-on-bad-exit=1，再调用 torchrun。');
    const args=words.slice(split+1,-1);
    if(!args.some(x=>x==='--nnodes="$SLURM_JOB_NUM_NODES"'||x==='--nnodes='+nodes))return bad('--nnodes=','torchrun 节点数必须等于申请的 '+nodes+'，可写 --nnodes="$SLURM_JOB_NUM_NODES"。');
    if(!args.includes('--nproc-per-node=8'))return bad('--nproc-per-node=','每节点有 8 张卡，使用 --nproc-per-node=8 让每个进程独占一张卡。');
    if(!args.includes('--rdzv-id="$SLURM_JOB_ID"'))return bad('--rdzv-id=','各节点须共用唯一会合 ID。采用 --rdzv-id="$SLURM_JOB_ID"。');
    if(!args.includes('--rdzv-backend=c10d'))return bad('--rdzv-backend=','练习使用 PyTorch 内置的 --rdzv-backend=c10d。');
    if(!args.includes('--rdzv-endpoint="$ADDR:$PORT"'))return bad('--rdzv-endpoint=','每台主机必须能访问同一会合点。用 --rdzv-endpoint="$ADDR:$PORT"，多机不能使用 localhost。');
    if(args.length!==5||words.at(-1)!=='train.py')return bad('train.py','仅支持模板中的 5 项 torchrun 参数，最后写 train.py。');
    return {ok:true,nodes,gpus:nodes*CARDS,port:+port[1],cpus:+dict['cpus-per-task'],time:dict.time,
      minutes:Number(dict.time.slice(0,2))*60+Number(dict.time.slice(3,5)),timeLine:at.time};
  }
  function parseSubmit(args) {
    const file=/^(?:\.\/)?(J\d{3})\.(sbatch|sh)$/.exec(args.at(-1)||'');
    if(!file) return {error:'命令末尾请指定已到达工单的脚本，如 J104.sbatch。'};
    const opts={id:file[1]};
    for(let i=0;i<args.length-1;i++){
      let w=args[i];
      if(w==='--test-only'&&!opts.test){opts.test=true;continue;}
      if(['-N','--nodes','--gres','--gpus-per-node'].includes(w))w+=(w==='-N'?'':'=')+args[++i];
      const n=/^(?:-N|--nodes=)([1-9]\d{0,3})$/.exec(w);
      if(n&&!opts.nodes){opts.nodes=+n[1];continue;}
      if(['--gres=gpu:8','--gpus-per-node=8'].includes(w)&&!opts.gpus){opts.gpus='8';continue;}
      return {error:'不支持或重复的选项。仅接受 --test-only、-N 节点数、--gpus-per-node=8 或 --gres=gpu:8。'};
    }
    return opts;
  }

  const place=a=>(a||[]).map((g,i)=>g?zone(i)+'×'+g/CARDS:'').filter(Boolean).join(' ')||'—';
  const elapsed=(s,j)=>j.startedAt==null?j.activeMinutes||0:Math.max(0,(j.stoppedAt??s.minute)-j.startedAt);
  const allocated=j=>j.status==='running'?j.placement:j.status==='pending'?null:j.lastPlacement;
  const waiting=j=>j.pending?.pref>=0?'指定区或空闲节点不足':'空闲节点不足';
  function logs(s,j) {
    if(!jobId(j))return '未提交工单。尚无 Slurm 作业号或日志。';
    if(j.status==='pending')return 'PENDING (Resources) · '+waiting(j)+'，尚未分配节点或创建输出文件。';
    const m=j.stoppedAt??j.ended??s.minute;
    const lines=['[SIM] 工单模拟事件与估算快照 · 非实机 stdout',
      '[SIM] job='+jobId(j)+' request='+j.id+' state='+status(j)];
    if(j.submittedAt!=null)lines.push('['+clock(j.submittedAt)+'] submitted');
    if(j.startedAt!=null||j.gpus){
      lines.push('['+clock(j.startedAt??j.began??0)+'] allocated nodes='+gpusOf(j)/CARDS+' gpu='+gpusOf(j)+'  '+place(allocated(j)));
    }
    if(j.status==='running'){
      lines.push('[SIM] torchrun workers='+j.gpus+'  local_world_size=8  estimated_hbm='+j.mem.toFixed(2)+' GB/GPU');
      lines.push('[SIM] throughput≈'+Math.round(j.speed*j.tokens*1e9/60).toLocaleString('en-US')+' token/s  eta='+j.eta+' min');
      lines.push('[SIM] checkpoint_interval='+j.checkpoint+' min  saved='+percent(j.saved)+'  age='+j.cpAge+' min');
    }
    lines.push('['+clock(m)+'] '+status(j)+'  progress='+percent(j.progress)+'  tokens≈'+(j.progress*j.tokens).toFixed(4)+'B');
    lines.push('[SIM] 累计工单分配 '+(j.gpuMinutes||0).toLocaleString('en-US')+' GPU·min（含此前尝试）');
    if(j.status==='paused')lines.push('[SIM] 可从 '+percent(j.saved)+' 重新提交。累计回退 '+(j.rolledBack||0)+' 分钟。');
    return lines.join('\n');
  }
  function info(s,summary){
    const stats=Sim.stats(s), total=s.pods.length*CAP;
    if(summary)return 'PARTITION AVAIL TIMELIMIT NODES(A/I/O/T)\ngpu*      up    06:00:00  '+
      [stats.used,total-stats.used-stats.offline,stats.offline,total].map(n=>n/CARDS).join('/')+'\n已分配 / 空闲 / 其他 / 总节点数';
    return ['PARTITION AVAIL TIMELIMIT NODES STATE  POD',
      ...s.pods.flatMap(p=>[[p.used,'alloc'],[CAP-p.used-p.offline,'idle'],[p.offline,'down']].filter(([n])=>n)
        .map(([n,k])=>'gpu*      up    06:00:00  '+String(n/CARDS).padEnd(6)+k.padEnd(7)+zone(p.id)+(k==='down'?'  '+p.fault:'')))
    ].join('\n');
  }
  function queue(s,jobs){
    return ['JOBID   PARTITION NAME    ST  TIME      NODES PODS(REASON)',...jobs.map(j=>
      String(jobId(j)).padEnd(8)+'gpu       '+j.id.padEnd(8)+(j.status==='running'?'R   '+duration(elapsed(s,j)):'PD  00:00:00')+'  '+
      String(gpusOf(j)/CARDS).padEnd(6)+(j.status==='pending'?'(Resources)':place(allocated(j)))),
      '仅列已提交的活动作业。R 运行中，PD 等待资源。PODS 按计算区汇总节点。'].join('\n');
  }
  function details(s,j){
    const nodes=gpusOf(j)/CARDS;
    return ['JobId='+jobId(j)+' JobName='+j.id+' Partition=gpu JobState='+status(j)+' Reason='+(j.status==='pending'?'Resources':'None'),
      '   NumNodes='+nodes+' NumTasks='+nodes+' ReqTRES=gres/gpu='+gpusOf(j)+' RunTime='+duration(j.status==='pending'?0:elapsed(s,j)),
      '   [SIM] '+j.name+' · '+labels[j.status]+' · 交付截止 '+clock(j.deadline)+' · '+(j.status==='pending'?waiting(j):'分区节点 '+place(allocated(j)))].join('\n');
  }
  function acct(s,jobs){
    return ['JobID   JobName  State       Elapsed   NNodes',...jobs.map(j=>String(jobId(j)).padEnd(8)+j.id.padEnd(9)+status(j).padEnd(12)+duration(j.status==='pending'?0:elapsed(s,j))+'  '+gpusOf(j)/CARDS),
      '本局按工单仅保留最近一次申请。NNodes 为申请节点数。'].join('\n');
  }
  globalThis.HPC=Object.freeze({build,check,jobId,logs,trainPy});


  const sources=new WeakMap();
  const editNodes=(str,n)=>str.replace(/^(#SBATCH[\t ]+(?:--nodes(?:=|[\t ]+)|-N[\t ]*))\S+/m,(_,p)=>p+n);
  const esc=x=>x.replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'})[c]);
  const painted=(line,index,mark,python)=>{
    let cls='';
    if(!python&&line.startsWith('#SBATCH'))cls='hpc-directive';
    else if(line.trimStart().startsWith('#'))cls='hpc-comment';
    const tokens=/("[^"]*"|'[^']*'|\b(?:torchrun|srun|scontrol|set|export|cd|import|from|def|try|finally|for|in|if|else|raise|as)\b|--[a-z][a-z-]*|\$\w+|\b\d+(?:\.\d+)?\b)/g;
    const body=cls==='hpc-comment'?esc(line):esc(line).replace(tokens,t=>'<i class="hpc-'+(/^["'$]/.test(t)?'str':t.startsWith('--')?'arg':/^\d/.test(t)?'num':'kw')+'">'+t+'</i>');
    return '<span class="'+cls+(index+1===mark?' hpc-badline':'')+'">'+body+'</span>';
  };
  function guidance(line){
    if(line.includes('ntasks-per-node'))return '每节点只给 srun 一个任务。torchrun 再生成 8 个训练进程，避免多个启动器争用同一组 GPU。';
    if(line.includes('nproc-per-node')||line.includes('gpus-per-node'))return '一张卡对应一个进程。节点数乘以每节点进程数，就是 torchrun 中的 WORLD_SIZE。';
    if(line.includes('ADDR')||line.includes('PORT')||line.includes('rdzv-'))return '每台节点都要访问同一个会合地址。这里取首个分配节点，使用统一端口和作业号组建进程组。';
    if(line.includes('cpus-per-task')||line.includes('OMP_'))return '每个训练进程会启动 OMP 线程。记得为 8 个进程和数据加载留出足够的 CPU。';
    if(line.includes('output'))return 'Slurm 将 %j 换成作业号。运行后到命令行输入 tail -n 10 slurm-作业号.out 查看末尾的事件。';
    if(line.includes('time='))return '这是调度器的运行时限。练习要求时限覆盖工单剩余交付窗口，真实站点还受分区和账户上限约束。';
    if(line.includes('SLURM_SUBMIT_DIR'))return 'sbatch 只会传送批处理脚本。请把 train.py 放在所有节点均可访问的共享提交目录里。';
    return '';
  }
  globalThis.mountTerminal=(host,s,options={})=>{
    const root=document.createElement('div');
    root.className='hpc-work';
    root.innerHTML=`
      <div class="hpc-head">
        <div class="hpc-modes"><button data-do="script">脚本编辑</button><button data-do="shell">命令行</button></div>
        <label>工单<select class="hpc-pick" aria-label="选择已到达工单"></select></label>
        <label>节点<select class="hpc-nodes" aria-label="选择节点数"></select></label>
        <div class="hpc-time"></div>
      </div>
      <div class="hpc-split">
        <div class="hpc-panel hpc-edit">
          <div class="hpc-strip">
            <button data-do="batch" title="当前工单脚本"></button>
            <button data-do="python" title="合成数据 DDP 验证程序">train.py</button>
            <button data-do="sample" title="只申请两个节点的测试脚本">双机示例</button>
            <div class="hpc-spacer"></div>
            <button data-do="copy">复制</button>
            <button data-do="save">导出</button>
          </div>
          <div class="hpc-code">
            <pre class="hpc-index" aria-hidden="true"></pre>
            <div class="hpc-viewport"><pre class="hpc-paint" aria-hidden="true"></pre>
            <textarea wrap="off" maxlength="12000" aria-label="批处理脚本" spellcheck="false" autocorrect="off" autocapitalize="off"></textarea></div>
          </div>
          <div class="hpc-foot">
            <select class="hpc-practice" aria-label="加载排错练习">
              <option value="">排错练习</option><option value="task">重复启动</option><option value="workers">进程超配</option><option value="endpoint">会合超时</option><option value="order">指令失效</option><option value="cpu">线程超配</option>
            </select>
            <button data-do="reset">还原模板</button>
            <span class="hpc-note" role="status"></span>
          </div>
        </div>
        <div class="hpc-panel hpc-shell" hidden>
          <div class="hpc-strip">
            <button data-do="info">sinfo</button><button data-do="queue">squeue</button>
            <button data-do="details">scontrol</button><button data-do="acct">sacct</button>
            <button data-do="tail">tail</button>
            <div class="hpc-spacer"></div><button data-do="help">help</button><button data-do="clear">清屏</button>
          </div>
          <div class="hpc-log" role="log" aria-label="模拟终端输出" tabindex="0"></div>
          <form class="hpc-input" autocomplete="off">
            <span aria-hidden="true">$</span>
            <input type="text" aria-label="Slurm 模拟命令" maxlength="180" placeholder="输入命令，↑ ↓ 调用历史" spellcheck="false" autocapitalize="off">
            <button type="submit">执行 ↵</button>
          </form>
        </div>
        <div class="hpc-side">
          <div class="hpc-state"><strong></strong><span></span></div>
          <div class="hpc-figure"><div><small>申请节点</small><b></b></div><i>× 8</i><div><small>GPU / 进程</small><b></b></div><div><small>预计交付</small><b></b></div></div>
          <div class="hpc-desc"></div>
          <div class="hpc-zones"></div>
          <div class="hpc-result" role="status"><b></b><div></div></div>
          <div class="hpc-actions"><button data-do="check"></button><button data-do="submit"></button></div>
        </div>
      </div>
      <div class="hpc-helper"></div>
      <div class="hpc-scope">本局离线仿真，仅解析模板语法。导出脚本用合成数据验证 DDP，工单训练量与显存另按模型估算。实机先核对分区、账户、时限与节点规模。</div>
    `;
    host.replaceChildren(root);
    const q=selector=>root.querySelector(selector);
    const btn=name=>q('[data-do="'+name+'"]');
    const pick=q('.hpc-pick'), nodes=q('.hpc-nodes'), field=q('textarea'), input=q('input');
    const log=q('.hpc-log'), note=q('.hpc-note'), practice=q('.hpc-practice');
    const paint=q('.hpc-paint'), index=q('.hpc-index'), result=q('.hpc-result');
    const visible=()=>s.jobs.filter(j=>j.status!=='future');
    const find=id=>visible().find(j=>j.id===id);
    const chosen=()=>find(pick.value);
    const file=j=>j.id+'.sbatch';
    const strategy=j=>[options.policy??'pack',options.pref??-1,options.cp??15];
    const can=j=>ready(j)&&!s.finished;
    const requested=j=>j.options.includes(options.gpus)&&j.id===options.id?options.gpus:j.recommended;
    const drafts=new Map(), history=[], backups=new Map();
    const stored=j=>j.hpcScript?.jobId===jobId(j)&&j.hpcScript?.text;
    const script=j=>{
      if(!can(j))return stored(j)||build(j);
      if(!drafts.has(j)){
        const old=sources.get(j);
        const text=old&&old.id===jobId(j)&&old.selected===requested(j)?old.text:build(j,requested(j));
        drafts.set(j,text);
      }
      return drafts.get(j);
    };
    const record=(j,text)=>{
      drafts.set(j,text);
      sources.set(j,{text,id:jobId(j),selected:requested(j)});
    };
    let mode=options.mode==='shell'?'shell':'script', tab='batch', cursor=0, draft='', mentorText='', lastResult=null;
    const write=(msg,type='')=>{
      const e=document.createElement('div');
      e.className='hpc-output '+type;
      e.textContent=msg;
      log.append(e);
      while(log.children.length>120)log.firstElementChild.remove();
      log.scrollTop=log.scrollHeight;
      log.scrollLeft=0;
    };
    function hint(txt=''){
      const j=chosen();
      if(!txt){
        if(mode==='script'&&tab==='python') txt='这是 10 步合成数据训练。PyTorch 2.x 可在 CPU 上用 torchrun --standalone --nproc-per-node=2 train.py --cpu 验证。';
        else if(mode==='script'&&tab==='sample') txt='先把双机脚本和 train.py 放到共享目录。示例需 Linux、Slurm、每机 8 张 GPU、可用的 CUDA 版 PyTorch 和 NCCL。';
        else if(mode==='script'&&lastResult&&!lastResult.ok)txt='第 '+lastResult.line+' 行 · '+lastResult.error+' 修改后再预检。';
        else if(j.status==='pending')txt='作业已进入 Slurm 资源队列。关闭工作台推进时间，空位足够时自动启动。需要改配置，可以先撤回等待。';
        else if(j.status==='running')txt='运行中。到命令行查看分配和日志，关闭工作台后推进时间，再回来对照已保存的进度。';
        else if(mode==='shell')txt='squeue 只显示已提交的活动作业。先用 sbatch --test-only 核对申请，再去掉 --test-only 提交。可输入 help 查看命令。';
        else if(!can(j))txt='本工单只读。命令行可查询作业记录及本次工单的模拟日志。';
        else txt='点击脚本中的资源行或启动参数看解释。先预检再提交，或从左下角“排错练习”载入一处故障。';
      }
      if(txt===mentorText)return;
      mentorText=txt;
      const helper=q('.hpc-helper');
      helper.replaceChildren();
      if(typeof globalThis.mentor==='function')globalThis.mentor(helper,txt);
      else helper.textContent=txt;
    }
    function draw(mark){
      const lines=field.value.split('\n');
      paint.innerHTML=lines.map((l,i)=>painted(l,i,mark,tab==='python')).join('\n')+'\n';
      index.innerHTML=lines.map((_,i)=>i+1===mark?'<b>'+(i+1)+'</b>':String(i+1)).join('\n');
      scroll();
    }
    function scroll(){
      paint.style.transform='translate('+(-field.scrollLeft)+'px,'+(-field.scrollTop)+'px)';
      index.style.transform='translateY('+(-field.scrollTop)+'px)';
    }
    function locate(line){
      if(!line)return;
      const list=field.value.split('\n');
      const idx=Math.min(list.length,line)-1;
      const begin=idx?list.slice(0,idx).join('\n').length+1:0;
      field.focus({preventScroll:true});
      field.setSelectionRange(begin,begin+list[idx].length);
      field.scrollTop=idx*parseFloat(getComputedStyle(field).lineHeight)-field.clientHeight/2;
      field.scrollLeft=0;scroll();
    }
    function validate(j,opts={}){
      const test=check(script(j),j,opts);
      if(test.ok&&can(j)&&test.minutes<j.deadline-s.minute)return {ok:false,line:test.timeLine,error:'本局要求时限覆盖剩余 '+(j.deadline-s.minute)+' 分钟交付窗口。可用 06:00:00。'};
      return test;
    }
    function refresh(){
      const j=chosen(), editing=can(j), batch=tab==='batch'||mode==='shell';
      const test=lastResult=validate(j);
      const plan=editing&&test.ok?Sim.preview(s,j.id,test.gpus,...strategy(j)):null;
      const p=plan||(!editing&&j.status==='running'?j:null);
      const n=editing?test.gpus:gpusOf(j);
      const wait=plan?.waitable||j.status==='pending';
      const allow=editing&&test.ok&&(plan.ok||plan.waitable);
      const diagnosis=editing&&!test.ok;
      const err=editing&&!allow;
      const late=p&&!wait&&p.eta+s.minute>j.deadline;
      const st=editing?strategy(j):[j.pending?.strategy||j.strategy,j.pending?.pref??-1,j.pending?.checkpoint??j.checkpoint];
      const editable=editing&&tab==='batch';
      nodes.disabled=!editing||!batch;
      nodes.value=String(n||'');
      practice.hidden=btn('reset').hidden=!editable;
      btn('reset').textContent=backups.has(j)?'恢复草稿':'还原模板';
      btn('save').disabled=batch&&!test.ok;
      btn('details').disabled=!jobId(j);
      btn('tail').disabled=!jobId(j)||j.status==='pending';
      btn('batch').textContent=file(j);
      q('.hpc-state strong').textContent=editing?'预估分配':'Job '+(jobId(j)||'—');
      q('.hpc-state span').textContent=editing?'截止 '+clock(j.deadline):jobId(j)?status(j):labels[j.status];
      const nums=root.querySelectorAll('.hpc-figure b');
      nums[0].textContent=n?n/CARDS:'—'; nums[1].textContent=n||'—';
      nums[2].textContent=wait?'待定':p&&(!plan||plan.ok)?clock(s.minute+p.eta):j.status==='done'?clock(j.ended):'—';
      nums[2].classList.toggle('hpc-amber',!!late||!!wait);
      const cp=st[2]?'每 '+st[2]+' 分钟保存':'不设检查点';
      q('.hpc-desc').textContent=(st[0]==='spread'?'分散':'紧凑')+' · '+(st[1]<0?'自动选区':'优先 '+zone(st[1]))+' · '+cp;
      const footprint=p?'单卡 '+p.mem.toFixed(1)+' / 80 GB · '+(p.eff*100).toFixed(1)+'% 模拟效率':'';
      const pos=p&&(!plan||plan.ok)?place(p.placement):wait?'等待分配':!editing?place(allocated(j)):'尚未通过检查';
      q('.hpc-zones').textContent=(footprint||'工单训练进度 '+percent(j.progress))+'\n'+pos;
      const sample=!batch;
      const message=sample?(tab==='sample'?'示例只申请 2 个节点，共 16 张卡。导出后检查资源额度和端口，使用 sbatch smoke.sbatch 提交。':'DDP 对合成样本训练线性模型，只有实际运行才输出 MSE。导出后配合双机示例使用。'):
        diagnosis?test.error:
        editing?wait?plan.reason+'。可先排队等空位。':plan.tip:
        wait?'等待资源，尚未分配 GPU。空位足够后自动启动。':
        j.status==='running'?'工单进度 '+percent(j.progress)+'，最近检查点 '+percent(j.saved)+'。剩余约 '+j.eta+' 分钟。':'工单进度 '+percent(j.progress)+'。已释放节点。';
      const title=sample?'实机验证 · 只读':diagnosis?'第 '+test.line+' 行 · 定位错误 ↗':err?'资源检查未通过':wait?(editing?'可提交等待':'PD · Resources'):editing?'模板检查通过':labels[j.status];
      result.querySelector('b').textContent=title;result.querySelector('div').textContent=message;
      result.dataset.tone=sample?'info':err?'error':wait||late?'warn':'ok';
      result.classList.toggle('hpc-link',diagnosis&&batch);
      result.tabIndex=diagnosis&&batch?0:-1;
      const a=btn('check'),b=btn('submit');
      a.textContent=sample?'返回工单':editing?'预检脚本':'查看分配';
      a.disabled=!sample&&!editing&&!jobId(j);
      b.disabled=sample?false:editing?!allow:wait?s.finished:!jobId(j);
      b.textContent=sample?'导出当前文件':editing?(mode==='shell'?'填入 sbatch':wait?'提交排队':'提交作业'):wait?'撤回等待':'查看日志';
      if(mode==='script')draw(editable&&diagnosis?test.line:0);
      hint();
    }
    function changeTab(which){
      tab=which;
      const j=chosen();
      for(const v of ['batch','python','sample'])btn(v).setAttribute('aria-pressed',String(tab===v));
      field.readOnly=tab!=='batch'||!can(j);
      field.value=tab==='python'?trainPy:tab==='sample'?build(j,16).replace('--job-name='+j.id,'--job-name=ddp-smoke').replace('--time=06:00:00','--time=00:15:00'):script(j);
      field.scrollTop=field.scrollLeft=0;
      field.setSelectionRange(0,0);
      note.textContent=tab==='python'?'只读 · PyTorch 2.x + Gloo / NCCL':tab==='sample'?'smoke.sbatch · 2 节点 × 8 卡':can(j)?'可编辑 · Ctrl + Enter 预检':stored(j)?'只读 · 提交快照':'只读 · 按申请重建模板';
      refresh();
    }
    function choose(id){
      const jobs=visible();
      pick.replaceChildren();
      for(const j of jobs)pick.add(new Option(j.id+'  '+j.name+' · '+labels[j.status],j.id));
      const j=find(id)||jobs.find(ready)||jobs[0];
      pick.value=j.id;
      nodes.replaceChildren();
      for(const n of j.options)nodes.add(new Option(n/CARDS+(n===j.recommended?' 推荐':''),String(n)));
      const stats=Sim.stats(s);
      q('.hpc-time').textContent='模拟 '+clock(s.minute)+'  ·  '+((s.pods.length*CAP-stats.used-stats.offline)/CARDS)+' 节点空闲';
      changeTab('batch');
    }
    function switchMode(which){
      mode=which;
      q('.hpc-edit').hidden=mode!=='script'; q('.hpc-shell').hidden=mode!=='shell';
      for(const v of ['script','shell'])btn(v).setAttribute('aria-pressed',String(mode===v));
      refresh();
      if(mode==='shell'){
        if(!log.childElementCount)execute('squeue');
        input.focus({preventScroll:true});
      }
    }


    const fail=msg=>write(msg,'hpc-fail');
    function dispatch(args){
      const o=parseSubmit(args);
      if(o.error)return fail(o.error);
      const j=find(o.id);
      if(!j)return fail('该工单尚未到达。');
      if(!can(j))return fail('不能重复提交，当前状态为'+labels[j.status]+'。');
      const t=validate(j,o);
      if(!t.ok)return fail('模板检查 · 第 '+t.line+' 行 '+t.error);
      const p=Sim.preview(s,j.id,t.gpus,...strategy(j));
      if(!p.ok&&!p.waitable)return fail(p.reason);
      if(o.test){hint('已核对 '+t.nodes+' 台主机 × 8 个进程。去掉 --test-only 提交同一脚本，再用 squeue 核对状态。预检不能证明训练代码可运行。');return write('[SIM] 模板通过 · '+t.nodes+' 节点 × 8 GPU · '+
        (p.waitable?'需等待资源，启动时间未知。':clock(s.minute)+' 可启动，预计 '+clock(s.minute+p.eta)+' 交付。')+'\n未提交作业。真实 --test-only 不检查训练代码。','hpc-ok');}
      const text=editNodes(script(j),t.nodes);
      const error=(Sim.submit||Sim.start)(s,j.id,t.gpus,...strategy(j));
      if(error)return fail(error);
      j.hpcScript={jobId:jobId(j),text};
      options.onChange?.();
      drafts.delete(j);backups.delete(j);sources.delete(j);
      choose(j.id);
      write('Submitted batch job '+jobId(j)+'\n[SIM] '+j.id+' · '+(j.status==='pending'?'PD (Resources) 等待节点':
        'RUNNING · '+place(j.placement)+' · 预计 '+clock(s.minute+j.eta)+' 交付')+'\n关闭工作台后推进模拟时间。','hpc-ok');
    }
    function execute(value){
      const raw=value.trim();
      if(!raw)return;
      if(history.at(-1)!==raw)history.push(raw);
      if(history.length>80)history.shift();
      cursor=history.length;draft=input.value='';
      if(raw==='clear')return log.replaceChildren();
      write('$ '+raw,'hpc-cmd');
      if(!/^[A-Za-z0-9_=: .\/-]{1,180}$/.test(raw))return fail('仅支持单条模拟命令。输入 help 查看语法。');
      const jobs=visible().filter(jobId),current=chosen();
      const lookup=id=>jobs.find(j=>String(jobId(j))===id);
      if(raw==='help'||/^(sinfo|sbatch|squeue|scontrol|sacct) --help$/.test(raw))return write([
        'sinfo [-s]                   分区资源 / 汇总',
        'squeue [-j10001]             活动作业，等待或运行',
        'scontrol show job 10001      作业资源请求与状态',
        'sacct -X [-j 10001]          每个工单最新申请',
        'tail -n 10 slurm-10001.out   本局模拟事件快照',
        'scancel 10001                仅允许撤回等待',
        'cat train.py                 查看 DDP 验证程序',
        'sbatch --test-only '+file(current)+'   检查，不提交',
        'sbatch '+file(current)+'               提交当前脚本',
        '可用 -N 数字覆盖节点数。clear 清屏。↑ ↓ 浏览历史。'
      ].join('\n'));
      if(/^sinfo( -s)?$/.test(raw))return write(info(s,raw!=='sinfo'));
      const [cmd,...args]=raw.split(/ +/);
      if(cmd==='sbatch')return dispatch(args);
      let m=/^(squeue|sacct)(?: -X)?(?: (?:-j *|--jobs=)(\d+))?$/.exec(raw);
      if(m){
        const list=jobs.filter(j=>(m[1]==='sacct'||active(j))&&(!m[2]||String(jobId(j))===m[2]));
        if(!list.length&&m[2])return fail('没有匹配的作业。未提交的工单不在队列中。');
        return write(m[1]==='sacct'?acct(s,list):queue(s,list));
      }
      m=/^scontrol show jobs?(?:[ =]+(\d+))?$/.exec(raw);
      if(m){
        const list=m[1]?[lookup(m[1])].filter(Boolean):jobs;
        return list.length?write(list.map(j=>details(s,j)).join('\n\n')):fail('无此作业，请使用数字 JobId。');
      }
      if(raw==='cat train.py')return write(trainPy);
      m=/^cat (J\d{3})\.(?:sbatch|sh)$/.exec(raw);
      if(m)return find(m[1])?write(script(find(m[1]))):fail('无此脚本。');
      m=/^(cat|tail)(?: -n (\d+))? slurm-(\d+)\.out$/.exec(raw);
      if(m){
        const j=lookup(m[3]);
        if(!j)return fail('找不到此作业。请输入本局最近一次申请的数字编号。');
        if(j.startedAt===null)return fail(j.status==='pending'?logs(s,j):'作业未启动，尚无输出文件。');
        return write(logs(s,j).split('\n').slice(m[1]==='cat'?0:-Math.max(1,+m[2]||10)).join('\n'));
      }
      m=/^scancel (\d+)$/.exec(raw);
      if(m){
        const j=lookup(m[1]);
        if(j?.status!=='pending')return fail('练习仅可撤回等待作业，运行中请到主界面保存进度并暂停。');
        const original=script(j);
        const err=Sim.cancelPending(s,j.id);
        if(err)return fail(err);
        options.onChange?.();record(j,original);choose(j.id);
        return write('[SIM] '+m[1]+' CANCELLED · 已撤回，可重新提交。');
      }
      fail('不支持该命令或参数。输入 help 查看练习语法。');
    }
    function shell(cmd,fill=false){
      switchMode('shell');
      if(fill){input.value=cmd;input.focus({preventScroll:true});}
      else execute(cmd);
    }
    function diagnose(){
      if(!can(chosen())||lastResult.ok)return;
      switchMode('script');changeTab('batch');locate(lastResult.line);
    }
    function download(){
      const name=tab==='python'?'train.py':tab==='sample'?'smoke.sbatch':file(chosen());
      if(window.chrome?.webview && location.hostname==='compute-age.example'){
        window.chrome.webview.postMessage('export|'+name+'|'+field.value);return;
      }
      const a=document.createElement('a');
      a.href=URL.createObjectURL(new Blob([field.value],{type:'text/plain;charset=utf-8'}));
      a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
      note.textContent='已请求下载 '+name+'，也可复制保存';
    }
    async function copy(){
      field.focus({preventScroll:true});field.select();
      try{await navigator.clipboard.writeText(field.value);note.textContent='已复制当前文件';}
      catch{note.textContent='已全选，按 Ctrl + C 复制';}
    }
    function action(k){
      const j=chosen(),id=jobId(j),pending=j.status==='pending';
      const cmd={queue:'squeue',info:'sinfo',details:'scontrol show job '+id,acct:'sacct -X',tail:'tail -n 10 slurm-'+id+'.out',help:'help',clear:'clear'};
      if(k in cmd)return shell(cmd[k]);
      if(['batch','python','sample'].includes(k))return changeTab(k);
      if(k==='script'||k==='shell')return switchMode(k);
      if(k==='copy')return copy();
      if(k==='save')return download();
      if(k==='reset'){
        record(j,backups.get(j)??build(j,requested(j)));backups.delete(j);return changeTab('batch');
      }
      if(mode==='script'&&tab!=='batch')return k==='check'?changeTab('batch'):download();
      if(k==='check'){
        if(!can(j))return shell(cmd.details);
        if(!lastResult.ok)return diagnose();
        return shell('sbatch --test-only '+file(j));
      }
      if(k==='submit'){
        if(!can(j))return shell(pending?'scancel '+id:cmd.tail);
        return shell('sbatch '+file(j),mode==='shell');
      }
    }
    root.addEventListener('click',e=>{
      const b=e.target.closest('button[data-do]');
      if(b)action(b.dataset.do);
    });
    result.addEventListener('click',diagnose);
    result.addEventListener('keydown',e=>{if(e.key==='Enter')diagnose();});
    pick.addEventListener('change',()=>choose(pick.value));
    nodes.addEventListener('change',()=>{
      const j=chosen(),n=Number(nodes.value);
      record(j,editNodes(script(j),n/CARDS));changeTab('batch');
    });
    practice.addEventListener('change',()=>{
      const j=chosen();
      if(!practice.value)return;
      if(!backups.has(j))backups.set(j,script(j));
      const good=build(j,lastResult.gpus||requested(j));
      const sample={
        task:good.replace('ntasks-per-node=1','ntasks-per-node=8'),
        workers:good.replace('nproc-per-node=8','nproc-per-node=16'),
        endpoint:good.replace('$ADDR:$PORT','localhost:$PORT'),
        order:good.replace('set -euo pipefail','set -euo pipefail\n#SBATCH --nodes=2'),
        cpu:good.replace('OMP_NUM_THREADS=2','OMP_NUM_THREADS=16')
      };
      record(j,sample[practice.value]);practice.value='';changeTab('batch');locate(lastResult.line);
    });
    field.addEventListener('input',()=>{
      if(field.readOnly)return;
      record(chosen(),field.value);refresh();
      note.textContent=lastResult.ok?'模板语法通过':'点击右侧诊断定位';
    });
    field.addEventListener('scroll',scroll);
    const explain=()=>{if(tab==='batch')hint(guidance(field.value.split('\n')[field.value.slice(0,field.selectionStart).split('\n').length-1]||''));};
    field.addEventListener('click',explain);
    field.addEventListener('keyup',e=>{if(e.key.startsWith('Arrow'))explain();});
    field.addEventListener('keydown',e=>{if(e.ctrlKey&&e.key==='Enter'){e.preventDefault();action('check');}});
    q('form').addEventListener('submit',e=>{e.preventDefault();execute(input.value);input.focus({preventScroll:true});});
    input.addEventListener('keydown',e=>{
      if(e.isComposing||!['ArrowUp','ArrowDown'].includes(e.key))return;
      e.preventDefault();
      if(cursor===history.length)draft=input.value;
      cursor=Math.max(0,Math.min(history.length,cursor+(e.key==='ArrowUp'?-1:1)));
      input.value=history[cursor]??draft;input.setSelectionRange(input.value.length,input.value.length);
    });
    choose(options.id);switchMode(mode);
    return ()=>root.remove();
  };
})();
