const q = { emailNormalized: 'dlab.admin@gmail.com' };
const a = db.getSiblingDB('relay').users.findOne(q);
const b = db.getSiblingDB('relay_restore').users.findOne(q);
console.log('live:', a && a.updatedAt, 'active:', a && a.isActive, 'role:', a && a.role);
console.log('restored:', b && b.updatedAt, 'active:', b && b.isActive, 'role:', b && b.role);
console.log('same hash:', !!a && !!b && a.passwordHash === b.passwordHash);