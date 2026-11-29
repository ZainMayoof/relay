import { describe, expect, it } from 'vitest';
import { actionsFor, validDates, validItems } from '../src/domain.js';
describe('request rules',()=>{
  it('validates inclusive calendar dates without timezone shifts',()=>{
    expect(validDates('2026-12-20','2026-12-20')).toBe(true);
    expect(validDates('2026-12-21','2026-12-20')).toBe(false);
    expect(validDates('2026-02-30','2026-03-02')).toBe(false);
  });
  it('accepts multiple distinct types and rejects invalid BSON quantities',()=>{
    const item={equipmentTypeId:'a'.repeat(24),quantity:2};
    expect(validItems([item,{equipmentTypeId:'b'.repeat(24),quantity:1}])).toBe(true);
    for(const quantity of [0,-1,1.5,NaN,2147483648])expect(validItems([{...item,quantity}])).toBe(false);
    expect(validItems([item,item])).toBe(false);
  });
  it('limits cancellation and checkout to supported states and UTC dates',()=>{
    expect(actionsFor({status:'approved'},'borrower')).toEqual([]);
    expect(actionsFor({status:'pending'},'borrower')).toEqual(['cancel']);
    expect(actionsFor({status:'pending'},'staff')).toEqual(['approve','reject']);
    const request={status:'approved',startDate:'2026-12-20T00:00:00Z',endDate:'2026-12-22T00:00:00Z'};
    expect(actionsFor(request,'staff','2026-12-19')).toEqual([]);
    expect(actionsFor(request,'staff','2026-12-22')).toEqual(['checkout']);
    expect(actionsFor(request,'staff','2026-12-23')).toEqual([]);
  });
});
