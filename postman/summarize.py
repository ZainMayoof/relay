import json,sys,re
d=json.load(open(sys.argv[1]))
rows=[]
for ex in d['run']['executions']:
    name=ex['item']['name']
    rq=ex['request'];rs=ex.get('response',{})
    url=rq['url']; path='/'+'/'.join(url['path']) if isinstance(url,dict) else str(url)
    path=re.sub(r'[0-9a-f]{24}','{id}',path)
    tests=[a for a in ex.get('assertions',[])]
    ok=all(not a.get('error') for a in tests) if tests else True
    m=re.match(r'(CRUD-\d+\w?)\s*(.*)',name)
    code=m.group(1) if m else '-'
    rows.append((code,name,rq['method'],path,rs.get('code','-'),rs.get('status',''),'PASS' if ok else 'FAIL'))
w=max(len(r[1]) for r in rows)
print(f"{'TEST':8} {'NAME':{w}} {'METHOD':6} {'ENDPOINT':36} {'HTTP':4} RESULT")
for r in rows: print(f"{r[0]:8} {r[1]:{w}} {r[2]:6} {r[3]:36} {r[4]!s:4} {r[6]}")
t=d['run']['stats']['assertions'];print(f"\nAssertions: {t['total']} total, {t['failed']} failed")
