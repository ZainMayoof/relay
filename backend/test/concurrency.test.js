import test from 'node:test';
import assert from 'node:assert/strict';
import { isolatedMongo, fixtureUser, fixtureEquipment } from './helpers/mongo.js';
import { borrowingService } from '../src/borrowing/service.js';
import { requestBody } from '../src/borrowing/validation.js';

// Table 6.8 (TC06): concurrent approvals, cancellations and checkouts on a disposable
// replica set. Every round starts all operations at the same moment, checks the expected
// status codes, then checks the four database invariants over the whole database.

const ROUNDS = 20;
const staffCount = 10;
const now = () => new Date('2026-03-01T12:00:00Z');

const request = (items, startDate, endDate) => requestBody({
  items: items.map(([type, quantity = 1]) => ({ equipmentTypeId: String(type._id), quantity })),
  startDate, endDate
});

const settle = async promises => (await Promise.allSettled(promises)).map(r =>
  r.status === 'fulfilled' ? { code: 200, value: r.value } : { code: r.reason.status ?? 500, message: r.reason.message });
const codes = results => results.map(r => r.code).sort().join('+');

// The four invariants of Table 6.8 (continued). Each returns a list of violations.
async function invariants(db) {
  const reservations = db.collection('reservations'), requests = db.collection('borrowRequests'), audits = db.collection('auditEvents');
  const violations = { sameDay: [], reservationCount: [], auditMatch: [], reviewedBy: [] };

  // 1. No unit has two active reservations covering the same day.
  violations.sameDay = await reservations.aggregate([
    { $match: { status: 'active' } }, { $unwind: '$reservedDays' },
    { $group: { _id: { unit: '$equipmentUnitId', day: '$reservedDays' }, n: { $sum: 1 } } },
    { $match: { n: { $gt: 1 } } }
  ]).toArray();

  // 2. Approved: reservations equal total quantity. Pending, cancelled, rejected: none.
  const rows = await requests.aggregate([
    { $lookup: { from: 'reservations', localField: '_id', foreignField: 'requestId', as: 'res' } },
    { $project: { status: 1, items: 1, reviewedBy: 1, count: { $size: '$res' } } }
  ]).toArray();
  for (const r of rows) {
    const total = r.items.reduce((sum, i) => sum + Number(i.quantity), 0);
    if (r.status === 'approved' && r.count !== total) violations.reservationCount.push({ _id: r._id, status: r.status, count: r.count, total });
    if (['pending', 'cancelled', 'rejected'].includes(r.status) && r.count !== 0) violations.reservationCount.push({ _id: r._id, status: r.status, count: r.count });
  }

  // 3. Every allocated audit event matches a reservation (one each), and a refused
  //    approval wrote no 'approved' audit event.
  const reservationIds = (await reservations.find({}, { projection: { _id: 1 } }).toArray()).map(r => String(r._id));
  const allocated = new Map();
  for (const a of await audits.find({ action: 'allocated' }).toArray()) allocated.set(String(a.entityId), (allocated.get(String(a.entityId)) || 0) + 1);
  for (const id of allocated.keys()) if (!reservationIds.includes(id)) violations.auditMatch.push({ allocatedWithoutReservation: id });
  for (const id of reservationIds) if (allocated.get(id) !== 1) violations.auditMatch.push({ reservationWithoutOneAllocatedEvent: id, events: allocated.get(id) || 0 });
  const approvedEvents = new Map();
  for (const a of await audits.find({ action: 'approved', entityType: 'borrowRequests' }).toArray()) approvedEvents.set(String(a.entityId), (approvedEvents.get(String(a.entityId)) || 0) + 1);
  for (const r of rows) {
    const approved = ['approved', 'checked_out', 'returned'].includes(r.status);
    if ((approvedEvents.get(String(r._id)) || 0) !== (approved ? 1 : 0)) violations.auditMatch.push({ request: r._id, status: r.status, approvedEvents: approvedEvents.get(String(r._id)) || 0 });
  }

  // 4. Every approved request has reviewedBy set.
  for (const r of rows) if (['approved', 'checked_out', 'returned'].includes(r.status) && !r.reviewedBy) violations.reviewedBy.push({ _id: r._id, status: r.status });
  return violations;
}

