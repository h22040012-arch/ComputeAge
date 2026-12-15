// 算力纪元 · CPU classifier / Node CLI. No packages or network fetches.
// Iris: R. A. Fisher (1936), UCI, https://doi.org/10.24432/C56C76
// CC BY 4.0 https://creativecommons.org/licenses/by/4.0/
// bezdekIris.data with CSV header added and trailing blank lines removed.
;(function () {
'use strict'
const iris = `sepal_length,sepal_width,petal_length,petal_width,species
5.1,3.5,1.4,0.2,Iris-setosa
4.9,3.0,1.4,0.2,Iris-setosa
4.7,3.2,1.3,0.2,Iris-setosa
4.6,3.1,1.5,0.2,Iris-setosa
5.0,3.6,1.4,0.2,Iris-setosa
5.4,3.9,1.7,0.4,Iris-setosa
4.6,3.4,1.4,0.3,Iris-setosa
5.0,3.4,1.5,0.2,Iris-setosa
4.4,2.9,1.4,0.2,Iris-setosa
4.9,3.1,1.5,0.1,Iris-setosa
5.4,3.7,1.5,0.2,Iris-setosa
4.8,3.4,1.6,0.2,Iris-setosa
4.8,3.0,1.4,0.1,Iris-setosa
4.3,3.0,1.1,0.1,Iris-setosa
5.8,4.0,1.2,0.2,Iris-setosa
5.7,4.4,1.5,0.4,Iris-setosa
5.4,3.9,1.3,0.4,Iris-setosa
5.1,3.5,1.4,0.3,Iris-setosa
5.7,3.8,1.7,0.3,Iris-setosa
5.1,3.8,1.5,0.3,Iris-setosa
5.4,3.4,1.7,0.2,Iris-setosa
5.1,3.7,1.5,0.4,Iris-setosa
4.6,3.6,1.0,0.2,Iris-setosa
5.1,3.3,1.7,0.5,Iris-setosa
4.8,3.4,1.9,0.2,Iris-setosa
5.0,3.0,1.6,0.2,Iris-setosa
5.0,3.4,1.6,0.4,Iris-setosa
5.2,3.5,1.5,0.2,Iris-setosa
5.2,3.4,1.4,0.2,Iris-setosa
4.7,3.2,1.6,0.2,Iris-setosa
4.8,3.1,1.6,0.2,Iris-setosa
5.4,3.4,1.5,0.4,Iris-setosa
5.2,4.1,1.5,0.1,Iris-setosa
5.5,4.2,1.4,0.2,Iris-setosa
4.9,3.1,1.5,0.2,Iris-setosa
5.0,3.2,1.2,0.2,Iris-setosa
5.5,3.5,1.3,0.2,Iris-setosa
4.9,3.6,1.4,0.1,Iris-setosa
4.4,3.0,1.3,0.2,Iris-setosa
5.1,3.4,1.5,0.2,Iris-setosa
5.0,3.5,1.3,0.3,Iris-setosa
4.5,2.3,1.3,0.3,Iris-setosa
4.4,3.2,1.3,0.2,Iris-setosa
5.0,3.5,1.6,0.6,Iris-setosa
5.1,3.8,1.9,0.4,Iris-setosa
4.8,3.0,1.4,0.3,Iris-setosa
5.1,3.8,1.6,0.2,Iris-setosa
4.6,3.2,1.4,0.2,Iris-setosa
5.3,3.7,1.5,0.2,Iris-setosa
5.0,3.3,1.4,0.2,Iris-setosa
7.0,3.2,4.7,1.4,Iris-versicolor
6.4,3.2,4.5,1.5,Iris-versicolor
6.9,3.1,4.9,1.5,Iris-versicolor
5.5,2.3,4.0,1.3,Iris-versicolor
6.5,2.8,4.6,1.5,Iris-versicolor
5.7,2.8,4.5,1.3,Iris-versicolor
6.3,3.3,4.7,1.6,Iris-versicolor
4.9,2.4,3.3,1.0,Iris-versicolor
6.6,2.9,4.6,1.3,Iris-versicolor
5.2,2.7,3.9,1.4,Iris-versicolor
5.0,2.0,3.5,1.0,Iris-versicolor
5.9,3.0,4.2,1.5,Iris-versicolor
6.0,2.2,4.0,1.0,Iris-versicolor
6.1,2.9,4.7,1.4,Iris-versicolor
5.6,2.9,3.6,1.3,Iris-versicolor
6.7,3.1,4.4,1.4,Iris-versicolor
5.6,3.0,4.5,1.5,Iris-versicolor
5.8,2.7,4.1,1.0,Iris-versicolor
6.2,2.2,4.5,1.5,Iris-versicolor
5.6,2.5,3.9,1.1,Iris-versicolor
5.9,3.2,4.8,1.8,Iris-versicolor
6.1,2.8,4.0,1.3,Iris-versicolor
6.3,2.5,4.9,1.5,Iris-versicolor
6.1,2.8,4.7,1.2,Iris-versicolor
6.4,2.9,4.3,1.3,Iris-versicolor
6.6,3.0,4.4,1.4,Iris-versicolor
6.8,2.8,4.8,1.4,Iris-versicolor
6.7,3.0,5.0,1.7,Iris-versicolor
6.0,2.9,4.5,1.5,Iris-versicolor
5.7,2.6,3.5,1.0,Iris-versicolor
5.5,2.4,3.8,1.1,Iris-versicolor
5.5,2.4,3.7,1.0,Iris-versicolor
5.8,2.7,3.9,1.2,Iris-versicolor
6.0,2.7,5.1,1.6,Iris-versicolor
5.4,3.0,4.5,1.5,Iris-versicolor
6.0,3.4,4.5,1.6,Iris-versicolor
6.7,3.1,4.7,1.5,Iris-versicolor
6.3,2.3,4.4,1.3,Iris-versicolor
5.6,3.0,4.1,1.3,Iris-versicolor
5.5,2.5,4.0,1.3,Iris-versicolor
5.5,2.6,4.4,1.2,Iris-versicolor
6.1,3.0,4.6,1.4,Iris-versicolor
5.8,2.6,4.0,1.2,Iris-versicolor
5.0,2.3,3.3,1.0,Iris-versicolor
5.6,2.7,4.2,1.3,Iris-versicolor
5.7,3.0,4.2,1.2,Iris-versicolor
5.7,2.9,4.2,1.3,Iris-versicolor
6.2,2.9,4.3,1.3,Iris-versicolor
5.1,2.5,3.0,1.1,Iris-versicolor
5.7,2.8,4.1,1.3,Iris-versicolor
6.3,3.3,6.0,2.5,Iris-virginica
5.8,2.7,5.1,1.9,Iris-virginica
7.1,3.0,5.9,2.1,Iris-virginica
6.3,2.9,5.6,1.8,Iris-virginica
6.5,3.0,5.8,2.2,Iris-virginica
7.6,3.0,6.6,2.1,Iris-virginica
4.9,2.5,4.5,1.7,Iris-virginica
7.3,2.9,6.3,1.8,Iris-virginica
6.7,2.5,5.8,1.8,Iris-virginica
7.2,3.6,6.1,2.5,Iris-virginica
6.5,3.2,5.1,2.0,Iris-virginica
6.4,2.7,5.3,1.9,Iris-virginica
6.8,3.0,5.5,2.1,Iris-virginica
5.7,2.5,5.0,2.0,Iris-virginica
5.8,2.8,5.1,2.4,Iris-virginica
6.4,3.2,5.3,2.3,Iris-virginica
6.5,3.0,5.5,1.8,Iris-virginica
7.7,3.8,6.7,2.2,Iris-virginica
7.7,2.6,6.9,2.3,Iris-virginica
6.0,2.2,5.0,1.5,Iris-virginica
6.9,3.2,5.7,2.3,Iris-virginica
5.6,2.8,4.9,2.0,Iris-virginica
7.7,2.8,6.7,2.0,Iris-virginica
6.3,2.7,4.9,1.8,Iris-virginica
6.7,3.3,5.7,2.1,Iris-virginica
7.2,3.2,6.0,1.8,Iris-virginica
6.2,2.8,4.8,1.8,Iris-virginica
6.1,3.0,4.9,1.8,Iris-virginica
6.4,2.8,5.6,2.1,Iris-virginica
7.2,3.0,5.8,1.6,Iris-virginica
7.4,2.8,6.1,1.9,Iris-virginica
7.9,3.8,6.4,2.0,Iris-virginica
6.4,2.8,5.6,2.2,Iris-virginica
6.3,2.8,5.1,1.5,Iris-virginica
6.1,2.6,5.6,1.4,Iris-virginica
7.7,3.0,6.1,2.3,Iris-virginica
6.3,3.4,5.6,2.4,Iris-virginica
6.4,3.1,5.5,1.8,Iris-virginica
6.0,3.0,4.8,1.8,Iris-virginica
6.9,3.1,5.4,2.1,Iris-virginica
6.7,3.1,5.6,2.4,Iris-virginica
6.9,3.1,5.1,2.3,Iris-virginica
5.8,2.7,5.1,1.9,Iris-virginica
6.8,3.2,5.9,2.3,Iris-virginica
6.7,3.3,5.7,2.5,Iris-virginica
6.7,3.0,5.2,2.3,Iris-virginica
6.3,2.5,5.0,1.9,Iris-virginica
6.5,3.0,5.2,2.0,Iris-virginica
6.2,3.4,5.4,2.3,Iris-virginica
5.9,3.0,5.1,1.8,Iris-virginica
`
const format = 'compute-age.softmax.v1'
const route = '/v2/models/classifier'
const fields = {
  learning_rate:['学习率',0.12,0.000001,2],
  batch_size:['批大小',16,1,10000,true],
  epochs:['轮数',120,1,1000,true],
  l2:['L2 系数',0.001,0,1],
  seed:['随机种子',42,0,4294967295,true],
  validation_fraction:['验证集比例',0.2,0.05,0.35]
}
const defaults = Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v[1]]))
const arr = (n,f) => Array.from({length:n},(_,i)=>f(i))
const zeros = n => Array(n).fill(0)
const matrix = (n,m)=>arr(n,()=>zeros(m))
const sum = a=>a.reduce((x,y)=>x+y,0)
const json = JSON.stringify
const clone = o=>JSON.parse(json(o))
const bytes = s=>new TextEncoder().encode(s)
const obj = o=>o && typeof o==='object' && !Array.isArray(o)
const fail = msg=>{throw new Error(msg)}
const must = (ok,msg)=>{if(!ok) fail(msg)}
const titleOK = s=>typeof s==='string' && s.length>0 && s.length<=64 && !/[\x00-\x1f\uFFFD]/.test(s)
const finite = v=>Number.isFinite(v) && Math.abs(v)<=1e12
const norm = s=>s.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').trimEnd()+'\n'
const pick = p=>p.indexOf(Math.max(...p))
const version = a=>a.sha256.slice(0,16)
const isNode = typeof window==='undefined' && typeof module==='object' && !!module.exports
async function digest(s) {
  const api = isNode ? require('node:crypto').webcrypto : globalThis.crypto
  must(api?.subtle,'当前浏览器没有可用的 SHA-256。请用新版 Chrome 或 Edge 直接打开本地页面。')
  return [...new Uint8Array(await api.subtle.digest('SHA-256',bytes(s)))].map(v=>v.toString(16).padStart(2,'0')).join('')
}
function config(o) {
  must(obj(o),'配置应为 JSON 对象')
  for(const k of Object.keys(o)) must(Object.hasOwn(fields,k),'未知配置项 '+k)
  const out={}
  for(const [k,[label,,lo,hi,int]] of Object.entries(fields)){
    const v=o[k]
    must(Number.isFinite(v) && v>=lo && v<=hi && (!int||Number.isInteger(v)),`${label} ${k} 应为 ${lo} 到 ${hi} 的${int?'整数':'数值'}`)
    out[k]=v
  }
  return out
}
function row(line,index) {
  // One record per line, double-quoted fields support commas and escaped quotes.
  const parts=[], re=/(?:^|,)(?:"((?:[^"]|"")*)"|([^",]*))(?=,|$)/y
  let i=0
  do{
    re.lastIndex=i
    const m=re.exec(line)
    must(m,`第 ${index} 行的 CSV 引号错误。仅支持单行字段。`)
    parts.push((m[1]===undefined?m[2]:m[1].replace(/""/g,'"')).trim())
    if(!re.lastIndex) fail(`第 ${index} 行首列为空`)
    i=re.lastIndex
    must(parts.length<=33,`第 ${index} 行超过 33 列`)
  }while(i<line.length)
  return parts
}
function random(seed) {
  let x=seed>>>0
  return ()=>{
    x=(Math.imul(x,1664525)+1013904223)>>>0
    return x/4294967296
  }
}
function shuffle(a,r) {
  for(let i=a.length-1;i>0;i--){
    const j=Math.floor(r()*(i+1))
    ;[a[i],a[j]]=[a[j],a[i]]
  }
}
function prepare(text,cfg) {
  const c=config(cfg)
  must(bytes(text).length<=2097152,'CSV 超过 2 MiB')
  const csv=norm(text), lines=csv.split('\n')
  must(lines[0].trim(),'请提供带表头的 CSV')
  const names=row(lines[0],1)
  must(names.length>=2 && names.every(titleOK) && new Set(names).size===names.length,'表头应有 1–32 个特征和末列标签，每个名称须唯一且为 1–64 个字符')
  const features=names.slice(0,-1), label=names.at(-1)
  const groups=new Map(), byClass=new Map()
  let n=0
  for(let i=1;i<lines.length;i++){
    if(!lines[i].trim()) continue
    const values=row(lines[i],i+1)
    must(values.length===names.length,`第 ${i+1} 行应为 ${names.length} 列，实际 ${values.length} 列`)
    const tag=values.pop()
    must(titleOK(tag),`第 ${i+1} 行标签应为 1–64 个字符`)
    const x=values.map((s,j)=>{
      must(/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(s)&&finite(Number(s)),`第 ${i+1} 行 ${features[j]} 缺少数值或超出范围（±10¹²）`)
      return Number(s)
    })
    const key=json(x)
    let group=groups.get(key)
    if(!group){
      group={tag,rows:[]}
      groups.set(key,group)
      if(!byClass.has(tag)) byClass.set(tag,[])
      byClass.get(tag).push(group)
    }
    must(group.tag===tag,`第 ${i+1} 行与第 ${group.rows[0]?.line} 行特征相同但标签冲突，请核对`)
    group.rows.push({x,line:i+1})
    must(++n<=10000,'最多导入 10,000 条样本')
    must(byClass.size<=12,'最多支持 12 个类别，请检查末列')
  }
  const classes=[...byClass.keys()].sort()
  must(classes.length>=2,'末列标签至少需要两个类别')
  const d=features.length, k=classes.length
  must(n*k*d*c.epochs<=150000000,'本次计算量超出浏览器限制，请减少轮数、样本或特征')
  const train=[],val=[],test=[], counts=[]
  const r=random(c.seed)
  classes.forEach((name,y)=>{
    const g=byClass.get(name), total=sum(g.map(a=>a.rows.length))
    must(g.length>=3,`类别 ${name} 至少需要三组不同的特征，以便分配训练、验证和测试集`)
    shuffle(g,r)
    let pos=0
    function take(out,f,leave){
      const target=Math.max(1,Math.round(total*f))
      let used=0
      while(pos<g.length-leave && used<target){
        const batch=g[pos++].rows
        for(const a of batch){a.y=y;out.push(a)}
        used+=batch.length
      }
      return used
    }
    const t=take(test,0.2,2), v=take(val,c.validation_fraction,1)
    counts.push([take(train,1,0),v,t])
  })
  // Welford population variance on train only. Constant features use scale 1.
  const mean=zeros(d),m2=zeros(d)
  train.forEach(({x},i)=>x.forEach((v,j)=>{
    const delta=v-mean[j]
    mean[j]+=delta/(i+1)
    m2[j]+=delta*(v-mean[j])
  }))
  const scale=m2.map(v=>Math.sqrt(Math.max(0,v)/train.length)||1)
  const split={train:train.length,val:val.length,test:test.length}
  const model={features,label,classes,mean,scale,weights:matrix(k,d),bias:zeros(k),config:c,split,counts}
  for(const set of [train,val,test]) for(const a of set) a.z=transform(model,a.x)
  return {csv,n,duplicates:n-groups.size,model,train,val,test}
}
function transform(m,x) {
  return x.map((v,j)=>(v-m.mean[j])/m.scale[j])
}
function forward(m,z,target) {
  const logits=m.weights.map((w,i)=>{
    let v=m.bias[i]
    for(let j=0;j<w.length;j++) v+=w[j]*z[j]
    return v
  })
  const max=Math.max(...logits)
  must(Number.isFinite(max),'非有限计算结果，请检查特征的量纲、模型权重或学习率')
  const ex=logits.map(x=>Math.exp(x-max)), total=sum(ex)
  return {p:ex.map(x=>x/total),loss:target===undefined?0:max-logits[target]+Math.log(total)}
}
function evaluate(m,rows) {
  const k=m.classes.length, confusion=matrix(k,k)
  let loss=0, correct=0
  for(const {z,y} of rows){
    const result=forward(m,z,y), pred=pick(result.p)
    loss+=result.loss
    confusion[y][pred]++
    if(y===pred) correct++
  }
  must(Number.isFinite(loss),'损失溢出，请检查数据和超参数')
  const f1=confusion.map((r,i)=>2*r[i]/(sum(r)+sum(confusion.map(t=>t[i]))))
  return {loss:loss/rows.length,accuracy:correct/rows.length,macro_f1:sum(f1)/k,confusion}
}
function epoch(m,train,rng) {
  const {weights:w,bias:b,config:c}=m,k=w.length,d=w[0].length
  shuffle(train,rng)
  const gw=matrix(k,d),gb=zeros(k)
  for(let start=0;start<train.length;start+=c.batch_size){
    const end=Math.min(start+c.batch_size,train.length), size=end-start
    gb.fill(0)
    for(const v of gw) v.fill(0)
    for(let t=start;t<end;t++){
      const {z,y}=train[t],{p}=forward(m,z)
      for(let i=0;i<k;i++){
        const delta=p[i]-(i===y?1:0)
        gb[i]+=delta
        for(let j=0;j<d;j++) gw[i][j]+=delta*z[j]
      }
    }
    for(let i=0;i<k;i++){
      b[i]-=c.learning_rate*gb[i]/size
      for(let j=0;j<d;j++) w[i][j]-=c.learning_rate*(gw[i][j]/size+c.l2*w[i][j])
    }
  }
}
async function trainModel(text,cfg=defaults,progress=()=>{},cancel=()=>false) {
  const {csv,model:m,train,val,test,duplicates}=prepare(text,cfg)
  const c=m.config, rng=random(c.seed^0x98ab21f9)
  m.data_sha256=await digest(csv)
  const run={type:'run',format,optimizer:'mini_batch_sgd',config:c,split:m.split,duplicates,
    data_sha256:m.data_sha256,features:m.features,classes:m.classes,counts:m.counts}
  const logs=[run]
  let lastYield=performance.now(), best=null, min=Infinity
  for(let i=1;i<=c.epochs;i++){
    if(cancel()) fail('训练已中止，候选模型保持不变')
    epoch(m,train,rng)
    const a=evaluate(m,train), b=evaluate(m,val)
    if(b.loss<min){
      min=b.loss
      best={...clone(m),best_epoch:i}
    }
    logs.push({type:'epoch',epoch:i,step:i*Math.ceil(train.length/c.batch_size),
      train_loss:a.loss,train_accuracy:a.accuracy,val_loss:b.loss,val_accuracy:b.accuracy,val_macro_f1:b.macro_f1})
    if(performance.now()-lastYield>=18){
      progress(logs)
      await new Promise(done=>setTimeout(done,0))
      lastYield=performance.now()
    }
  }
  if(cancel()) fail('训练已中止，候选模型保持不变')
  const artifact={format,model:best,sha256:await digest(json(best))}
  logs.push({type:'test',best_epoch:best.best_epoch,sha256:artifact.sha256,...evaluate(best,test)})
  return {artifact,logs,sample:test[0].x}
}


