"""Publish only generated listings and the institution logos they reference."""
import json, os, re, subprocess
from pathlib import Path
from datetime import datetime

ROOT=Path(__file__).resolve().parent
REMOTE='https://github.com/Ewrnlleh/kamufind.git'

def git(*args):
    result=subprocess.run(['git','-c','user.name=KamuFind','-c','user.email=Ewrnlleh@users.noreply.github.com',*args],
        cwd=ROOT,env={**os.environ,'GIT_TERMINAL_PROMPT':'0','GCM_INTERACTIVE':'never'},
        capture_output=True,text=True,encoding='utf8',errors='replace',timeout=120)
    if result.returncode:raise RuntimeError(result.stderr[:300])
    return result.stdout.strip()

def public_files():
    text=(ROOT/'data.js').read_text(encoding='utf8')
    if not text.startswith('window.feed='):raise ValueError('Unexpected feed')
    feed=json.loads(text[12:])
    if not feed['jobs'] or not any(not x.get('failed') for x in feed['status'].values()):
        raise ValueError('No current data')
    files={'data.js'}
    for job in feed['jobs']:
        name=job.get('logo','').split('/')[-1]
        if re.fullmatch(r'[a-zA-Z0-9_-]+\.png',name):
            file=ROOT/'logos'/name
            if file.is_file() and not file.is_symlink() and file.resolve().parent==ROOT/'logos':
                files.add('logos/'+name)
    return sorted(files)

def publish():
    if git('branch','--show-current')!='main' or git('remote','get-url','--push','origin')!=REMOTE:
        raise RuntimeError('Unexpected repository or branch')
    files=public_files()
    git('fetch','--quiet','origin','main')
    base=git('rev-parse','origin/main')
    git('merge-base','--is-ancestor',base,'HEAD')
    for revision in git('rev-list',base+'..HEAD').splitlines():
        changes=set(git('diff-tree','--no-commit-id','--name-only','-r',revision).splitlines())
        if not changes or not changes.issubset(files):raise RuntimeError('Unpublished local code changes')
    if git('status','--porcelain','--',*files):
        git('add','--',*files)
        git('commit','--only','-m','Refresh public recruitment listings','--',*files)
    head=git('rev-parse','HEAD')
    if head!=base:
        changed=set(git('diff','--name-only',base,head).splitlines())
        if not changed.issubset(files):raise RuntimeError('Unexpected data files')
        git('push','origin',head+':refs/heads/main')
    (ROOT/'last-publication.tmp').write_text(datetime.now().isoformat()+' '+head)
    return head

if __name__=='__main__':print(publish())
