from pathlib import Path
import json,zipfile,xml.etree.ElementTree as E,datetime,sys
root=Path(__file__).resolve().parent.parent;(root/'data').mkdir(exist_ok=True);(root/'docs').mkdir(exist_ok=True)
ns={'m':'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
def read(p):
 out=[]
 with zipfile.ZipFile(p) as z:
  strings=[''.join(n.itertext()) for n in E.fromstring(z.read('xl/sharedStrings.xml'))] if 'xl/sharedStrings.xml' in z.namelist() else []
  for f in sorted(f for f in z.namelist() if f.startswith('xl/worksheets/sheet') and f.endswith('.xml')):
   rows={}
   for row in E.fromstring(z.read(f)).findall('m:sheetData/m:row',ns):
    vals={}
    for c in row:
     v=c.find('m:v',ns);inline=c.find('m:is',ns);val=v.text if v is not None else ''.join(inline.itertext()) if inline is not None else ''
     if c.get('t')=='s':val=strings[int(val)]
     if val!='':vals[''.join(filter(str.isalpha,c.get('r')))]=val
    if vals:rows[int(row.get('r'))]=vals
   out.append(rows)
 return out
web=read(sys.argv[1]);dsa=read(sys.argv[2])
def date(v):
 try:return (datetime.date(1899,12,30)+datetime.timedelta(days=float(v))).isoformat()
 except:return v
wr={int(float(v['A'])):v for _,v in web[4].items() if v.get('A','').replace('.','').isdigit()}
resources={v['A']:v for _,v in dsa[3].items() if v.get('A','').startswith('R') and v.get('B')}
tasks=[]
for row,v in web[1].items():
 if not v.get('A','').replace('.','').isdigit() or not v.get('F'):continue
 day=int(float(v['A']));r=wr.get(day,{})
 tasks.append(dict(id='W%03d'%day,track='web',title=v['F'],topic=v.get('E',''),instructions=v.get('G',''),criteria=v.get('H',''),minimum=v.get('O',''),resource=r.get('F',''),resourceTitle=r.get('E',''),minutes=round(float(v.get('D',1))*60-float(v.get('R',0))*60),buffer=round(float(v.get('R',0))*60),date=(datetime.date(2026,10,15)+datetime.timedelta(days=day-1)).isoformat(),dateDerived=not bool(v.get('B')),status='not_started',logged=0,notes='',evidence='',prerequisite='W%03d'%(day-1) if day>1 else '',scope=v.get('Q','Core'),type='Build',sourceRow=row))
for row,v in dsa[1].items():
 if row<7 or not v.get('A','').startswith('T') or not v.get('F'):continue
 r=resources.get(v.get('P',''),{})
 tasks.append(dict(id=v['A'],track='dsa',title=v['F'],topic=v.get('E',''),instructions=v.get('H',''),criteria='Explain reasoning, complexity, and edge cases. Record assistance honestly.',minimum='',resource=r.get('H',''),resourceTitle=r.get('B',''),minutes=int(float(v.get('I',30))),buffer=0,date=date(v.get('B','')),status='not_started',logged=0,notes='',evidence='',prerequisite=v.get('M',''),scope='Optional' if 'optional' in v.get('D','').lower() else 'Core',type=v.get('D','Practice'),sourceRow=row))
problems=[]
for row,v in dsa[4].items():
 if row<7 or not v.get('A') or not v.get('B'):continue
 slug=v['A'].rstrip('/').split('/')[-1]
 problems.append(dict(id='P%03d'%(row-6),title=slug.replace('-',' ').title(),url=v['A'],difficulty=v.get('C','Unknown'),topic=v.get('L',''),pattern=v.get('D',''),assistance=v.get('H','Unknown'),notes='',lastSolved=v.get('B',''),submissionUrl=v.get('F',''),timeReported=v.get('K',''),source='Imported tracker; self-reported',revision=v.get('G',''),sourceRow=row))
checks=[dict(id=v['A'],date=date(v.get('B','')),title=v.get('C',''),minutes=int(float(v.get('D',45))),instructions=v.get('E',''),criteria=v.get('F',''),repair=v.get('G',''),grades=[None]*4,actual=None) for row,v in dsa[2].items() if row>=7 and v.get('A') and v.get('B','').replace('.','').isdigit()]
(root/'data/seed.json').write_text(json.dumps(dict(tasks=tasks,problems=problems,checks=checks,importedAt='2026-10-09',source='User-provided spreadsheet exports',version=1),ensure_ascii=False))
print('Imported',len(tasks),'tasks,',len(problems),'historical problems,',len(checks),'learning checks')
p=root/'.openai/hosting.json';m=json.loads(p.read_text());m.update(d1='DB',r2='BUCKET');p.write_text(json.dumps(m,indent=2)+'\n')
p=root/'.gitignore';s=p.read_text();p.write_text(s+('\n/data/seed.json\n/local-data/\n*.tsbuildinfo\n!.env.example\n' if '/data/seed.json' not in s else ''))
