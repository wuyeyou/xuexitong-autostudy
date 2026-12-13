const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');
const read = name => readFileSync(join(__dirname,'..',name),'utf8');
const src = read('学习通刷课助手.user.js');
const entry = src.indexOf('// 启动入口');
assert.ok(entry > 0);
function setup(extra = {}) {
  const saved = new Map(), calls = [];
  const ctx = vm.createContext({
    AbortController, URL, TextEncoder, clearTimeout, setTimeout, clearInterval, setInterval,
    GM_getValue:(k,d)=>saved.get(k) ?? d,
    GM_setValue:(k,v)=>saved.set(k,structuredClone(v)),
    GM_xmlhttpRequest:req=>{ calls.push(req); return { abort:()=>req.onabort() }; },
    ...extra
  });
  vm.runInContext(src.slice(0,entry) + `
    CONFIG = loadConfig();
    Object.assign(globalThis, { defaults, providers, migrate, loadConfig, validate, identity, secret,
      storeChecked, reportData, record, modelList, latest, payload, response, parseAnswer, request, getAnswers,
      canSubmit, hasInput, fill, matches, watch, monitor, today, limitReached, endpoint,
      videoLimitShown, questionRows, declaredTotal, playbackSpeed, replaySpeed, sourceSummary,
      setConfig: c=>{CONFIG=c;cooldown=0;}, setCooldown:t=>cooldown=t
    });
  })();`, ctx);
  return {ctx,calls,saved};
}
const single = { type:'single', title:'样例', options:['甲','乙'] };
const chat = (content='B', finish_reason='stop') => ({choices:[{finish_reason,message:{role:'assistant',content}}]});
const signal = () => new AbortController().signal;
const reply = (req,obj,status=200) => req.onload({status,responseText:JSON.stringify(obj)});
const flush = () => new Promise(r => setImmediate(r));

