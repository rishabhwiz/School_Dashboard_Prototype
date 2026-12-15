"""Local SuHi dashboard with optional automatic Notion export."""
import json, os, time, threading, getpass, sys
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.request import Request, urlopen
from urllib.error import HTTPError
from datetime import datetime

SOURCES = ['4378d0a6-fa2b-8104-96af-000bcb1cf1c6', '4378d0a6-fa2b-8116-8458-000baf1c60e5', '4378d0a6-fa2b-8169-b34e-000bd38ba92e']
TOKEN = os.getenv('NOTION_TOKEN')
lock = threading.Lock()

def api(path, body, method='POST'):
    req = Request('https://api.notion.com/v1/' + path, json.dumps(body).encode(),
                  {'Authorization': 'Bearer ' + TOKEN, 'Content-Type': 'application/json',
                   'Notion-Version': '2026-03-11'}, method=method)
    time.sleep(.36)
    with urlopen(req, timeout=20) as response:
        return json.load(response)

def rows(source):
    result = []
    body = {}
    while True:
        page = api('data_sources/' + source + '/query', body)
        result.extend(page['results'])
        if not page.get('has_more'):
            return result
        body['start_cursor'] = page['next_cursor']

def value(prop):
    kind = prop['type']
    v = prop[kind]
    if kind in ('title', 'rich_text'):
        return ''.join(t['plain_text'] for t in v)
    if kind == 'relation':
        return sorted(x['id'] for x in v)
    if kind == 'multi_select':
        return sorted(x['name'] for x in v)
    if kind == 'select':
        return v and v['name']
    if kind == 'date':
        return v and (v['start'], v.get('end'))
    return v

def field(kind, v):
    if kind in ('title','rich_text'):
        v = [{'text': {'content': v}}] if v else []
    elif kind == 'relation':
        v = [{'id': x} for x in v]
    elif kind == 'multi_select':
        v = [{'name': x} for x in v]
    elif kind == 'select':
        v = {'name': v}
    elif kind == 'date':
        v = {'start': v[0], 'end': v[1]}
    return {kind: v}

def save(index, existing, keys, fields):
    matches = [r for r in existing if all(value(r['properties'][k]) == fields[k][1] for k in keys)]
    if len(matches) > 1:
        raise ValueError('Duplicate Notion records')
    old = matches[0] if matches else None
    changes = {k: field(kind,v) for k,(kind,v) in fields.items()
               if not old or value(old['properties'][k]) != v}
    if old:
        if changes:
            api('pages/' + old['id'], {'properties': changes}, 'PATCH')
        return old['id']
    return api('pages', {'parent': {'type':'data_source_id','data_source_id': SOURCES[index]},
                         'properties': changes})['id']

def sync(data):
    years, classes, sessions = map(rows, SOURCES)
    year = save(0, years, ['Academic Year'], {
        'Academic Year': ('title',data['year']), 'Mode': ('select','Manual'),
        'School Start': ('date',(data['start'],None)), 'School End': ('date',(data['end'],None))})
    ids = {}
    for c in data['classes']:
        ids[c['name']] = save(1, classes, ['Class','Academic Year'], {
            'Class': ('title',c['name']), 'Academic Year': ('relation',[year]),
            'Sections': ('multi_select',sorted(set(c['sections']))),
            'Class Start': ('date',(c['start'],None)), 'Class End': ('date',(c['end'],None))})
    for s in data['sessions']:
        def stamp(key):
            return datetime.fromisoformat(s['date']+'T'+s[key]+':00+05:30').isoformat(timespec='milliseconds')
        save(2, sessions, ['Session ID'], {
            'Session ID': ('rich_text',s['id']), 'Session': ('title',s['title']),
            'Classes': ('relation',sorted(ids[x] for x in s['classes'])),
            'Sections': ('multi_select',sorted(set(s['sections']))),
            'Schedule': ('date',(stamp('start'),stamp('end'))),
            'Screening': ('number',s['screening']), 'Kiosk': ('rich_text',s['kiosk']),
            'Status': ('select',s['status'])})

class Handler(SimpleHTTPRequestHandler):
    def reply(self, code):
        self.send_response(code)
        self.send_header('Cache-Control','no-store')
        self.end_headers()

    def do_POST(self):
        host = self.headers.get('Host')
        if (self.path != '/api/calendar' or host not in ('localhost:4173','127.0.0.1:4173')
                or self.headers.get('Origin') != 'http://' + host
                or self.headers.get('Content-Type') != 'application/json'):
            return self.reply(403)
        if not TOKEN:
            return self.reply(503)
        try:
            size = int(self.headers['Content-Length'])
            if not 0 < size <= 2000000:
                return self.reply(413)
            data = json.loads(self.rfile.read(size))
            with lock:
                sync(data)
        except HTTPError as err:
            self.log_error('Notion HTTP %s',err.code)
            return self.reply(502)
        except (OSError, ValueError, TypeError, KeyError, AttributeError):
            return self.reply(500)
        self.reply(204)

if __name__ == '__main__':
    if '--connect' in sys.argv:
        TOKEN = getpass.getpass('Notion internal connection token (hidden): ').strip()
        if not TOKEN:
            sys.exit('Missing token')
        for source in SOURCES:
            rows(source)
    os.chdir(Path(__file__).resolve().parent / 'dist')
    print('http://localhost:4173', 'Notion enabled' if TOKEN else 'Local only', flush=True)
    ThreadingHTTPServer(('127.0.0.1',4173),Handler).serve_forever()
