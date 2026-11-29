import { afterEach, describe, expect, it, vi } from 'vitest';
import { allPages, api, equipmentTypes, setUnauthorizedHandler } from '../src/api.js';
const response=(data,status=200)=>({ok:status>=200 && status<300,status,json:async()=>data});
afterEach(()=>{vi.unstubAllGlobals();setUnauthorizedHandler(()=>{});});
describe('same-origin API contract',()=>{
  it('uses cookies and sends no body or content type for empty lifecycle operations',async()=>{
    const fetch=vi.fn().mockResolvedValue(response({status:'approved'}));vi.stubGlobal('fetch',fetch);
    await api('/requests/abc/approve',{method:'POST'});
    expect(fetch).toHaveBeenCalledWith('/api/requests/abc/approve',expect.objectContaining({method:'POST',credentials:'same-origin'}));
    expect(fetch.mock.calls[0][1]).not.toHaveProperty('body');
    expect(fetch.mock.calls[0][1].headers).not.toHaveProperty('Content-Type');
  });
  it('serializes exact JSON payloads and accepts empty successful responses',async()=>{
    const fetch=vi.fn().mockResolvedValueOnce(response({_id:'id'})).mockResolvedValueOnce(response(null,204));vi.stubGlobal('fetch',fetch);
    const body={items:[{equipmentTypeId:'a'.repeat(24),quantity:2}],startDate:'2026-12-20',endDate:'2026-12-22'};
    await api('/requests',{method:'POST',body});expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual(body);
    expect(await api('/auth/logout',{method:'POST'})).toBeNull();
  });
  it('expires the session on 401 but keeps login credential errors local',async()=>{
    vi.stubGlobal('fetch',vi.fn().mockResolvedValue(response({error:{message:'Sign in',code:'UNAUTHENTICATED'}},401)));
    const expired=vi.fn();setUnauthorizedHandler(expired);
    await expect(api('/auth/login',{method:'POST',body:{}})).rejects.toMatchObject({status:401});expect(expired).not.toHaveBeenCalled();
    await expect(api('/requests/mine')).rejects.toMatchObject({status:401});expect(expired).toHaveBeenCalledOnce();
  });
  it('does not turn network or malformed responses into empty datasets',async()=>{
    vi.stubGlobal('fetch',vi.fn().mockRejectedValue(new TypeError('network')));
    await expect(api('/equipment-types')).rejects.toMatchObject({status:0});
    vi.stubGlobal('fetch',vi.fn().mockResolvedValue(response(null)));
    await expect(api('/equipment-types')).rejects.toThrow('unexpected response');
  });
});
describe('pagination',()=>{
  it('counts records beyond the first page, including an exact page boundary',async()=>{
    const fetch=vi.fn(async url=>{const offset=Number(new URL(url,'https://relay.test').searchParams.get('offset'));return response({items:offset<200?Array.from({length:100},(_,i)=>({_id:String(offset+i)})):[],limit:100,offset});});vi.stubGlobal('fetch',fetch);
    expect(await allPages('/requests')).toHaveLength(200);expect(fetch).toHaveBeenCalledTimes(3);
  });
  it('rejects a failed later page rather than presenting a partial total',async()=>{
    vi.stubGlobal('fetch',vi.fn().mockResolvedValueOnce(response({items:Array.from({length:100},(_,i)=>({_id:String(i)})),limit:100,offset:0})).mockResolvedValueOnce(response({error:{message:'Unavailable'}},503)));
    await expect(allPages('/requests')).rejects.toMatchObject({status:503});
  });
  it('loads inactive types for staff but never requests them as borrower',async()=>{
    const fetch=vi.fn(async url=>response({items:[{_id:url.includes('isActive=false')?'inactive':'active'}],limit:100,offset:0}));vi.stubGlobal('fetch',fetch);
    expect(await equipmentTypes('borrower')).toHaveLength(1);expect(fetch).toHaveBeenCalledTimes(1);
    fetch.mockClear();expect(await equipmentTypes('staff')).toHaveLength(2);expect(fetch.mock.calls[1][0]).toContain('isActive=false');
  });
});
