"""Static Git and explicit GitHub observations. No project programs."""
import os, re, json, subprocess, threading, shutil, hashlib, difflib, sys
from pathlib import Path

def key(x):
    return hashlib.sha256(json.dumps(x, sort_keys=True).encode()).hexdigest()

def require(ok, msg='invalid input'):
    if not ok:
        raise ValueError(msg)

SECRET = re.compile(r'(?i)(?:-----BEGIN .*PRIVATE KEY|(?:password|passwd|secret|token|api[_-]?key|authorization)\s*["\x27]?\s*[:=]|(?:github_pat_|gh[pousr]_|sk-|AKIA)[\w-]{10,}|://[^/\s]+@|bearer\s+\S+)')
def clean(s):
    return '\n'.join('[redacted]' if SECRET.search(l) else l for l in s.split('\n'))

def omit(p):
    return re.search(r'(?i)(^|/)(\.git|\.env[^/]*|\.ssh|\.npmrc|\.netrc|\.pypirc|id_(rsa|ed25519)|[^/]*(credential|secret|private.key)[^/]*|[^/]+\.(pem|key|pfx|p12|keystore))($|/)',p)

def run(args,cwd,limit=8000000,optional=False):
    env={k:v for k,v in os.environ.items() if not k.startswith(('GIT_','GH_'))}
    env.update(GIT_OPTIONAL_LOCKS='0',GIT_NO_LAZY_FETCH='1',GIT_ALLOW_PROTOCOL='',
               GIT_CONFIG_NOSYSTEM='1',GIT_CONFIG_GLOBAL=os.devnull,GIT_TERMINAL_PROMPT='0',
               GIT_NO_REPLACE_OBJECTS='1',GH_PROMPT_DISABLED='1',GH_NO_UPDATE_NOTIFIER='1')
    if args[0]=='gh':
        for k in ('GH_TOKEN','GH_CONFIG_DIR'):
            if k in os.environ: env[k]=os.environ[k]
    exe=shutil.which(args[0])
    require(exe and Path(exe).is_absolute(),'missing trusted CLI')
    with subprocess.Popen([exe,*args[1:]],cwd=cwd,env=env,stdin=subprocess.DEVNULL,
                          stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,shell=False) as proc:
        timer=threading.Timer(12,proc.kill)
        timer.start()
        try:
            b=proc.stdout.read(limit+1)
            if len(b)>limit:
                proc.kill()
                raise ValueError('output cap reached, narrow scope')
            if proc.wait():
                if optional: return None
                raise ValueError('read failed or unavailable revision/access')
            return b
        finally: timer.cancel()

def git(path,*args,**kw):
    return run(['git','--no-pager','-c','core.fsmonitor=false','-c','core.untrackedCache=false',
                '-c','core.hooksPath='+os.devnull,'-c','core.quotePath=false',*args],path,**kw)

def val(p,*a):
    b=git(p,*a,optional=True)
    return os.fsdecode(b.rstrip(b'\n')) if b else None

def oid(p,ref):
    require(ref and not ref.startswith('-'))
    s=val(p,'rev-parse','--verify','--end-of-options',ref+'^{commit}')
    require(s and re.fullmatch('[a-f0-9]{40,64}',s),'unknown commit')
    return s

def tree(p,rev):
    if not rev: return {}
    out={}
    for b in git(p,'ls-tree','-rz',rev).split(b'\0')[:-1]:
        meta,name=b.split(b'\t',1)
        mode,_,obj=meta.decode().split()
        out[os.fsdecode(name)]=(mode,obj)
    return out

def local(p,name):
    f=p/name
    require(not Path(name).is_absolute() and '..' not in Path(name).parts)
    if omit(name): return ('excluded',''),None
    if f.resolve()!=f or f.is_symlink(): return ('link',''),None
    if not f.exists(): return None,None
    if not f.is_file() or f.stat().st_size>256000: return ('large-or-special',''),None
    with f.open('rb') as stream: b=stream.read(256001)
    return ('file',hashlib.sha256(b).hexdigest()),b

def blob(p,item):
    if not item: return b''
    if item[0] not in ('100644','100755'): return None
    if int(git(p,'cat-file','-s',item[1]))>256000: return None
    return git(p,'cat-file','blob',item[1],limit=256000)

