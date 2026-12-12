// Read-only preflight. Never modifies a branch or publishes anything.
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const assert = require('node:assert/strict');
function checkDistribution(source, manifest, stable = false) {
  assert.ok(source.startsWith('// ==UserScript==\n'));
  const header = source.split('// ==/UserScript==')[0];
  const fields = name => [...header.matchAll(new RegExp('^// @'+name+'\\s+(.+)$','gm'))].map(m=>m[1]);
  const match = (name, value) => assert.deepEqual(fields(name),[value],name);
  const repo = 'wuyeyou/xuexitong-autostudy';
  match('namespace','github.com/'+repo);
  match('name','学习通刷课助手 · W');
  match('author','cx-auto-study contributors');
  match('license','MIT');
  for (const k of ['homepageURL','supportURL']) match(k,'https://github.com/'+repo);
  for (const k of ['updateURL','downloadURL']) match(k,'https://raw.githubusercontent.com/'+repo+'/stable/'+encodeURIComponent('学习通刷课助手.user.js'));
  match('version',manifest.v);
  assert.ok(!source.includes('location.reload') && !fields('connect').includes('*'));
  if (stable) {
    assert.ok(manifest.channel==='stable' && /^\d+\.\d+\.\d+$/.test(manifest.v),'拒绝将预览版本分发到 stable');
  } else {
    assert.ok(manifest.channel==='preview' && /^\d+\.\d+\.\d+-beta\.\d+$/.test(manifest.v),'预览渠道不匹配');
  }
}
module.exports = checkDistribution;
if (require.main === module) {
  const read = file=>readFileSync(join(__dirname,'..',file),'utf8');
  checkDistribution(read('学习通刷课助手.user.js'),JSON.parse(read('version.json')),process.argv.includes('--stable'));
  console.log('分发元数据一致');
}
