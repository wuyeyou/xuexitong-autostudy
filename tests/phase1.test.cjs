// Characterization tests for v1.0.10. Passing confirms observations, not fixes.
// Run only on trusted local code. No page, credentials, network or real timers.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { join } = require('node:path');
const vm = require('node:vm');
const read = name => execFileSync('git', ['show', '12ae23c5ee07e802fa8cc3365ec3b38870d02be1:' + name],
  { cwd: join(__dirname, '..'), encoding: 'utf8' });
const src = read('学习通刷课助手.user.js');
const route = src.indexOf('(function main()');
assert.ok(route > 0, 'Recheck bootstrap before testing a new revision');

function setup(saved = {}, migrated = true) {
  const logs = [], requests = [], timers = new Map();
  const ctx = vm.createContext({
    console: { log: line => logs.push(line) },
    GM_getValue: (k, d) => ({ cxConfig: saved, cxMigV105: migrated })[k] ?? d,
    GM_setValue() {},
    GM_xmlhttpRequest: req => requests.push(req),
    GM_info: { script: { version: '1.0.10' } },
    document: { getElementById: () => null, querySelectorAll: () => [] },
    location: { reload() { ctx.reloaded = true; } },
    setTimeout: fn => { queueMicrotask(fn); return 1; },
    setInterval: (fn, ms) => { timers.set(fn, ms); return fn; },
    clearInterval: fn => timers.delete(fn),
  });
  ctx.window = ctx;
  vm.runInContext(src.slice(0, route) + `
    Object.assign(globalThis, {CONFIG, getAnswers, channelAI, parseAIAnswer,
      extractQuizQuestion, setQuizAnswer, fillTextAnswer, workTask, startWatch,
      videoTask, startAutoUpdater, cxFetch, togglePause,
      busy: flag => { running = flag; },
      watchStub: fn => { initPanel = () => {}; chapterLoop = fn; },
      skipFrameWait: () => { waitIframeLoaded = waitElementLoaded = async () => {}; }
    });
  })();`, ctx);
  const tick = ms => {
    const fn = [...timers.keys()].find(f => timers.get(f) === ms);
    assert.ok(fn, 'timer ' + ms);
    return fn();
  };
  return { ctx, logs, requests, timers, tick };
}

const question = { type: '0', question: '合成样例', options: ['甲', '乙'] };
const reply = (req, body, status = 200) => req.onload({
  status, responseText: typeof body === 'string' ? body : JSON.stringify(body)
});
function chat(content, finish_reason = 'stop', reasoning_content = '') {
  return { choices: [{ finish_reason, message: { content, reasoning_content } }] };
}

test('T1 正常对照、截断、推理尾段、过滤和异常包', async () => {
  for (const [body, expected] of [
    [chat('B'), 'B'], [chat('A', 'length'), 'A'],
    [chat('', 'length', '暂时考虑 B'), 'B'], [chat('A', 'content_filter'), 'A'],
    [chat('A', 'aborted'), 'A'], [{ ...chat('B'), error: {} }, 'B'],
    [{ choices: [] }, ''], ['<html>', ''], [chat('  '), '']
  ]) {
    const { ctx, requests, logs } = setup({ aiEnabled: true, aiKey: true });
    const result = ctx.getAnswers(question);
    const req = requests[0];
    assert.equal(req.timeout, 30000);
    const data = JSON.parse(req.data);
    assert.equal(data.max_tokens, 300);
    assert.equal(data.thinking, undefined);
    reply(req, body);
    assert.equal((await result).join(), expected);
    assert.equal(logs.some(l => l.includes('[AI] 查到答案')), !!expected);
  }
});

test('T2 解析误判和空位丢失', () => {
  const { parseAIAnswer: parse } = setup().ctx;
  for (const [type, input, result] of [
    ['0', 'Answer: B', 'A'], ['3', '不正确', '正确'], ['3', '无法判断', '错误'],
    ['1', 'A,C', 'A'], ['2', '甲||丙', '甲,丙'], ['0', 'H', 'H']
  ]) assert.equal(parse(type, input).join(), result);
});

test('T3 三类失败共用冷却，换模型仍被拦截；列表丢失 HTTP 状态', async () => {
  const { ctx, requests, logs } = setup();
  for (const event of [r => reply(r, {}, 401), r => r.ontimeout(), r => r.onerror()]) {
    const p = ctx.channelAI(question);
    event(requests.at(-1));
    assert.equal((await p).answer.length, 0);
  }
  ctx.CONFIG.aiModel = 'another';
  assert.equal((await ctx.channelAI(question)).form, 'AI(冷却中)');
  assert.equal(requests.length, 3);
  assert.ok(logs.some(l => l.includes('HTTP 401')));
  const list = ctx.cxFetch('https://example.invalid/models');
  reply(requests.at(-1), 'denied', 403);
  assert.equal(await list, 'denied');
});

