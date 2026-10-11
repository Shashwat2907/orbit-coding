"""Extract factual company associations from a downloaded pinned source archive."""
import csv, io, json, re, sys, zipfile
from pathlib import Path
from urllib.parse import urlparse
archive, commit = sys.argv[1:]
if not re.fullmatch(r'[a-f0-9]{40}', commit): raise ValueError('Expected a pinned SHA')
problems, labels, identifiers, titles = {}, {}, {}, {}
with zipfile.ZipFile(archive) as source:
    for name in sorted(source.namelist()):
        if not name.endswith('/all.csv'): continue
        slug = name.split('/')[-2]
        company = ' '.join(x.upper() if x in ['ibm', 'amd', 'aqr', 'hcl', 'tcs', 'sap', 'vmware'] else x.capitalize() for x in slug.split('-'))
        labels[company] = slug
        for row in csv.DictReader(io.StringIO(source.read(name).decode('utf-8-sig'))):
            url = urlparse(row.get('URL', '')); parts = url.path.strip('/').split('/')
            if url.hostname == 'leetcode.com' and len(parts) >= 2 and parts[0] == 'problems':
                problems.setdefault(parts[1].lower(), set()).add(company)
                identifier=row.get('ID', '');problem_slug=parts[1].lower()
                if identifier.isdigit():
                    if identifier in identifiers and identifiers[identifier] != problem_slug: raise ValueError('Conflicting problem ID')
                    identifiers[identifier] = problem_slug
                    titles[identifier] = row.get('Title', '')
if not problems: raise ValueError('No usable associations')
catalog = dict(repository='https://github.com/snehasishroy/leetcode-companywise-interview-questions', commit=commit, datasetDate='2026-07-12', observedAt='2026-10-11', sourceDirectories=labels, identifiers=identifiers, titles=titles, problems={k: sorted(v) for k,v in sorted(problems.items())})
Path('data/company-catalog.json').write_text(json.dumps(catalog, ensure_ascii=False, separators=(',', ':'))+'\n')
print(f'{len(problems)} problem slugs; {len(labels)} companies')
