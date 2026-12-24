#!/usr/bin/env bash
set -e
SDK=/home/user/android-sdk
mkdir -p "$SDK/cmdline-tools"
curl --fail --location --retry 2 --max-time 180 https://dl.google.com/android/repository/commandlinetools-linux-13114758_latest.zip -o /home/user/qa/android-commandline.zip
python - <<'PY'
import zipfile,os,shutil
p='/home/user/android-sdk/cmdline-tools'
with zipfile.ZipFile('/home/user/qa/android-commandline.zip') as z:z.extractall(p)
os.rename(p+'/cmdline-tools',p+'/latest')
for f in os.listdir(p+'/latest/bin'):os.chmod(p+'/latest/bin/'+f,0o755)
PY
set +o pipefail
yes | "$SDK/cmdline-tools/latest/bin/sdkmanager" --sdk_root="$SDK" --licenses > /home/user/qa/android-sdk-license.log
"$SDK/cmdline-tools/latest/bin/sdkmanager" --sdk_root="$SDK" 'platform-tools' 'platforms;android-36' 'build-tools;36.0.0'
