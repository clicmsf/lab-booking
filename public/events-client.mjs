import { createEventEditor } from './event-editor.mjs';
import { request } from './session-client.mjs';

const list=document.querySelector('#events');
const message=document.querySelector('#message');
const errorBox=document.querySelector('#error');
const refresh=document.querySelector('#retry');
const providerResult = new URLSearchParams(location.search).get('provider');
if (providerResult) {
 const messages = new Map([
  ['linked', 'Account linked. You can now use it to sign in.'],
  ['different-email', 'The verified provider email must match your LabSpace email.'],
  ['unverified', 'Your provider did not confirm a verified email for this account.'],
  ['already-linked', 'An account is already linked for this provider.'],
  ['unavailable', 'Provider sign-in is unavailable. Your password sign-in still works.'],
  ['cancelled', 'Account linking was cancelled.'],
 ]);
 const status = document.querySelector('#provider-message');
 status.textContent = messages.get(providerResult) || 'Account linking expired or could not be verified. Start again.';
 status.hidden = false;
 history.replaceState(null, '', location.pathname);
}
// Server snapshots belong to this screen; only the signed-in member's registrations arrive.
const state={events:[],registrations:[],busy:false};
function busy(value) {
 state.busy=value; list.setAttribute('aria-busy',String(value));refresh.disabled=value;
 for(const button of list.querySelectorAll('button')) button.disabled=value || button.dataset.full==='true';
}
function showError(error) {
 errorBox.hidden=false;
 errorBox.textContent=error instanceof TypeError?'Could not reach the server. Check your connection and try again.':error.message;
 refresh.textContent='Try again';
}
function render() {
 list.replaceChildren();
 for(const event of state.events) {
  const article=document.createElement('article');article.className='event';
  const date=document.createElement('p');date.className='date';date.textContent=new Date(event.date).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'});
  const title=document.createElement('h2');title.textContent=event.title;
  const details=document.createElement('p');details.textContent=[event.location,event.club].filter(Boolean).join(' · ');
  const available=document.createElement('p');available.className='places';available.textContent=`${event.free_places} workstations available`;
  const reservation=state.registrations.find(r=>r.event_id===event.id);
  const button=document.createElement('button');button.type='button';
  button.textContent=reservation?'Cancel booking':event.free_places?'Book workstation':'Fully booked';
  button.setAttribute('aria-label',`${button.textContent}: ${event.title}`);
  button.dataset.full=String(!reservation && event.free_places<=0);
  button.disabled=button.dataset.full==='true';
  if(reservation) {const confirmed=document.createElement('p');confirmed.className='confirmed';confirmed.textContent='Your workstation is booked';article.append(confirmed);}
  button.addEventListener('click',async()=>{
   if(state.busy) return;busy(true);errorBox.hidden=true;message.textContent=reservation?'Cancelling booking...':'Booking your workstation...';
   try {
    await request(reservation?`/api/registrations/${reservation.id}`:'/api/registrations',reservation?{method:'DELETE'}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({eventId:event.id})});
    await load(reservation?'Booking cancelled. The workstation is available again.':'Your workstation is booked.');
    list.querySelector(`article[data-event-id="${event.id}"] button`)?.focus();
   } catch(error) {message.textContent='Your request could not be completed. Refresh to see current availability.';showError(error);busy(false);}
  });
  article.dataset.eventId=event.id;
  article.append(date,title,details,available,button);
  if(event.can_manage) editor.addControls(article,event);
  list.append(article);
 }
}
async function load(success='') {
 busy(true);errorBox.hidden=true;message.textContent='Loading lab sessions...';
 try {
  const [events,registrations,me]=await Promise.all([request('/api/events'),request('/api/registrations'),request('/api/me')]);
  state.events=events.events;state.registrations=registrations.registrations;
  document.querySelector('#poster-panel').hidden=me.user.role!=='organizer';
  render();
  message.textContent=success || (state.events.length?`${state.events.length} lab sessions. Choose a session to book a workstation.`:'No lab sessions yet. Check back soon or refresh for availability.');
  refresh.textContent='Refresh sessions';
 } catch(error) {
  state.events=[];state.registrations=[];
  document.querySelector('#poster-panel').hidden=true;
  render();
  message.textContent='Lab sessions could not be refreshed.';showError(error);
 }
 finally {busy(false);}
}
refresh.addEventListener('click',()=>load());
document.querySelector('#logout').addEventListener('click',async()=>{
 try {await request('/api/logout',{method:'POST'});window.location.assign('/login');}
 catch(error){showError(error);}
});
const editor=createEventEditor({request,load});
load();