test('A1/T1 正常正文、用量与异常终止', () => {
  const {ctx} = setup(), diag = {};
  const ok = chat();
  ok.usage = {prompt_tokens:12,completion_tokens:8,completion_tokens_details:{reasoning_tokens:5}};
  assert.equal(ctx.response(ok,diag),'B');
  assert.equal(diag.tokens,'12/8/5');
  for (const reason of ['length','aborted','content_filter','tool_calls','insufficient_system_resource',null,'other']) {
    assert.throws(()=>ctx.response(chat('A',reason)));
  }
  for (const bad of [{error:{},...ok}, {}, {choices:[]}, chat('  '),chat(null),chat([])]) assert.throws(()=>ctx.response(bad));
  for (const patch of [{content:'',reasoning_content:'暂定 B'},{refusal:'refused'},{tool_calls:[{}]},{role:'user'}]) {
    const obj=chat();
    Object.assign(obj.choices[0].message,patch);
    assert.throws(()=>ctx.response(obj));
  }
});
test('A2/A6 请求按模型和长度区分',()=>{
  const {ctx} = setup();
  const c = {...ctx.defaults, mode:'low'};
  const body = ctx.payload(c,single);
  assert.equal(body.thinking.type,'enabled');
  assert.equal(body.reasoning_effort,'low');
  assert.ok(!('temperature' in body));
  assert.ok(ctx.payload(c,{type:'text'}).max_tokens > body.max_tokens);
  assert.equal(ctx.payload({...c,mode:'off'},single).thinking.type,'disabled');
  for (const [id,p] of Object.entries(ctx.providers)) {
    if (id==='custom') continue;
    const next = ctx.validate({...c,aiProvider:id,aiModel:p.model,aiUrl:p.url,budget:125});
    assert.ok(src.includes('@connect      '+new URL(next.aiUrl).hostname+'\n'));
    const request = ctx.payload(next,single);
    assert.equal(request.max_completion_tokens ?? request.max_tokens,125);
    if (id!=='deepseek') assert.ok(!request.thinking && !request.reasoning_effort);
    if (id==='openai') assert.equal(request.max_tokens,undefined);
  }
  assert.throws(()=>ctx.validate({...c,aiModel:'deepseek-reasoner'}));
});
test('T2/A3 严格解析，拒绝否定歧义、残缺多选与缺空',()=>{
  const {ctx} = setup();
  const parse = (type,s,count=1)=>Array.from(ctx.parseAnswer({...single,type,count},s));
  assert.deepEqual(parse('multi','A,B'),['A','B']);
  assert.deepEqual(parse('judge','false'),['错误']);
  assert.deepEqual(parse('blank','甲|乙',2),['甲','乙']);
  for (const [t,s,n] of [['single','Answer: B'],['single','H'],['multi','A'],['multi','AA'],
    ['judge','不正确'],['judge','无法判断'],['blank','甲||丙',3],['text','<think>A'],['text','抱歉，无法回答']]) {
    assert.throws(()=>parse(t,s,n));
  }
  assert.throws(()=>ctx.parseAnswer({type:'text',title:'至少 20 字',count:1},'短文'));
});
test('T3/A4 区分状态码、网络、超时、取消及迟到响应',async()=>{
  const {ctx,calls} = setup();
  for (const [status,code] of [[400,'参数'],[401,'鉴权'],[402,'余额'],[403,'拒绝'],[404,'不存在'],[422,'参数'],[429,'限流'],[500,'服务端'],[503,'服务端']]) {
    const p = ctx.request('synthetic');
    reply(calls.at(-1),{},status);
    await assert.rejects(p,new RegExp(code));
  }
  for (const [cb,err] of [['onerror',/网络/],['onabort',/取消/],['ontimeout',/超时/]]) {
    const p = ctx.request('synthetic');
    calls.at(-1)[cb]();
    await assert.rejects(p,err);
  }
  const controller = new AbortController();
  const p=ctx.request('synthetic',{signal:controller.signal});
  controller.abort();
  reply(calls.at(-1),chat());
  await assert.rejects(p,/取消/);
  await assert.rejects(ctx.request('synthetic',{timeout:5}),/超时/);
  const invalid=ctx.request('synthetic');
  calls.at(-1).onload({status:200,responseText:'<html>'});
  await assert.rejects(invalid,/JSON/);
});
test('A4 错误不重复请求，换配置解除冷却',async()=>{
  const {ctx,saved,calls}=setup();
  let c={...ctx.defaults,aiEnabled:true};
  ctx.setConfig(c);
  saved.set(ctx.identity(c),String(true));
  const failed=ctx.getAnswers(single,signal());
  reply(calls[0],{},401);
  await assert.rejects(failed,/鉴权/);
  await assert.rejects(ctx.getAnswers(single,signal()),/冷却/);
  assert.equal(calls.length,1);
  c={...c,aiModel:'deepseek-v4-pro'};
  ctx.setConfig(c);
  const ok=ctx.getAnswers(single,signal());
  reply(calls[1],chat());
  assert.equal((await ok)[0],'B');
});
test('A5 仅通过 HTTPS 回退且不接收错误消息',async()=>{
  const {ctx,calls}=setup();
  ctx.setConfig({...ctx.defaults,useTiku:true});
  const p=ctx.getAnswers(single,signal());
  reply(calls[0],{code:-1,msg:'A'});
  await flush();
  reply(calls[1],{code:1,data:'B'});
  assert.equal((await p)[0],'B');
  assert.ok(calls.every(r=>r.url.startsWith('https:') && !r.headers.Authorization));
});
test('C1/C3 列表竞争，切换、关闭、筛选去重',async()=>{
  const {ctx}=setup(), gate=ctx.latest(), shown=[];
  const first=Promise.withResolvers();
  const p=gate.run(()=>first.promise,v=>shown.push(v),assert.fail);
  await gate.run(async()=>2,v=>shown.push(v),assert.fail);
  first.resolve(1);
  await p;
  const late=gate.run(async()=>3,v=>shown.push(v),assert.fail);
  gate.cancel();
  await late;
  assert.deepEqual(shown,[2]);
  assert.deepEqual(Array.from(ctx.modelList({data:[{id:'A'},{id:'A'},{id:4},{id:'<tag>'},{id:'B',capabilities:{chat_completions:false}}]})),['A']);
  assert.throws(()=>ctx.modelList({data:{}}));
});
test('C4/T7 白名单迁移、保存失败、未知 schema',()=>{
  const {ctx}=setup();
  const old={speed:1,dailyLimitMinutes:45,aiEnabled:true,autoSubmit:true,aiKey:true,
    aiUrl:ctx.providers.kimi.url,aiModel:'custom-model',reportUrl:'invalid'};
  const c=ctx.migrate(old);
  assert.equal(c.speed,1);
  assert.equal(c.dailyLimitMinutes,45);
  assert.equal(c.aiProvider,'kimi');
  assert.equal(c.aiKey,undefined);
  assert.ok(!c.autoSubmit && !c.aiEnabled && !c.reportUrl);
  assert.deepEqual(ctx.migrate(c),c);
  ctx.GM_setValue=()=>{};
  assert.throws(()=>ctx.storeChecked('pref',c));
  ctx.GM_getValue=()=>({schema:99,aiEnabled:true});
  assert.ok(!ctx.loadConfig().aiEnabled);
});
test('S1-S3 独立凭据、地址限制及隐私边界',async()=>{
  const {ctx,saved,calls}=setup(), c=ctx.defaults;
  saved.set(ctx.identity(c),String(true));
  assert.throws(()=>ctx.secret({...c,aiProvider:'custom'}));
  assert.throws(()=>ctx.identity({...c,aiProvider:'kimi'}));
  for (const url of ['http://example.invalid/chat/completions','https://example.invalid/chat/completions?x',
    'https://user@example.invalid/chat/completions','file:///chat/completions']) assert.throws(()=>ctx.endpoint(url));
  assert.throws(()=>ctx.endpoint('http://127.0.0.1.example.invalid/',true));
  assert.ok(!/localStorage|outerHTML\.slice|innerHTML\s*\+=|@connect\s+\*|location\.reload/.test(src));
  const p=ctx.request('a');
  assert.equal(calls[0].redirect,'error');
  assert.ok(calls[0].anonymous);
  calls[0].onload({status:200,finalUrl:'b'});
  await assert.rejects(p,/重定向/);
});
test('T5/W3 自动提交开关仅放行全部验证通过的非空集合',()=>{
  const {ctx}=setup();
  for (const enabled of [false,true]) for (const blocked of [false,true]) {
    for (const n of [0,1,2]) for (let count=0;count<=n;count++) {
      assert.equal(ctx.canSubmit(enabled,n,count,blocked),enabled && !blocked && n>0 && n===count);
    }
  }
});
test('T6/W2 逐空全量回读，保留旧值',()=>{
  const {ctx}=setup();
  const fields=['',''];
  const q={targets:fields.map((_,i)=>({read:()=>fields[i],write:s=>{if(i===0)fields[i]=s;}}))};
  ctx.fill(q,['甲','乙'],()=>{});
  assert.ok(!ctx.matches(q,['甲','乙']));
  assert.throws(()=>ctx.fill(q,['丙','丁'],()=>{}));
  assert.equal(fields[0],'甲');
});
test('T8 忙时切页只接管最新页，暂停和销毁后无新任务',async()=>{
  let url='A',tick;
  const {ctx}=setup({setInterval:fn=>tick=fn,clearInterval:()=>{tick=null;}});
  const seen=[], doc={};
  const w=ctx.watch(()=>({doc,url}),({url},signal)=>new Promise(resolve=>{
    seen.push(url);
    signal.addEventListener('abort',resolve,{once:true});
  }));
  const a=tick();
  url='B';await tick();await a;
  const b=tick();
  w.toggle();await b;
  url='C';await tick();
  assert.deepEqual(seen,['A','B']);
  w.toggle();await flush();
  assert.deepEqual(seen,['A','B','C']);
  w.destroy();await flush();
  assert.equal(tick,null);
});
test('T9 有界拒播、错误、取消与监听清理',async()=>{
  const {ctx}=setup();
  for (const mode of ['reject','error','abort','ended']) {
    const events=new Map(), controller=new AbortController();
    let plays=0, verified=false;
    const player={ on:(k,f)=>events.set(k,f), off:k=>events.delete(k), paused:()=>true,
      play(){ plays++; if (mode==='reject') return Promise.reject(Error()); },pause(){} };
    const p=ctx.monitor(player,controller.signal,{valid:()=>true,confirmed:()=>verified,interval:2});
    if(mode==='reject') {await assert.rejects(p,/失败/);assert.equal(plays,3);}
    if(mode==='error') {events.get('error')();await assert.rejects(p,/播放器错误/);}
    if(mode==='abort') {controller.abort();await assert.rejects(p,/已取消/);}
    if(mode==='ended') {
      events.get('ended')();events.get('ended')();
      await new Promise(r=>setTimeout(r,8));
      assert.equal(events.size,2);
      verified=true;
      assert.ok(await p);
    }
    assert.equal(events.size,0);
  }
});
test('浏览器拒绝自动播放时不忙重试，手动播放后能正常结束或取消',async()=>{
  for (const cancel of [false,true]) {
    const {ctx}=setup(), events=new Map(), controller=new AbortController();
    let plays=0;
    const player={ paused:true, currentTime:0, addEventListener:(k,f)=>events.set(k,f),
      removeEventListener:k=>events.delete(k), pause(){},
      play(){plays++;return Promise.reject(new DOMException('','NotAllowedError'));} };
    const done=ctx.monitor(player,controller.signal,{audio:true,valid:()=>true,confirmed:()=>false,interval:2});
    await new Promise(r=>setTimeout(r,18));
    assert.equal(plays,1);
    if (cancel) {
      controller.abort();
      await assert.rejects(done,/已取消/);
    } else {
      player.paused=false;
      player.currentTime=1;
      events.get('ended')();
      assert.ok(await done);
    }
    assert.equal(events.size,0);
  }
});
test('V3 日期切换不沿用前一天统计',()=>{
  const {ctx,saved}=setup();
  ctx.setConfig({...ctx.defaults,dailyLimitMinutes:1});
  saved.set('cxDaily',{date:new Date().toDateString(),minutes:5});
  assert.ok(ctx.limitReached());
  saved.set('cxDaily',{date:'yesterday',minutes:5});
  assert.ok(!ctx.limitReached());
});
test('T10 管理器独立更新，无运行时刷新',()=>{
  const v=JSON.parse(read('version.json'));
  assert.equal(v.v,src.match(/@version\s+(\S+)/)[1]);
  assert.ok(!/startAutoUpdater|location\.reload|DaRin1403\/xuexitong-autostudy/.test(src));
  const links=[...src.matchAll(/@(?:update|download)URL\s+(\S+)/g)].map(m=>decodeURI(m[1]));
  assert.deepEqual(links,Array(2).fill('https://raw.githubusercontent.com/wuyeyou/xuexitong-autostudy/stable/学习通刷课助手.user.js'));
});

