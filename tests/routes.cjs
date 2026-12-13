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
  '/mooc2-ans/mycourse/studentstudy?legacy','/mooc2/work/dowork?length','/mooc2/work/dowork?lateLength',
  '/mycourse/studentstudy?preconfirmed','/mycourse/studentstudy?article',
  '/mycourse/studentstudy?documents','/mycourse/studentstudy?audio'];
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
  const extra = document.querySelector('#extra')?.dataset.kind;
  const truncated = location.search === '?length' || location.search === '?lateLength';
  const failedAt = location.search === '?lateLength' ? 9 : 2;
  let reports = 0;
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
    if (extra === 'article') {
      const data = JSON.parse(req.data);
      if (req.url === 'http://127.0.0.1:8790/report' && !req.headers.Authorization &&
          Object.keys(data).sort().join() === 'status,version' && data.version === 'fixture') reports++;
      else calls++;
      return req.onload({status:204});
    }
    calls++;
    const {messages}=JSON.parse(req.data), input=JSON.parse(messages[1].content);
    if (!input.question.startsWith('样例') || input.options.join('|')!=='A. 甲|B. 乙|C. 丙|D. 丁') throw Error();
    const content=messages[0].content.includes('连续')?'BD':'B';
    setTimeout(()=>req.onload({status:200,responseText:JSON.stringify({choices:[
      {finish_reason:truncated && calls===failedAt?'length':'stop',message:{role:'assistant',content}}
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
    for (let n=0;n<(extra ? 270 : 120);n++) {
      if (navigation ? /切换下一节|下一节不可用/.test(logs()) :
        /填写回读一致|页面已确认视频|平台已提示|未请求答案或提交|图文正文|本次未启动播放|图片浏览结束|音频结束|浏览器未允许自动播放/.test(logs())) break;
      await wait(100);
    }
    const media=document.querySelector('#iframe')?.contentDocument.querySelector('iframe')?.contentDocument.querySelector('video,audio');
    const video=media;
    if (extra==='audio' && logs().includes('浏览器未允许自动播放')) {
      document.title='等待手动播放';
      for (let i=0;i<850 && !logs().includes('音频结束');i++) await wait(100);
    }
    const selected=document.querySelectorAll('.check_answer,.check_answer_dx,input:checked').length;
    const expected = location.search.includes('disabled') ? '' : location.search.includes('legacy') ? 'legacy' : 'prevNextFocusNext';
    const n = modernWork ? 12 : 13;
    const ok=extra ? !calls && !logs().includes('切换下一节') && (
      extra==='article' ? reports>0 && logs().includes('图文正文') && !logs().includes('超时') :
      extra==='documents' ? logs().includes('文档浏览结束') && logs().includes('图片浏览结束') && logs().includes('未找到文档完成标记') :
      extra==='audio' ? media.ended && media.muted && logs().includes('音频结束') &&
        (!media.dataset.rejection || (media.dataset.rejection==='NotAllowedError' && media.dataset.plays==='1' && logs().includes('浏览器未允许自动播放'))) :
      !media.currentTime && media.paused && logs().includes('本次未启动播放') && !logs().includes('页面已确认视频')) :
      truncated ? calls===10 && clicks===(failedAt===2?12:11) && selected===clicks && !submits &&
        !document.querySelectorAll('.questionLi')[failedAt-1].querySelector('.check_answer,.check_answer_dx') &&
        logs().includes('当前有填写 9/10') && logs().includes('第 '+failedAt+' 题响应截断') && !logs().includes('冷却') :
      navigation ? visited.join(',')===expected && logs().includes(expected?'切换下一节':'下一节不可用') :
      work ? native || modernWork ? applied && calls===10 && clicks===n && selected===n && logs().includes('填写回读一致 10/10') && !submits :
      missing ? calls===0 && clicks===0 && submits===0 && /页面题量 10，识别到 9/.test(logs()) :
      ignored ? calls===10 && clicks===13 && selected===12 && logs().includes('9/10') && submits===0 :
      calls===10 && clicks===13 && selected===13 && logs().includes('10/10') && submits===0 :
      banner ? !video.currentTime && /今日视频/.test(logs()) :
      video.currentTime>5 && video.ended && video.playbackRate===2 && logs().includes('实际 2x') && logs().includes('页面已确认视频');
    let resumed = true;
    if (truncated && ok) {
      const before = [...document.querySelectorAll('.check_answer,.check_answer_dx')];
      const toggle = panel.getElementById('cxRunBtn');
      toggle.click();
      toggle.click();
      for(let n=0;n<60 && !logs().includes('本轮填写回读一致 1/10');n++) await wait(100);
      resumed = calls===11 && !submits && clicks===13 && before.every(el=>el.matches('.check_answer,.check_answer_dx')) &&
        logs().includes('当前有填写 10/10 · 本轮填写回读一致 1/10') && logs().includes('含本轮未核验');
    }
    const result=[ok && resumed?'PASS':'FAIL',calls,clicks,document.querySelectorAll('.check_answer,.check_answer_dx,input:checked').length,
      submits,video?.currentTime,visited.join(','),logs().slice(-260)].join(' ');
    await fetch('/result',{method:'POST',body:location.href.split(location.origin)[1]+' '+result});
    const paths=window.paths, next=paths[paths.indexOf(location.pathname+location.search)+1];
    if(next) location.replace(next);
    else document.title='Done · check terminal';
  });
  window.configure=defaults=>{
    if (native || modernWork) return;
    saved.cxConfigV2={...defaults,aiEnabled:true,autoSubmit:missing || ignored || truncated,autoJump:navigation || !!extra && extra!=='audio',
      reportUrl:extra==='article'?'http://127.0.0.1:8790/report':''};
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
  if(req.url==='/article') return res.end(`<div id="cardFocus" aria-label="正文"></div>
    <input type="hidden"><div class="wrap"><div class="func-pop"><p>工具</p></div>
    <div id="pageDiv" class="ans-cc"><p>样例内容</p></div></div>`);
  if(req.url==='/preconfirmed') return res.end('<iframe src="/ananas/modules/video/old"></iframe>');
  if(req.url==='/ananas/modules/video/old') return res.end('<video id="video_html5_api" src="/clip.webm" muted></video><script>window.isUnFinishJob=()=>false</script>');
  if(req.url==='/audio') return res.end('<iframe src="/ananas/modules/audio/index.html"></iframe>');
  if(req.url==='/ananas/modules/audio/index.html') return res.end(`<audio id="audio_html5_api" controls src="/sample.wav" muted></audio>
    <script>const a=document.querySelector('audio');
      const play=a.play.bind(a); a.play=()=>{a.dataset.plays=String(Number(a.dataset.plays||0)+1);
        return play().catch(e=>{a.dataset.rejection=e.name;throw e;});};</script>`);
  if(req.url==='/sample.wav') {
    res.setHeader('Content-Type','audio/wav');
    return res.end(execFileSync('ffmpeg',['-v','error','-f','lavfi','-i','anullsrc','-t','1','-f','wav','pipe:1']));
  }
  if(req.url==='/documents') return res.end('<iframe src="/ananas/modules/pdf/test"></iframe><iframe src="/ananas/modules/img/test"></iframe>');
  if(['/ananas/modules/pdf/test','/ananas/modules/img/test'].includes(req.url)) return res.end('<div style="height:1800px">sample</div>');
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
  const extra=/\?(article|preconfirmed|documents|audio)$/.exec(req.url)?.[1];
  const body=extra ? `<button id="prevNextFocusNext">下一节</button><div id="extra" data-kind="${extra}"></div><iframe id="iframe" src="/${extra}"></iframe>` :
    nav ? `<section id="navTest"><a class="nextChapter" id="hidden1" hidden>下一节</a>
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
