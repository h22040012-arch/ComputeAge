(()=>{
'use strict';
const builtin=window.DecoderDemo,api=window.Decoder;
let active=builtin,log=builtin.trace,source='内置实测',prompt='job=8024 state=PD next=';
const between=(x,a,b)=>Math.max(a,Math.min(b,x));
const p=v=>(v*100).toFixed(2)+'%';
const char=t=>t===10?'↵':t===32?'␣':t>=33&&t<127?String.fromCharCode(t):'['+t+']';
function chart(steps,resumes){
 const max=Math.max(.1,...steps.flatMap(v=>[v.loss,v.val_loss||0]))*1.05;
 const X=i=>37+420*(i-1)/Math.max(1,steps.length-1),Y=y=>146-131*y/max;
 const pts=key=>steps.filter(m=>m[key]!=null).map(m=>X(m.step)+','+Y(m[key])).join(' ');
 return `<svg viewBox="0 0 466 170" role="img" aria-label="训练与验证集交叉熵" class="lm-chart">
 ${[0,.25,.5,.75,1].map(k=>`<path stroke="#293e46" d="M37 ${Y(k*max)}h420"/><text x="0" y="${Y(k*max)+4}">${(k*max).toFixed(2)}</text>`).join('')}
 ${Array.from(new Set([1,Math.ceil(steps.length*.5),steps.length])).map(i=>`<text x="${X(i)-9}" y="163">${i}</text>`).join('')}
 ${resumes.map(i=>`<path d="M${X(i)} 12v134" stroke="#9aabd3" stroke-dasharray="4 3"/><text x="${between(X(i)+5,42,383)}" y="22">RESUME</text>`).join('')}
 <polyline points="${pts('loss')}" stroke="#73eed1" stroke-width="1.7" fill="none"/>
 <polyline points="${pts('val_loss')}" stroke="#ffbf73" stroke-width="1.5" fill="none"/>
 ${steps.filter(m=>m.val_loss!=null).map(m=>`<circle cx="${X(m.step)}" cy="${Y(m.val_loss)}" r="2.6" fill="#ffbf73"/>`).join('')}
 <line class="lm-index" y1="10" y2="146" stroke="#e8faff" stroke-width="1"/>
 </svg>`
}
window.mountDecoder=function(body){
 const {c,steps,resumes}=api.parseTrace(log),last=steps.at(-1),best=steps.filter(s=>s.val_loss!=null).sort((a,b)=>a.val_loss-b.val_loss)[0];
 body.innerHTML=`<div class="ml-line lm-toolbar"><strong>微型 Transformer</strong><span class="ml-tag">${source}　·　PyTorch ${c.torch}　·　34,944 参数　·　2 层 / 4 头</span>
 <span class="ml-grow"></span><button class="ml-btn" type="button" data-lm="reset">内置记录</button><input hidden type="file" accept=".json,.jsonl" data-lm="file"><button class="ml-btn" type="button" data-lm="load">导入权重或日志</button></div>
 <div class="ml-grid ml-even">
 <section class="ml-panel lm-metrics">
 <div class="ml-line"><strong>交叉熵</strong><span class="ml-tag ml-green">━ 训练</span><span class="ml-tag ml-gold">● 验证</span><span class="ml-grow"></span><b class="ml-code" data-lm="step"></b></div>
 ${chart(steps,resumes)}
 <input type="range" aria-label="训练步号" min="1" max="${steps.length}" step="1" value="${steps.length}" data-lm="slider">
 <div class="lm-kpis" data-lm="values"></div>
 <div class="ml-sub">验证损失最低点在第 ${best.step} 步，值为 ${best.val_loss.toFixed(4)}。${resumes.length?'虚线标出恢复训练的位置。':''} 拖动滑块检查每步记录。</div>
 <details class="ml-detail"><summary>该步原始 JSONL</summary><pre class="lm-pre" data-lm="raw"></pre></details></section>
 <section class="ml-panel"><div class="ml-line"><strong>逐字符推理</strong><span class="ml-grow"></span><span class="ml-tag">${active?'权重 '+active.sha256.slice(0,12)+' · STEP '+active.step:'只读日志'}</span></div>
 ${active?`<div class="ml-sub">模型从合成工单学习下一字符。更改状态或直接编辑提示词，检查每一步的候选概率。不会执行任何命令。</div>
 <div class="ml-line lm-presets">${['PD','R','CG','F','CD'].map(t=>`<button type="button" class="ml-btn" data-state="${t}">${t}</button>`).join('')}<span class="ml-sub">切换作业状态</span></div>
 <div class="ml-line"><input type="text" spellcheck="false" aria-label="提示词" maxlength="39" class="ml-grow lm-prompt" data-lm="prompt">
 <button class="ml-btn ml-cta" type="button" data-lm="run">生成 →</button></div>
 <div class="lm-output" data-lm="output"></div>
 <div class="ml-sub">点击输出中的字符，查看生成该字符时的前三个候选。</div>
 <div class="lm-top" data-lm="top"></div>
 <div class="ml-tag">上下文 40　·　贪心解码　·　↵ 为行尾　·　最多 12 步</div>`:`<div class="ml-empty">已加载 train.jsonl。原始日志只记录训练指标。选择同一运行目录下的 decoder.json 即可恢复推理。</div>`}
 </section></div>
 <details class="ml-detail lm-follow"><summary>在自己的 CPU 上复现训练、断点恢复与部署</summary>
 <p>进入游戏目录下的 engineering/lm。使用已安装 PyTorch 的 Python 环境。示例在 Windows、Python 3.12 和 PyTorch 2.7.1 CPU 上实测。每次指定一个新输出目录。</p>
 <pre class="lm-pre">python train_lm.py --stop-at 120 --out part1
python train_lm.py --resume part1/checkpoint.pt --out part2
python train_lm.py --out full</pre>
 <p>分别导入 part2 与 full 里的 decoder.json，比较权重摘要和实际输出。导入 train.jsonl 可逐步核对训练。权重仅保留在当前游戏进程中。只用自己生成或信任的检查点恢复。</p>
 <p>训练语料为 1,000 条模板记录，80 条独立编号的验证记录。每个更新步累积两批，每批 8 条，按有效字符数加权。AdamW、12 步预热、余弦退火、梯度范数上限 1.0。图中展示裁剪前的梯度范数，吞吐量排除了验证和磁盘写入。</p></details>
 <div class="ml-gold" role="status" data-lm="message"></div>`;
 const get=k=>body.querySelector('[data-lm="'+k+'"]');
 const slider=get('slider');
 slider.oninput=()=>{
  const index=Number(slider.value)-1,s=steps[index],x=37+420*index/Math.max(1,steps.length-1);
  const line=body.querySelector('.lm-index');line.setAttribute('x1',x);line.setAttribute('x2',x);
  get('step').textContent='STEP '+s.step+' / '+last.step;
  get('values').innerHTML=[['train/loss',s.loss.toFixed(4)],['val/loss',s.val_loss?.toFixed(4)??'—'],['grad_norm',s.grad_norm.toFixed(3)],['lr',s.lr.toExponential(2)],['tokens/s',Math.round(s.tokens_per_s).toLocaleString('en-US')],['tokens',s.tokens]].map(([k,v])=>`<span>${k}<b>${v}</b></span>`).join('');
  get('raw').textContent=JSON.stringify(s,null,2);
 };
 slider.oninput();
 const file=get('file'),note=get('message');
 get('load').onclick=()=>file.click();
 get('reset').onclick=()=>{active=builtin;log=builtin.trace;source='内置实测';prompt='job=8024 state=PD next=';window.mountDecoder(body)};
 file.onchange=async()=>{
  const f=file.files[0];if(!f)return;
  try{
   if(f.size>3*1024*1024)throw Error('请使用 3 MiB 以内的 decoder.json 或 train.jsonl。');
   const txt=(await f.text()).trim(),logs=/\.jsonl$/i.test(f.name);
   const next=logs?null:await api.validate(JSON.parse(txt)),events=logs?txt.split(/\r?\n/).map(l=>JSON.parse(l)):next.trace;
   api.parseTrace(events);
   if(!file.isConnected)return;
   active=next;log=events;source=next?'已导入权重':'已导入日志';window.mountDecoder(body);
  }catch(e){note.textContent=e instanceof SyntaxError?'文件不是有效的 JSON 或 JSONL。':e.message;file.value=''}
 };
 if(!active)return;
 const input=get('prompt'),out=get('output'),top=get('top');input.value=prompt;
 function run(){
  out.replaceChildren();top.replaceChildren();note.textContent='';
  try{
   const r=api.generate(active,input.value);
   prompt=input.value;
   const show=i=>{
    top.replaceChildren();
    r.trace[i].top.forEach(t=>{
     const row=document.createElement('div'),c=document.createElement('b'),bar=document.createElement('span'),value=document.createElement('span');
     c.textContent=char(t.i);bar.style.setProperty('--fill',p(t.p));value.textContent=p(t.p);row.append(c,bar,value);top.append(row);
    });
    [...out.children].forEach((b,k)=>b.classList.toggle('picked',k===i));
   };
   r.trace.forEach((s,i)=>{
    const b=document.createElement('button');b.type='button';b.textContent=char(s.token);b.title='token '+s.token+' · '+p(s.p);b.onclick=()=>show(i);out.append(b);
   });
   show(0);
  }catch(e){note.textContent=e.message;out.textContent=e.message}
 }
 input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();run()}};
 input.oninput=()=>{out.textContent='按 Enter 或点击生成';top.replaceChildren()};
 for(const b of body.querySelectorAll('[data-state]'))b.onclick=()=>{input.value='job=8024 state='+b.dataset.state+' next=';run()};
 get('run').onclick=run;run();
};
})();
