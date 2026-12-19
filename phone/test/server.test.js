'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { mkdtempSync, readFileSync, rmSync } = require('node:fs');
const { join } = require('node:path');
const twilio = require('twilio');
const { createServer } = require('../server.js');
const { compose } = require('../../site/policy.js');

const sid = (n=1,prefix='CA') => prefix + String(n).padStart(32,'0');
const config = {
  PUBLIC_ORIGIN:'https://test.invalid', TWILIO_ACCOUNT_SID:sid(1,'AC'), TWILIO_AUTH_TOKEN:'local-test-only',
  TWILIO_NUMBER:'+12125550101', SHOP_NUMBER:'+12125550102', SHOP_NAME:'Test studio',
  BOOKING_URL:'https://shop.invalid/book', HASH_KEY:'x'.repeat(32), DB_PATH:':memory:'
};
const from = '+12125550103';

async function fixture(t, overrides={}) {
  const env = {...config, RINGBACK_ENABLED:'true', ...overrides};
  let now = 1700000000000, server, url;
  async function start() {
    server = createServer(env,()=>now);
    server.listen(0,'127.0.0.1');
    await once(server,'listening');
    url = 'http://127.0.0.1:'+server.address().port;
  }
  async function close() {
    server.close();
    await once(server,'close');
  }
  await start();
  t.after(close);
  async function post(path, fields={}, code=200, signature) {
    const data = {AccountSid:env.TWILIO_ACCOUNT_SID, From:from, To:env.TWILIO_NUMBER,
      ...(path==='/sms' ? {MessageSid:sid(1,'SM')} : {CallSid:sid(1)}),...fields};
    const sig = signature ?? twilio.getExpectedTwilioSignature(env.TWILIO_AUTH_TOKEN,env.PUBLIC_ORIGIN+path,data);
    const res = await fetch(url+path,{method:'POST',body:new URLSearchParams(data),headers:{'X-Twilio-Signature':sig}});
    const xml = await res.text();
    assert.equal(res.status,code,path+' '+xml);
    if(code===200) assert.match(xml,/<Response[\s/>]/);
    if (path!=='/consent') assert.doesNotMatch(xml,/<Sms\b/);
    return xml;
  }
  const voice = n=>post('/voice',{CallSid:sid(n)});
  const result = (n,status='no-answer')=>post('/result',{CallSid:sid(n),DialCallStatus:status});
  const consent = n=>post('/consent',{CallSid:sid(n),Digits:'1'});
  return {post,voice,result,consent,advance:ms=>{now+=ms;},restart:async()=>{await close();await start();}};
}

test('disabled by default, invalid signatures or wrong account/number do not authorize callbacks',async t=>{
  const f=await fixture(t,{RINGBACK_ENABLED:undefined});
  assert.doesNotMatch(await f.voice(1),/<Dial/);
  assert.doesNotMatch(await f.result(1),/<Gather/);
  assert.doesNotMatch(await f.consent(1),/<Sms/);
  await f.post('/voice',{},403,'');
  await f.post('/voice',{},403,'bad');
  await f.post('/voice',{AccountSid:sid(2,'AC')},403);
  await f.post('/voice',{To:from},403);
  await f.post('/voice',{CallSid:'invalid'},400);
});

test('every missed status needs DTMF 1 and only returns the requested booking text once',async t=>{
  const f=await fixture(t);
  for (const [i,status] of ['busy','no-answer','failed'].entries()) {
    const dial=await f.voice(i);
    assert.match(dial,/<Dial .*action="https:\/\/test.invalid\/result"/);
    assert.ok(dial.includes('<Number>'+config.SHOP_NUMBER+'</Number>'));
    const gather=await f.result(i,status);
    assert.match(gather,/<Gather .*action="https:\/\/test.invalid\/consent"/);
    assert.match(gather,/Press 1.*one text.*STOP/);
    const replies=await Promise.all([f.consent(i),f.consent(i)]);
    assert.equal(replies.filter(xml=>xml.includes('<Sms')).length,1);
    const sms=replies.find(x=>x.includes('<Sms'));
    assert.ok(sms.includes('to="'+from+'"'));
    assert.ok(sms.includes(compose({shop:config.SHOP_NAME,booking:config.BOOKING_URL,language:'en'})));
    f.advance(86400000);
    assert.doesNotMatch(await f.voice(i),/<Dial/);
    assert.doesNotMatch(await f.consent(i),/<Sms/);
  }
});

