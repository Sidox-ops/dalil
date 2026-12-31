"""Dalil command line. Send private summaries via JSON stdin."""
import sys
sys.dont_write_bytecode=True
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from dalil_core.observe import *
import argparse, time, tempfile, contextlib, platform

def root():
    d=Path(os.environ.get('DALIL_HOME') or
        (Path(os.environ.get('LOCALAPPDATA') or Path.home())/'Dalil' if os.name=='nt' else
         Path(os.environ.get('XDG_DATA_HOME') or Path.home()/'.local/share')/'dalil'))
    require(d.is_absolute())
    d=d.resolve()
    for parent in (d,*d.parents):
        require(not (parent/'.git').exists() and not (parent/'HEAD').is_file(),
                'unsafe state location, use private DALIL_HOME outside Git')
    return d

def safe(x):
    require(isinstance(x,str) and 0<len(x)<=500 and not SECRET.search(x) and
            not any(c in x for c in ('\n','\r','\x00','```','://')),'use short plain summaries without secrets')
    return x

def strings(x):
    require(type(x)==list and len(x)<=200)
    return list(map(safe,x))

def validate(s):
    require(isinstance(s,dict) and {'id','updated','archived'}<=s.keys(),'invalid state')
    require(s['schema_version']==1 and type(s['revision'])==int,'unsupported state version')
    for k in ('cursors','findings','inventory','preferences'): require(type(s[k])==dict)
    for k in ('focus','roadmap','observations','stack','decisions'): strings(s[k])
    safe(s['brief'])
    require(type(s['reviews'])==list and all(type(r)==dict for r in s['reviews']))
    for v in s['cursors'].values(): require(type(v)==dict and 'head' in v and type(v['marks'])==dict)
    for v in s['findings'].values(): require(v['status'] in statuses and safe(v['text']))
    prefs(s['preferences'])
    return s

statuses=('open','resolved','accepted','ignored','uncertain')
def prefs(data):
    require(data.keys()<=set(['tone','depth','language','retention']))
    require(data.get('tone','warm') in ('warm','neutral','direct'))
    require(data.get('depth','adaptive') in ('short','standard','detailed','adaptive'))
    safe(data.get('language','auto'))
    require(type(data.get('retention',100))==int and 1<=data.get('retention',100)<=1000)
    return data

def save(f,s):
    fd,tmp=tempfile.mkstemp(dir=f.parent)
    try:
        with os.fdopen(fd,'w') as stream:
            json.dump(s,stream,ensure_ascii=True)
            stream.flush()
            os.fsync(stream.fileno())
        os.replace(tmp,f)
    finally:
        Path(tmp).unlink(missing_ok=True)

@contextlib.contextmanager
def lock(f):
    path=f.with_suffix('.lock')
    path.mkdir(mode=0o700)
    try: yield
    finally: path.rmdir()

def load(f):
    require(not f.is_symlink())
    if not f.exists(): return None
    return validate(json.loads(f.read_text('utf8')))

