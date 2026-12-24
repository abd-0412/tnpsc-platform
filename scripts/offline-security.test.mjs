import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

function harness() {
  const listeners = {}, puts = [], deletions = [];
  let offline = false;
  const cache = {add: async () => {}, match: async key => key === '/offline.html' ? 'neutral offline page' : undefined, put: async key => puts.push(key)};
  const self = {location: {origin:'https://example.test'}, addEventListener:(name,fn)=>listeners[name]=fn, skipWaiting:async()=>{}, clients:{claim:async()=>{}}};
  vm.runInNewContext(readFileSync('public/sw.js','utf8'), {self,URL,Response,caches:{open:async()=>cache,keys:async()=>['tnpsc-prep-v1.0.2','tnpsc-prep-v1.0.3','unrelated-cache'],delete:async key=>deletions.push(key)},fetch:async()=>{if(offline) throw Error('offline');return {ok:true,redirected:false,type:'basic',clone:()=>({})}}});
  const request=(path,mode='cors')=>{let promise;listeners.fetch({request:{method:'GET',url:new URL(path,self.location.origin).href,mode},respondWith:p=>promise=p});return promise};
  return {listeners,puts,deletions,request,disconnect:()=>offline=true};
}
test('private navigation is never written to cache, offline returns neutral page',async()=>{
  const h=harness();
  await h.request('/learner','navigate');
  await h.request('/admin','navigate');
  assert.equal(h.puts.length,0);
  h.disconnect();
  assert.equal(await h.request('/learner','navigate'),'neutral offline page');
});
test('only public assets are eligible for cache; unrelated origin caches survive upgrade',async()=>{
  const h=harness();
  assert.equal(h.request('https://third.example/icon.png'),undefined);
  assert.equal(h.request('/api/learner/tests'),undefined);
  assert.equal(h.request('/learner?_rsc=abc'),undefined);
  await h.request('/_next/static/chunks/example.js');
  assert.equal(h.puts.length,1);
  let activation;h.listeners.activate({waitUntil:p=>activation=p});await activation;
  assert.deepEqual(h.deletions,['tnpsc-prep-v1.0.2']);
});
