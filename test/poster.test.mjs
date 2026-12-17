import test from 'node:test';
import assert from 'node:assert/strict';
import { suggestPoster, MANUAL_MESSAGE } from '../src/services/poster.mjs';
const user={id:1,role:'organizer'},image={image:'aW1hZ2U=',mimeType:'image/png'};
const valid={title:'Club meetup',date:new Date(Date.now()+86400000).toISOString(),location:'TU Sofia, Library'};
test('AC-7 missing key provides manual entry without calling the model',async()=>{
 let called=false;const result=await suggestPoster(user,image,{key:'',client:()=>{called=true;}});
 assert.equal(result.suggestion,null);assert.equal(result.message,MANUAL_MESSAGE);assert.equal(called,false);
});
test('AC-16 injected fake returns validated suggestions and no extra fields',async()=>{
 const result=await suggestPoster(user,image,{key:'fake',client:async()=>({...valid,userId:999})});
 assert.deepEqual(result.suggestion,valid);
});
test('AC-16 Coding Night poster keeps the title and capacity when its date and venue need review',async()=>{
 const scanned = {
  title:'University Informatics Club: Coding Night',
  date:'2024-10-26T15:00:00.000Z',
  dateText:'October 26, 2024, 6:00 PM – 9:00 PM',
  location:'Campus Lab B102',
  capacity:40,
 };
 const result=await suggestPoster(user,image,{key:'fake',client:async()=>scanned});
 assert.deepEqual(result.suggestion,{title:scanned.title,capacity:40});
 assert.match(result.message,/date has passed/i);
 assert.ok(result.message.includes(scanned.dateText));
 assert.ok(result.message.includes(scanned.location));
});
test('AC-16 suggestions leave invalid and missing fields for the organizer',async()=>{
 const scan = output => suggestPoster(user,image,{key:'fake',client:async()=>output});
 for(const title of ['', '<script>', 'a'.repeat(161)]) {
  assert.deepEqual((await scan({...valid,title})).suggestion,{date:valid.date,location:valid.location});
 }
 for(const date of [42,'2027-99-01T00:00:00.000Z','2027-02-30T00:00:00.000Z','2000-01-01T00:00:00.000Z']) {
  assert.deepEqual((await scan({...valid,date})).suggestion,{title:valid.title,location:valid.location});
 }
 assert.deepEqual((await scan({...valid,location:'Imaginary room'})).suggestion,{title:valid.title,date:valid.date});
 const uncertain = await scan({...valid,date:undefined,dateText:'Saturday at 6 PM',location:' tu sofia, library ',capacity:0});
 assert.deepEqual(uncertain.suggestion,{title:valid.title,location:valid.location});
 assert.match(uncertain.message,/Saturday at 6 PM/);
 assert.deepEqual((await scan({capacity:10000})).suggestion,{capacity:10000});
 assert.deepEqual((await scan({...valid,capacity:10001})).suggestion,valid);
});
test('AC-16 entirely unreadable output, no answer and timeout fall back',async()=>{
 for(const output of [null,{}, {title:'<script>',date:'2027-02-30T00:00:00.000Z',dateText:'<script>',location:'<script>',capacity:4.5}]) {
  assert.equal((await suggestPoster(user,image,{key:'fake',client:async()=>output})).suggestion,null);
 }
 assert.equal((await suggestPoster(user,image,{key:'fake',client:async()=>{throw new Error('429');}})).suggestion,null);
 let signal;const timed=await suggestPoster(user,image,{key:'fake',timeoutMs:5,client:args=>{signal=args.signal;return new Promise(()=>{});}});
 assert.equal(timed.suggestion,null);assert.equal(signal.aborted,true);
 for(const invalid of [{image:'!',mimeType:'image/png'},{image:'',mimeType:'image/png'},{image:7,mimeType:'image/png'},{image:'a'.repeat(2800001),mimeType:'image/png'},{image:'abcd',mimeType:'text/plain'}]) assert.equal((await suggestPoster(user,invalid,{key:'fake'})).suggestion,null);
 await assert.rejects(()=>suggestPoster(null,image),e=>e.status===401);
 await assert.rejects(()=>suggestPoster({role:'member'},image),e=>e.status===403);
});

test('AC-16 provider adapter sends the expected request through fake fetch and handles HTTP failures',async t=>{
 const original=globalThis.fetch;
 t.after(()=>{globalThis.fetch=original;});
 let captured;
 globalThis.fetch=async(url,options)=>{
  captured={url,options};
  return {ok:true,json:async()=>({candidates:[{content:{parts:[{thought:true,text:'Internal model thought'},{text:JSON.stringify(valid)}]}}]})};
 };
 const result=await suggestPoster(user,image,{key:'fake'});
 assert.deepEqual(result.suggestion,valid);
 assert.match(captured.url,/generativelanguage\.googleapis\.com.*gemini-3\.5-flash-lite:generateContent/);
 assert.equal(captured.options.signal.aborted,false);
 const body=JSON.parse(captured.options.body);
 assert.equal(body.contents[0].parts[1].inline_data.data,image.image);
 assert.deepEqual(body.generationConfig.responseJsonSchema.properties.capacity,{type:'integer'});
 globalThis.fetch=async()=>({ok:false,status:503});
 assert.match((await suggestPoster(user,image,{key:'fake'})).message,/could not process the poster/i);
 globalThis.fetch=async()=>({ok:false,status:429});
 assert.match((await suggestPoster(user,image,{key:'fake'})).message,/rate limited/i);
 globalThis.fetch=async()=>({ok:true,json:async()=>({})});
 assert.equal((await suggestPoster(user,image,{key:'fake'})).suggestion,null);
 const oldKey=process.env.GEMINI_API_KEY;
 try {delete process.env.GEMINI_API_KEY;assert.equal((await suggestPoster(user)).suggestion,null);}
 finally {if(oldKey===undefined)delete process.env.GEMINI_API_KEY;else process.env.GEMINI_API_KEY=oldKey;}
});
