export class ApiError extends Error {
  constructor(message, status = 0, code = '') { super(message); this.status = status; this.code = code; }
}
let onUnauthorized = () => {};
export function setUnauthorizedHandler(handler) { onUnauthorized = handler; }
export async function api(path, { method = 'GET', body, signal } = {}) {
  if (!path.startsWith('/') || path.startsWith('//')) throw new Error('API path must be relative');
  let response;
  try {
    response = await fetch('/api' + path, {
      method, credentials: 'same-origin', signal,
      headers: { Accept: 'application/json', ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
      ...(body === undefined ? {} : { body: JSON.stringify(body) })
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new ApiError('Unable to reach Relay. Check your connection and try again.');
  }
  if (response.status === 204) return null;
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 401 && path !== '/auth/login') onUnauthorized();
    throw new ApiError(data?.error?.message || 'Relay could not complete this operation.', response.status, data?.error?.code);
  }
  if (data === null) throw new ApiError('Relay returned an unexpected response.');
  return data;
}
export function query(values = {}) {
  const params = new URLSearchParams(Object.entries(values).filter(([, value]) => value !== '' && value !== undefined && value !== null));
  return params.size ? '?' + params.toString() : '';
}
// The API supplies limit/offset, not totals. Never infer totals from a single page.
export async function allPages(path, filters = {}, signal) {
  const rows = new Map();
  const limit = 100;
  for (let offset = 0; ; offset += limit) {
    const page = await api(path + query({ ...filters, limit, offset }), { signal });
    if (!Array.isArray(page.items) || page.offset !== offset || page.limit !== limit)
      throw new ApiError('Relay returned invalid pagination.');
    for (const item of page.items) rows.set(item._id, item);
    if (page.items.length < limit) return [...rows.values()];
    if (offset >= 1000000) throw new ApiError('Too many records to summarize. Narrow your filters.');
  }
}
export async function equipmentTypes(role, signal) {
  const active = await allPages('/equipment-types', { isActive: true }, signal);
  if (role === 'borrower') return active;
  return [...active, ...await allPages('/equipment-types', { isActive: false }, signal)];
}