async function validate(a) {
  must(a?.format===format && obj(a.model),'请选择本实验室导出的 model.json')
  const m=a.model
  must((await digest(json(m)))===a.sha256,'模型 SHA-256 校验失败，内容可能损坏')
  const labels=(x,lo,hi)=>Array.isArray(x)&&x.length>=lo&&x.length<=hi&&x.every(titleOK)&&new Set(x).size===x.length
  must(labels(m.features,1,32)&&labels(m.classes,2,12)&&titleOK(m.label),'模型字段或类别格式错误')
  const d=m.features.length,k=m.classes.length
  const vec=(x,n)=>Array.isArray(x)&&x.length===n&&x.every(Number.isFinite)
  must(vec(m.mean,d)&&m.mean.every(finite)&&vec(m.scale,d)&&m.scale.every(v=>v>0)&&vec(m.bias,k)
    &&Array.isArray(m.weights)&&m.weights.length===k&&m.weights.every(v=>vec(v,d)),'模型参数维度或数值错误')
  const c=config(m.config)
  must(Number.isInteger(m.best_epoch)&&m.best_epoch>=1&&m.best_epoch<=c.epochs&&/^[\da-f]{64}$/.test(m.data_sha256),'模型训练元数据错误')
  must(Array.isArray(m.counts)&&m.counts.length===k&&m.counts.every(r=>vec(r,3)&&r.every(x=>Number.isInteger(x)&&x>=1))&&
    ['train','val','test'].every((key,i)=>sum(m.counts.map(r=>r[i]))===m.split?.[key]&&m.split[key]<=10000),'模型划分统计错误')
  const p=forward(m,transform(m,m.mean)).p
  must(Math.abs(sum(p)-1)<1e-10,'模型自检失败')
  return a
}
function request(m,x=m.mean) {
  return {id:'sample-1',inputs:[{name:'features',shape:[1,m.features.length],datatype:'FP64',data:x}]}
}
function infer(a,q) {
  const m=a.model,d=m.features.length,k=m.classes.length
  must(obj(q)&&Array.isArray(q.inputs)&&q.inputs.length===1,'inputs 需要一个 features 张量')
  must(q.id===undefined||typeof q.id==='string','id 应为字符串')
  const t=q.inputs[0]
  must(t?.name==='features'&&t.datatype==='FP64','需要 name="features" 和 datatype="FP64"')
  must(Array.isArray(t.shape)&&t.shape.length===2&&Number.isInteger(t.shape[0])&&t.shape[0]>=1&&t.shape[0]<=128&&t.shape[1]===d,
    `shape 应为 [N, ${d}]，批大小 N 取 1–128`)
  const n=t.shape[0]
  must(Array.isArray(t.data)&&t.data.length===n*d&&t.data.every(finite),`data 应为 ${n*d} 个有限数值的一维数组，按行排列，绝对值不超过 10¹²`)
  const names=['probabilities','labels']
  const selected=q.outputs===undefined?names:Array.isArray(q.outputs)?q.outputs.map(u=>u?.name):[]
  must(selected.length&&selected.every(s=>names.includes(s))&&new Set(selected).size===selected.length,'outputs 可选择 probabilities 和 labels，各至多一次')
  const data=[],labels=[]
  for(let i=0;i<n;i++){
    const {p}=forward(m,transform(m,t.data.slice(i*d,(i+1)*d)))
    data.push(...p)
    labels.push(m.classes[pick(p)])
  }
  const outputs={
    probabilities:{name:'probabilities',shape:[n,k],datatype:'FP64',data},
    labels:{name:'labels',shape:[n,1],datatype:'BYTES',data:labels}
  }
  return {model_name:'classifier',model_version:version(a),id:q.id,outputs:selected.map(s=>outputs[s])}
}
function metadata(a) {
  return {name:'classifier',versions:[version(a)],platform:format,
    inputs:[{name:'features',datatype:'FP64',shape:[-1,a.model.features.length]}],
    outputs:[{name:'probabilities',datatype:'FP64',shape:[-1,a.model.classes.length]},{name:'labels',datatype:'BYTES',shape:[-1,1]}]}
}
function ndjson(logs) {return logs.map(e=>json(e)).join('\n')+'\n'}
function parseJSON(text) {
  try{return JSON.parse(text.replace(/^\uFEFF/,''))}
  catch(e){fail('JSON 语法错误 · '+e.message)}
}
function readUtf8(buffer) {
  try{return new TextDecoder('utf-8',{fatal:true}).decode(buffer)}
  catch{fail('请使用 UTF-8 编码的文件')}
}
const payloadLimit=256*1024
function parseRequest(text) {
  must(bytes(text).length<=payloadLimit,'请求超过 256 KiB')
  return parseJSON(text)
}
// Node only. Keep inference in this same file to avoid drift in preprocessing.
async function makeServer(a) {
  await validate(a)
  const http=require('node:http')
  const versioned=route+'/versions/'+version(a)
  const server=http.createServer(async (req,res)=>{
    const reply=(code,data)=>{
      res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'})
      res.end(data===undefined?'':json(data)+'\n')
    }
    try {
      const port=server.address().port
      if(!['127.0.0.1','localhost'].some(h=>req.headers.host===h+':'+port||(port===80&&req.headers.host===h))) return reply(403,{error:'Local Host required'})
      const path=req.url.split('?')[0]
      const known=s=>path===route+s||path===versioned+s
      if(req.method==='GET'){
        if(path==='/v2') return reply(200,{name:'Compute Age CPU',version:'1.0',extensions:[]})
        if(path==='/v2/health/live'||path==='/v2/health/ready'||known('/ready')) return reply(200)
        if(known('')) return reply(200,metadata(a))
      }
      if(!known('/infer')) return reply(404,{error:'Route or version not found'})
      if(req.method!=='POST') return reply(405,{error:'POST required'})
      if(req.headers['content-type']?.split(';')[0].trim().toLowerCase()!=='application/json') return reply(415,{error:'application/json required'})
      if(Number(req.headers['content-length'])>payloadLimit) return reply(413,{error:'Request exceeds 256 KiB'})
      let count=0
      const chunks=[]
      for await(const chunk of req){
        count+=chunk.length
        if(count>payloadLimit) return reply(413,{error:'Request exceeds 256 KiB'})
        chunks.push(chunk)
      }
      reply(200,infer(a,parseRequest(readUtf8(Buffer.concat(chunks)))))
    } catch(err){if(!res.headersSent)reply(400,{error:err.message})}
  })
  server.requestTimeout=15000
  return server
}
async function cli([cmd,...args]) {
  const fs=require('node:fs'), path=require('node:path')
  const read=(file,max=payloadLimit)=>{
    must(fs.statSync(file).size<=max,'文件过大 '+file)
    return readUtf8(fs.readFileSync(file))
  }
  if(cmd==='train'&&args.length<=3){
    const [data,settings,out='run']=args
    const csv=!data||data==='-'?iris:read(data,2097152)
    const cfg=!settings||settings==='-'?defaults:parseJSON(read(settings))
    must(!fs.existsSync(out),'输出目录已存在，请指定新目录，避免覆盖 '+out)
    const result=await trainModel(csv,cfg)
    fs.mkdirSync(out,{recursive:true})
    const write=(name,body)=>fs.writeFileSync(path.join(out,name),body,{flag:'wx'})
    write('model.json',json(result.artifact,null,2)+'\n')
    write('metrics.jsonl',ndjson(result.logs))
    write('config.json',json(result.artifact.model.config,null,2)+'\n')
    // Do not put user-supplied records in model or request artifacts.
    write('request.json',json(request(result.artifact.model,csv===iris?result.sample:undefined),null,2)+'\n')
    console.log(json({output:out,...result.logs.at(-1)}))
    return
  }
  if(cmd==='serve'&&args.length>=1&&args.length<=2){
    const port=Number(args[1]??8080)
    must(Number.isInteger(port)&&port>=1&&port<=65535,'端口应为 1–65535')
    const a=parseJSON(read(args[0])), server=await makeServer(a)
    server.on('error',e=>{console.error(e.message);process.exitCode=1})
    server.listen(port,'127.0.0.1',()=>console.log(json({url:'http://127.0.0.1:'+port+route+'/infer',version:version(a),features:a.model.features,classes:a.model.classes})))
    return
  }
  fail('node studio.js train [data.csv|-] [config.json|-] [new-output-dir]\nnode studio.js serve model.json [port]')
}
if(isNode){
  module.exports={iris,defaults,prepare,trainModel,validate,request,infer,makeServer,metadata,ndjson,forward,transform}
  if(require.main===module) cli(process.argv.slice(2)).catch(e=>{console.error(e.message);process.exitCode=1})
  return
}

