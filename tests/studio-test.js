'use strict'
// node studio-test.js · Node.js 18+
const assert=require('node:assert/strict')
const {iris,defaults,prepare,trainModel,validate,request,infer,makeServer,ndjson}=require('../game/studio.js')
async function main(){
  const ds=prepare(iris,defaults)
  assert.deepEqual(ds.model.split,{train:90,val:30,test:30})
  assert.equal(ds.duplicates,1)
  const seen=new Set()
  for(const rows of [ds.train,ds.val,ds.test]){
    const vectors=rows.map(o=>JSON.stringify(o.x))
    assert(!vectors.some(x=>seen.has(x)))
    vectors.forEach(x=>seen.add(x))
  }
  ds.model.mean.forEach((m,j)=>{
    assert(Math.abs(m-ds.train.reduce((a,o)=>a+o.x[j],0)/ds.train.length)<1e-10)
    assert(Math.abs(ds.train.reduce((a,o)=>a+o.z[j]**2,0)/ds.train.length-1)<1e-10)
  })
  const {artifact:a,logs}=await trainModel(iris)
  assert.deepEqual((await trainModel(iris.replaceAll('\n','\r\n'))).artifact,a)
  assert.notEqual((await trainModel(iris,{...defaults,seed:20})).artifact.sha256,a.sha256)
  assert.equal(a.model.data_sha256,'09d1766be79ec606b4c045059bc4b0d3e6a693b61d1cdfc6bdd45af42531df65')
  assert.equal(logs.length,122)
  assert.deepEqual(JSON.parse(ndjson(logs).split('\n')[1]),logs[1])
  assert.equal(logs.at(-1).accuracy,28/30)
  assert.deepEqual(logs.at(-1).confusion,[[10,0,0],[0,9,1],[0,1,9]])
  assert(logs[120].val_loss<logs[1].val_loss)
  assert.equal(logs[a.model.best_epoch].val_loss,Math.min(...logs.slice(1,-1).map(r=>r.val_loss)))
  await assert.rejects(trainModel(iris,defaults,()=>{},()=>true))
  await assert.rejects(trainModel(iris,{...defaults,batch_size:0}))
  await assert.rejects(trainModel('x,y\nNaN,abc'))
  await assert.rejects(trainModel('x,y,label\n1,,abc'))
  const custom=await trainModel('x,y,label\n1,0,"abc,123"\n2,0,"abc,123"\n3,0,"abc,123"\n5,0,b\n6,0,b\n7,0,b')
  assert.deepEqual(custom.artifact.model.classes,['abc,123','b'])
  assert.equal(custom.artifact.model.scale[1],1)
  const tampered=JSON.parse(JSON.stringify(a))
  tampered.model.bias[0]+=0.5
  await assert.rejects(validate(tampered))
  const restored=await validate(JSON.parse(JSON.stringify(a)))
  const q=request(a.model,[5.1,3.5,1.4,0.2,6.5,3,5.8,2.2])
  q.inputs[0].shape=[2,4]
  const ref=infer(restored,q)
  assert.deepEqual(ref.outputs[1].data,['Iris-setosa','Iris-virginica'])
  assert.deepEqual(ref.outputs[0].shape,[2,3])
  assert(Math.abs(ref.outputs[0].data.slice(0,3).reduce((a,b)=>a+b)-1)<1e-12)
  assert.throws(()=>infer(a,request(a.model,[0,null,1,2])))
  const server=await makeServer(restored)
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  const url='http://127.0.0.1:'+server.address().port
  const model='/v2/models/classifier'
  const post=(o,path=model+'/infer')=>fetch(url+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(o)})
  try{
    for(const p of ['/v2','/v2/health/live','/v2/health/ready',model+'/ready',model]) assert.equal((await fetch(url+p)).status,200)
    assert.deepEqual(await (await post(q)).json(),ref)
    assert.deepEqual(await (await post(q,model+'/versions/'+ref.model_version+'/infer')).json(),ref)
    assert.equal((await post(q,model+'/versions/unknown/infer')).status,404)
    assert.equal((await post({})).status,400)
    assert.equal((await post({id:'a'.repeat(270000)})).status,413)
    assert.equal((await fetch(url+model+'/infer',{method:'POST',body:'{}'})).status,415)
  }finally{
    server.close()
    server.closeAllConnections?.()
  }
  console.log('PASS · 90/30/30 · 28/30 · JSONL · SHA-256 · CSV · HTTP · '+ref.model_version)
}
main().catch(err=>{console.error(err);process.exitCode=1})
