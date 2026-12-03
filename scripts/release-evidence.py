import hashlib,json,os,pathlib,re,subprocess,tempfile,tarfile
root=pathlib.Path('dist')
out=pathlib.Path('qa-report')
report={}
expected_revision=os.environ.get('GITHUB_SHA')
if expected_revision:
    if not re.fullmatch(r'[0-9a-f]{40}', expected_revision):
        raise ValueError('Expected a full Git commit SHA')
    for directory in (root, pathlib.Path('web-preview')):
        revision=(directory/'revision.txt').read_text()
        if revision != expected_revision+'\n':
            raise ValueError(f'Revision mismatch in {directory}')
    report['revision']=expected_revision

content=json.loads((root/'content-audit.json').read_text())
report['content']={
    'editorialPages':content['editorialPages'],
    'documentedEditorialTarget':178,
    'editorialTargetMet':content['editorialPages']>=178,
    'articles':content['articleCount'],
}
for name in ['project-print.pdf','project-print-long.pdf']:
    path=out/name
    info=subprocess.check_output(['pdfinfo',str(path)],text=True)
    count=int(next(x.split(':',1)[1] for x in info.splitlines() if x.startswith('Pages:')))
    lengths=[]
    for i in range(1,count+1):
        text=subprocess.check_output(['pdftotext','-f',str(i),'-l',str(i),str(path),'-'],text=True)
        lengths.append(len(text.strip()))
    report[name]={'pages':count,'textLengths':lengths}
    assert all(lengths), f'{name}: page without extracted text'
    if name=='project-print.pdf': assert count==1
def manifest(path):
    return {str(p.relative_to(path)):hashlib.sha256(p.read_bytes()).hexdigest() for p in path.rglob('*') if p.is_file()}
with tempfile.TemporaryDirectory() as tmp:
    base=pathlib.Path(tmp)
    archive=base/'backup.tar.gz'
    with tarfile.open(archive,'w:gz') as tar: tar.add(root,arcname='dist')
    with tarfile.open(archive) as tar: tar.extractall(base,filter='data')
    expected=manifest(root)
    actual=manifest(base/'dist')
    assert expected==actual, 'static backup restore mismatch'
    report['staticBackupRestore']={'files':len(expected),'sha256Match':True,'archiveSha256':hashlib.sha256(archive.read_bytes()).hexdigest()}
(out/'release-evidence.json').write_text(json.dumps(report,indent=2))
print('RC4_RELEASE_EVIDENCE '+json.dumps(report))
