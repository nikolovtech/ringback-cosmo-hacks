const {test}=require('node:test')
const assert=require('node:assert/strict')
const {decide,compose}=require('../site/policy.js')
const call={status:'no-answer', consent:true, optedOut:false, duplicate:false, lastSentAt:null,now:90_000_000}
test('missed call requires explicit consent and a terminal missed status',()=>{
 for (const status of ['no-answer','busy','failed']) {
  assert.equal(decide({...call,status}),'ready')
  for(const consent of [false,undefined,0,'1'])assert.equal(decide({...call,status,consent}),'consent')
 }
 for(const status of ['completed','in-progress','canceled',undefined])assert.equal(decide({...call,status}),'answered')
})
test('suppression takes priority over prompting or sending',()=>{
 for (const consent of [true,false]){
  assert.equal(decide({...call,consent,duplicate:true}),'duplicate')
  assert.equal(decide({...call,consent,optedOut:true}),'blocked')
  assert.equal(decide({...call,consent,lastSentAt:call.now-86_399_999}),'cooldown')
 }
 assert.equal(decide({...call,lastSentAt:call.now-86_400_000}),'ready')
 assert.equal(decide({...call,lastSentAt:NaN}),'cooldown')
})
test('both language variants include the shop, booking link and opt-out',()=>{
 for(const language of ['en','es']){
  const message=compose({shop:'Maple',booking:'https://book.example/bike',language})
  for(const term of ['Maple','https://book.example/bike','STOP'])assert(message.includes(term))
 }
})