test('A2 服务端能力约束，过小上下文和不支持的思考强度',()=>{
  const {ctx}=setup();
  const c={...ctx.defaults,mode:'low'};
  const item={id:c.aiModel,max_output_tokens:800,context_window:4096,effort:{supported_levels:['low']}};
  const ids=ctx.modelList({data:[item,{id:'other',output_modalities:['audio']}]},'deepseek');
  assert.equal(ids.length,1);
  assert.equal(ctx.payload(c,single).max_tokens,800);
  assert.throws(()=>ctx.payload({...c,mode:'max'},single),/强度/);
  assert.throws(()=>ctx.payload(c,{...single,title:'大'.repeat(3000)}),/上下文/);
});
test('T9 未获页面确认时到期停止，暂停和监听清理',async()=>{
  let time = 100, paused=0;
  const {ctx}=setup({Date:{now:()=>time},setTimeout:fn=>{time+=13000;queueMicrotask(fn);}});
  const events=new Map();
  const player={on:(k,f)=>events.set(k,f),off:k=>events.delete(k),ended:true,pause:()=>paused++};
  await assert.rejects(ctx.monitor(player,signal(),{valid:()=>true,confirmed:()=>false}),/未确认/);
  assert.equal(paused,1);
  assert.equal(events.size,0);
});
test('R1 预览文件不能通过稳定渠道检查，模拟正式文件可通过',()=>{
  const verify = require('../tools/check-distribution.cjs');
  const v=JSON.parse(read('version.json'));
  verify(src,v);
  assert.throws(()=>verify(src,v,true),/stable/);
  verify(src.replace(v.v,'1.1.0'),{v:'1.1.0',channel:'stable'},true);
  assert.throws(()=>verify(src.replace('/stable/','/main/'),v));
});

