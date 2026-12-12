// Local manual fixture for Chromium, Firefox and Zen. Never enter credentials.
const { createServer } = require('node:http');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const src = readFileSync(join(__dirname, '..', '学习通刷课助手.user.js'), 'utf8');
const route = src.indexOf('(function main()');
if (route < 0) throw Error('Recheck bootstrap before testing a new revision');
const page = `<!doctype html><meta charset="utf-8"><title>离线面板</title>
<h2>合成数据 · 禁止填入密钥</h2>
<p>拉取后延迟两秒返回。可在等待时切换平台，或保存后重开设置。</p>
<button id="open">切换设置</button>
<pre id="state"></pre>
<script>
const saved = {};
function GM_getValue(k, d) { return saved[k] ?? d; }
function GM_setValue(k, v) { saved[k] = structuredClone(v); }
function GM_xmlhttpRequest(req) {
  const id = new URL(req.url).hostname.split('.')[1];
  setTimeout(() => req.onload({status: 200, responseText: JSON.stringify({
    data: [{id: id + '-one'}, {id: id + '-two'}]
  })}), 2000);
}
${src.slice(0, route)}
  initPanel();
  document.getElementById('open').onclick = showConfigUI;
  showConfigUI();
  setInterval(() => {
    const el = id => document.getElementById(id);
    if (el('cfgAIKey')) el('cfgAIKey').disabled = true;
    el('state').textContent = [
      '平台 ' + el('cfgProvider')?.value,
      '输入 ' + el('cfgAIModel')?.value,
      '候选 ' + Array.from(el('cxModelList')?.options || [], o => o.value).join(', '),
      '浏览器 ' + navigator.userAgent
    ].join('\\n');
  }, 100);
})();
</script>`;
createServer((req, res) => {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Content-Security-Policy', "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'");
  res.end(page);
}).listen(18761, '127.0.0.1', () => console.log('http://127.0.0.1:18761/'));
