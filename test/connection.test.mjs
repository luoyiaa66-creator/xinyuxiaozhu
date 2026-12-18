import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

test('only a successful model reply opens the local workspace', async t => {
  const server = await createServer({optimizeDeps:{noDiscovery:true,include:[]},server:{middlewareMode:true, hmr:false}, appType:'custom'});
  t.after(() => server.close());
  const {connect,activeConfig,disconnect} = await server.ssrLoadModule('/src/connection.ts');
  const {api} = await server.ssrLoadModule('/src/api/client.ts');
  const store = new Map();
  globalThis.localStorage = {getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
  const key = crypto.randomUUID();
  const base = 'https://model.invalid/v1';
  const model = 'test-chat';
  let status=200, data={}, calls=0;
  t.mock.method(globalThis, 'fetch', async (url, init)=>{
    calls++;
    assert.equal(url,base+'/chat/completions');
    assert.equal(init.redirect,'error');
    assert.equal(init.headers.Authorization,'Bearer '+key);
    const body=JSON.parse(init.body);
    assert.equal(body.model,model);
    assert.ok(!JSON.stringify(body).includes(key));
    return Response.json(data,{status});
  });
  for (const bad of ['http://model.invalid',base+'?key=abc','https://token@model.invalid']) {
    await assert.rejects(connect(bad,model,key));
  }
  assert.equal(calls,0);
  for (status of [401,403,404,429,500,200]) {
    data={error:key};
    await assert.rejects(connect(base,model,key), e=>!e.message.includes(key));
    assert.throws(activeConfig);
  }
  data={choices:[{message:{content:'  '}}]};
  await assert.rejects(connect(base,model,key));
  data.choices[0].message.content='OK';
  await connect(base+'/',model,key);
  assert.equal(activeConfig().llm_model,model);
  const {sessions}=await api.bootstrap();
  assert.ok(sessions.length);
  const session=sessions[0];
  data.choices[0].message.content='测试回复';
  const reply=await api.sendChat({session_id:session.session_id,subject_id:session.subject_id,character_gender:'female',reply_mode:'text_only',message:'你好'});
  assert.equal(reply.display_markdown,'测试回复');
  assert.ok(!JSON.stringify([...store]).includes(key));
  disconnect();
  assert.throws(activeConfig);
});
