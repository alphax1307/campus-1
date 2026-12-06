const BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://campus-1-1.onrender.com';
async function request(path, options) {
  let response;
  try { response = await fetch(`${BASE_URL}${path}`, { ...options, headers: { ...(options?.body ? { 'Content-Type': 'application/json' } : {}), ...options?.headers } }); }
  catch { throw new Error('Could not reach CampusPulse right now. Check your connection and try again.'); }
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || `Request failed (${response.status}).`);
  return payload;
}
export const api = {
  events: () => request('/api/events'),
  event: id => request(`/api/events/${encodeURIComponent(id)}`),
  register: (user_id, event_id) => request('/api/registrations', { method: 'POST', body: JSON.stringify({ user_id, event_id }) }),
  myRegistrations: user_id => request(`/api/me/registrations?user_id=${encodeURIComponent(user_id)}`),
  eventRegistrations: id => request(`/api/events/${encodeURIComponent(id)}/registrations`),
};
