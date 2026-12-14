// 每次只推进一个完整的模拟分钟。状态不包含函数、时钟或外部随机源。
(function (root) {
  'use strict';
  const COUNT = 8, CAP = 1280, NODE = 8, HBM = 80;
  const PUE = 1.20, IDLE = .00018, TFLOPS = 425;
  const zeros = () => Array(COUNT).fill(0);
  const total = a => a.reduce((v, n) => v + n, 0);
  const span = a => a.filter(Boolean).length;
  const podName = i => 'P' + String(i + 1).padStart(2, '0');
  const running = s => s.jobs.filter(j => j.status === 'running');
  const findJob = (s, id) => s.jobs.find(j => j.id === id);
  const round = n => Math.round(n * 100) / 100;

  // 每种模型的模型并行度、激活与工作区 GB、全局批次百万 token、卡数档位。
  const models = {
    14:  [ 8,  29,  1, [   8,  256,  512, 1024, 1280]],
    34:  [ 8,  31,  2, [  16,  512, 1024, 1280, 2048]],
    70:  [16,  30,  2, [  32,  512, 1024, 1280, 2048]],
    110: [16,  28,  3, [  64, 1024, 1280, 2048, 2560]],
    180: [32,  26,  4, [  64, 1280, 2048, 2560, 3840]],
    405: [64,  28,  6, [ 256, 2048, 2560, 3840, 5120]]
  };
  const stages = [
    {
      title: '首班接管', duration: 300, target: 9, credits: 12000, tariff: .60,
      brief: '接手三项训练。优先派发短单，给大模型留出整区空位。故障后可换区续跑。',
      faults: [[64, 3, '冷却泵告警', 16]],
      // 名称、参数量 B、类别、训练量 B token、到达、截止、报酬、推荐卡数、初始进度、首选区
      tasks: [
        ['星图', 180, '预训练', 6.2, 0, 166, 8100, 2048, .38, 0],
        ['潮汐', 70, '续训', 9.6, 0, 153, 5800, 1280, .27, 3],
        ['白露', 34, '微调', 11, 0, 86, 3100, 1024, .54, 6],
        ['极光', 70, '微调', 2.4, 0, 72, 3800, 1280],
        ['远山', 405, '预训练', 3.7, 0, 210, 14800, 3840],
        ['飞羽', 14, '蒸馏', 8.5, 0, 98, 2100, 512],
        ['墨池', 110, '续训', 3.8, 42, 156, 5300, 2048],
        ['雨燕', 34, '微调', 5.2, 92, 169, 2900, 1024],
        ['蓝鲸', 180, '预训练', 4.4, 158, 285, 8200, 2560],
        ['归帆', 70, '续训', 3.7, 192, 290, 4200, 1280],
        ['云雀', 14, '蒸馏', 6.8, 217, 300, 2000, 512]
      ]
    },
    {
      title: '并发高峰', duration: 330, target: 11, credits: 9000, tariff: 1.00,
      brief: '高峰期有两次设备故障。提前腾出整区，根据交付余量调整卡数和检查点间隔。',
      faults: [[47, 0, '交换机掉线', 22], [174, 4, '供电异常', 25]],
      tasks: [
        ['雷池', 405, '预训练', 4.4, 0, 192, 13600, 3840, .14, 0],
        ['秋水', 70, '续训', 6.1, 0, 92, 4800, 1280, .26, 5],
        ['碎星', 34, '微调', 5.8, 0, 65, 2900, 1280],
        ['逐日', 180, '预训练', 5.2, 0, 149, 7900, 2560],
        ['北辰', 110, '续训', 4.8, 0, 140, 6200, 2048],
        ['青鸟', 14, '蒸馏', 7.4, 34, 96, 1600, 1024],
        ['天河', 70, '微调', 3.4, 68, 140, 3200, 1280],
        ['流光', 405, '预训练', 3.9, 95, 281, 13300, 3840],
        ['松风', 110, '续训', 4.6, 128, 240, 5400, 2048],
        ['镜湖', 180, '预训练', 4.5, 159, 286, 7600, 2560],
        ['九霄', 34, '微调', 6.8, 191, 269, 3500, 1024],
        ['赤霞', 70, '续训', 3.8, 232, 316, 3900, 1280],
        ['开阳', 14, '蒸馏', 7.3, 267, 330, 1900, 1024]
      ]
    },
    {
      title: '极限交付', duration: 360, target: 14, credits: 6000, tariff: 1.50,
      brief: '三次故障，最多失约一单。留意故障预警，避开拥塞区，短单可加卡抢时间。',
      faults: [[33, 2, '冷却管路异常', 29], [129, 6, '光链路中断', 28], [246, 1, '配电柜告警', 32]],
      tasks: [
        ['天穹', 405, '预训练', 4.7, 0, 179, 13800, 3840, .09, 0],
        ['海岬', 110, '续训', 4.3, 0, 91, 4900, 2048, .18, 4],
        ['昼星', 34, '微调', 5.3, 0, 49, 2800, 2048],
        ['风雷', 180, '预训练', 4.8, 0, 129, 7700, 2560],
        ['暮云', 70, '续训', 3.7, 0, 86, 4400, 1280],
        ['鹊桥', 34, '微调', 5.6, 39, 107, 2700, 1024],
        ['孤帆', 110, '续训', 4.3, 78, 174, 5700, 2048],
        ['东风', 180, '预训练', 5.2, 109, 229, 8100, 2560],
        ['百川', 405, '预训练', 4.1, 145, 335, 12600, 3840],
        ['南斗', 70, '微调', 3.4, 166, 228, 3600, 1280],
        ['长空', 110, '续训', 4.1, 191, 277, 5100, 2048],
        ['望月', 34, '微调', 6.1, 218, 284, 3100, 1280],
        ['惊蛰', 180, '预训练', 4.0, 239, 355, 7300, 2560],
        ['流萤', 70, '微调', 3.0, 267, 329, 3300, 1280],
        ['春晖', 14, '蒸馏', 6.7, 302, 360, 1800, 1024]
      ]
    }
  ];

  function log(s, text, kind = 'info') {
    s.logs.unshift({ minute: s.minute, text, kind });
    if (s.logs.length > 100) s.logs.length = 100;
  }

  function create(level = 1) {
    if (!Number.isInteger(level) || !stages[level - 1]) level = 1;
    const { title, duration, target, credits, brief, tasks, tariff } = stages[level - 1];
    const pods = Array.from({ length: COUNT }, (_, id) => (
      { id, used: 0, offline: 0, fault: '', repair: 0, power: 0 }
    ));
    const jobs = tasks.map(([label, params, kind, tokens, arrival, deadline, reward, recommended, progress = 0], i) => ({
      id: 'J' + (level * 100 + i + 1), name: label + ' ' + params + 'B', kind,
      status: arrival ? 'future' : 'queued', arrival, deadline, reward, progress, params, tokens,
      gpus: 0, placement: zeros(), options: models[params][3].slice(), recommended,
      desc: '完成 ' + Math.round(tokens * 10) + ' 亿 token 的' + kind + '阶段，' +
        (params >= 180 ? '尽量预留完整的空闲区。' : params >= 70 ? '优先减少跨区同步。' : '可用零散空位填补排期。'),
      strategy: 'pack', eta: 0, checkpoint: 15, saved: progress, cpAge: 0, mem: 0, eff: 0, power: 0
    }));
    const s = {
      level, minute: 0, duration, credits, tariff, jobs, pods, logs: [], title, brief, target,
      goal: '按时交付 ' + target + ' 单，余额不低于 0', finished: false, won: false, done: 0,
      earned: 0, cost: 0, energy: 0, penalties: 0, failed: 0, initialCredits: credits
    };
    for (const [i, row] of tasks.entries()) {
      if (row[8]) start(s, jobs[i].id, jobs[i].recommended, 'pack', row[9]);
    }
    log(s, '集群已接管，' + running(s).length + ' 单运行中，' + jobs.filter(j => j.status === 'queued').length + ' 单待调度。', 'good');
    return s;
  }

  // 先按整节点预留。紧凑模式优先找刚好容纳整单的区，否则优先使用最大空位。
  function place(free, gpus, strategy, pref) {
    const out = zeros();
    const ids = free.map((_, i) => i).filter(i => free[i] > 0);
    const priority = (a, b) => Number(b === pref) - Number(a === pref);
    if (strategy === 'spread') {
      ids.sort((a, b) => priority(a, b) || free[b] - free[a] || a - b);
      while (gpus > 0 && ids.length) {
        for (const i of ids) {
          if (out[i] >= free[i]) continue;
          out[i] += NODE;
          gpus -= NODE;
          if (!gpus) break;
        }
        if (ids.every(i => out[i] >= free[i])) break;
      }
    } else {
      while (gpus > 0 && ids.length) {
        ids.sort((a, b) => priority(a, b) ||
          (free[a] >= gpus && free[b] >= gpus ? free[a] - free[b] : free[b] - free[a]) || a - b);
        const i = ids.shift();
        out[i] = Math.min(gpus, free[i]);
        gpus -= out[i];
      }
    }
    return out;
  }

  // 估算每个优化器步的计算、梯度集合通信和定期保存开销，用同一规则计算预览和实际进度。
  function estimate(j, peers) {
    const [shards, workspace, batch] = models[j.params];
    const replicas = j.gpus / shards;
    const modelGB = 6 * j.params / shards, optimizerGB = 12 * j.params / (shards * replicas);
    const mem = workspace + modelGB + optimizerGB;
    const zones = span(j.placement);
    let congestion = 0;
    for (let i = 0; i < COUNT; i++) {
      if (!j.placement[i]) continue;
      let other = 0;
      for (const p of peers) {
        if (p.id !== j.id) other += p.placement[i] * (span(p.placement) > 1 ? 1.3 : .8);
      }
      congestion = Math.max(congestion, other / CAP);
    }
    const bandwidth = 40 / (1 + .22 * (zones - 1) + .90 * congestion);
    const compute = 6 * j.params * batch * 1000 / (TFLOPS * j.gpus);
    const payload = 4 * j.params / shards;
    const ringGB = payload * 2 * (replicas - 1) / replicas;
    const transfer = ringGB / bandwidth;
    const save = j.checkpoint ? (18 + .11 * j.params) / (60 * j.checkpoint) : 0;
    const eff = compute / (compute + .32 * transfer) / (1 + save);
    const speed = TFLOPS * j.gpus * eff * 60 / (6e6 * j.params * j.tokens);
    const eta = Math.ceil(Math.max(0, 1 - j.progress) / speed);
    // 每个作业报告相对空闲状态新增的设施功率。
    const power = j.gpus * (.00048 + .00037 * eff) * PUE;
    const breakdown = {shards, replicas, workspace, batch, compute, payload, transfer, save,
      modelGB, optimizerGB, ringGB, tflops: TFLOPS};
    return { mem: round(mem), eff, speed, eta, power, zones, bandwidth, breakdown };
  }

  function refresh(s) {
    const active = running(s);
    for (const p of s.pods) {
      p.used = 0;
      p.power = (CAP - p.offline) * IDLE * PUE;
    }
    for (const j of active) {
      Object.assign(j, estimate(j, active));
      for (const p of s.pods) {
        const count = j.placement[p.id];
        p.used += count;
        p.power += j.power * count / j.gpus;
      }
    }
  }

  function preview(s, id, gpus, strategy = 'pack', preferredPodIndex = -1, checkpoint = 15) {
    const j = findJob(s, id), pref = preferredPodIndex;
    const error = reason => ({ok: false, reason, placement: zeros(), eta: 0, eff: 0, mem: 0, power: 0, tip: reason});
    if (!j) return error('找不到该作业');
    if (!j.options.includes(gpus)) return error('请选择可用卡数档位');
    if (strategy !== 'pack' && strategy !== 'spread') return error('请选择部署策略');
    if (!Number.isInteger(pref) || pref < -1 || pref >= COUNT) return error('首选区无效');
    if (!Number.isInteger(checkpoint) || checkpoint < 0 || checkpoint > 120) return error('检查点间隔须为 0 至 120 分钟的整数');
    const free = s.pods.map(p => CAP - p.used - p.offline + j.placement[p.id]);
    const placement = place(free, gpus, strategy, pref);
    const missing = gpus - total(placement);
    // 空位不足时只展示真实可用位置，耗时按集群腾出空位后的理想放置估算。
    const forecast = missing ? place(Array(COUNT).fill(CAP), gpus, strategy, pref) : placement;
    const plan = estimate({...j, gpus, placement: forecast, checkpoint}, missing ? [] : running(s));
    let reason = '';
    if (s.finished) reason = '本局已结算';
    else if (j.status === 'future') reason = '作业尚未到达';
    else if (j.status === 'done' || j.status === 'failed') reason = '作业已结束';
    else if (plan.mem > HBM) reason = '显存不足，单卡需要 ' + plan.mem.toFixed(1) + ' GB，请增加卡数';
    else if (missing) reason = '空闲资源不足，还差 ' + missing + ' 张卡';
    else if (pref >= 0 && !free[pref]) reason = podName(pref) + ' 无空位，请换区或自动分配';
    const slack = j.deadline - s.minute - plan.eta;
    let tip = '区内同步，预计提前 ' + slack + ' 分钟交付。';
    if (reason) tip = reason;
    else if (slack < 0) tip = '预计超时 ' + -slack + ' 分钟，尝试增加卡数或减少跨区通信。';
    else if (!checkpoint) tip = '未开启检查点，故障会丢失本次运行进度。';
    else if (slack <= 8) tip = '仅余 ' + slack + ' 分钟缓冲，注意网络争用。';
    else if (plan.zones > 1) tip = '跨 ' + plan.zones + ' 区同步，预计提前 ' + slack + ' 分钟交付。';
    const waitable = !!missing && plan.mem <= HBM && !s.finished && ['queued','paused','pending'].includes(j.status);
    return { ok: !reason, reason, placement, ...plan, tip, waitable, missing };
  }

  function register(s,j) {
    j.jobId=s.nextJobId=(s.nextJobId||10000*s.level)+1;
    Object.assign(j,{submittedAt:s.minute,startedAt:null,stoppedAt:null,stopReason:'',lastPlacement:zeros()});
  }

  // Reject malformed requests up front. Only a shortage of usable GPUs can wait.
  function submit(s,id,gpus,strategy='pack',pref=-1,checkpoint=15) {
    const j=findJob(s,id);
    if(!j||!['queued','paused'].includes(j.status))return '当前工单不可重复提交';
    const p=preview(s,id,gpus,strategy,pref,checkpoint);
    if(!p.waitable)return start(s,id,gpus,strategy,pref,checkpoint);
    register(s,j);
    j.lastRequested=gpus;
    j.pending={gpus,strategy,pref,checkpoint,prior:j.status};
    j.status='pending';
    log(s,'Job '+j.jobId+' 排队中 · PD (Resources) · 申请 '+gpus+' 卡。');
    return '';
  }

  function cancelPending(s,id){
    const j=findJob(s,id);
    if(s.finished||!j?.pending||j.status!=='pending')return '该作业不在资源等待队列';
    j.status=j.pending.prior;
    j.stoppedAt=s.minute;
    j.stopReason='CANCELLED';
    delete j.pending;
    log(s,'Job '+j.jobId+' 取消等待，工单可重新提交。');
    return '';
  }

  function schedule(s){
    const pending=s.jobs.filter(j=>j.status==='pending').sort((a,b)=>a.jobId-b.jobId);
    for(const j of pending){
      const q=j.pending;
      const pref=q.pref>=0 && s.pods[q.pref].used+s.pods[q.pref].offline===CAP?-1:q.pref;
      start(s,j.id,q.gpus,q.strategy,pref,q.checkpoint,true);
    }
  }

  function start(s, id, gpus, strategy = 'pack', preferredPodIndex = -1, checkpoint = 15,fromQueue=false) {
    const j = findJob(s, id);
    if(j?.status==='pending'&&!fromQueue)return '已进入资源队列，请先撤回申请';
    if (j && j.status === 'running') return '作业正在运行，请先暂停';
    const plan = preview(s, id, gpus, strategy, preferredPodIndex, checkpoint);
    if (!plan.ok) return plan.reason;
    const action = j.status === 'paused'||j.pending?.prior==='paused' ? '续跑' : '启动';
    if(!fromQueue)register(s,j);
    delete j.pending;
    j.startedAt=s.minute;
    j.lastPlacement=plan.placement.slice();
    j.began ??= s.minute;
    j.lastAllocation = gpus;
    j.lastRequested = gpus;
    Object.assign(j, { status: 'running', placement: plan.placement, strategy, checkpoint, cpAge: 0, gpus });
    refresh(s);
    log(s, j.name + ' 已' + action + '，分配 ' + gpus + ' 卡。');
    return '';
  }

  function release(s,j,status,reason) {
    if(j.jobId){j.stoppedAt=s.minute;j.stopReason=reason;}
    delete j.pending;
    Object.assign(j, {status, placement: zeros(), gpus: 0, eta: 0, power: 0, speed: 0, cpAge: 0, eff: 0, mem: 0, zones: 0, bandwidth: 0});
  }

  function pause(s, id) {
    const j = findJob(s, id);
    if (s.finished) return '本局已结算';
    if (!j || j.status !== 'running') return '只能暂停运行中的作业';
    j.saved = j.progress;
    release(s,j,'paused','CANCELLED');
    refresh(s);
    schedule(s);
    log(s, j.name + ' 已保存进度并释放资源。');
    return '';
  }

  function repair(s, index) {
    const p = s.pods[index];
    if (s.finished) return '本局已结算';
    if (!p || !p.fault) return '该区无需维修';
    if (p.repair) return '维修已经开始';
    p.repair = p.repairTime;
    log(s, podName(index) + ' 正在维修，预计 ' + p.repair + ' 分钟恢复。');
    return '';
  }

  function events(s) {
    for (const p of s.pods) {
      if (p.repair && --p.repair === 0) {
        Object.assign(p, {fault: '', offline: 0, repairTime: 0});
        log(s, podName(p.id) + ' 维修完成，已恢复 ' + CAP + ' 卡。', 'good');
      }
    }
    for (const [minute, index, fault, repairTime] of stages[s.level - 1].faults) {
      if (s.minute === minute - 7) log(s, podName(index) + ' 运行异常，7 分钟后下线，建议提前迁移。', 'warn');
      if (minute !== s.minute) continue;
      const p = s.pods[index];
      Object.assign(p, {fault, repairTime, offline: CAP});
      for (const j of running(s)) {
        if (!j.placement[index]) continue;
        const lost = j.cpAge;
        j.rolledBack = (j.rolledBack || 0) + lost;
        j.progress = j.saved;
        release(s,j,'paused','NODE_FAIL');
        log(s, j.name + ' 暂停，回退 ' + lost + ' 分钟，可重新调度。', 'warn');
      }
      log(s, podName(index) + ' ' + fault + '，请安排维修。', 'warn');
    }
  }

  function stats(s) {
    return {
      used: total(s.pods.map(p => p.used)), offline: total(s.pods.map(p => p.offline)),
      power: total(s.pods.map(p => p.power)), energy: s.energy, cost: s.cost, earned: s.earned
    };
  }

  function tick(s, minutes = 1) {
    if (!Number.isFinite(minutes) || minutes < 1) return;
    for (let elapsed = 0; elapsed < Math.floor(minutes) && !s.finished; elapsed++) {
      s.energy += stats(s).power / 60;
      s.cost = round(s.energy * s.tariff * 1000);
      s.minute++;
      for (const j of s.jobs) {
        if (j.status === 'done' || j.status === 'failed') continue;
        if (j.status === 'future') {
          if (j.arrival === s.minute) {
            j.status = 'queued';
            log(s, j.name + ' 已到达，交付窗口 ' + (j.deadline - j.arrival) + ' 分钟。');
          }
          continue;
        }
        if (j.status === 'running') {
          j.gpuMinutes = (j.gpuMinutes || 0) + j.gpus;
          j.effectiveMinutes = (j.effectiveMinutes || 0) + j.gpus * j.eff;
          j.activeMinutes = (j.activeMinutes || 0) + 1;
          j.progress = Math.min(1, j.progress + j.speed);
          j.cpAge++;
          if (j.checkpoint && j.cpAge >= j.checkpoint) {
            j.saved = j.progress;
            j.cpAge = 0;
          }
        }
        // 恰好在截止分钟交付仍算成功。故障在本分钟提交之后生效。
        if (j.progress >= 1 - 1e-12) {
          j.progress = j.saved = 1;
          j.ended = s.minute;
          release(s,j,'done','COMPLETED');
          s.done++;
          s.earned += j.reward;
          log(s, j.name + ' 交付成功，收入 +' + j.reward + '。', 'good');
        } else if (j.deadline <= s.minute) {
          j.ended = s.minute;
          release(s,j,'failed','FAILED');
          const fine = Math.round(j.reward * .25);
          s.penalties += fine;
          s.failed++;
          log(s, j.name + ' 逾期，扣款 ' + fine + '。', 'warn');
        }
      }
      s.credits = round(s.initialCredits + s.earned - s.cost - s.penalties);
      events(s);
      refresh(s);
      schedule(s);
      s.won = s.done >= s.target && s.credits >= 0;
      s.finished = s.won || s.minute >= s.duration || s.jobs.length - s.failed < s.target ||
        s.done + s.failed === s.jobs.length;
      if (s.finished) log(s, s.won ? '交付目标达成，本班顺利结束。' :
        (s.done >= s.target ? '余额不足，本班未通过。' : '已无法达成交付目标，本班结束。'), s.won ? 'good' : 'warn');
    }
  }

  root.Sim = Object.freeze({create, preview, start, submit, cancelPending, pause, repair, tick, stats});
})(globalThis);