test('concurrency on a disposable replica set (C1 to C9)', { timeout: 600000 }, async () => {
  const connection = await isolatedMongo();
  const { db } = connection;
  try {
    const borrowers = [], staff = [];
    for (let i = 0; i < staffCount; i++) { borrowers.push(await fixtureUser(db)); staff.push(await fixtureUser(db, 'staff')); }
    const service = actor => borrowingService(connection, actor._id, now);
    const submit = (i, body) => service(borrowers[i]).submit(body);
    const summary = [];
    const record = (id, rounds, outcomes, invariantFailures) => summary.push({ id, rounds, outcomes: [...outcomes.entries()].map(([k, v]) => v + 'x ' + k).join(', '), invariantFailures });

    async function scenario(id, rounds, round) {
      const outcomes = new Map();
      let invariantFailures = 0;
      for (let n = 1; n <= rounds; n++) {
        const outcome = await round(n);
        outcomes.set(outcome, (outcomes.get(outcome) || 0) + 1);
        const v = await invariants(db);
        for (const [name, list] of Object.entries(v)) {
          if (list.length) { invariantFailures += 1; assert.fail(id + ' round ' + n + ': invariant "' + name + '" violated: ' + JSON.stringify(list.slice(0, 3))); }
        }
      }
      record(id, rounds, outcomes, invariantFailures);
    }

    await scenario('C1', ROUNDS, async () => {
      const { type } = await fixtureEquipment(db, 2);
      const a = await submit(0, request([[type]], '2026-03-01', '2026-03-02')), b = await submit(1, request([[type]], '2026-03-01', '2026-03-02'));
      const results = await settle([service(staff[0]).approve(a._id), service(staff[1]).approve(b._id)]);
      assert.equal(codes(results), '200+200', 'C1 results ' + JSON.stringify(results));
      const rows = await db.collection('reservations').find({ requestId: { $in: [a._id, b._id] }, status: 'active' }).toArray();
      assert.equal(rows.length, 2);
      assert.notEqual(String(rows[0].equipmentUnitId), String(rows[1].equipmentUnitId));
      return 'both 200, different units, 2 active reservations';
    });

    await scenario('C2', ROUNDS, async () => {
      const { type } = await fixtureEquipment(db, 1);
      const a = await submit(0, request([[type]], '2026-03-01', '2026-03-02')), b = await submit(1, request([[type]], '2026-03-01', '2026-03-02'));
      const results = await settle([service(staff[0]).approve(a._id), service(staff[1]).approve(b._id)]);
      assert.equal(codes(results), '200+409', 'C2 results ' + JSON.stringify(results));
      assert.equal(results.find(r => r.code === 409).message, 'Insufficient available equipment');
      assert.equal(await db.collection('reservations').countDocuments({ requestId: { $in: [a._id, b._id] } }), 1);
      return 'one 200, one 409 Insufficient available equipment, 1 reservation';
    });

    await scenario('C3', ROUNDS, async () => {
      const { type } = await fixtureEquipment(db, 1);
      const a = await submit(0, request([[type]], '2026-03-01', '2026-03-03')), b = await submit(1, request([[type]], '2026-03-03', '2026-03-05'));
      const results = await settle([service(staff[0]).approve(a._id), service(staff[1]).approve(b._id)]);
      assert.equal(codes(results), '200+409', 'C3 results ' + JSON.stringify(results));
      assert.equal(await db.collection('reservations').countDocuments({ requestId: { $in: [a._id, b._id] } }), 1);
      return 'one 200, one 409';
    });

    await scenario('C4', ROUNDS, async () => {
      const { type } = await fixtureEquipment(db, 1);
      const a = await submit(0, request([[type]], '2026-03-01', '2026-03-02')), b = await submit(1, request([[type]], '2026-03-03', '2026-03-04'));
      const results = await settle([service(staff[0]).approve(a._id), service(staff[1]).approve(b._id)]);
      assert.equal(codes(results), '200+200', 'C4 results ' + JSON.stringify(results));
      assert.equal(await db.collection('reservations').countDocuments({ requestId: { $in: [a._id, b._id] } }), 2);
      return 'both 200, 2 reservations on the same unit';
    });

    await scenario('C5', ROUNDS, async () => {
      const { type } = await fixtureEquipment(db, 2);
      const a = await submit(0, request([[type]], '2026-03-01', '2026-03-02'));
      const results = await settle([service(staff[0]).approve(a._id), service(staff[1]).approve(a._id)]);
      assert.equal(codes(results), '200+409', 'C5 results ' + JSON.stringify(results));
      assert.equal(results.find(r => r.code === 409).message, 'Invalid request state');
      assert.equal(await db.collection('reservations').countDocuments({ requestId: a._id }), 1);
      return 'one 200, one 409 Invalid request state, reservations not doubled';
    });

    await scenario('C6', ROUNDS, async () => {
      const { type } = await fixtureEquipment(db, 1);
      const a = await submit(0, request([[type]], '2026-03-01', '2026-03-02'));
      const results = await settle([service(staff[0]).approve(a._id), service(borrowers[0]).cancel(a._id)]);
      assert.equal(results.filter(r => r.code === 200).length, 1, 'C6 results ' + JSON.stringify(results));
      assert.equal(results.filter(r => r.code === 409).length, 1, 'C6 results ' + JSON.stringify(results));
      const final = await db.collection('borrowRequests').findOne({ _id: a._id });
      const count = await db.collection('reservations').countDocuments({ requestId: a._id });
      if (results[0].code === 200) { assert.equal(final.status, 'approved'); assert.equal(count, 1); return 'approve won: approved with 1 reservation'; }
      assert.equal(final.status, 'cancelled'); assert.equal(count, 0); return 'cancel won: cancelled with 0 reservations';
    });

    await scenario('C7', ROUNDS, async () => {
      const first = await fixtureEquipment(db, 2), second = await fixtureEquipment(db, 2);
      const a = await submit(0, request([[first.type], [second.type]], '2026-03-01', '2026-03-02'));
      const b = await submit(1, request([[second.type], [first.type]], '2026-03-01', '2026-03-02'));
      const results = await settle([service(staff[0]).approve(a._id), service(staff[1]).approve(b._id)]);
      assert.equal(codes(results), '200+200', 'C7 results ' + JSON.stringify(results));
      assert.equal(await db.collection('reservations').countDocuments({ requestId: { $in: [a._id, b._id] } }), 4);
      return 'both 200, no deadlock or timeout, 4 reservations';
    });

    await scenario('C8', 10, async () => {
      const { type } = await fixtureEquipment(db, 3);
      const requests = [];
      for (let i = 0; i < 10; i++) requests.push(await submit(i, request([[type]], '2026-03-01', '2026-03-02')));
      const results = await settle(requests.map((r, i) => service(staff[i]).approve(r._id)));
      assert.equal(results.filter(r => r.code === 200).length, 3, 'C8 results ' + JSON.stringify(results.map(r => r.code)));
      assert.equal(results.filter(r => r.code === 409).length, 7, 'C8 results ' + JSON.stringify(results.map(r => r.code)));
      assert.equal(await db.collection('reservations').countDocuments({ requestId: { $in: requests.map(r => r._id) } }), 3);
      return '3 x 200 and 7 x 409, 3 reservations';
    });

    await scenario('C9', ROUNDS, async () => {
      const { type, units } = await fixtureEquipment(db, 1);
      const a = await submit(0, request([[type]], '2026-03-01', '2026-03-02'));
      await service(staff[0]).approve(a._id);
      const results = await settle([service(staff[1]).checkout(a._id), service(staff[2]).checkout(a._id)]);
      assert.equal(codes(results), '200+409', 'C9 results ' + JSON.stringify(results));
      const unit = await db.collection('equipmentUnits').findOne({ _id: units[0]._id });
      assert.equal(String(unit.activeCheckoutRequestId), String(a._id));
      assert.equal(await db.collection('auditEvents').countDocuments({ action: 'checked_out', entityId: units[0]._id }), 1);
      return 'one 200, one 409, checkout reference set once';
    });

  } finally { await connection.close(); }
});