test('T4 部分选项被压缩，题型缺失时推断单选', () => {
  const { ctx } = setup();
  const el = {
    querySelector: s => s.includes('fontLabel') ? { innerHTML: '样例' } : null,
    querySelectorAll: () => ['甲', '', '丙'].map(innerHTML => ({ innerHTML }))
  };
  const q = ctx.extractQuizQuestion(el);
  assert.equal(q.options.join(), '甲,丙');
  assert.equal(q.type, '0');
});

test('T5 两个合成容器、零控件，仍调用一次模拟提交', async () => {
  const { ctx, logs, requests } = setup({ aiEnabled: true, aiKey: true });
  ctx.skipFrameWait();
  let submitted = 0;
  const judge = {
    querySelector: s => s.includes('fontLabel') ? { innerHTML: '判断样例' } : { value: '3' },
    querySelectorAll: () => []
  };
  const blank = { querySelector: () => null };
  const win = {
    document: { querySelector: () => null, querySelectorAll: () => [judge, blank] },
    btnBlueSubmit: () => submitted++
  };
  const inner = { contentWindow: win };
  ctx.GM_xmlhttpRequest = req => { requests.push(req); reply(req, chat('正确')); };
  await ctx.workTask({ contentWindow: { document: { querySelector: () => inner } } });
  assert.equal(requests.length, 1);
  assert.equal(submitted, 1);
  assert.ok(logs.some(l => l.includes('正确率 100%')));
  const inert = { querySelectorAll: s => s === 'ul li' ? [{ querySelector: () => null, click() {} }] : [] };
  assert.equal(ctx.setQuizAnswer(['A'], question, inert, {}), true);
});

test('T6 编辑器返回无关旧文字也通过，第二空未写入', () => {
  const { ctx } = setup();
  const writes = [];
  const editor = { getContent: () => '完全不同的旧文本', setContent: t => writes.push(t) };
  assert.equal(ctx.fillTextAnswer({}, ['新的合成文本', '第二空'], { UE: { instants: { editor } } }), true);
  assert.deepEqual(writes, ['新的合成文本']);
});

test('T7 无迁移标志时覆盖已有偏好', () => {
  const { ctx } = setup({ speed: 1, dailyLimitMinutes: 45 }, false);
  assert.equal(ctx.CONFIG.speed, 2);
  assert.equal(ctx.CONFIG.dailyLimitMinutes, 0);
});

test('T8 忙时切页后漏扫；暂停期间新 URL 仍调度', async () => {
  const { ctx, tick } = setup();
  const location = { href: 'A' };
  ctx.document.querySelector = () => ({ contentWindow: { location } });
  const seen = [];
  ctx.watchStub(async () => seen.push(location.href));
  ctx.startWatch();
  await tick(3000);
  ctx.busy(true);
  location.href = 'B';
  await tick(3000);
  ctx.busy(false);
  await tick(3000);
  ctx.togglePause();
  location.href = 'C';
  await tick(3000);
  assert.deepEqual(seen, ['A', 'C']);
});

test('T9 播放失效持续轮询，ended 后仍报告任务完成且监听保留', async () => {
  const { ctx, tick, timers, logs } = setup();
  ctx.skipFrameWait();
  const handlers = new Map();
  let plays = 0;
  const player = {
    on: (k, fn) => handlers.set(k, fn), off: k => handlers.delete(k),
    muted() {}, playbackRate() {}, play() { plays++; throw Error('blocked'); },
    paused: () => true, duration: () => 0
  };
  const frame = { contentWindow: { document: ctx.document, videojs: () => player, isUnFinishJob: () => true } };
  const task = ctx.videoTask(frame, ctx);
  await new Promise(resolve => setImmediate(resolve));
  for (let i = 0; i < 60; i++) await tick(2000);
  assert.equal(plays, 61);
  handlers.get('ended')();
  await task;
  assert.equal(timers.size, 0);
  assert.equal(handlers.size, 1);
  assert.ok(logs.some(l => l.includes('✓ 视频任务完成')));
});

test('T10 旧版清单返回前启动任务，仍触发模拟刷新', async () => {
  const { ctx, requests, tick } = setup();
  ctx.startAutoUpdater();
  const p = tick(300000);
  ctx.busy(true);
  reply(requests[0], { v: '1.0.9' });
  await p;
  assert.equal(ctx.reloaded, true);
  assert.throws(() => JSON.parse(read('version.json')), SyntaxError);
});
