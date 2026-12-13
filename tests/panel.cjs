// Real DOM + production functions, simulated GM and media. No secrets or course requests.
const { createServer } = require('node:http');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const script = readFileSync(join(__dirname,'..','学习通刷课助手.user.js'),'utf8');
const entry = script.indexOf('// 启动入口');
if (entry < 0) throw Error('Check bootstrap');

async function fixture() {
  CONFIG = loadConfig();
  initPanel();
  scheduler = { reset() {}, toggle() {} };
  showConfigUI();
  byId('manage').disabled = true;
  const output = document.querySelector('pre');
  const results = [];
  const expect = (ok, name) => {
    if (!ok) throw Error(name);
    results.push(name);
    output.textContent = results.join('\n');
  };
  const sleep = ms => new Promise(r => setTimeout(r,ms));
  const change = (id,value) => {
    const el = byId(id);
    el.value = value;
    el.dispatchEvent(new Event('change'));
  };
  const run = async () => {
    const click = id => byId(id).click();
    expect(!byId('cfgSubmit').checked && byId('models').tagName === 'SELECT', 'defaults');
    click('cfgFetchModels');
    change('cfgProvider','kimi');
    await sleep(230);
    expect(byId('models').options.length === 1, 'U1');
    click('cfgFetchModels');
    await sleep(230);
    expect(byId('models').options.length === 3 && !byId('models').disabled, 'list');
    change('models','moonshot-two');
    expect(byId('cfgAIModel').value === 'moonshot-two', 'select');
    click('cfgSave');
    showConfigUI();
    expect(byId('cfgProvider').value === 'kimi' && byId('cfgAIUrl').value.includes('moonshot.cn') &&
      byId('cfgAIModel').value === 'moonshot-two', 'U2');
    byId('cfgAIModel').value = 'my-model';
    click('cfgSave');
    showConfigUI();
    expect(byId('cfgAIModel').value === 'my-model', 'manual');
    byId('cfgAIModel').value = '';
    click('cfgSave');
    expect(!!byId('feedback').textContent, 'invalid');
    change('cfgProvider','deepseek');
    click('cfgFetchModels');
    click('cfgClose');
    showConfigUI();
    await sleep(220);
    expect(byId('models').options.length === 1,'closed');
    log('<b>sample</b>');
    expect(!byId('cxLogs').querySelector('b') && !root.querySelector('input[type=password]'), 'privacy');
    const box = document.getElementById('sample');
    const signal = new AbortController().signal;
    const single = '<div class="TiMu"><div class="Zy_TItle">样例</div><input type="hidden" name="answertype" value="0"><ul>' +
      '<li><input name="r" type="radio"><span class="after">甲</span></li><li><input name="r" type="radio"><span class="after">乙</span></li></ul></div>';
    let submitted = 0;
    const mount = html => {
      box.innerHTML = html + '<button>提交</button>';
      box.querySelector('button').onclick = () => submitted++;
    };
    CONFIG = { ...defaults, aiEnabled:true };
    mount(single);
    await answerGroup(box,signal);
    expect(submitted === 0 && box.querySelector('input[type=radio]').checked, 'off');
    CONFIG.autoSubmit = true;
    mount(single);
    await answerGroup(box,signal);
    expect(submitted === 1, 'on');
    await answerGroup(box,signal);
    expect(submitted === 1,'duplicate');
    expect(byId('cxLogs').textContent.includes('当前有填写 1/1 · 本轮填写回读一致 0/1') &&
      byId('cxLogs').textContent.includes('含本轮未核验的填写，未提交'), 'resume-count');
    mount(single + single.replaceAll('name="r"', 'name="r2"'));
    box.querySelectorAll('input[type=radio]')[1].checked = true;
    CONFIG.collect = true;
    await answerGroup(box,signal);
    expect(submitted === 1 && box.querySelectorAll(':checked').length === 2 &&
      box.querySelectorAll('input[type=radio]')[1].checked &&
      byId('cxLogs').textContent.includes('当前有填写 2/2 · 本轮填写回读一致 1/2') &&
      GM_getValue('cxQuestions',[]).length===1, 'resume-partial');
    CONFIG.collect = false;
    mount(single + '<div class="TiMu"></div>');
    await answerGroup(box,signal);
    expect(submitted === 1, 'T5-partial');
    mount('<div class="TiMu"><div class="Zy_TItle">判断</div><input name="answertype" value="3"></div><div class="TiMu"></div>');
    await answerGroup(box,signal);
    expect(submitted === 1 && byId('cxLogs').textContent.includes('0/2'), 'T5-empty');
    mount(single.replace('甲',''));
    await answerGroup(box,signal);
    expect(submitted === 1 && !box.querySelector(':checked'), 'T4');
    mount(single.replace('Zy_TItle','Zy_TItle font-cxsecret'));
    await answerGroup(box,signal);
    expect(submitted === 1 && box.querySelector('.font-cxsecret'), 'font');
    mount(single);
    box.querySelector('input[type=radio]').onclick = e => e.preventDefault();
    await answerGroup(box,signal);
    expect(submitted === 1, 'readback');
    mount(single);
    const p = answerGroup(box,signal);
    box.querySelector('.Zy_TItle').textContent = '不同';
    await p;
    expect(submitted === 1 && !box.querySelector(':checked'), 'stale');
    mount(single);
    mock.end = 'length';
    await answerGroup(box,signal);
    expect(submitted === 1 && !box.querySelector(':checked'), 'T1');
    mock.end = 'stop';
    cooldown = 0;
    const text = '<div class="questionLi"><div class="mark_name">样例</div><input type="hidden" name="answertype" value="2"><textarea></textarea><textarea></textarea></div>';
    mount(text);
    mock.answer = '甲|乙';
    const outside = document.createElement('textarea');
    document.body.append(outside);
    window.UE = { instants:{ other:{body:outside,setContent(){outside.value = 'wrong';}} } };
    await answerGroup(box,signal);
    expect(submitted === 2 && !outside.value && box.querySelectorAll('textarea')[1].value === '乙','T6');
    mount(text);
    box.querySelector('textarea').oninput = e => { e.target.value = '原有长文本'; };
    await answerGroup(box,signal);
    expect(submitted === 2,'oldtext');
    mount(single.replaceAll('radio','checkbox').replace('value="0"','value="1"'));
    mock.answer = 'A,B';
    await answerGroup(box,signal);
    expect(submitted === 3 && box.querySelectorAll(':checked').length === 2,'multi');
    mount(single.replace('value="0"','value="3"').replace('甲','正确').replace('乙','错误'));
    mock.answer = '错误';
    await answerGroup(box,signal);
    expect(submitted === 4 && box.querySelectorAll('input[type=radio]')[1].checked,'judge');
    mock.answer = 'A';
    CONFIG.autoSubmit = false;
    mount(single);
    await answerGroup(box,signal,true);
    expect(submitted === 4 && box.querySelector(':checked'),'popup-off');
    CONFIG.autoSubmit = true;
    mount(single);
    await answerGroup(box,signal,true);
    expect(submitted === 5,'popup-on');
    mount(single);
    const controller = new AbortController();
    const task = answerGroup(box,controller.signal);
    controller.abort();
    await task.catch(e=>expect(reason(e)==='已取消','cancel'));
    expect(submitted === 5 && !box.querySelector(':checked'),'cancelled');
    mount(single);
    box.querySelector('input[type=radio]').onchange = () => {
      box.insertAdjacentHTML('beforeend','<div class="TiMu"></div>');
    };
    await answerGroup(box,signal);
    expect(submitted === 5, 'added-question');
    mount(single);
    box.querySelector('button').remove();
    const other = document.createElement('button');
    other.textContent = '提交';
    other.onclick = () => submitted++;
    document.body.append(other);
    await answerGroup(box,signal,true).catch(e=>expect(reason(e)==='未找到明确提交入口','scoped'));
    expect(submitted === 5,'no-global-submit');
    other.remove();
    const events = new Map();
    let done = false;
    const player = { on:(k,f)=>events.set(k,f), off:k=>events.delete(k), paused:()=>false,
      play(){ setTimeout(()=>events.get('ended')(),10);setTimeout(()=>{done=true;},45); }, currentTime:()=>1 };
    await monitor(player,signal,{ valid:()=>true, confirmed:()=>!events.has('ended') || done, interval:5 });
    expect(!events.size, 'media');
    box.replaceChildren();
    closeSettings();
    CONFIG = { ...defaults };
    showConfigUI();
    byId('manage').disabled = true;
  };
  try { await run(); output.textContent += '\nPASS'; }
  catch (e) { output.textContent += '\nFAIL ' + e.message; }
  await fetch('/result',{method:'POST',body:output.textContent});
}