def scan(p):
    stack={}
    markers={'tsconfig.json':'TypeScript','package.json':'Node candidate','pyproject.toml':'Python',
        'requirements.txt':'Python','Cargo.toml':'Rust'}
    limit=2000
    for d,dirs,files in os.walk(p):
        dirs[:]=sorted(n for n in dirs if not n.startswith('.') and n not in ('target','build','dist','vendor','node_modules','bin','obj','__pycache__'))
        for n in sorted(files):
            limit-=1
            if limit<0: return dict(markers=stack,partial=True)
            lang=markers.get(n) or ('C#' if n.endswith(('.sln','.csproj')) else None)
            if lang: stack[str((Path(d)/n).relative_to(p))]=lang
    return dict(markers=stack,partial=False)

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('action',choices='doctor inspect init-state resume status review-scope record-review set-preferences update-roadmap finding-update export-state delete-state topics'.split())
    parser.add_argument('--repo',default='.')
    group=parser.add_mutually_exclusive_group()
    for k in ('branch','commit','pr'): group.add_argument('--'+k)
    group.add_argument('--wip',action='store_true')
    for k in ('confirm','full','remember','reuse'): parser.add_argument('--'+k,action='store_true')
    parser.add_argument('--mode',choices=['quick','standard','deep'],default='standard')
    for k in ('base','topic'): parser.add_argument('--'+k)
    for k in ('chars','files','revision'): parser.add_argument('--'+k,type=int)
    parser.add_argument('--path',action='append')
    a=parser.parse_args()
    action=a.action
    if action=='doctor':
        return dict(python=platform.python_version(),git=bool(shutil.which('git')),gh=bool(shutil.which('gh')),offline=True)
    if action=='topics':
        index=json.loads((Path(__file__).resolve().parents[1]/'references/knowledge-index.json').read_text('utf8'))
        return [r for r in index if not a.topic or a.topic.lower() in json.dumps(r).lower()]
    p=Path(a.repo).resolve(strict=True)
    require(p.is_dir())
    top=val(p,'rev-parse','--show-toplevel') if shutil.which('git') else None
    if top: p=Path(top).resolve()
    common=val(p,'rev-parse','--path-format=absolute','--git-common-dir') if top else None
    if action=='inspect': return dict(**scan(p),git=inventory(p) if top else None)
    if action in ('record-review','review-scope'):
        require(a.pr or top,'Git unavailable, use design coaching')
        require(not (a.base and (a.pr or a.commit or a.wip)))
    try:
        home=root()
        require(not home.is_relative_to(p),'state must be outside project')
        ident=key(str(Path(common).resolve().parent if common else p))
        f=home/(ident+'.json')
        s=load(f)
    except (ValueError,OSError,KeyError,TypeError):
        if action=='review-scope':
            return dict(**scope(p,a,{})[0],stateless=True)
        raise ValueError('state unavailable or unsafe, use stateless coaching and preserve existing data')
    if action=='review-scope':
        return dict(**scope(p,a,s or {})[0],revision=s['revision'] if s else None)
    if action=='status':
        if not s: return dict(initialized=False)
        return summary(s)
    if action=='export-state':
        require(a.confirm)
        return s
    if action=='resume' and not s: return dict(initialized=False,**scan(p))
    if action!='init-state': require(s is not None,'initialize private state first')
    home.mkdir(mode=0o700,parents=True,exist_ok=True)
    if os.name!='nt': require(home.stat().st_uid==os.getuid() and not home.stat().st_mode & 0o077,'use private directory with mode 700')
    data={} if action in ('resume','delete-state') else json.loads(sys.stdin.buffer.read(65537))
    require(type(data)==dict)
    with lock(f):
        require(s==load(f),'concurrent change, reload')
        if action not in ('init-state','resume'):
            require(a.revision==s['revision'],'revision changed, reload')
        now=int(time.time())
        global_file=home/'preferences.json'
        if action=='delete-state':
            require(a.confirm)
            f.unlink()
            return dict(deleted=ident)
        if action=='init-state':
            require(a.confirm and s is None,'confirm once after onboarding')
            settings=dict(language='auto',tone='warm',depth='adaptive',retention=100)
            if a.reuse and global_file.exists():
                require(not global_file.is_symlink())
                settings.update(prefs(json.loads(global_file.read_text('utf8'))))
            settings.update(prefs(data.get('preferences',{})))
            s=dict(schema_version=1,id=ident,revision=0,preferences=settings,brief=safe(data['brief']),
                   inventory={},cursors={},findings={},reviews=[],observations=[],archived={},
                   **{k:strings(data.get(k,[])) for k in ('focus','stack','decisions','roadmap')})
        if action in ('init-state','resume','record-review') and top:
            current=inventory(p)
            for ref in list(s['cursors']):
                if ref.startswith('refs/') and ref not in current['branches'] and ref not in s['inventory'].get('branches',{}):
                    s['archived'][ref]=dict(cursor=s['cursors'].pop(ref),at=now)
            for ref,v in s['inventory'].get('branches',{}).items():
                if ref not in current['branches']:
                    s['archived'][ref]=dict(**v,cursor=s['cursors'].pop(ref,None),at=now)
            for ref,v in current['branches'].items():
                v['observed_at']=now
                v['previous_head']=s['inventory'].get('branches',{}).get(ref,{}).get('head_oid')
            s['inventory']=current
        if action=='set-preferences':
            s['preferences'].update(prefs(data))
            if a.remember: save(global_file,s['preferences'])
        if action=='update-roadmap':
            require(data.keys()<=set(['brief','roadmap','decisions','stack','focus']))
            if set(data)&{'brief','stack','focus'}: require(a.confirm)
            for k,v in data.items(): s[k]=safe(v) if k=='brief' else strings(v)
        if action=='finding-update':
            item=s['findings'][data['id']]
            require(data['status'] in statuses)
            item.update(status=data['status'],evidence=safe(data['evidence']),at=now)
        if action=='record-review':
            meta,cursor=scope(p,a,s)
            meta.pop('patches')
            require(meta['snapshot']==data['snapshot'],'scope changed, read again')
            reviewed=strings(data['reviewed'])
            require(set(reviewed)<=set(meta['covered'])|set(meta['skipped']))
            meta['partial'] |= set(reviewed)!=set(meta['covered']) or data.get('complete') is not True
            review_id=key([ident,s['revision'],meta['snapshot']])[:16]
            meta.update(id=review_id,at=now,summary=safe(data['summary']),reviewed=reviewed,origin='static mentor review')
            if not meta['partial']:
                cursor.update(review_id=review_id,at=now)
                s['cursors'][meta['ref']]=cursor
            for point in data.get('findings',[]):
                title=safe(point['text'])
                anchor=safe(point['anchor'])
                fid=key([meta['ref'],anchor])[:16]
                require(point['priority'] in ('critical','important','suggestion'))
                old=s['findings'].get(fid,{})
                s['findings'][fid]=dict(**{**old,'id':fid,'ref':meta['ref'],'anchor':anchor,'text':title,
                    'priority':point['priority'],'status':old.get('status','open') if old.get('status')!='resolved' else 'open','review':review_id,'at':now})
            s['observations']=(s['observations']+strings(data.get('observations',[])))[-40:]
            s['reviews'].append(meta)
            if not meta['partial'] and a.wip: cursor['worktree']=key(str(p))[:16]
        keep=s['preferences']['retention']
        s['reviews']=s['reviews'][-keep:]
        closed=[k for k,v in sorted(s['findings'].items(),key=lambda i:i[1]['at']) if v['status']=='resolved']
        for k in closed[:-keep]: del s['findings'][k]
        s.update(updated=now,revision=s['revision']+1)
        require(not SECRET.search(json.dumps(s)), 'sensitive metadata rejected')
        save(f,validate(s))
        return summary(s)

def summary(s):
    r={k:v for k,v in s.items() if k not in ('reviews','archived','cursors','findings')}
    r['last_reviews']=s['reviews'][-2:]
    r['cursors']={k:{i:v[i] for i in v if i!='marks'} for k,v in s['cursors'].items()}
    r['findings']=[v for v in s['findings'].values() if v['status']!='resolved']
    return r

if __name__=='__main__':
    try: print(json.dumps(main(),ensure_ascii=True))
    except Exception as e:
        print(json.dumps({'error':str(e) if type(e)==ValueError else type(e).__name__,'saved':False}))
        sys.exit(2)