test('W5/S3 默认不收集，明确开启后仅保存核验结果；上报字段白名单',()=>{
  const {ctx,saved}=setup();
  ctx.record(single,['B']);
  assert.ok(!saved.has('cxQuestions'));
  ctx.setConfig({...ctx.defaults,collect:true});
  ctx.record(single,['B']);
  assert.equal(saved.get('cxQuestions')[0].state,'verified');
  const payload=ctx.reportData('preview','not a state');
  assert.deepEqual({...payload},{version:'preview',status:'未知'});
});
test('C4 旧地址失效也不丢播放设置；清空凭据后不能再次读取',()=>{
  const {ctx}=setup();
  const c=ctx.migrate({aiUrl:'http://example.invalid', speed:1.5, dailyLimitMinutes:30});
  assert.equal(c.aiProvider,'custom');
  assert.equal(c.aiUrl,'');
  assert.equal(c.speed,1.5);
  assert.equal(c.dailyLimitMinutes,30);
  ctx.storeChecked(ctx.identity(ctx.defaults),'');
  assert.throws(()=>ctx.secret(ctx.defaults));
});
test('A1 被截断时不因开启题库改成成功',async()=>{
  const {ctx,saved,calls}=setup();
  const c={...ctx.defaults,aiEnabled:true,useTiku:true};
  ctx.setConfig(c);
  saved.set(ctx.identity(c),String(true));
  const task=ctx.getAnswers(single,signal());
  reply(calls[0],chat('A','length'));
  await assert.rejects(task,/截断/);
  assert.equal(calls.length,1);
});

