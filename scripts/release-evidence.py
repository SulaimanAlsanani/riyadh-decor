import hashlib,json,pathlib,subprocess,tempfile,tarfile
root=pathlib.Path('dist')
out=pathlib.Path('qa-report')
report={}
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
