export async function request(path, options = {}) {
 const {
  redirectOnUnauthorized = true, timeoutMs = 15_000, signal,
  errorFallback = 'The server could not complete the request.', ...fetchOptions
 } = options;
 const response = await fetch(path, {
  credentials: 'same-origin',
  ...fetchOptions,
  signal: signal ?? AbortSignal.timeout(timeoutMs),
 });
 if (response.status === 401 && redirectOnUnauthorized) {
  window.location.assign('/login');
  throw new Error('Please sign in again.');
 }
 if (response.status === 204) return null;
 const data = await response.json().catch(() => null);
 if (!response.ok) {
  const message = [data?.message, data?.error].find(value => typeof value === 'string' && value.trim());
  throw new Error(message || errorFallback);
 }
 if (!data) throw new Error('The server returned an unexpected response.');
 return data;
}
