/* Character decoder. Forward pass with incremental attention, no external libraries. */
(()=>{
'use strict';
const D=32,ctx=40,heads=4,hd=8;
const sizes={'tok.weight':128*D,'pos.weight':ctx*D};
for(let i=0;i<2;i++){
  const n='blocks.'+i+'.';
  for(const [key,size] of [['ln1',D],['ln2',D],['qkv',D*3],['proj',D],['up',4*D],['down',D]]){
    sizes[n+key+'.weight']=size*(key.startsWith('ln')?1:key==='down'?D*4:D);
    sizes[n+key+'.bias']=size;
  }
}
Object.assign(sizes,{'norm.weight':D,'norm.bias':D,'head.weight':D*128});
const arr=(size,fn)=>Float64Array.from({length:size},(_,i)=>fn(i));
function softmax(x){
 const max=Math.max(...x),v=x.map(a=>Math.exp(a-max)),sum=v.reduce((a,b)=>a+b,0);
 return v.map(a=>a/sum);
}
function generate(artifact,prompt){
 if(!/^[\x20-\x7e]{1,39}$/.test(prompt))throw Error('请输入 1–39 个可打印 ASCII 字符。');
 const w=artifact.tensors,caches=[[],[]];
 function norm(x,n){
  const mean=x.reduce((s,a)=>s+a,0)/D;
  const scale=Math.sqrt(x.reduce((s,a)=>s+(a-mean)**2,0)/D+1e-5);
  const gain=w[n+'.weight'],b=w[n+'.bias'];
  return arr(D,i=>(x[i]-mean)/scale*gain[i]+b[i]);
 }
 function linear(x,n){
  const a=w[n+'.weight'],b=w[n+'.bias'],d=x.length;
  return arr(a.length/d,i=>{
   let y=b?b[i]:0;
   for(let j=0;j<d;j++)y+=x[j]*a[i*d+j];
   return y;
  });
 }
 function next(t,pos){
  let x=arr(D,i=>w['tok.weight'][t*D+i]+w['pos.weight'][pos*D+i]);
  for(let l=0;l<2;l++){
   const n='blocks.'+l+'.',history=caches[l];
   const qkv=linear(norm(x,n+'ln1'),n+'qkv');
   history.push(qkv);
   const h=new Float64Array(D);
   for(let r=0;r<heads;r++){
    const start=r*hd;
    const probs=softmax(arr(history.length,j=>{
      let dot=0;
      for(let i=start;i<start+hd;i++)dot+=qkv[i]*history[j][D+i];
      return dot/Math.sqrt(hd);
    }));
    for(let i=start;i<start+hd;i++)for(let j=0;j<history.length;j++)h[i]+=probs[j]*history[j][2*D+i];
   }
   const attn=linear(h,n+'proj');
   x=x.map((a,i)=>a+attn[i]);
   const f=linear(norm(x,n+'ln2'),n+'up').map(a=>.5*a*(1+Math.tanh(Math.sqrt(2/Math.PI)*(a+.044715*a**3))));
   const inc=linear(f,n+'down');
   x=x.map((a,i)=>a+inc[i]);
  }
  return x;
 }
 let pos=0,x=next(1,pos++),output='',trace=[];
 for(const c of prompt)x=next(c.charCodeAt(0),pos++);
 for(let k=0;k<12;k++){
  const probs=softmax(linear(norm(x,'norm'),'head'));
  const token=probs.indexOf(Math.max(...probs));
  trace.push({token,p:probs[token],top:Array.from(probs,(p,i)=>({p,i})).sort((a,b)=>b.p-a.p).slice(0,3)});
  if(token===10)break;
  output+=token>=32&&token<127?String.fromCharCode(token):'?';
  if(pos>=ctx)break;
  x=next(token,pos++);
 }
 return {output,trace};
}
function parseTrace(events){
 const fail=()=>{throw Error('日志格式或步号无效，请使用 train_lm.py 生成的完整文件。')};
 if(!Array.isArray(events)||events.length<2||events.length>480)fail();
 const c=events[0],steps=[],resumes=[];
 if(c?.event!=='run'||c.format!=='compute-age.decoder.v1'||c.width!==32||c.heads!==4||c.layers!==2||c.context!==40||c.vocab!==128||c.parameters!==34944||c.batch_size!==8||c.accumulation!==2||c.total!==240||!Number.isInteger(c.seed)||typeof c.torch!=='string'||!/^[a-zA-Z0-9.+_-]{1,48}$/.test(c.torch))fail();
 for(const m of events.slice(1)){
  if(m?.event==='resume'&&m.step===steps.length&&steps.length){resumes.push(m.step);continue;}
  if(m?.event!=='step'||m.step!==steps.length+1||m.step>240||![m.loss,m.grad_norm,m.lr,m.tokens_per_s,m.tokens,m.val_loss??0].every(a=>Number.isFinite(a)&&a>=0&&a<=1e10)||m.tokens_per_s===0||m.tokens===0||m.lr===0)fail();
  steps.push(m);
 }
 if(!steps.length||steps[0].val_loss==null)fail();
 return {c,steps,resumes};
}
async function validate(a){
 const fail=()=>{throw Error('权重结构或 SHA-256 校验失败。请重新导出 decoder.json。')};
 if(!a||a.format!=='compute-age.decoder.v1'||a.step!==parseTrace(a.trace).steps.length||!a.tensors)fail();
 const all=new ArrayBuffer(34944*4),view=new DataView(all);
 let k=0;
 for(const [key,count] of Object.entries(sizes)){
  const t=a.tensors[key];
  if(!Array.isArray(t)||t.length!==count)fail();
  for(const x of t){
   if(!Number.isFinite(x)||Math.abs(x)>100||Math.fround(x)!==x)fail();
   view.setFloat32(k,x,true);k+=4;
  }
 }
 if(Object.keys(a.tensors).length!==Object.keys(sizes).length||k!==all.byteLength)fail();
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',all)),v=>v.toString(16).padStart(2,'0')).join('');
 if(hash!==a.sha256)fail();
 return a;
}
const api={generate,parseTrace,validate};
if(typeof module==='object'&&module.exports){module.exports=api;return}
window.Decoder=api;
})();