test('单题截断或格式错误不冷却后续题，限流仍阻止请求',async()=>{
  const {ctx,saved,calls}=setup();
  const c={...ctx.defaults,aiEnabled:true};
  ctx.setConfig(c);
  saved.set(ctx.identity(c),String(true));
  for (const invalid of [chat('A','length'),chat('解释文本')]) {
    const i=calls.length;
    const bad=ctx.getAnswers(single,signal());
    reply(calls[i],invalid);
    await assert.rejects(bad);
    const next=ctx.getAnswers(single,signal());
    if (calls[i+1]) reply(calls[i+1],chat());
    assert.deepEqual([...await next],['B']);
  }
  const limited=ctx.getAnswers(single,signal());
  reply(calls[4],{},429);
  await assert.rejects(limited,/限流/);
  await assert.rejects(ctx.getAnswers(single,signal()),/冷却/);
  assert.equal(calls.length,5);
});

test('上限须可见，脚本文本、透明提示均不能单独阻断视频',()=>{
  const {ctx}=setup({NodeFilter:{SHOW_TEXT:4}});
  const text='今日视频任务点完成数已达上限';
  const body={textContent:text,innerText:'', getClientRects:()=>[{}],
    ownerDocument:{defaultView:{getComputedStyle:()=>({visibility:'visible'})}}};
  let shown=false;
  const doc={body,createTreeWalker() {
    const nodes=['今日视频任务点','完成数已达上限'].map(data=>({
      parentElement:{matches:()=>false,checkVisibility:()=>shown},data
    }));
    return {nextNode(){return this.currentNode=nodes.shift();}};
  }};
  assert.equal(ctx.videoLimitShown(doc),false);
  body.innerText=text;
  assert.equal(ctx.videoLimitShown(doc),false);
  shown=true;
  assert.equal(ctx.videoLimitShown(doc),true);
});

