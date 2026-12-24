from pathlib import Path
import zipfile, hashlib, shutil, json
root=Path('/home/user/NeuNova')
out=Path('/home/user/NeuNova-update-alpha.2');out.mkdir(exist_ok=True)
root_files={'.env.example','.gitignore','.prettierignore','.prettierrc.json','README.md','LICENSE','CONTRIBUTING.md','CHANGELOG.md','THIRD_PARTY_NOTICES.md','package.json','package-lock.json','tsconfig.json','vite.config.ts','vitest.config.ts','playwright.config.ts','capacitor.config.ts','index.html','run.bat','install.bat','build.bat','test.bat','clean.bat'}
roots={'src','public','scripts','tests','docs','.github','android'}
files=[]
for p in root.rglob('*'):
 if not p.is_file():continue
 rel=p.relative_to(root)
 if len(rel.parts)==1:
  if rel.as_posix() not in root_files:continue
 elif rel.parts[0] not in roots:continue
 if any(part in {'node_modules','build','.gradle','.idea','capacitor-cordova-android-plugins','test-results','playwright-report','__pycache__'} for part in rel.parts):continue
 if rel.as_posix()=='android/local.properties':continue
 if rel.as_posix().startswith('android/app/src/main/assets/'):continue
 if p.suffix in {'.apk','.aab','.log','.jks','.keystore','.db','.sqlite'}:continue
 files.append((p,rel))
archive=out/'NeuNova-0.1.0-alpha.2-source.zip'
with zipfile.ZipFile(archive,'w',zipfile.ZIP_DEFLATED,compresslevel=9) as z:
 for p,rel in sorted(files):z.write(p,'NeuNova/'+rel.as_posix())
with zipfile.ZipFile(archive) as z:
 assert z.testzip() is None
 names=z.namelist()
 for name in ['run.bat','package-lock.json','src/main.tsx','docs/TESTING.md','android/gradle/wrapper/gradle-wrapper.jar','public/fonts/OFL.txt']:
  assert 'NeuNova/'+name in names,name
 for name in names:
  assert not any(x in name for x in ['node_modules/','local.properties','.keystore','.runtime/','/dist/','/build/']),name
shutil.copy2(root/'android/app/build/outputs/apk/debug/app-debug.apk',out/'NeuNova-0.1.0-alpha.2-debug.apk')
shutil.copy2(root/'docs/API_KEYS_TEMPLATE.json',out/'API_KEYS_TEMPLATE.json')
for p in [archive,out/'NeuNova-0.1.0-alpha.2-debug.apk',out/'API_KEYS_TEMPLATE.json']:
 print(p.name,p.stat().st_size,hashlib.sha256(p.read_bytes()).hexdigest())
print('Source files',len(files))
(out/'SHA256SUMS.txt').write_text(''.join(f'{hashlib.sha256(p.read_bytes()).hexdigest()}  {p.name}\n' for p in [archive,out/'NeuNova-0.1.0-alpha.2-debug.apk',out/'API_KEYS_TEMPLATE.json']))
print('Archive integrity and required files PASS')
