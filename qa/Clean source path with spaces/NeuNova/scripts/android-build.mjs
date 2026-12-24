import { exists, root, run, windows } from './environment.mjs';
import path from 'node:path';
const sdk =
  process.env.ANDROID_HOME ||
  process.env.ANDROID_SDK_ROOT ||
  (windows && process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'Android', 'Sdk') : '');
try {
  await run('java', ['-version']);
  if (!(await exists(path.join(root, 'android', 'local.properties'))) && (!sdk || !(await exists(sdk))))
    throw new Error(
      'SDK Android belum ditemukan. Buka android/ di Android Studio, pasang platform API 36 dan Build Tools, atau set ANDROID_HOME. JDK 21 diperlukan.',
    );
  await run(windows ? 'gradlew.bat' : './gradlew', ['--no-daemon', '--max-workers=2', 'assembleDebug'], {
    cwd: path.join(root, 'android'),
    env: { ...process.env, ...(sdk ? { ANDROID_HOME: sdk } : {}) },
  });
  const apk = path.join(root, 'android', 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk');
  if (!(await exists(apk)))
    throw new Error('Gradle selesai tetapi APK tidak ditemukan. Periksa konfigurasi output.');
  console.log(
    `\nAPK debug tersedia: ${apk}\nIni build uji, bukan APK rilis bertanda tangan milik pemilik proyek.`,
  );
} catch (e) {
  console.error(`\nBuild Android gagal: ${e.message}`);
  process.exitCode = 1;
}
