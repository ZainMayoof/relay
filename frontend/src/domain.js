export const statuses = ['pending', 'approved', 'checked_out', 'returned', 'rejected', 'cancelled'];
export const conditions = ['good', 'fair', 'damaged'];
export const serviceStatuses = ['active', 'maintenance', 'retired'];
export const roles = ['borrower', 'staff', 'admin'];
export const label = value => String(value ?? '').replaceAll('_', ' ').replace(/^./, c => c.toUpperCase());
export const day = value => value ? String(value).slice(0, 10) : '—';
export const home = role => role === 'borrower' ? '/borrower' : role === 'staff' ? '/staff' : '/admin';
export function validDates(start, end) {
  const valid = value => /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
  return valid(start) && valid(end) && end >= start;
}
export function validItems(items) {
  return items.length > 0 && new Set(items.map(i => i.equipmentTypeId)).size === items.length &&
    items.every(i => /^[a-f\d]{24}$/i.test(i.equipmentTypeId) && Number.isInteger(i.quantity) && i.quantity >= 1 && i.quantity <= 2147483647);
}
export function actionsFor(request, role, today = new Date().toISOString().slice(0, 10)) {
  if (role === 'borrower') return request.status === 'pending' ? ['cancel'] : [];
  if (request.status === 'pending') return ['approve', 'reject'];
  if (request.status === 'approved' && day(request.startDate) <= today && today <= day(request.endDate)) return ['checkout'];
  return request.status === 'checked_out' ? ['return'] : [];
}