test('题量独立于容器数，保留带独立题型的歧义父节点',()=>{
  const {ctx}=setup();
  const leaves=Array.from({length:10},()=>({querySelector:()=>null,getClientRects:()=>[]}));
  let hasType=false;
  const parent={querySelector:()=>leaves[0],querySelectorAll:()=>[{closest:()=>hasType?parent:leaves[0]}],
    getClientRects:()=>[]};
  const doc={nodeType:9,body:{innerText:'题量： 10  满分 100'},querySelectorAll:()=>[parent,...leaves]};
  assert.equal(ctx.declaredTotal(doc),10);
  assert.deepEqual([...ctx.questionRows(doc)],leaves);
  hasType=true;
  assert.equal(ctx.questionRows(doc).length,11);
  doc.body.innerText='满分 100';
  assert.equal(ctx.declaredTotal(doc),null);
});

test('冒烟工具等待延迟输入，空白输入不联网',async()=>{
  const {spawn}=require('node:child_process');
  const {once}=require('node:events');
  const proc=spawn(process.execPath,[join(__dirname,'..','tools','smoke-deepseek.cjs')]);
  const closed=once(proc,'close');
  let output='';
  proc.stdout.on('data',b=>{output+=b;});
  await new Promise(resolve=>setTimeout(resolve,120));
  proc.stdin.end('\n');
  assert.equal((await closed)[0],0);
  assert.equal(output.trim(),'No input');
});

test('已配置密钥不等同于开启 AI。读取明确保存的设置后才启用',()=>{
  const {ctx,saved}=setup();
  saved.set(ctx.identity(ctx.defaults),String(true));
  assert.match(ctx.sourceSummary(ctx.loadConfig()), /AI 已关闭/);
  const enabled={...ctx.defaults,aiEnabled:true};
  for (const value of [enabled, JSON.stringify(enabled)]) {
    saved.set('cxConfigV2',value);
    const next=ctx.loadConfig();
    assert.ok(next.aiEnabled && !next.autoSubmit && !next.useTiku);
    assert.match(ctx.sourceSummary(next),/DeepSeek 已启用/);
  }
});
test('启动重置后按实际倍速核对，不持续改写手动选择',()=>{
  const {ctx}=setup();
  const el={playbackRate:1,closest:()=>null};
  let count=0;
  const p={playbackRate:r=>{el.playbackRate=r; count++;}};
  const speed=ctx.playbackSpeed(el,p,2);
  speed.apply();
  el.playbackRate=1;
  assert.equal(speed.sample(),2);
  el.playbackRate=1.25;
  assert.equal(speed.sample(),1.25);
  assert.equal(count,2);
  const fixed=ctx.playbackSpeed(el,{playbackRate(){count++;}},2);
  fixed.apply();
  for(let n=0;n<10;n++) assert.equal(fixed.sample(),1.25);
  assert.equal(count,4);
});
test('已完成卡片回看只在用户开始播放后调速，手调后保持',()=>{
  const {ctx}=setup(), el={playbackRate:1,paused:true,closest:()=>null};
  const doc={querySelectorAll:()=>[{contentDocument:{getElementById:()=>el}}]};
  ctx.replaySpeed(doc);
  assert.equal(el.playbackRate,1);
  el.paused=false;
  ctx.replaySpeed(doc);
  assert.equal(el.playbackRate,2);
  el.playbackRate=1.5;
  ctx.replaySpeed(doc);
  assert.equal(el.playbackRate,1.5);
});
test('播放过程中完成标志提前出现时，不能立刻切走',async()=>{
  const {ctx}=setup(), events=new Map();
  let flagged=false, done=false;
  const p={ on:(k,f)=>events.set(k,f), off:k=>events.delete(k), paused:()=>false,
    play(){flagged=true;},currentTime:()=>1,pause(){} };
  const run=ctx.monitor(p,signal(),{valid:()=>true,confirmed:()=>flagged,interval:2}).then(()=>{done=true;});
  await flush();
  assert.equal(done,false);
  events.get('ended')();
  await run;
  assert.equal(events.size,0);
});