// Browser console. Only the candidate is cached, and only on explicit request.
// Field exercises use their own model, without touching the user's active service.
window.FieldML=Object.freeze({fit:()=>trainModel(iris),validate,infer,parseRequest});
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const pct=v=>(100*v).toFixed(2)+'%'
const fp=v=>v.toFixed(4)
const btn=(id,label,cls='',disabled=false)=>`<button type="button" class="ml-btn ${cls}" data-ml="${id}"${disabled?' disabled':''}>${label}</button>`
const icon=path=>`<svg aria-hidden="true" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.65" viewBox="0 0 20 20"><path d="${path}"/></svg>`
const up=icon('M10 14V2m-5 5 5-5 5 5M3 12v5h14v-5')
const down=icon('M10 2v11m-5-5 5 5 5-5M3 13v4h14v-4')
const go=icon('M3 10h14m-6-6 6 6-6 6')
const storeKey='ComputeAge.studio.model.v1'
const s={page:0,csv:iris,cfg:{...defaults},candidate:null,active:null,previous:null,cached:null,
  request:'',reply:'',running:false,stats:null}
let storageChecked=false
function download(name,data) {
  if(bridge){bridge.postMessage('export|'+name+'|'+data);return}
  const type=name.endsWith('.csv')?'text/csv':name.endsWith('.jsonl')?'application/x-ndjson':'application/json'
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([data],{type:type+';charset=utf-8'}))
  link.download=name
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}
function compact(q){
  return json(q,null,2).replace(/\[\s*([+\-0-9.eE]+(?:,\s*[+\-0-9.eE]+)*)\s*\]/g,(_,g)=>'['+g.replace(/,\s*/g,', ')+']')
}
function chart(logs,best) {
  const a=logs.filter(x=>x.type==='epoch')
  const top=Math.max(0.05,...a.flatMap(x=>[x.train_loss,x.val_loss]))*1.08
  const x=i=>a.length===1?255:42+438*i/(a.length-1)
  const y=v=>130-117*v/top
  const line=(field,color)=>`<polyline fill="none" stroke="${color}" stroke-width="2.2" stroke-linejoin="round" points="${a.map((t,i)=>x(i).toFixed(2)+','+y(t[field]).toFixed(2)).join(' ')}"/><circle cx="${x(a.length-1)}" cy="${y(a.at(-1)[field])}" r="3" fill="${color}"/>`
  return `<svg viewBox="0 0 500 157" class="ml-chart" role="img" aria-label="横轴为训练轮数，纵轴为交叉熵。绿色为训练集，橙色为验证集。">
    ${arr(4,i=>`<line x1="42" x2="480" y1="${y(top*i/3)}" y2="${y(top*i/3)}" stroke="#35454e" stroke-dasharray="4 3"/><text x="34" y="${y(top*i/3)+4}" text-anchor="end">${(top*i/3).toFixed(2)}</text>`).join('')}
    ${arr(Math.min(5,a.length),i=>Math.round(i*(a.length-1)/Math.max(1,Math.min(4,a.length-1)))).map(j=>`<text x="${x(j)}" y="150" text-anchor="middle">${j+1}</text>`).join('')}
    ${best?`<path d="M ${x(best-1)} 12v118" stroke="#9faeb7" stroke-dasharray="3 3"/>`:''}
    ${line('train_loss','#73f4c4')}${line('val_loss','#ffc17b')}
  </svg>`
}
function tables(m) {
  const head=m.classes.map((name,i)=>`<th title="${esc(name)}">${i+1} · ${esc(name)}</th>`).join('')
  return `<details class="ml-detail"><summary>模型参数 · 训练集均值 μ、标准差 σ 与各类权重</summary>
    <div class="ml-scroll"><table><thead><tr><th>特征</th><th>μ</th><th>σ / scale</th>${head}</tr></thead>
    <tbody>${[...m.features,'bias'].map((f,i)=>`<tr><th>${esc(f)}</th><td>${i<m.features.length?fp(m.mean[i]):'—'}</td><td>${i<m.features.length?fp(m.scale[i]):'—'}</td>${m.weights.map((w,k)=>`<td>${fp(i<w.length?w[i]:m.bias[k])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
    <div class="ml-sub ml-code">data_sha256 = ${esc(m.data_sha256)}<br>${esc(json(m.config))}</div></details>`
}
function matrixHTML(m,t) {
  return `<div class="ml-scroll"><table><thead><tr><th>真实 ↓　预测 →</th>${m.classes.map((a,i)=>`<th title="${esc(a)}">${i+1}</th>`).join('')}</tr></thead>
    <tbody>${t.confusion.map((v,i)=>`<tr><th>${i+1} · ${esc(m.classes[i])}</th>${v.map((x,j)=>`<td class="${i===j?'ml-diag':x?'ml-miss':''}">${x}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
}
function dataView() {
  return `<div class="ml-grid">
    <section class="ml-panel">
      <div class="ml-line"><strong>样本数据</strong><span class="ml-grow ml-tag">UTF-8 CSV</span>
        ${btn('reset','恢复 Iris')}${btn('csv',up+'导入 CSV')}${btn('savecsv',down+'导出')}</div>
      <div class="ml-sub">首行是列名，最后一列是分类标签。可直接粘贴或编辑，所有特征须为数值。</div>
      <div class="ml-editor"><pre aria-hidden="true" class="ml-lines"></pre><textarea data-field="csv" spellcheck="false" aria-label="训练数据 CSV" wrap="off">${esc(s.csv)}</textarea></div>
      <div class="ml-status"></div><div class="ml-credit"></div>
    </section>
    <section class="ml-panel">
      <div class="ml-line"><strong>多类逻辑回归</strong><span class="ml-grow ml-tag">Mini-batch SGD</span>
        ${btn('loadcfg',up+'配置')}${btn('savecfg',down+'JSON')}</div>
      <div class="ml-params">${Object.entries(fields).map(([k,[lab,,lo,hi,int]])=>`<label>${lab} <span>${k}</span>
        <input aria-label="${lab}" type="number" data-cfg="${k}" min="${lo}" max="${hi}" step="${int?1:'any'}" value="${esc(s.cfg[k])}"></label>`).join('')}</div>
      <div class="ml-sub">测试集目标比例固定为 20%。先按类别划分，再用训练集的均值和标准差转换全部样本。按验证交叉熵最低的轮次保存权重。</div>
      <div class="ml-line ml-bottom">${btn('check','校验数据')}${btn('train','开始训练 '+go,'ml-cta ml-grow')}</div>
    </section>
  </div>`
}
function results(candidate) {
  if(!candidate) return `<div class="ml-empty">尚无候选模型。可以导入已有模型，或使用 CSV 开始训练。<div class="ml-line">${btn('model',up+'导入模型')}${btn('page0','前往数据与配置 '+go,'ml-cta')}</div></div>`
  const {artifact:a,logs}=candidate,m=a.model,t=logs?.at(-1), e=logs?.[m.best_epoch]
  const split=m.split
  const details=t?`<div class="ml-grid">
    <section class="ml-panel">
      <div class="ml-line"><strong class="ml-grow">交叉熵 / epoch</strong><span class="ml-green">━ 训练 ${fp(e.train_loss)}</span><span class="ml-gold">━ 验证 ${fp(e.val_loss)}</span></div>
      ${chart(logs,m.best_epoch)}
      <div class="ml-sub">最低验证损失在第 <b>${m.best_epoch}</b> / ${m.config.epochs} 轮。此轮验证准确率 ${pct(e.val_accuracy)}。</div>
    </section>
    <section class="ml-panel">
      <div class="ml-line"><strong class="ml-grow">保留测试集</strong><span class="ml-tag">${split.test} 样本</span></div>
      <div class="ml-kpis">${[['准确率',pct(t.accuracy)],['Macro-F1',fp(t.macro_f1)],['交叉熵',fp(t.loss)]].map(([label,v])=>`<div>${label}<b>${v}</b></div>`).join('')}</div>
      ${matrixHTML(m,t)}
    </section>
  </div>`:`<div class="ml-panel">已按模型文件完成校验。导入模型不附带本次运行日志。<div class="ml-sub">${m.features.length} 个特征 · ${m.classes.length} 类 · 采用第 ${m.best_epoch} 轮权重</div></div>`
  return `<div class="ml-line ml-margin"><span class="ml-tag ml-green">候选模型　${version(a)}</span><span class="ml-grow ml-sub">训练 ${split.train}　验证 ${split.val}　测试 ${split.test}</span>
    ${btn('savecfg2',down+'config.json')}${btn('logs',down+'metrics.jsonl','',!t)}${btn('savemodel',down+'model.json')}</div>
    ${details}
    <div class="ml-line ml-actions">${btn('page0','返回调整')}${btn('remember',s.cached===a.sha256?'取消本机保存':'本机保存候选')}${s.cached&&s.cached!==a.sha256?btn('forget','清除旧缓存'):''}
    <span class="ml-grow ml-sub">${s.cached===a.sha256?'重开浏览器后可恢复模型。':'默认只在当前页面保留模型。'}</span>
    ${btn('page2','部署与推理 '+go,'ml-cta')}</div>
    ${t?`<details class="ml-detail"><summary>训练日志 · metrics.jsonl　${logs.length} 条记录</summary><pre class="ml-log">${esc(ndjson(logs))}</pre></details>`:''}
    ${tables(m)}`
}
const bridge = window.chrome?.webview && location.hostname==='compute-age.example' ? window.chrome.webview : null
let port=0,starting=false,served=0,roundTrip=null
function stopHttp(){
  if(bridge&&(port||starting))bridge.postMessage('ml.stop')
  port=0;starting=false;served=0;roundTrip=null
}
function endpointBar(a){
  const addr='http://127.0.0.1:'+port
  const status='<b class="ml-green">● READY　'+version(a)+'</b>'
  if(!bridge)return '<div class="ml-live">'+status+'　<span class="ml-code">POST '+route+'/infer</span>　内存调用 · 未监听端口</div>'
  return '<div class="ml-live ml-http">'+status+
    (port?'<span class="ml-code ml-grow">POST '+addr+route+'/infer</span><span data-count>成功 '+served+' 次</span>'+btn('http-test','发送 HTTP 请求','ml-cta',!!roundTrip)+btn('http-off','停止服务')
      :'<span class="ml-grow">内存推理。可选服务仅监听 127.0.0.1，无鉴权。退出实验室即停止。</span>'+btn('http-on',starting?'启动中…':'启动本机 HTTP 服务','',starting))+'</div>'+
    (port?'<details class="ml-detail"><summary>用 curl 测试当前端口 · 关闭实验室自动停止</summary><div class="ml-sub">仅向自己电脑上的应用开放，无鉴权。先导出 request.json，在文件所在目录执行。</div><pre class="ml-log">curl.exe -i '+addr+'/v2/health/ready\ncurl.exe '+addr+route+'\ncurl.exe -H "Content-Type: application/json" --data-binary "@request.json" '+addr+route+'/infer</pre></details>':'')
}
const servingHelp=`<details class="ml-detail"><summary>独立运行 HTTP 服务 · 需要 Node.js 18 或以上</summary>
  <div class="ml-sub">将当前实例对应的 model.json 和 request.json 放进 game 目录。在该目录打开两个终端，第一个运行服务，第二个执行检查和请求。仅监听本机，无鉴权，按 Ctrl+C 停止。</div>
  <pre class="ml-log">node studio.js serve model.json 8080</pre><pre class="ml-log">curl.exe -i http://127.0.0.1:8080/v2/health/ready
curl.exe http://127.0.0.1:8080/v2/models/classifier
curl.exe -H "Content-Type: application/json" --data-binary "@request.json" http://127.0.0.1:8080/v2/models/classifier/infer</pre>
  </details>`
function serveView() {
  const a=s.active?.artifact, c=s.candidate?.artifact
  const m=a?.model, same=c&&a?.sha256===c.sha256
  return `<div class="ml-line ml-margin">
    <span class="ml-grow ml-code">候选　${c?version(c):'暂无'}</span>${btn('model',up+'导入模型')}${btn('rollback','回滚','',!s.previous)}${btn('unload','卸载','',!a)}
    ${btn('deploy',same?'已部署到内存':a?'校验并切换版本':'校验并部署到内存','ml-cta',!c||same)}</div>
    ${a?`${endpointBar(a)}
    <div class="ml-grid ml-even">
      <section class="ml-panel">
        <div class="ml-line"><strong class="ml-grow">推理请求</strong>${btn('sample','重置示例')}${btn('savereq',down+'request.json')}</div>
        <div class="ml-sub ml-order">特征顺序　${m.features.map(esc).join(' · ')}</div>
        <textarea aria-label="推理请求 JSON" data-field="request" spellcheck="false">${esc(s.request)}</textarea>
        <div class="ml-line ml-bottom"><span class="ml-grow ml-sub">FP64 · 每批 1–128 行，按行展平</span>${btn('infer','执行推理 '+go,'ml-cta')}</div>
      </section>
      <section class="ml-panel">
        <div class="ml-line"><strong class="ml-grow">推理响应</strong>${btn('saveactive',down+'model.json')}</div>
        <div class="ml-sub ml-order">概率顺序　${m.classes.map(esc).join(' · ')}</div>
        <pre class="ml-response" aria-live="polite">${esc(s.reply||'等待请求…')}</pre>
        <div class="ml-line ml-bottom"><span class="ml-grow ml-sub ml-report">${esc(s.stats||'KServe V2 · JSON 接口子集')}</span>${btn('saveresp',down+'响应','',!s.reply)}</div>
      </section>
    </div>`:`<div class="ml-empty">${c?'候选模型已就绪，点击「校验并部署到内存」进行自检和加载。':'请先导入本实验室的 model.json，或返回训练。'}<div class="ml-line">${btn('page0','数据与配置')}${c?btn('page1','查看候选模型'):''}</div></div>`}
    ${servingHelp}`
}

window.mountStudio=function(host){
  let closed=false,cancelled=false,timer
  host.innerHTML='<div class="ml-root"><div class="ml-nav"></div><div class="ml-guide"></div><div class="ml-note" role="status" hidden></div><div class="ml-body"></div></div>'
  const root=host.firstChild, $=sel=>root.querySelector(sel)
  const body=$('.ml-body'),note=$('.ml-note')
  const onMessage=ev=>{
    if(closed||typeof ev.data!=='string'||!ev.data.startsWith('ml.'))return
    const [tag,id,path,...parts]=ev.data.split('|')
    if(tag==='ml.ready'){
      if(!starting||!s.active){bridge.postMessage('ml.stop');return}
      port=Number(id);starting=false;draw()
    }else if(tag==='ml.error'){
      stopHttp();draw();report(id,true)
    }else if(tag==='ml.request'){
      const send=(status,value)=>bridge.postMessage('ml.result|'+id+'|'+status+'|'+(value===undefined?'':json(value)))
      const a=s.active?.artifact
      if(!a||!port)return send(503,{error:'Model unavailable'})
      try{
        if(path===route+'/infer'){
          const r=infer(a,parseRequest(parts.join('|')));send(200,r);served++
          const count=$('[data-count]');if(count)count.textContent='成功 '+served+' 次'
        }else if(path===route)send(200,metadata(a))
        else if(path==='/v2')send(200,{name:'Compute Age CPU',version:'0.2',extensions:[]})
        else send(200)
      }catch(e){send(400,{error:e.message})}
    }else if(tag==='ml.test'&&roundTrip){
      const current=roundTrip
      roundTrip=null
      if(current.version!==s.active?.artifact.sha256||current.query!==s.request){draw();return}
      s.stats='HTTP '+id+' · '+(performance.now()-current.t).toFixed(2)+' ms · 127.0.0.1'
      s.reply=compact(parseJSON([path,...parts].join('|')))
      draw()
    }
  }
  bridge?.addEventListener('message',onMessage)
  function report(msg,error=false){
    note.hidden=!msg
    note.textContent=msg
    note.style.color=error?'var(--red)':'var(--mint)'
    if(msg)host.scrollTop=0
  }
  function check(){
    const div=$('.ml-status')
    if(!div)return
    const built=norm(s.csv)===iris
    $('.ml-credit').textContent=built?'R. A. Fisher · UCI Iris · CC BY 4.0 · 已加表头 · 单位 cm · 来源见 studio.md':'自定义数据仅在本页处理。请勿导入隐私数据。'
    try{
      const {model:m,n,duplicates}=prepare(s.csv,s.cfg)
      const {train,val,test}=m.split
      div.innerHTML=`<span class="ml-green">✓ ${n} 条 · ${m.features.length} 个特征 · ${m.classes.length} 类</span>　训练 ${train}　验证 ${val}　测试 ${test}<div class="ml-bar"><i style="width:${100*train/n}%"></i><i style="width:${100*val/n}%"></i></div><div class="ml-sub">目标列 ${esc(m.label)}　${duplicates?'有 '+duplicates+' 条重复记录，已和原记录分到同一组。':'无重复输入。'}</div>`
      window.mentor?.($('.ml-guide'),'先核对 '+m.features.length+' 列输入和末列标签「'+m.label+'」。训练用 '+train+' 条，验证用 '+val+' 条选轮次，最后才用 '+test+' 条做独立测试。'+(duplicates?'重复输入保持同组，避免泄漏。':''))
      return true
    }catch(e){window.mentor?.($('.ml-guide'),'数据预检失败。'+e.message+' 先修正输入，再看划分数量。');div.innerHTML='<span class="ml-error">'+esc(e.message)+'</span>';return false}
  }
  function draw(){
    clearTimeout(timer)
    if(s.page!==2||!s.active)stopHttp()
    report('')
    host.scrollTop=0
    $('.ml-nav').innerHTML=['数据与配置','训练与评估','部署与推理','Transformer 实训'].map((v,i)=>btn('page'+i,`<span>0${i+1}</span> ${v}`,s.page===i?'ml-on':'',s.running)).join('')+'<span class="ml-grow"></span><span class="ml-tag">'+ (s.page===3?'PyTorch 记录 · 本机推理':'CPU · FP64 · 本机计算') +'</span>'
    const guide=$('.ml-guide')
    guide.innerHTML=''
    window.mentor?.(guide,[
      '先用 Iris 跑一次。看清末列的类别标签，再核对训练、验证和测试样本数。改动种子可以检验划分对结果的影响。',
      '橙线是验证损失，最低点决定保留哪轮权重。读混淆矩阵时按行找真实类别，非对角线是误判。不要用测试集反复调参。',
      '先加载候选模型，再修改 data 里的原始测量值。按列顺序输入，模型会复用训练时的标准化参数。切换版本后可以回滚。',
      '先定位验证损失最低点，再看最后一步。推理固定用导出的权重。试试切换状态，观察模型逐个生成字符。下方可以展开训练命令。'
    ][s.page])
    if(s.page===3){window.mountDecoder(body);return}
    body.innerHTML=s.page===0?dataView():s.page===1?results(s.candidate):serveView()
    if(s.page===0){lines();check()}
  }
  function lines(){
    const t=$('[data-field=csv]'),l=$('.ml-lines')
    l.textContent=arr(Math.min(10003,t.value.split('\n').length),i=>i+1).join('\n')
    t.onscroll=()=>{l.scrollTop=t.scrollTop}
  }
  function setSample(){
    const {artifact,sample}=s.active
    s.request=compact(request(artifact.model,sample))
    s.reply=''
    s.stats=sample?'示例来自首条测试样本':'示例采用训练集特征均值'
  }
  function file(kind){
    const input=document.createElement('input')
    input.type='file'
    input.accept=kind==='csv'?'.csv,.txt':'.json'
    input.onchange=async()=>{
      try{
        const f=input.files[0]
        if(!f)return
        must(f.size<=(kind==='csv'?2097152:payloadLimit),'文件过大')
        const text=readUtf8(await f.arrayBuffer())
        if(closed||s.running)return
        if(kind==='csv') s.csv=text
        else if(kind==='loadcfg')s.cfg=config(parseJSON(text))
        else {
          const artifact=await validate(parseJSON(text))
          if(closed||s.running)return
          s.candidate={artifact}
          s.page=2
        }
        draw()
      }catch(e){report(e.message,true)}
    }
    input.click()
  }
  root.addEventListener('input',e=>{
    const t=e.target, {field,cfg}=t.dataset
    if(field==='request'){
      s.request=t.value
      s.stats=s.reply=''
      $('.ml-response').textContent='等待请求…'
      $('.ml-report').textContent=''
      $('[data-ml=saveresp]').disabled=true
      return
    }
    if(field==='csv'){s.csv=t.value;lines()}
    if(cfg)s.cfg[cfg]=t.value===''?'':Number(t.value)
    if(field==='csv'||cfg){report('');clearTimeout(timer);timer=setTimeout(check,180)}
  })
  root.addEventListener('click',async e=>{
    const id=e.target.closest('[data-ml]')?.dataset.ml
    if(!id||closed)return
    if(id==='cancel'){cancelled=true;return}
    if(s.running)return
    report('')
    try{
      if(id.startsWith('page')){s.page=+id.slice(-1);draw();return}
      if(['model','csv','loadcfg'].includes(id)){file(id);return}
      const a=s.candidate?.artifact
      switch(id){
        case 'http-on':
          if(bridge&&s.active&&!port&&!starting){starting=true;bridge.postMessage('ml.start');draw()}
          break
        case 'http-off':stopHttp();draw();break
        case 'http-test':
          if(bridge&&port&&s.active&&!roundTrip){
            must(bytes(s.request).length<=payloadLimit,'请求超过 256 KiB')
            roundTrip={query:s.request,t:performance.now(),version:s.active.artifact.sha256}
            $('[data-ml=http-test]').disabled=true
            bridge.postMessage('ml.try|'+s.request)
          }
          break
        case 'reset':s.csv=iris;draw();break
        case 'check':if(check())report('数据与配置校验通过，可以开始训练。');break
        case 'savecsv':download('data.csv',s.csv);break
        case 'savecfg':download('config.json',json(config(s.cfg),null,2));break
        case 'savecfg2':download('config.json',json(a.model.config,null,2));break
        case 'savemodel':download('model.json',json(a,null,2));break
        case 'saveactive':download('model.json',json(s.active.artifact,null,2));break
        case 'logs':download('metrics.jsonl',ndjson(s.candidate.logs));break
        case 'savereq':infer(s.active.artifact,parseRequest(s.request));download('request.json',s.request);break
        case 'saveresp':download('response.json',s.reply);break
        case 'remember':
        case 'forget':
          if(id==='forget'||s.cached===a.sha256){localStorage.removeItem(storeKey);s.cached=null}
          else {localStorage.setItem(storeKey,json(a));s.cached=a.sha256}
          draw();break
        case 'train':{
          if(!check())break
          cancelled=false
          s.running=true
          clearTimeout(timer)
          root.querySelectorAll('.ml-nav button').forEach(b=>b.disabled=true)
          body.innerHTML=`<section class="ml-panel"><div class="ml-line"><strong class="ml-grow">CPU · 正在训练</strong>${btn('cancel','中止')}</div><div class="ml-progress"></div></section>`
          try{
            const r=await trainModel(s.csv,s.cfg,logs=>{
              const e=logs.at(-1)
              if(!closed)$('.ml-progress').innerHTML=`epoch ${e.epoch}/${s.cfg.epochs}　train_loss ${fp(e.train_loss)}　val_loss ${fp(e.val_loss)}${chart(logs)}`
            },()=>closed||cancelled)
            if(!closed&&!cancelled){s.candidate=r;s.page=1}
          }finally{s.running=false;if(!closed)draw()}
          break
        }
        case 'deploy':{
          const next=s.candidate
          await validate(next.artifact)
          if(closed)return
          s.previous=s.active;s.active=next;setSample();draw();break
        }
        case 'rollback':[s.active,s.previous]=[s.previous,s.active];setSample();draw();break
        case 'unload':s.active=s.previous=null;s.request=s.reply='';draw();break
        case 'sample':setSample();draw();break
        case 'infer':{
          try{
            const t=performance.now(),response=infer(s.active.artifact,parseRequest(s.request))
            const labels=response.outputs.find(o=>o.name==='labels')?.data
            const probs=response.outputs.find(o=>o.name==='probabilities')?.data
            const rowCount=response.outputs[0].shape[0]
            const title=labels?((rowCount>1?'首行 ':'')+labels[0]+(probs?' '+pct(Math.max(...probs.slice(0,s.active.artifact.model.classes.length))):'')):'成功'
            s.stats=`${title} · ${rowCount} 行 · ${(performance.now()-t).toFixed(2)} ms`
            s.reply=compact(response)
          }catch(err){s.stats='请求校验失败';s.reply=compact({error:err.message})}
          $('.ml-response').textContent=s.reply
          window.mentor?.($('.ml-guide'),JSON.parse(s.reply).error?'校验失败。先检查 features 名称和 FP64，再核对 shape 的行数 × '+s.active.artifact.model.features.length+' 是否等于 data 的元素总数。':'请求已通过。对照版本号，逐行核对类别顺序和概率和，再用已知标签的样本验证预测。')
          $('.ml-report').textContent=s.stats
          $('[data-ml=saveresp]').disabled=false
          break
        }
      }
    }catch(err){report(err.message,true)}
  })
  draw()
  if(!storageChecked){
    storageChecked=true
    try{
      const raw=localStorage.getItem(storeKey)
      if(raw)validate(parseJSON(raw)).then(artifact=>{
        s.cached=artifact.sha256
        if(!s.candidate&&!s.running){
          s.candidate={artifact}
          if(!closed){report('已恢复本机保存的候选模型，可在部署与推理中加载。');if(s.page!==0)draw()}
        }
      }).catch(e=>report(e.message,true))
    }catch{/* Private mode may block local storage. */}
  }
  return ()=>{closed=true;cancelled=true;stopHttp();bridge?.removeEventListener('message',onMessage);clearTimeout(timer);s.running=false}
}
})()