def delta(a,b):
    return sorted(n for n in a.keys()|b.keys() if a.get(n)!=b.get(n))

def working(p,head):
    idx,changes={},{}
    for row in git(p,'ls-files','-sz').split(b'\0')[:-1]:
        meta,n=row.split(b'\t',1)
        mode,obj,stage=meta.decode().split()
        idx[os.fsdecode(n)]=(mode if stage=='0' else 'conflict',obj)
    base=tree(p,head)
    for n in delta(base,idx): changes['staged',n]=(base.get(n),idx.get(n))
    free={os.fsdecode(n) for n in git(p,'ls-files','--others','--exclude-standard','-z').split(b'\0')[:-1]}
    require(len(idx)+len(free)<=15000,'worktree too large for full scan')
    budget=64000000
    for n in sorted(idx.keys()|free):
        old=idx.get(n)
        if omit(n) or SECRET.search(n) or (old and old[0] not in ('100644','100755')):
            changes['excluded',n]=(old,None)
            continue
        new,b=local(p,n)
        budget-=len(b or b'')
        require(budget>=0,'worktree scan cap reached')
        if old and b is not None:
            algo='sha1' if len(old[1])==40 else 'sha256'
            if hashlib.new(algo,b'blob %d\0'%len(b)+b).hexdigest()==old[1]:
                if os.name=='nt' or bool((p/n).stat().st_mode & 0o100)==(old[0]=='100755'): continue
        changes['unstaged' if old else 'untracked',n]=(old,new)
    return changes

def inventory(p):
    branches={}
    for row in git(p,'for-each-ref','--format=%(refname)%00%(objectname)%00%(upstream)','refs/heads','refs/remotes').splitlines():
        ref,h,up=os.fsdecode(row).split('\0')
        branches[ref]=dict(head_oid=h,upstream=up or None)
    work={}
    for rec in git(p,'worktree','list','--porcelain','-z').split(b'\0\0'):
        if not rec: continue
        fields=dict(os.fsdecode(f).partition(' ')[::2] for f in rec.split(b'\0'))
        q=Path(fields['worktree']).resolve()
        info=dict(ref=fields.get('branch'),head=fields.get('HEAD'),current=q==p)
        work[key(str(q))[:16]]=info
        try:
            require(q.is_dir() and val(q,'rev-parse','--path-format=absolute','--git-common-dir')==val(p,'rev-parse','--path-format=absolute','--git-common-dir'))
            w=working(q,val(q,'rev-parse','--verify','HEAD'))
            info.update(fingerprint=key(sorted(w.items())),counts={k:sum(t==k for t,n in w) for k in sorted({t for t,n in w})})
        except (ValueError,OSError): info['unavailable']=True
    return dict(branches=branches,worktrees=work,remote_freshness='unknown')

