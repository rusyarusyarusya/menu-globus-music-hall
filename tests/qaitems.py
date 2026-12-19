"""Read-only catalog QA: python3 qaitems.py 3172 [--widths 320 390 768 1024 1440]"""
from argparse import ArgumentParser
from shutil import which
from collections import Counter
from datetime import datetime, timezone
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parent
parser=ArgumentParser(description=__doc__)
parser.add_argument('port',type=int)
parser.add_argument('--widths', type=int,nargs='+',default=[320,390,768,1024,1440])
args=parser.parse_args()
source=json.loads((ROOT.parent/'src'/'menu.json').read_text())
visits=(ROOT/'qaitems.js').read_text()
url=f'http://127.0.0.1:{args.port}/'
report_path=ROOT/'report.json'
issues=[]

def flatten():
    sections=source['sections']+[{'id':'extras','title':'Дополнительно','groups':[{'id':'extras','g':'Дополнительно','items':source['extras']}]}]
    for section in sections:
        for group in section['groups']:
            entries=group['items']
            if group['id']=='snacks': entries=source['sets']+entries
            for idx,item in enumerate(entries):
                yield dict(section=section['id'],group=group['id'],g=group['g'] or section['title'],index=idx,originalName=item['n'],
                           originalVariants=item.get('v',[dict(w=item.get('w',''),p=item['p'])]),photo=bool(item.get('img')),
                           food=section['id']!='extras' or item.get('img')=='lemon_wedges',alcohol=item['alcohol'],
                           pos=item.get('pos'),checks={})
items=list(flatten())
report={'tested':datetime.now(timezone.utc).isoformat(),'source':str(ROOT.parent/'src'/'menu.json'),'url':url,
        'widths':args.widths,'issues':issues,'items':items}
report['original_count']=len(items)
report['original_variants']=sum(len(e['originalVariants']) for e in items)

def match_source(products):
    report['loaded_count']=len(products)
    report['loaded_variants']=sum(len(e['v']) for e in products)
    if len(items)!=len(products):issues.append("Catalog size differs")
    by_id={item["id"]:item for item in products}
    if len(by_id)!=len(products):issues.append("Duplicate id")
    used=set()
    for order,item in enumerate(items):
        name=item['originalName']
        candidates=[p for p in products if p['id'].startswith(item['group']+'-') and (p['n']==name or p.get('pos')==item.get('pos')) and p['id'] not in used]
        actual=candidates[0] if len(candidates)==1 else products[order] if order<len(products) else None
        if not actual:
            issues.append("Missing "+item['originalName'])
            continue
        used.add(actual['id'])
        item.update({k:actual[k] for k in ['n','id','v','department']})
        item['data_errors']=[]
        if actual['n']!=item['originalName']:item['renamed']=True
        if not actual['id'].startswith(item['group']+'-'):item['data_errors'].append('group_mismatch')
        if actual['n']!=name and actual.get('pos')!=item['pos']:item['data_errors'].append('identity_mismatch')
        if item['v']!=item['originalVariants']:
            if not (item['originalName']=='Пробковый сбор' and item['v']==[{'w':'за ёмкость','p':500}]):item['data_errors'].append('original_variants_changed')
        if products[order]['id']!=item['id']:item['reordered']=True
    if len(used)!=len(products):issues.append("Not all product IDs mapped once")

def summary(width):
    checks=[item['checks'][str(width)] for item in items if str(width) in item['checks']]
    errors=Counter(s for t in checks for s in t['errors'])
    notes=Counter(s for t in checks for s in t['notes'])
    print(width,len(checks),'records',sum(bool(t.get('open')) for t in checks),'dialogs',dict(errors),dict(notes),flush=True)

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=which('chromium'),headless=True)
    for idx,width in enumerate(args.widths):
        height={320:568,390:844,768:1024,1024:768,1440:900}.get(width,844)
        page=browser.new_page(viewport={'width':width,'height':height},is_mobile=width<780,has_touch=width<780,reduced_motion='reduce')
        page.on('pageerror', lambda msg:issues.append(f'{width}: {str(msg)[:180]}'))
        page.on('response',lambda resp:issues.append(f'{width}: {resp.status} {resp.url[:180]}') if resp.status>=400 else None)
        page.goto(url,wait_until="load")
        actual=page.evaluate('''()=>products.map(item=>({id:item.id,n:item.n,v:item.v||[{p:item.p,w:item.w||""}],pos:item.pos,department:item.department}))''')
        if idx==0:match_source(actual)
        if page.evaluate('innerWidth')!=width:issues.append(f'{width}: unexpected viewport')
        for scope in ['kitchen','soft','bar','services']:
            selection=[e for e in items if e.get('department')==('extras' if scope=='services' else scope)]
            payload=[{key:e[key] for key in ['id','n','v','food','photo','alcohol']} for e in selection]
            batch=page.evaluate(visits,dict(items=payload,scope=scope))
            if batch['overflow']:issues.append(f'{width}: page overflow {scope}')
            for entry,result in zip(selection,batch['results'],strict=True):
                assert entry['id']==result.pop('id')
                entry['checks'][str(width)]=result
        page.close()
        summary(width)
        report_path.write_text(json.dumps(report,ensure_ascii=False,indent=1))
    browser.close()
for item in items:
    errors=item.get('data_errors',[])
    item['ok']=len(item['checks'])==len(args.widths) and not errors and all(not result['errors'] for result in item['checks'].values())
report['passed']=sum(item['ok'] for item in items)
report['failed']=len(items)-report['passed']
print(report['passed'],'passed;',report['failed'],'failed;',len(issues),'general issues',issues[:5])
report_path.write_text(json.dumps(report,ensure_ascii=False,indent=1))
raise SystemExit(1 if report['failed'] or issues else 0)
