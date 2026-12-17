import { request } from './session-client.mjs';

const list = document.querySelector('#reservations');
const message = document.querySelector('#message');
const errorBox = document.querySelector('#error');
const retry = document.querySelector('#retry');
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
let busy = false;

function setBusy(value) {
 busy = value;
 list.setAttribute('aria-busy', String(value));
 retry.disabled = value;
 for (const button of list.querySelectorAll('button')) button.disabled = value;
}

function showError(error) {
 errorBox.textContent = error instanceof TypeError
  ? 'Could not reach the server. Check your connection and try again.'
  : error.message;
 errorBox.hidden = false;
 retry.textContent = 'Try again';
}

function render(registrations) {
 list.replaceChildren();
 for (const registration of registrations) {
  const card = document.createElement('article');
  card.className = 'event';
  const title = document.createElement('h2');
  title.textContent = registration.title;
  const date = document.createElement('p');
  date.className = 'date';
  date.textContent = dateFormat.format(new Date(registration.date));
  const cancel = document.createElement('button');
  cancel.type = 'button';
  cancel.textContent = 'Cancel booking';
  cancel.setAttribute('aria-label', `Cancel booking: ${registration.title}`);
  cancel.addEventListener('click', () => cancelReservation(registration.id, card));
  card.append(title, date, cancel);
  list.append(card);
 }
}

async function load(success = '') {
 setBusy(true);
 errorBox.hidden = true;
 message.textContent = 'Loading bookings...';
 try {
  const { registrations } = await request('/api/registrations');
  render(registrations);
  const status = registrations.length
   ? `You have ${registrations.length} ${registrations.length === 1 ? 'booking' : 'bookings'}.`
   : 'You have no bookings. Browse available lab sessions to book a workstation.';
  message.textContent = success ? `${success} ${status}` : status;
  retry.textContent = 'Refresh bookings';
 } catch (error) {
  message.textContent = success || 'Bookings could not be refreshed.';
  showError(error);
 } finally {
  setBusy(false);
 }
}

async function cancelReservation(id, card) {
 if (busy) return;
 setBusy(true);
 errorBox.hidden = true;
 message.textContent = 'Cancelling booking...';
 try {
  await request(`/api/registrations/${id}`, { method: 'DELETE' });
  card.remove();
  await load('Booking cancelled.');
  retry.focus();
 } catch (error) {
  message.textContent = 'The booking could not be cancelled.';
  showError(error);
  setBusy(false);
 }
}

retry.addEventListener('click', () => load());
document.querySelector('#logout').addEventListener('click', async () => {
 try {
  await request('/api/logout', { method: 'POST' });
  window.location.assign('/login');
 } catch (error) {
  showError(error);
 }
});
load();
