void (async()=>{
 const pass=TEST_PASS,b=window.chrome.webview;
 const one=q=>document.querySelector(q), delay=t=>new Promise(r=>setTimeout(r,t)),emit=v=>b.postMessage(v);
 function assert(v,t){if(!v)throw Error(t);emit('PASS '+t);}
 async function wait(fn){for(let n=0;n<150;n++){if(fn())return;await delay(50)}throw Error('Timeout '+fn.toString())}
 async function message(v,key){
   let done=false;
   const on=e=>{if(e.data===key)done=true};b.addEventListener('message',on);emit(v);await wait(()=>done);b.removeEventListener('message',on);
 }
 function click(q){let e=one(q);if(!e||e.disabled)throw new Error('inactive '+q);e.click()}
 const a=x=>click('[data-a="'+x+'"]'),ml=x=>click('[data-ml="'+x+'"]'),co=x=>click('[data-co="'+x+'"]'),h=x=>click('[data-do="'+x+'"]');
 let err='';
 window.addEventListener('error',e=>err+=e.message);
 window.addEventListener('unhandledrejection',e=>err+=String(e.reason));
 try{
 await delay(450);emit('viewport '+innerWidth+'×'+innerHeight);
 assert(one('#guide img').naturalWidth&&one('#jobs .sel'),'window initialized');
 if(pass===1){
   await message('home','captured');
   a('gpus:32');assert(one('[data-a=deploy]').disabled,'preflight OOM');
   a('gpus:1280');a('policy:spread');a('policy:pack');a('script');
   h('python');h('save');await delay(500);h('batch');h('submit');await delay(120);
   assert(s.jobs[3].status==='running','job running');
   a('close');a('company');co('next:30');co('tab:team');co('hire:1');
   a('close');a('studio');ml('train');await wait(()=>one('.ml-chart')&&one('[data-ml=savemodel]'));
   ml('remember');ml('savemodel');await delay(500);ml('logs');await delay(500);
   ml('page2');ml('deploy');await wait(()=>one('[data-ml=http-on]'));
   ml('http-on');await wait(()=>one('[data-ml=http-test]'));await message('lab','captured');
   const port=one('.ml-http').textContent.match(/127\.0\.0\.1:(\d+)/)[1];
   await message('PROBE|'+port,'PROBED');
   assert(one('[data-count]').textContent.includes('1'),'outside HTTP request succeeded');
   ml('http-test');await wait(()=>one('.ml-report').textContent.includes('HTTP 200'));
   const result=JSON.parse(one('.ml-response').textContent);
   assert(result.outputs[0].shape[1]===3,'response shape');
   const t=one('[data-field=request]');t.value='{"inputs":[]}';t.dispatchEvent(new Event('input',{bubbles:true}));
   ml('http-test');await wait(()=>one('.ml-report').textContent.includes('HTTP 400'));
   assert(JSON.parse(one('.ml-response').textContent).error,'invalid tensor');
   a('close');await message('STOPPED|'+port,'CLOSED');await message('FILES','SAVED');
   a('studio');ml('page3');
   assert(one('.lm-output').textContent==='queue↵','decoder ready');
   click('[data-state="F"]');assert(one('.lm-output').textContent==='logs↵','decoder inference');
   a('close');a('hideguide');await delay(250);
 }else{
   assert(!career.hints&&career.company.day===31&&career.company.hired[1]&&s.jobs[3].gpus===1280,'service settings, staff and job resume');
   a('studio');await wait(()=>one('.ml-note:not([hidden])'));ml('page2');ml('deploy');await wait(()=>one('[data-ml=http-on]'));
   assert(!one('.ml-root .ca-coach'),'mentor hidden');ml('infer');assert(JSON.parse(one('.ml-response').textContent).model_version,'saved model reloaded');
   a('close');a('showguide');a('academy');a('trycase:1');assert(career.lessons[0]===1,'course step persisted');
   a('close');await message('small','resized');await message('fullscreen','resized');await message('unfullscreen','resized');
   await message('restored','captured');
 }
 assert(!err,'no JS errors '+err);emit('DONE');await delay(100);emit('quit');
 }catch(e){emit('FAIL '+e.message+' '+e.stack+' '+err);}
})();
