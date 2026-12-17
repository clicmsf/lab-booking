import { request } from './session-client.mjs';

const form = document.querySelector('#login-form');
const message = document.querySelector('#message');
const providerResult = new URLSearchParams(location.search).get('provider');
if (providerResult) {
  const messages = new Map([
    ['link-first', 'Sign in with your password first and link your provider account.'],
    ['unavailable', 'Provider sign-in is unavailable. Try again or sign in with your password.'],
    ['unverified', 'Your provider did not confirm a verified email for this account.'],
    ['cancelled', 'Provider sign-in was cancelled.'],
  ]);
  const status = document.querySelector('#provider-message');
  status.textContent = messages.get(providerResult) || 'Provider sign-in expired or could not be verified. Start again.';
  status.hidden = false;
  history.replaceState(null, '', location.pathname);
}
if (form) {
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    message.textContent = 'Signing in...';
    const button = form.querySelector('button');
    button.disabled = true;
    try {
      await request('/api/login', { redirectOnUnauthorized: false, method: 'POST',
        errorFallback: 'Sign-in failed. Try again.',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: document.querySelector('#email').value,
          password: document.querySelector('#password').value }) });
      window.location.assign('/events');
    } catch (error) {
      message.textContent = error instanceof TypeError ? 'Could not reach the server. Try again.' : error.message;
      button.disabled = false;
    }
  });
}
