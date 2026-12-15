'use strict';
const $=id=>document.getElementById(id), surface=$('scene'), dlg=$('dialog');
const N=n=>Math.round(n).toLocaleString('en-US'), fixed=(n,d=1)=>n.toFixed(d), pct=n=>Math.round(n*100)+'%', pad=n=>String(n).padStart(2,'0');
const pod=i=>'P'+pad(i+1), time=m=>pad(8+Math.floor(m/60))+':'+pad(m%60);
const put=(id,html)=>{const e=$(id);if(e._render!==html){e.innerHTML=html;e._render=html;}};
const button=(a,html,cls='',title='',disabled=false)=>`<button data-a="${a}" class="${cls}" title="${title}" ${disabled?'disabled':''}>${html}</button>`;
const ib=(a,i,title,cls='')=>button(a,icon(i,19),'square '+cls,title);
const key='computeAge.v3.0';
let s,career={scores:{},sound:true,hints:true,autostop:true},savable=true;
try{const cached=JSON.parse(localStorage.getItem(key)??localStorage.getItem('computeAge.v2.0'));if(cached?.s?.jobs){s=cached.s;career=cached.career;}}catch{savable=false;}
if(!s)s=Sim.create(1);
career.company??=Company.create();
Company.upgrade(career.company);
career.lessons??={};
career.mentorTrack??=0;
let speed=0,lastSpeed=1,tab=0,selected=null,gpus,policy,pref,cp,sortMode=0,mapMode=0,zoom=1,panX=0,panY=0,advance=0;
let cleanModal=null,screen='',ctx,toastTimer,ambience;
const jobsIn=t=>s.jobs.filter(j=>[['queued','paused','pending'],['running'],['done','failed']][t].includes(j.status))
 .sort((a,b)=>sortMode===1?a.deadline-b.deadline:sortMode===2?b.reward-a.reward:0);
