// TC08-03, TC08-04, TC08-08 and TC08-09 read-only checks.
// Run:  mongosh "$MONGODB_URI" --quiet --file scripts/tc08-checks.js
// It only reads. It never writes to relay or relay_restore.
const names = ['users', 'equipmentTypes', 'equipmentUnits', 'borrowRequests', 'reservations', 'auditEvents'];
const live = db.getSiblingDB('relay');
const rest = db.getSiblingDB('relay_restore');
const mark = (ok) => (ok ? 'PASS' : 'FAIL');
const pad = (v, n) => String(v).padEnd(n);
let allOk = true;
const track = (ok) => { if (!ok) allOk = false; return mark(ok); };

console.log('\nTC08-03  Document counts (Table 6.11, continued)');
console.log(pad('Collection', 18) + pad('relay', 8) + pad('relay_restore', 15) + 'Match');
names.forEach((n) => {
  const a = live[n].countDocuments({});
  const b = rest[n].countDocuments({});
  console.log(pad(n, 18) + pad(a, 8) + pad(b, 15) + track(a === b));
});

console.log('\nTC08-04  Index counts');
console.log(pad('Collection', 18) + pad('relay', 8) + pad('relay_restore', 15) + 'Match');
names.forEach((n) => {
  const a = live[n].getIndexes().length;
  const b = rest[n].getIndexes().length;
  console.log(pad(n, 18) + pad(a, 8) + pad(b, 15) + track(a === b));
});

const partial = rest.reservations.getIndexes().find((i) =>
  i.unique === true && i.partialFilterExpression && i.partialFilterExpression.status === 'active');
console.log('\nTC08-04  Unique partial index on reservations (unique: true, filter status: active): ' + track(!!partial));
if (partial) console.log('         index name: ' + partial.name);

console.log('\nTC08-04  Validators in relay_restore');
console.log(pad('Collection', 18) + pad('$jsonSchema', 13) + pad('level', 9) + pad('action', 9) + 'Result');
const infos = rest.getCollectionInfos();
names.forEach((n) => {
  const o = (infos.find((i) => i.name === n) || {}).options || {};
  const has = !!(o.validator && o.validator.$jsonSchema);
  const ok = has && o.validationLevel === 'strict' && o.validationAction === 'error';
  console.log(pad(n, 18) + pad(has, 13) + pad(o.validationLevel, 9) + pad(o.validationAction, 9) + track(ok));
});

console.log('\nTC08-08  Spot check: three documents per collection identical by _id');
names.forEach((n) => {
  let same = 0, total = 0;
  live[n].find().limit(3).forEach((d) => {
    total += 1;
    if (JSON.stringify(d) === JSON.stringify(rest[n].findOne({ _id: d._id }))) same += 1;
  });
  console.log(pad(n, 18) + same + ' of ' + total + ' identical  ' + track(same === total));
});

console.log('\nTC08-09  Live document counts in relay (run again after the restore and compare to your earlier run)');
names.forEach((n) => console.log(pad(n, 18) + live[n].countDocuments({})));

console.log('\nOverall: ' + (allOk ? 'ALL CHECKS PASS' : 'SOME CHECKS FAILED'));