test('answered, canceled, expired, out-of-order and missing consent all fail closed',async t=>{
  const f=await fixture(t);
  for(const [i,status] of ['completed','answered','canceled','unknown'].entries()){
    await f.voice(i);
    assert.doesNotMatch(await f.result(i,status),/<Gather/);
    assert.doesNotMatch(await f.result(i,'busy'),/<Gather/);
    assert.doesNotMatch(await f.consent(i),/<Sms/);
  }
  for(const [i,digits] of [{},{Digits:'2'},{Digits:'11'},{Digits:''}].entries()){
    const n=i+20;
    await f.voice(n);
    await f.result(n);
    assert.doesNotMatch(await f.post('/consent',{CallSid:sid(n),...digits}),/<Sms/);
    assert.doesNotMatch(await f.consent(n),/<Sms/);
  }
  assert.doesNotMatch(await f.result(60),/<Gather/);
  await f.voice(61);
  assert.doesNotMatch(await f.consent(61),/<Sms/);
  await f.voice(62);
  await f.result(62);
  assert.doesNotMatch(await f.post('/consent',{CallSid:sid(62),From:config.SHOP_NUMBER,Digits:'1'}),/<Sms/);
  f.advance(15*60000);
  assert.doesNotMatch(await f.consent(62),/<Sms/);
});

test('24-hour cap covers parallel calls and persists across restart without raw identifiers',async t=>{
  const folder=mkdtempSync(join(__dirname,'tmp-'));
  const DB_PATH=join(folder,'ledger.sqlite');
  try {
    const f=await fixture(t,{DB_PATH});
    for(const n of [1,2]) {await f.voice(n);await f.result(n);}
    assert.match(await f.consent(1),/<Sms/);
    assert.doesNotMatch(await f.consent(2),/<Sms/);
    await f.restart();
    assert.doesNotMatch(await f.voice(1),/<Dial/);
    f.advance(86400000-1);
    await f.voice(3);
    assert.doesNotMatch(await f.result(3),/<Gather/);
    assert.doesNotMatch(await f.consent(3),/<Sms/);
    f.advance(1);
    await f.voice(4);
    await f.result(4);
    assert.match(await f.consent(4),/<Sms/);
    const bytes=readFileSync(DB_PATH);
    for (const text of [from,sid(1),config.BOOKING_URL]) assert.ok(!bytes.includes(text));
  } finally {
    t.after(()=>rmSync(folder,{recursive:true,force:true}));
  }
});

test('STOP cancels pending consent, START only permits future opt-ins, replayed START cannot clear a new STOP',async t=>{
  const f=await fixture(t,{LANGUAGE:'es'});
  await f.voice(1);
  assert.match(await f.result(1),/Marca 1/);
  const keyword=(n,Body)=>f.post('/sms',{MessageSid:sid(n,'SM'),Body});
  await keyword(1,' stop ');
  assert.doesNotMatch(await f.consent(1),/<Sms/);
  await f.voice(2);
  assert.doesNotMatch(await f.result(2),/<Gather/);
  await keyword(2,'START');
  await f.post('/sms',{MessageSid:sid(3,'SM'),OptOutType:'STOP',Body:'cancelar'});
  await keyword(2,'START');
  await f.voice(3);
  assert.doesNotMatch(await f.result(3),/<Gather/);
  await keyword(4,'START');
  await f.voice(4);
  await f.result(4);
  assert.match(await f.consent(4),/enlace que pediste/);
});

test('unsigned or malformed opt-ins cannot send, STOP and START preserve the existing cap', async t=>{
  const f=await fixture(t);
  await f.voice(1);
  await f.result(1,'busy');
  await f.post('/consent',{Digits:'1'},403,'fake');
  assert.match(await f.consent(1),/<Sms/);
  await f.post('/sms',{MessageSid:sid(50,'SM'),Body:'STOP'});
  await f.post('/sms',{MessageSid:sid(51,'SM'),Body:'START'});
  await f.voice(2);
  assert.doesNotMatch(await f.result(2),/<Gather/);
  assert.doesNotMatch(await f.consent(2),/<Sms/);
  await f.post('/voice',{From:'anonymous',CallSid:sid(3)});
  assert.doesNotMatch(await f.post('/result',{From:'anonymous',CallSid:sid(3),DialCallStatus:'busy'}),/<Gather/);
});
