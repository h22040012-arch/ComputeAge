'use strict';
function review(h){
 const list=s.jobs.filter(a=>a.status!=='future');
 const total=f=>list.reduce((v,j)=>v+f(j),0);
 const spent=total(j=>j.gpuMinutes||0),effective=total(j=>j.effectiveMinutes||0),rollback=total(j=>j.rolledBack||0);
 const wait=j=>Math.max(0,(j.ended??s.minute)-j.arrival-(j.activeMinutes||0));
 const late=list.filter(a=>a.status==='failed');
 const recent=late.at(-1);
 let hints=[];
 if(recent){
  if(recent.began===undefined)hints.push(recent.name+' 直到截止也没有获得 GPU。试试按截止时间排序，用较小的可行档位先启动短单。');
  else if(wait(recent)>0)hints.push(recent.name+' 逾期前累计等待 '+wait(recent)+' 分钟。检查是不是长单挤占了整区空位，尝试提前预留节点。');
  else hints.push(recent.name+' 一直在运行，截止时只完成了 '+pct(recent.progress)+'。下一班试试增加卡数，并在并发变化后核对预计交付时间。');
 }
 if(rollback)hints.push('故障共损失 '+rollback+' 个作业分钟。可在预警时手动保存并迁移，或缩短高风险作业的检查点间隔。');
 if(spent&&effective/spent<.65)hints.push('较多 GPU 时间花在同步与保存上。尝试紧凑放置，或在满足时限的前提下减少并行卡数。');
 if(!hints.length)hints.push(spent?'目前没有逾期或进度回退。下次可以尝试用更少的 GPU 按时交付，对比两次的 GPU·小时和结余。':'部署任务后推进模拟时钟，这里将显示每个作业的实际等待时间与资源消耗。');
 h.innerHTML=`<div class="flex legend">SHIFT 0${s.level} · ${s.title}<span>本班 08:00 至 ${time(s.minute)}</span></div>
 <div class="forecast">${measure('累计分配',N(spent/60),'GPU·小时')+measure('平均扩展效率',spent?pct(effective/spent):'—','','mint')+measure('故障回退',rollback,'作业分钟',rollback?'gold':'')+measure('已逾期',s.failed,'单')}</div>
 <div class="reviewtips">${hints.map(t=>'<p>'+t+'</p>').join('')}</div>
 ${table(['订单','状态','等待 / 分','运行 / 分','回退 / 分','GPU·小时','交付余量'],list.map(j=>[
  j.name,`<span class="${j.status==='done'?'mint':j.status==='failed'?'red':''}">${names[j.status]}</span>`,wait(j),j.activeMinutes||0,j.rolledBack||0,N((j.gpuMinutes||0)/60),j.status==='done'?'提前 '+(j.deadline-j.ended)+' 分钟':j.status==='failed'?pct(j.progress)+' 完成':'—'
 ]))}
 <p>等待含排队和暂停。运行时间包含故障后需要重做的部分。平均扩展效率按分配卡数与时长加权，接班前的消耗不计入本班。</p>`
 +actions(button('logs','事件日志','secondary'),chooseBtn(s.finished?'end':'monitor',s.finished?'返回结算':'返回监控'));
}

