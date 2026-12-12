// Opt-in. Read only from a non-interactive pipe. Never print headers, text or exceptions.
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');
const src = readFileSync(join(__dirname,'..','学习通刷课助手.user.js'),'utf8');
const entry = src.indexOf('// 启动入口');
if (entry < 0 || process.stdin.isTTY) throw Error('Use a private pipe and check the bootstrap');
const ctx = vm.createContext({ AbortController, URL, setTimeout, clearTimeout,
  GM_xmlhttpRequest(r) {
    const controller = new AbortController();
    if (!['https://api.deepseek.com/models','https://api.deepseek.com/chat/completions'].includes(r.url)) throw Error();
    fetch(r.url,{method:r.method,headers:r.headers,body:r.data,redirect:'error',signal:controller.signal})
      .then(async res=>r.onload({status:res.status,responseText:await res.text(),finalUrl:res.url}))
      .catch(()=>r.onerror());
    return {abort:()=>controller.abort()};
  }
});
vm.runInContext(src.slice(0,entry) + 'Object.assign(globalThis,{defaults,providers,modelList,payload,response,parseAnswer,request});})();',ctx);
async function smoke() {
  const key=readFileSync(0,'utf8').trim();
  if(!key || !/^[!-~]+$/.test(key)) return;
  const p=ctx.providers.deepseek, diag={};
  try {
    const ids=ctx.modelList(await ctx.request(p.list,{key,diag}));
    console.log('GET',diag.status,'count',ids.length,'flash',ids.includes('deepseek-flash'),'pro',ids.includes('deepseek-v4-pro'));
    if(!ids.includes('deepseek-flash') || ctx.defaults.aiModel!=='deepseek-flash') return;
    const q={title:'2+2=?',type:'single',options:['3','4']};
    for (const [mode,budget] of [['off',64],['low',128]]) {
      const body=ctx.payload({...ctx.defaults,mode,budget},q);
      if(body.model!=='deepseek-flash'||body.max_tokens!==budget||Buffer.byteLength(JSON.stringify(body))>900) return;
      diag.status=0;
      const obj=await ctx.request(p.url,{key,body,diag,timeout:30000});
      const u=obj.usage;
      let valid=false;
      try { valid=ctx.parseAnswer(q,ctx.response(obj,diag)).join()==='B'; }
      catch { /* rejected output is counted below */ }
      console.log('POST',mode,diag.status,diag.end,diag.tokens,'valid',valid);
      if (!Number.isSafeInteger(u?.prompt_tokens)||u.prompt_tokens>1024||!Number.isSafeInteger(u.completion_tokens)||u.completion_tokens>budget||!valid) return;
    }
  } catch {console.log('Stopped, HTTP status',diag.status||0);}
}
smoke().catch(()=>{process.exitCode=1;});