const active=()=>s.jobs.find(j=>j.id===selected);
const preview=()=>Sim.preview(s,selected,gpus,policy,pref,cp);
const ready=j=>j&&['paused','queued'].includes(j.status);
const names={running:'运行中',done:'已交付',failed:'已逾期',paused:'待恢复',queued:'待提交',pending:'等待资源',future:'未到达'};
function save(){try{localStorage.setItem(key,JSON.stringify({s,career}));savable=true;}catch{savable=false;}}
function choose(j){
 selected=j?.id;gpus=j?.pending?.gpus||j?.gpus||j?.lastAllocation||j?.recommended;policy=j?.pending?.strategy||j?.strategy||'pack';pref=j?.pending?.pref??-1;cp=j?.pending?.checkpoint??j?.checkpoint??15;
}
function switchTab(t,j){tab=t;choose(j||jobsIn(tab)[0]);$('jobs').scrollTop=0;}
function setSpeed(x){speed=s.finished?0:x;if(speed)lastSpeed=speed;advance=0;}
function toast(text,kind=''){
 const el=$('toast');el.textContent=text;el.className='show '+kind;clearTimeout(toastTimer);
 toastTimer=setTimeout(()=>el.className='',3800);
}
// Quiet, filtered airflow tied to allocated GPUs. Muted on pause, blur or menu.
function roomTone(){
 if(!ctx)return;
 const enabled=speed&&career.sound&&career.ambient!==false&&!document.hidden&&!dlg.open&&document.hasFocus();
 if(!ambience&&enabled){
  const buffer=ctx.createBuffer(1,ctx.sampleRate*5,ctx.sampleRate),data=buffer.getChannelData(0);
  for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
  const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),out=ctx.createGain();
  src.buffer=buffer;src.loop=true;filter.type='lowpass';filter.Q.value=.4;out.gain.value=0;
  src.connect(filter);filter.connect(out);out.connect(ctx.destination);src.start();ambience={filter,out};
 }
 if(!ambience)return;
 const load=Sim.stats(s).used/10240;
 ambience.filter.frequency.setTargetAtTime(340+480*load,ctx.currentTime,.6);
 ambience.out.gain.setTargetAtTime(enabled?.046+.052*load:0,ctx.currentTime,.22);
}
window.addEventListener('blur',()=>setTimeout(roomTone,1));
window.addEventListener('focus',roomTone);
function sound(type='press'){
 if(!career.sound||!window.AudioContext)return;
 try{
 ctx??=new AudioContext();if(ctx.state==='suspended')ctx.resume();
 const notes=({press:[720],launch:[330,495,660],warn:[310,245,310],good:[440,554,660,880],end:[392,330,262]})[type];
 notes.forEach((f,i)=>{
  const t=ctx.currentTime+.098*i,o=ctx.createOscillator(),g=ctx.createGain(),len=type==='press'?.06:.34;
  o.type=type==='warn'?'triangle':'sine';o.frequency.setValueAtTime(f,t);
  g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.046,t+.009);g.gain.exponentialRampToValueAtTime(.0001,t+len);
  o.connect(g);g.connect(ctx.destination);o.start(t);o.stop(t+len+.02);
 });}catch{}
}
function header(){
 const st=Sim.stats(s);
 const metric=(ic,label,value,cls,title)=>button('monitor',`${icon(ic,23)}<div><small>${label}</small><b>${value}</b></div>`,'metric flex '+cls,title);
 put('metrics',metric('chip','GPU 占用',`${N(st.used)} <em>/ 10,240</em>`,'mint',`空闲 ${N(10240-st.used-st.offline)} 卡，离线 ${N(st.offline)} 卡`)+
 metric('bolt','机房功率',`${fixed(st.power,2)} <em>MW</em>`,'sky','查看全场用电与能耗')+
 metric('coin','托管班次预算',`${N(s.credits)} <em>CR</em>`,s.credits<0?'red':'gold','查看本班收支'));
 put('tempo',`<div class="clock flex">${icon('sun',19)}${time(s.minute)}</div><div class="times flex">${ib('toggle',speed?'pause':'play',speed?'暂停 [空格]':'开始 [空格]',!speed?'go':'')}${[1,4,12].map(x=>button('speed:'+x,x+'×',speed===x?'on':'',x+' 模拟分钟 / 秒')).join('')}</div>`);
 put('tools',ib('audio',career.sound?'sound':'mute','切换音效')+ib('settings','gear','游戏设置 [Esc]'));
 put('objective',`<span class="kicker">SHIFT &nbsp;0${s.level} <i></i> ${speed?'模拟运行中':s.finished?'已结算':'已暂停'}</span><strong>${s.title} ${icon('right',18)}</strong><span class="objline flex">${icon('target',16)} 按时交付 <b>${s.done} / ${s.target}</b> <i></i> ${icon('clock',14)} ${time(s.duration)} 下班</span>`);
}
function queue(){
 const list=jobsIn(tab);
 if(!list.some(j=>j.id===selected))choose(list[0]);
 const j=active();
 put('qhead',`${icon('layers',22)}<strong>任务队列</strong>${button('sort',icon('sort',16)+['默认排序','截止优先','报酬优先'][sortMode],'text flex','切换排序')}`);
 put('tabs',['待办 / PD','运行中','已结束'].map((v,i)=>button('tab:'+i,`${v} <b>${jobsIn(i).length}</b>`,tab===i?'current':'')).join(''));
 let more=s.jobs.find(x=>x.status==='future');
 put('jobs',list.map(x=>{
  const rem=x.deadline-s.minute,sel=x===j;
  const line=tab===0?`${icon('clock',13)} <span class="${rem<30?'gold':''}">${time(x.deadline)} 截止</span>`:tab===1?`${N(x.gpus)} 卡 · 剩余 ${x.eta} 分`:names[x.status];
  return button('job:'+x.id,`<img src="${art(x.kind)}" alt=""><div class="jobtxt"><div class="flex"><strong>${x.name}</strong><em>${x.status==='paused'?'待恢复':x.status==='pending'?'PD 资源':x.kind}</em></div><small class="flex">${line}</small></div><b class="${tab===1?'mint':x.status==='failed'?'red':'gold'}">${tab===1?pct(x.progress):x.status==='failed'?'-'+N(x.reward*.25):'+'+N(x.reward)}${tab===1?'':' <em>CR</em>'}</b>${tab===1?`<div class="runbar" style="width:${x.progress*100}%"></div>`:''}`,'job flex '+(sel?'sel':''),x.id+' · '+x.desc);
 }).join('')||`<div class="empty">${icon('queue',28)}<p>${['暂无待调度任务','暂无运行中的任务','暂无交付记录'][tab]}</p>${tab===0&&more?time(more.arrival)+' 将收到新任务':''}</div>`);
 if(!j){
  put('dispatch',`<div class="idle">${more?'下一单在 '+time(more.arrival)+' 抵达':'本班已无新订单'}</div>`+button('tab:'+(tab!==0&&jobsIn(0).length?0:1),tab!==0&&jobsIn(0).length?'返回待调度':'查看运行中任务','primary', '',tab===1&&!jobsIn(0).length)+button('toggle',speed?'暂停时间':'继续模拟','secondary wide','',s.finished));return;
 }
 let html='';
 if(s.finished){put('dispatch',button('end','查看本班结算','primary'));return;}
 if(j.status==='pending'){
  put('dispatch','<div class="dispatchhead flex"><strong>'+j.name+'</strong><span class="gold">PD (Resources)</span></div><p>Job '+j.jobId+' 申请 '+(j.pending.gpus/8)+' 节点，共 '+N(j.pending.gpus)+' 张 GPU。已等待 '+(s.minute-j.submittedAt)+' 分钟。资源空出后自动重试，合同截止时间不会顺延。</p>'+button('withdraw','撤回资源申请','secondary wide')+button('term','查看 squeue','primary'));return;
 }
 if(ready(j)){
  const p=preview(),late=p.eta>j.deadline-s.minute;
  html=`<div class="dispatchhead flex"><strong>资源配置</strong><code class="modeltag">H100 · 80 GB</code>${button('details',icon('tune',16)+' 高级设置','text flex')}</div>
  <div class="subline flex">GPU 数量 <span>${N(gpus/8)} 节点 · ${N(10240-Sim.stats(s).used-Sim.stats(s).offline)} 卡可用</span></div>
  <div class="options flex">${j.options.map(n=>button('gpus:'+n,n,(gpus===n?'picked ':'')+(n===j.recommended?'rec':''),n===j.recommended?'建议档位':n+' 张 GPU')).join('')}</div>
  <div class="subline flex">放置策略 ${button('details',(pref<0?'自动选区':pod(pref)+' 优先')+' · '+(cp?cp+' 分钟检查点':'无检查点')+' ›','text')}</div>
  <div class="options flex">${['紧凑放置','分散放置'].map((v,i)=>button('policy:'+['pack','spread'][i],icon(i?'spread':'pack',16)+v,policy===['pack','spread'][i]?'picked flex':'flex',i?'分散到多个分区，共享网络带宽':'减少跨区通信')).join('')}</div>
  <div class="forecast">${measure('预计耗时',p.eta,'分钟',late?'gold':'')+measure('单卡显存',fixed(p.mem),'GB',p.mem>80?'red':'')+measure('扩展效率',pct(p.eff),'','mint')}</div>
  ${!p.ok?`<div class="red issue">${p.reason}</div>`:late?`<div class="gold issue">预计超期 ${p.eta-j.deadline+s.minute} 分钟，请调整配置</div>`:''}
  <div class="sendrow">${button('script',icon('terminal',16)+' sbatch','secondary','编辑脚本并预检，再提交到模拟集群')}${button('deploy',icon('play',15)+(p.waitable?'提交排队':j.status==='paused'?'恢复任务':'提交作业')+`<kbd>Enter ↵</kbd>`,'primary flex',p.tip,!p.ok&&!p.waitable)}</div>`;
 }else{
  html=`<div class="dispatchhead flex"><strong>${j.name}</strong><span class="${j.status==='failed'?'red':'mint'}">${names[j.status]}</span></div><p>${j.desc}</p>
  <div class="forecast">${measure('训练进度',pct(j.progress),'')+measure('截止时间',time(j.deadline),'')+measure(tab===1?'检查点':'合同报酬',tab===1?pct(j.saved):N(j.reward),tab===1?'':'CR')}</div>`;
  if(tab===1)html+=button('term',icon('terminal')+' 作业 '+j.jobId+' · 队列与日志','secondary wide');
  if(tab===1)html+=`<p class="${j.eta>j.deadline-s.minute?'gold':''}">预计 ${time(s.minute+j.eta)} 交付 · ${j.zones} 个分区 · 效率 ${pct(j.eff)}</p>`+button('hold','保存进度并释放 GPU','secondary wide','暂停任务，稍后可重新分配');
  html+=button(tab===1?'monitor':'logs',tab===1?'查看集群监控':'查看事件日志','primary');
 }
 put('dispatch',html);
}
function measure(name,v,u='',cls=''){return `<div><small>${name}</small><b class="${cls}">${v} <em>${u}</em></b></div>`;}
function danger(p){
 return !p.fault&&s.logs.find(l=>l.kind==='warn'&&s.minute-l.minute<7&&l.text.startsWith(pod(p.id))&&l.text.includes('7 分钟'));
}
function render(){header();queue();drawMap();advise();roomTone();}
function deploy(){
 const j=active();if(!ready(j))return;
 const p=preview();if(!p.ok&&!p.waitable){toast(p.reason,'warn');return;}
 const err=Sim.submit(s,j.id,gpus,policy,pref,cp);
 if(err)return toast(err,'warn');
 sound('launch');toast('Job '+j.jobId+(j.status==='pending'?' · 等待 GPU 资源':' · 已部署到 '+j.placement.map((n,i)=>n?pod(i):'').filter(Boolean).join(' · ')));
 if(!speed)setSpeed(lastSpeed);
 if(!jobsIn(0).length)switchTab(1,j);else switchTab(0,jobsIn(0).find(ready));
}
function hold(j){
 const err=Sim.pause(s,j.id);if(err)return toast(err,'warn');
 setSpeed(0);switchTab(0,j);toast('已保存 '+pct(j.progress)+'，可以重新选择分区');
}
function eventTick(){
 s.telemetry??=[[Sim.stats(s).used]];
 const before=s.logs[0];Sim.tick(s);
 s.telemetry.push([Sim.stats(s).used]);
 if(s.finished){
  setSpeed(0);
  if(s.won){
   career.scores[s.level]=Math.max(career.scores[s.level]||0,Math.round(s.credits));
   s.award=Company.award(career.company,s.level);
  }
  sound(s.won?'good':'end');save();render();show('end');return;
 }
 if(before!==s.logs[0]){
  const at=s.logs.indexOf(before),events=s.logs.slice(0,at<0?1:at);
  const warn=events.find(e=>e.kind==='warn'),arrival=events.find(e=>e.text.includes('已到达')),good=events.find(e=>e.kind==='good');
  if(warn||arrival||good){
   const e=warn||arrival||good;toast(e.text,e.kind);sound(warn?'warn':good?'good':'launch');
   if(career.autostop&&(warn||arrival))setSpeed(0);
   if(warn&&jobsIn(0).some(j=>j.status==='paused'))switchTab(0,jobsIn(0).find(j=>j.status==='paused'));
   if(arrival&&tab!==0)switchTab(0);
  }
 }
 if(!jobsIn(tab).length)switchTab(jobsIn(0).length?0:jobsIn(1).length?1:2);
 save();render();
}
function fresh(level){
 closePanel();s=Sim.create(level);setSpeed(0);lastSpeed=1;sortMode=mapMode=0;
 switchTab(0);resetView();toast('第 '+level+' 班 · '+s.title);save();render();
}
function act(a){
 const [op,v]=a.split(':'),n=+v;
 trackStep(op,v);if(op!=='deploy'&&op!=='audio')sound();
 switch(op){
 case 'speed':if(s.finished){show('end');return;}setSpeed(n);break;
 case 'toggle':if(s.finished){show('end');return;}setSpeed(speed?0:lastSpeed);break;
 case 'sort':sortMode=(sortMode+1)%3;break;
 case 'audio':career.sound=!career.sound;sound();break;
 case 'tab':switchTab(n);break;
 case 'job':choose(s.jobs.find(j=>j.id===v));break;
 case 'withdraw':{const err=Sim.cancelPending(s,selected);choose(active());toast(err||'已取消排队，可修改后重新提交');break;}
 case 'gpus':gpus=n;break;
 case 'policy':policy=v;break;
 case 'deploy':deploy();break;
 case 'hold':hold(active());break;
 case 'view':mapMode=n;break;
 case 'zoom':changeZoom(n);break;
 case 'resetview':resetView();break;
 case 'hideguide':career.hints=false;break;
 case 'showguide':career.hints=true;break;
 case 'close':closePanel();break;
 case 'new':fresh(n);break;
 case 'repair':{const err=Sim.repair(s,n);closePanel();if(!err&&!speed)setSpeed(1);toast(err||pod(n)+' 已开始维修');break;}
 case 'prior':pref=n;closePanel();break;
 case 'migrate':closePanel();hold(s.jobs.find(j=>j.id===v));break;
 case 'option':career[v]=!(career[v]??true);show('settings');break;
 case 'quit':save();window.chrome?.webview?.postMessage('quit');break;
 case 'apply':cp=+$('checkpoint').value;pref=+$('priority').value;gpus=+$('calc-gpu').value;closePanel();break;
 case 'course':course(n);return;
 case 'trycase':answerCase(v);return;
 case 'restartcase':delete career.lessons[n];save();course(n);return;
 case 'tour':career.hints=true;career.mentorTrack=0;career.tour=true;closePanel();setSpeed(0);switchTab(0);break;
 case 'dismissTour':career.tour=false;break;
 default:show(op,n);return;
 }
 save();render();
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button[data-a]');if(b&&!b.disabled)act(b.dataset.a);
});
document.addEventListener('keydown',e=>{
 if(e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.target.closest('input,textarea,select,[contenteditable=true]'))return;
 if(dlg.open)return;
 const a={Escape:'settings',Space:'toggle',Digit1:'speed:1',Digit2:'speed:4',Digit3:'speed:12',KeyK:'field',KeyB:'company',KeyG:'shop',KeyL:'studio',KeyM:'monitor',KeyT:'term',KeyH:'help',KeyJ:'logs',Enter:'deploy'}[e.code];
 if(a){if(e.code==='Enter'&&e.target.matches('button:focus-visible')&&e.target.dataset.a==='deploy')return;e.preventDefault();act(a);}
});
dlg.addEventListener('cancel',e=>{e.preventDefault();closePanel();});
dlg.addEventListener('click',e=>{if(e.target===dlg){const b=dlg.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)closePanel();}});
document.addEventListener('visibilitychange',()=>{if(document.hidden){setSpeed(0);save();render();}});
window.addEventListener('pagehide',save);
let last=performance.now();
setInterval(()=>{
 const now=performance.now(),dt=Math.min(.4,(now-last)/1000);last=now;
 if(dlg.open||!speed||document.hidden)return;
 advance+=dt*speed;
 while(speed&&advance>=1){advance-=1;eventTick();}
},60);

