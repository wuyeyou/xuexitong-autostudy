// Optional browser integration test. Full production bootstrap, local HTML and generated media.
const { createServer } = require('node:http');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { execFileSync } = require('node:child_process');
const source = readFileSync(join(__dirname,'..','学习通刷课助手.user.js'),'utf8');
const clip = execFileSync('ffmpeg',['-v','error','-f','lavfi','-i','testsrc2=size=96x64:rate=12',
  '-t','6','-c:v','libvpx','-threads','1','-f','webm','pipe:1']);
const limit = '今日视频任务点完成数已达上限';
const routes = ['/mycourse/studentstudy','/mycourse/studentstudy?banner','/mooc2/work/dowork',
  '/mooc2/work/dowork?missing','/mooc2/work/dowork?placeholder','/mooc2/work/dowork?ignored',
  '/work/doHomeWorkNew','/mooc-ans/mooc2/work/dowork',
  '/mooc-ans/mycourse/studentstudy?mooc2=1','/mycourse/studentstudy?mooc2=1&disabled',
  '/mooc2-ans/mycourse/studentstudy?legacy'];
function nativeForm() {
  const row = i => `<div class="TiMu singleQuesId"><div class="Zy_TItle clearfix"><span class="fontLabel">样例 ${i}</span></div>
    <input type="hidden" name="answertype${i}" value="${i<7?0:1}"><ul>
    ${['甲','乙','丙','丁'].map(label=>`<li><input type="${i<7?'radio':'checkbox'}" name="group${i}"><span class="after">${label}</span></li>`).join('')}</ul></div>`;
  return `<div>题量： 10</div><form>${Array.from({length:10},(_,i)=>row(i)).join('')}<button type="button">提交</button></form>`;
}
function homework(singles = 7) {
  const row = i => `<div class="questionLi fontLabel singleQuesId"><h3 class="mark_name colorDeep fontLabel workTextWrap">样例 ${i}</h3>
    <input type="hidden" name="answertype${i}" value="${i<singles?0:1}">
    <div class="stem_answer">${['甲','乙','丙','丁'].map((label,n)=>`<div role="${i<singles?'radio':'checkbox'}" class="clearfix answerBg workTextWrap">
      <span class="num_option${i<singles?'':'_dx'}">${'ABCD'[n]}</span><div class="answer_p">${label}</div></div>`).join('')}</div></div>`;
  return `<div>题量: 10</div><form><div class="TiMu">${Array.from({length:10},(_,i)=>row(i)).join('')}</div>
    <button type="button">提交</button></form>`;
}
function fixture() {
  const work = location.pathname.includes('work'), banner = location.search === '?banner';
  const missing = location.search === '?missing', ignored = location.search === '?ignored';
  const native = location.pathname === '/work/doHomeWorkNew';
  const modernWork = location.pathname === '/mooc-ans/mooc2/work/dowork';
  const navigation = !!document.querySelector('#navTest');
  const visited = [];
  if (navigation) for (const el of document.querySelectorAll('#navTest > *')) el.onclick=()=>visited.push(el.id);
  const saved = {}, gm = {script:{version:'fixture'}};
  let panel, calls=0, clicks=0, submits=0;
  const orig = Element.prototype.attachShadow;
  Element.prototype.attachShadow=function(opts) { return panel=orig.call(this,opts); };
  window.GM_info = gm;
  window.GM_getValue=(k,d)=> k.startsWith('cxSecret:') ? String(true) : saved[k] ?? d;
  window.GM_setValue=(k,v)=>{saved[k]=structuredClone(v);};
  window.GM_xmlhttpRequest=req=>{
    calls++;
    const {messages}=JSON.parse(req.data), input=JSON.parse(messages[1].content);
    if (!input.question.startsWith('样例') || input.options.join('|')!=='A. 甲|B. 乙|C. 丙|D. 丁') throw Error();
    const content=messages[0].content.includes('连续')?'BD':'B';
    setTimeout(()=>req.onload({status:200,responseText:JSON.stringify({choices:[
      {finish_reason:'stop',message:{role:'assistant',content}}
    ]})}),10);
  };
  if (work) {
    document.querySelector('button').onclick=()=>submits++;
    for (const n of document.querySelectorAll('li input')) n.onclick=()=>clicks++;
    document.querySelectorAll('.answerBg').forEach(row=>row.onclick=()=>{
      clicks++;
      if (ignored && clicks === 1) return;
      const marker=row.querySelector('span');
      marker.classList.toggle(marker.classList.contains('num_option')?'check_answer':'check_answer_dx');
    });
    if(missing) document.querySelector('.questionLi').remove();
    if(location.search === '?placeholder') document.querySelector('form').insertAdjacentHTML('afterbegin','<div hidden class="questionLi"></div>');
  }
  window.addEventListener('load',async()=>{
    const wait = ms=>new Promise(r=>setTimeout(r,ms));
    const logs=()=>panel.getElementById('cxLogs').textContent;
    let applied = false;
    if (native || modernWork) {
      for (let i=0;i<30 && !logs().includes('只读检查');i++) await wait(100);
      const disabled = logs().includes('可解析且未填写 10/10') && !calls && !submits &&
        !clicks && !logs().includes('未启用答案来源');
      panel.getElementById('cxCfgBtn').click();
      panel.getElementById('cfgAI').click();
      panel.getElementById('cfgSave').click();
      applied = disabled && saved.cxConfigV2?.aiEnabled && !saved.cxConfigV2.autoSubmit;
    }
    for (let n=0;n<120;n++) {
      if (navigation ? /切换下一节|下一节不可用/.test(logs()) : /填写回读一致|页面已确认视频|平台已提示|未请求答案或提交/.test(logs())) break;
      await wait(100);
    }
    const video=work||navigation?null:document.querySelector('iframe').contentDocument.querySelector('iframe').contentDocument.querySelector('video');
    const selected=document.querySelectorAll('.check_answer,.check_answer_dx,input:checked').length;
    const expected = location.search.includes('disabled') ? '' : location.search.includes('legacy') ? 'legacy' : 'prevNextFocusNext';
    const n = modernWork ? 12 : 13;
    const ok=navigation ? visited.join(',')===expected && logs().includes(expected?'切换下一节':'下一节不可用') :
      work ? native || modernWork ? applied && calls===10 && clicks===n && selected===n && logs().includes('填写回读一致 10/10') && !submits :
      missing ? calls===0 && clicks===0 && submits===0 && /页面题量 10，识别到 9/.test(logs()) :
      ignored ? calls===10 && clicks===13 && selected===12 && logs().includes('9/10') && submits===0 :
      calls===10 && clicks===13 && selected===13 && logs().includes('10/10') && submits===0 :
      banner ? !video.currentTime && /今日视频/.test(logs()) :
      video.currentTime>5 && video.ended && video.playbackRate===2 && logs().includes('实际 2x') && logs().includes('页面已确认视频');
    const result=[ok?'PASS':'FAIL',calls,clicks,selected,submits,video?.currentTime,visited.join(','),logs().slice(-260)].join(' ');
    await fetch('/result',{method:'POST',body:location.href.split(location.origin)[1]+' '+result});
    const paths=window.paths, next=paths[paths.indexOf(location.pathname+location.search)+1];
    if(next) location.replace(next);
    else document.title='Done · check terminal';
  });
  window.configure=defaults=>{
    if (native || modernWork) return;
    saved.cxConfigV2={...defaults,aiEnabled:true,autoSubmit:missing || ignored,autoJump:navigation};
  };
}
const server=createServer((req,res)=>{
  res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'unsafe-inline'; form-action 'none'; base-uri 'none'; frame-ancestors 'self'");
  if (req.url==='/result' && req.method==='POST') {
    let text='';
    req.on('data',chunk=>{if(text.length<2000) text+=chunk;});
    req.on('end',()=>{console.log(text.slice(0,1500));res.end();});
    return;
  }
  if (req.url==='/clip.webm') {
    res.setHeader('Content-Type','video/webm');
    return res.end(clip);
  }
  res.setHeader('Content-Type','text/html; charset=utf-8');
  if(req.url==='/finished') return res.end('<div class="ans-job-finished"><i class="ans-job-icon"></i></div>');
  if(req.url==='/cards') return res.end(`<div><i class="ans-job-icon"></i><iframe src="/ananas/modules/video/index.html"></iframe></div>`);
  if(req.url==='/ananas/modules/video/index.html') return res.end(`<div class="video-js">
    <video muted id="video_html5_api" src="/clip.webm"></video>
    <div class="vjs-playback-rate vjs-control"><ul><li class="vjs-menu-item">2x</li></ul></div></div>
    <script>
      const v=document.querySelector('video');
      v.addEventListener('playing',()=>{v.playbackRate=1;},{once:true});
      document.querySelector('.vjs-menu-item').onclick=()=>{v.playbackRate=2;};
      v.onended=()=>frameElement.parentElement.classList.add('ans-job-finished');
      window.videojs=()=>({on:(...a)=>v.addEventListener(...a),off:(...a)=>v.removeEventListener(...a),
        muted:x=>v.muted=x,playbackRate:x=>v.playbackRate=x,play:()=>v.play(),pause:()=>v.pause(),
        currentTime:()=>v.currentTime,paused:()=>v.paused,ended:()=>v.ended});
    </script>`);
  if(!routes.includes(req.url)) {res.writeHead(404);return res.end();}
  const nav = req.url.includes('mooc2=1') || req.url.includes('?legacy');
  const body=nav ? `<section id="navTest"><a class="nextChapter" id="hidden1" hidden>下一节</a>
    <a class="nextChapter" id="hidden2" style="display:none">下一节</a>
    ${req.url.includes('legacy')?'<a class="nextChapter" id="legacy">下一节</a>':
      '<div role="button" id="prevNextFocusNext" aria-disabled="'+req.url.includes('disabled')+'">下一节</div>'}
    ${req.url.includes('disabled') ? '<a class="nextChapter" id="decoy">下一节</a>' : ''}
    </section><iframe id="iframe" src="/finished"></iframe>` :
    req.url==='/work/doHomeWorkNew' ? nativeForm() : req.url.includes('work') ? homework(req.url.startsWith('/mooc-ans/')?8:7) : `<script>const unused="${limit}"</script><div hidden>${limit}</div>
    <div style="display:none">${limit}</div><div style="opacity:0">${limit}</div><iframe id="iframe" src="/cards"></iframe>
    ${req.url.includes('banner')?'<div role="alert">今日视频任务点<b>完成数已达上限</b></div>':''}`;
  res.end(`<!doctype html><meta charset="utf-8"><body>${body}<script>window.paths=${JSON.stringify(routes)};
    (${fixture.toString()})();</script><script>${source.replace('// 启动入口','window.configure(defaults);')}</script>`);
});
server.listen(18762,'127.0.0.1',()=>console.log('http://127.0.0.1:18762'+routes[0]));