const page = `<!doctype html><meta charset="utf-8"><title>Phase 2</title>
<style>body{font:16px sans-serif;margin:24px;}#sample{max-width:45vw}</style>
<h2>本地合成页面 · 禁止输入凭据</h2><pre>running</pre><div id="sample"></div>
<script>
window.prompt = () => null;
const mock = { end:'stop',answer:'A' }, saved = {}, GM_info = {script:{version:'fixture'}};
function GM_getValue(k,d) { return k.startsWith('cxSecret:') ? String(true) : saved[k] ?? d; }
function GM_setValue(k,v) { saved[k] = structuredClone(v); }
function GM_xmlhttpRequest(req) {
  const id = new URL(req.url).hostname.split('.')[1];
  const data = req.method === 'GET' ? {data:[{id:id+'-two'},{id:id+'-one'}]} :
    {choices:[{finish_reason:mock.end,message:{role:'assistant',content:mock.answer}}]};
  setTimeout(()=>req.onload({status:200,responseText:JSON.stringify(data)}),req.method==='GET'?150:15);
}
` + script.slice(0,entry) + '(' + fixture.toString() + ')();})();</script>';
const server = createServer((req,res) => {
  if (req.url === '/result' && req.method === 'POST') {
    let text = '';
    req.on('data', b => { if (text.length < 1000) text += b; });
    req.on('end', () => { console.log(req.headers['user-agent'], text.replace(/\n/g,' ')); res.end(); });
    return;
  }
  res.setHeader('Content-Type','text/html; charset=utf-8');
  res.setHeader('Content-Security-Policy',"default-src 'none'; connect-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'");
  res.end(page);
});
server.listen(18761,'127.0.0.1',()=>console.log('http://127.0.0.1:18761/'));
