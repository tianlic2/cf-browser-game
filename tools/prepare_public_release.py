"""Rebuild the independent public tree. Never walk the private game's Git index."""
from pathlib import Path
from hashlib import sha256
import argparse, json, shutil

ROOT = Path(__file__).resolve().parents[1]
BASE = '125196f1befacb34105fb3bdcc0a108582ae9702'
def verify():
    media = json.loads((ROOT/'tools/field_media.json').read_text())
    paths = (ROOT/'tools/field_files.txt').read_text().splitlines()
    unexpected = {p.relative_to(ROOT).as_posix() for d in ('assets','audio','models')
                  for p in (ROOT/d).rglob('*') if p.is_file() and p.name != '.DS_Store'} - set(media)
    if unexpected:
        raise ValueError('Unreviewed media: ' + str(sorted(unexpected)[:8]))
    for rel in paths:
        f = ROOT/rel
        if (Path(rel).is_absolute() or '..' in Path(rel).parts or not f.is_file()
                or f.resolve() != f or rel == 'public-release.json'):
            raise ValueError('Invalid input: '+rel)
        if rel.startswith(('assets/','audio/','models/')):
            if sha256(f.read_bytes()).hexdigest()!=media.get(rel):
                raise ValueError('Changed media, check source: '+rel)
    if not set(media).issubset(paths) or not paths or len(set(paths))!=len(paths):
        raise ValueError('Incomplete or repeated entries')
    return paths

def summary(paths):
    sizes = [((ROOT/p).stat().st_size,p) for p in paths]
    return {'files':len(sizes),'bytes':sum(n for n,_ in sizes),'largest':sorted(sizes,reverse=True)[:12],
            'base':BASE,'edition':'field-studio','excludes':['public-release.json'],
            'title':'暗潮行动 · UNDERTOW','retainedMaps':['ruins','canal','quarter'],'modes':['tdm','demolition']}

if __name__ == '__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('destination',type=Path,nargs='?',help='An empty folder outside the project. Without it, check only.')
    dest=cli.parse_args().destination
    paths=verify()
    report=summary(paths)
    if dest:
        target=dest.resolve()
        if target==ROOT or ROOT in target.parents or (target.exists() and any(target.iterdir())):
            raise SystemExit('Use an empty directory outside this tree.')
        for rel in paths:
            dst=target/rel
            dst.parent.mkdir(parents=True,exist_ok=True)
            shutil.copy2(ROOT/rel,dst)
        (target/'public-release.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
    print(json.dumps(report,ensure_ascii=False))