def github(pr,budget):
    require(re.fullmatch(r'[\w.-]+/[\w.-]+/[1-9]\d*',pr,re.ASCII) and '..' not in pr)
    repo,num=pr.rsplit('/',1)
    def get(extra=''):
        url='repos/'+repo+'/pulls/'+num+extra
        return json.loads(run(['gh','api','--hostname','github.com','--method','GET',url],Path.home()))
    meta=get()
    count=meta['changed_files']
    rows=[]
    for page in range(1,min(30,(count+99)//100)+1):
        batch=get('/files?per_page=100&page='+str(page))
        rows+=batch
        if len(batch)<100 or len(rows)>=budget: break
    after=get()
    require(all(meta[x]['sha']==after[x]['sha'] for x in ('head','base')),'PR changed during read')
    return meta,rows

def scope(p,a,s):
    maxfiles=a.files or {'quick':5,'standard':20,'deep':80}[a.mode]
    cap=a.chars or {'quick':6000,'standard':24000,'deep':90000}[a.mode]
    require(0<maxfiles<=200 and 0<cap<=500000)
    cursor=s.get('cursors',{})
    patches,skips,covered,marks={},{},[],{}
    def add(label,n,payload):
        nonlocal cap
        if omit(n) or SECRET.search(n): skips[key(label)]='sensitive path'; return
        if a.path and n not in a.path: skips[label]='outside selection'; return
        if len(patches)>=maxfiles or cap<=0: skips[label]='budget'; return
        if not a.path and re.search(r'(^|/)(vendor|dist|node_modules|target)/|\.lock$|package-lock.json|\.min\.js$',n):
            skips[label]='generated or dependency'; return
        data=payload()
        if data is None: skips[label]='unavailable, binary, conflict or truncated'; return
        data=clean(data)
        patches[label]=data[:cap]
        if len(data)>cap or '[redacted]' in data: skips[label]='truncated or redacted'
        else: covered.append(label)
        cap-=len(data)
    if a.pr:
        m,rows=github(a.pr,maxfiles if not a.path else 3000)
        ref='pr/'+a.pr
        h,base=m['head']['sha'],m['base']['sha']
        prev=cursor.get(ref,{})
        for row in rows:
            n=row['filename']
            patch=row.get('patch')
            ok=patch and sum(l.startswith(('+','-')) for l in patch.splitlines())==row['changes']
            if omit(n) or SECRET.search(n):
                skips[key(n)]='sensitive path'
                continue
            marks[n]=key([row['sha'],row['status'],patch])
            if not a.full and prev.get('base')==base and prev.get('marks',{}).get(n)==marks[n] and ok: continue
            add(n,n,lambda: patch if ok and not omit(row.get('previous_filename','')) else None)
        if len(rows)!=m['changed_files']: skips['<remaining>']='incomplete GitHub listing'
        why='GitHub net patches, '+m['state']
    else:
        here=val(p,'symbolic-ref','-q','HEAD')
        h=oid(p,a.commit or a.branch) if a.commit or a.branch else val(p,'rev-parse','--verify','HEAD')
        ref=here or 'detached/'+str(h)
        changes={}
        base=None
        if a.commit:
            ref='commit/'+h
            base=val(p,'rev-parse','--verify',h+'^1')
            require(base or val(p,'rev-parse','--is-shallow-repository')=='false','missing parent')
            why='single commit vs first parent'
        elif a.wip:
            ref='wip/'+key([str(p),ref])
            base=h
            changes=working(p,h)
            why='working tree vs index and HEAD'
        else:
            if a.branch:
                ref=a.branch if a.branch.startswith('refs/') else 'refs/heads/'+a.branch
                require(val(p,'rev-parse','--verify',ref)==h,'specify exact branch')
            prev=cursor.get(ref,{})
            old=prev.get('head')
            if not a.full and not a.base and old and h and git(p,'merge-base','--is-ancestor',old,h,optional=True)!=None:
                base=old
                why='incremental'
            elif a.base:
                base=val(p,'merge-base',oid(p,a.base),h)
                require(base,'no common base')
                why='merge base'
            else:
                why='full tree, missing or divergent cursor'
        if not a.wip:
            left,right=tree(p,base),tree(p,h)
            changes={('commit',n):(left.get(n),right.get(n)) for n in delta(left,right)}
        prev=cursor.get(ref,{})
        for (stage,n),(x,y) in sorted(changes.items()):
            label=stage+':'+n
            if a.wip and not omit(n) and not SECRET.search(n):
                marks[label]=key([x,y])
                if not a.full and prev.get('head')==h and prev.get('marks',{}).get(label)==marks[label]: continue
            def patch():
                before=blob(p,x)
                if stage in ('unstaged','untracked'):
                    actual,after=local(p,n)
                    require(actual==y,'file changed during review')
                    if not actual: after=b''
                else: after=blob(p,y)
                if stage=='excluded' or any(b is None or b'\0' in b for b in (before,after)): return None
                try: lines=[b.decode().splitlines(True) for b in (before,after)]
                except UnicodeError: return None
                # Avoid quadratic behavior on repetitive large inputs.
                if len(lines[0])*len(lines[1])>4000000: return None
                return ''.join(difflib.unified_diff(*lines,'before','after')) or 'metadata change '+str(x)+' -> '+str(y)
            add(label,n,patch)
    meta=dict(ref=ref,base=base,head=h,reason=why,covered=covered,skipped=skips,mode=a.mode)
    meta['partial']=bool(skips) or a.mode=='quick' or bool(a.path)
    meta['snapshot']=key([meta,marks,patches])
    return dict(**meta,patches=patches),dict(head=h,base=base,base_ref=a.base or cursor.get(ref,{}).get('base_ref'),marks=marks)
