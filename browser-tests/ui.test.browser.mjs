// Browser verification with Playwright, Chrome/Chromium, and axe-core.
// Uses a new temporary browser profile; never connects to the user's live Chrome.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { suggestPoster } from '../src/services/poster.mjs';
import { openDatabase, upsertDemoUser } from '../src/data/db.mjs';
import { createApp } from '../src/routes/http.mjs';

const browserRequire = process.env.BROWSER_TOOLS_PATH
  ? createRequire(resolve(process.env.BROWSER_TOOLS_PATH, 'package.json'))
  : createRequire(import.meta.url);
const { chromium } = browserRequire('playwright');
const { AxeBuilder } = browserRequire('@axe-core/playwright');

test('AC-15 AC-2 AC-4 AC-7 AC-17 AC-20 browser loading, success, empty, offline retry and manual draft',{timeout:75_000},async t=>{
 const db=openDatabase(':memory:');await upsertDemoUser(db,'test-only-password');
 let modelOutput;
 let receivedPoster;
 const suggestion = { title:'Club open house', date:new Date(Date.now()+604800000).toISOString(), location:'Online' };
 const server=createApp(db,{google:null,poster:(user, payload)=>suggestPoster(user,payload,{
  key: modelOutput ? 'fixture-key' : '', client: async ({image}) => {receivedPoster=image;return modelOutput;},
 })});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 let releaseModel;
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH});
 const context=await browser.newContext({viewport:{width:380,height:844}});const page=await context.newPage();
 t.after(async()=>{releaseModel?.();await browser.close();await new Promise(r=>server.close(r));db.close();});
 const base=`http://127.0.0.1:${server.address().port}`;
 const evidence=process.env.UI_EVIDENCE_DIR || '.local/ui-evidence';
 mkdirSync(evidence,{recursive:true});
 const capture=(name)=>page.screenshot({path:resolve(evidence,`${name}.png`),fullPage:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+'/login');
 for (const width of [380, 768, 1280]) {
  await page.setViewportSize({width,height:844});
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
 }
 await page.setViewportSize({width:380,height:844});
 assert.equal(await page.locator('#email').evaluate(input=>input.validity.valueMissing),true);
 await page.keyboard.press('Tab');
 assert.equal(await page.evaluate(()=>document.activeElement.id),'email');
 await page.keyboard.type('student@example.test');
 await page.keyboard.press('Tab');
 assert.equal(await page.evaluate(()=>document.activeElement.id),'password');
 assert.equal(await page.evaluate(()=>getComputedStyle(document.activeElement).outlineStyle),'solid');
 await page.keyboard.type('incorrect-password');
 let releaseLogin;
 const loginGate = new Promise(resolve => { releaseLogin = resolve; });
 await page.route('**/api/login', async route => { await loginGate; await route.continue(); });
 try {
  await page.keyboard.press('Enter');
  await page.getByText('Signing in...',{exact:true}).waitFor();
 } finally { releaseLogin(); }
 await page.getByText('Invalid email or password',{exact:true}).waitFor();
 await page.unrouteAll({behavior:'wait'});
 await page.route('**/api/login', route => route.fulfill({
  status: 502,
  contentType: 'text/html',
  body: '<html><body>Bad Gateway</body></html>',
 }));
 const signInButton = page.getByRole('button', {name:'Sign in', exact:true});
 await signInButton.click();
 await page.waitForFunction(() => !document.querySelector('#login-form button').disabled);
 assert.equal(await page.locator('#message').textContent(), 'Sign-in failed. Try again.');
 await page.unrouteAll({behavior:'wait'});
 await page.locator('#password').fill('');
 await page.locator('#password').focus();
 await page.keyboard.type('test-only-password');
 assert.deepEqual((await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze()).violations.map(({id})=>id),[]);
 await page.keyboard.press('Enter');await page.waitForURL('**/events');
 await page.getByRole('button',{name:'Book workstation: Programming Lab · Open Practice',exact:true}).waitFor();
 assert.equal(await page.locator('.event').count(),3);
 const network=await context.newCDPSession(page);
 const requests=new Map();
 const onRequest=({requestId,request,timestamp})=>{
  if(request.url.startsWith(base)) requests.set(requestId,{path:new URL(request.url).pathname,start:timestamp});
 };
 network.on('Network.requestWillBeSent',onRequest);
 network.on('Network.loadingFinished',({requestId,timestamp})=>{
  if(requests.has(requestId)) requests.get(requestId).end=timestamp;
 });
 await page.addInitScript(()=>{
  window.layoutShifts=[];
  new PerformanceObserver(list=>{
   window.layoutShifts.push(...list.getEntries().filter(entry=>!entry.hadRecentInput).map(entry=>entry.value));
  }).observe({type:'layout-shift',buffered:true});
 });
 await network.send('Network.enable');
 await network.send('Network.setCacheDisabled',{cacheDisabled:true});
 await network.send('Network.emulateNetworkConditions',{offline:false,latency:150,downloadThroughput:200000,uploadThroughput:93750});
 await page.reload({waitUntil:'domcontentloaded'});
 await page.getByRole('button',{name:'Book workstation: Programming Lab · Open Practice',exact:true}).waitFor();
 await page.waitForLoadState('networkidle');
 const entries=[...requests.values()].filter(entry=>entry.end);
 const start=Math.min(...entries.map(entry=>entry.start));
 const finish=Math.max(...entries.map(entry=>entry.end));
 const timeline=entries.map(entry=>({path:entry.path,startMs:Math.round((entry.start-start)*1000),endMs:Math.round((entry.end-start)*1000)}));
 const shifts=await page.evaluate(()=>window.layoutShifts.reduce((sum,value)=>sum+value,0));
 assert.ok(shifts<=0.1);
 assert.ok(timeline.filter(entry=>entry.path.startsWith('/api/')).every(entry=>entry.startMs>=timeline.find(row=>row.path==='/events-client.mjs').endMs));
 writeFileSync(resolve(evidence,'waterfall.json'),JSON.stringify({requests:entries.length,finishMs:Math.round((finish-start)*1000),layoutShifts:shifts,timeline},null,2)+'\n');
 await network.detach();
 for (const width of [380,768,1280]) {
  await page.setViewportSize({width,height:844});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
  assert.ok(await page.locator('button:visible, input:visible').evaluateAll(elements=>elements.every(element=>{
   const {height,width}=element.getBoundingClientRect();return height>=44 && width>=44;
  })));
 }
 await page.setViewportSize({width:380,height:844});
 await capture('events-content');
 await page.route('**/api/registrations',async route=>{
  if(route.request().method()==='POST') await route.fulfill({status:409,contentType:'application/json',body:JSON.stringify({error:'EventFull',message:'This lab session is fully booked'})});
  else await route.continue();
 });
 await page.getByRole('button',{name:'Book workstation: Programming Lab · Open Practice',exact:true}).click();
 await page.getByRole('alert').getByText('This lab session is fully booked',{exact:true}).waitFor();
 assert.equal(db.prepare('SELECT count(*) AS n FROM registrations').get().n,0);
 await page.unrouteAll({behavior:'wait'});
 await page.getByRole('button',{name:'Try again',exact:true}).click();
 await page.waitForFunction(()=>document.querySelector('#events').getAttribute('aria-busy')==='false');
 await page.keyboard.press('Tab');
 assert.match(await page.evaluate(()=>document.activeElement.getAttribute('aria-label')),/^Book workstation: Programming Lab · Open Practice$/);
 await page.keyboard.press('Enter');
 await page.getByText('Your workstation is booked',{exact:true}).waitFor();
 assert.equal(db.prepare('SELECT count(*) AS n FROM registrations').get().n,1);
 await capture('events-success');
 let releaseReservations;
 const reservationsGate = new Promise(resolve => { releaseReservations = resolve; });
 await page.route('**/api/registrations', async route => { await reservationsGate; await route.continue(); });
 try {
  await page.getByRole('link',{name:'My bookings',exact:true}).click();
  await page.getByText('Loading bookings...',{exact:true}).waitFor();
  assert.equal(await page.locator('#reservations').getAttribute('aria-busy'),'true');
  await capture('reservations-loading');
 } finally { releaseReservations(); }
 await page.getByText('You have 1 booking.',{exact:true}).waitFor();
 await page.unrouteAll({behavior:'wait'});
 await page.getByRole('heading',{name:'Programming Lab · Open Practice',exact:true}).waitFor();
 for (const width of [380,768,1280]) {
  await page.setViewportSize({width,height:844});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
  assert.ok(await page.locator('main :is(a,button):visible').evaluateAll(elements=>elements.every(element=>element.getBoundingClientRect().height>=44)));
 }
 await page.setViewportSize({width:380,height:844});
 assert.deepEqual((await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze()).violations.map(({id})=>id),[]);
 await capture('reservations-content');
 await context.setOffline(true);
 await page.getByRole('button',{name:'Refresh bookings',exact:true}).click();
 await page.getByRole('alert').getByText('Could not reach the server. Check your connection and try again.',{exact:true}).waitFor();
 await capture('reservations-error');
 await context.setOffline(false);
 await page.getByRole('button',{name:'Try again',exact:true}).click();
 await page.getByText('You have 1 booking.',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Cancel booking: Programming Lab · Open Practice',exact:true}).click();
 await page.getByText('Booking cancelled. You have no bookings. Browse available lab sessions to book a workstation.',{exact:true}).waitFor();
 await capture('reservations-empty');
 assert.equal(db.prepare('SELECT count(*) AS n FROM registrations').get().n,0);
 await page.getByRole('link',{name:'Available lab sessions',exact:true}).click();
 await page.getByRole('button',{name:'Book workstation: Programming Lab · Open Practice',exact:true}).click();
 await page.getByText('Your workstation is booked',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Cancel booking: Programming Lab · Open Practice',exact:true}).click();
 await page.getByText('Booking cancelled. The workstation is available again.',{exact:true}).waitFor();
 assert.equal(db.prepare('SELECT count(*) AS n FROM registrations').get().n,0);
 let release;const gate=new Promise(r=>release=r);
 await page.route('**/api/events',async route=>{await gate;await route.continue();});
 const loader=await page.evaluate(()=>{
  const start=performance.now();document.querySelector('#retry').click();
  return {elapsed:performance.now()-start,text:document.querySelector('#message').textContent};
 });
 assert.equal(loader.text,'Loading lab sessions...');
 assert.ok(loader.elapsed<100);
 assert.equal(await page.locator('#events').getAttribute('aria-busy'),'true');
 await capture('events-loading');
 release();await page.waitForFunction(()=>document.querySelector('#events').getAttribute('aria-busy')==='false');await page.unrouteAll({behavior:'wait'});
 db.prepare('DELETE FROM events').run();
 await page.getByRole('button',{name:'Refresh sessions',exact:true}).click();
 await page.getByText('No lab sessions yet. Check back soon or refresh for availability.',{exact:true}).waitFor();
 await capture('events-empty');
 assert.equal(await page.locator('.event').count(),0);
 await context.setOffline(true);await page.getByRole('button',{name:'Refresh sessions',exact:true}).click();
 await page.getByText('Could not reach the server. Check your connection and try again.',{exact:true}).waitFor();
 await capture('events-error');
 await context.setOffline(false);await page.getByRole('button',{name:'Try again',exact:true}).click();
 await page.waitForFunction(()=>document.querySelector('#events').getAttribute('aria-busy')==='false');
 db.prepare("UPDATE users SET role='organizer' WHERE id=1").run();
 await page.getByRole('button',{name:'Refresh sessions',exact:true}).click();await page.locator('#poster-panel').waitFor({state:'visible'});
 const posterFile = process.env.POSTER_FIXTURE_PATH;
 await page.locator('#poster-image').setInputFiles(posterFile || {name:'sample.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/S9sAAAAASUVORK5CYII=','base64')});
 const modelGate=new Promise(r=>releaseModel=r);
 await page.route('**/api/poster-suggestions',async route=>{await modelGate;await route.continue();});
 await page.getByRole('button',{name:'Suggest session details',exact:true}).click();
 await page.getByText('Reading timetable...',{exact:true}).waitFor();
 await capture('model-thinking');
 releaseModel();
 await page.waitForResponse(response=>response.url().endsWith('/api/poster-suggestions'));
 await page.unroute('**/api/poster-suggestions');
 await page.getByText('Automatic suggestions unavailable; enter lab session details manually',{exact:true}).waitFor();
 await capture('model-failing');
 await page.locator('#draft-title').fill('Manual event');assert.equal(await page.locator('#draft-title').inputValue(),'Manual event');
 assert.equal(db.prepare('SELECT count(*) AS n FROM events').get().n,0);
 modelOutput = {title:'University Campus Labs: Coding Night',date:'2024-10-26T15:00:00.000Z',
  dateText:'October 26, 2024, 6:00 PM – 9:00 PM',location:'Campus Lab B102',capacity:40};
 await page.locator('#draft-date').fill('2027-01-15T20:30');
 const enteredDate = await page.locator('#draft-date').inputValue();
 await page.locator('#draft-location').fill('Online');
 await page.getByRole('button',{name:'Suggest session details',exact:true}).click();
 await page.locator('#poster-message').filter({hasText:/date has passed.*Campus Lab B102/i}).waitFor();
 assert.equal(await page.locator('#draft-title').inputValue(),modelOutput.title);
 assert.equal(await page.locator('#draft-capacity').inputValue(),'40');
 assert.equal(await page.locator('#draft-date').inputValue(),enteredDate);
 assert.equal(await page.locator('#draft-location').inputValue(),'Online');
 if (posterFile) assert.equal(receivedPoster,readFileSync(posterFile).toString('base64'));
 assert.equal(db.prepare('SELECT count(*) AS n FROM events').get().n,0);
 modelOutput=suggestion;
 await page.getByRole('button',{name:'Suggest session details',exact:true}).click();
 await page.getByText('Gemini suggestion. Review the title, time and location before publishing.',{exact:true}).waitFor();
 await capture('model-suggestion');
 assert.equal(await page.locator('#draft-title').inputValue(),suggestion.title);
 assert.equal(db.prepare('SELECT count(*) AS n FROM events').get().n,0);
 await page.getByLabel('Available workstations').fill('8');
 assert.deepEqual((await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze()).violations.map(({id})=>id),[]);
 await page.getByRole('button',{name:'Publish session',exact:true}).click();
 await page.getByRole('heading',{name:suggestion.title,exact:true}).waitFor();
 assert.equal(db.prepare('SELECT count(*) AS n FROM events').get().n,1);
 await page.getByRole('button',{name:`Edit session: ${suggestion.title}`}).click();
 await page.getByLabel('Session name',{exact:true}).fill('Updated club open house');
 await page.getByRole('button',{name:'Save changes',exact:true}).click();
 await page.getByRole('heading',{name:'Updated club open house',exact:true}).waitFor();
 await page.reload({waitUntil:'domcontentloaded'});
 await page.getByRole('heading',{name:'Updated club open house',exact:true}).waitFor();
 await page.keyboard.press('Tab');
 assert.equal(await page.evaluate(()=>document.activeElement.id),'logout');
 await page.keyboard.press('Enter');
 await page.waitForURL('**/login');
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
 assert.deepEqual(errors,[]);
});
