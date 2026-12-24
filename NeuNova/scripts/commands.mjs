import { ensureDependencies, npm } from './environment.mjs';
const command = process.argv[2];
try {
  await ensureDependencies(command === 'install');
  if (command === 'install') console.log('\nInstalasi selesai. Jalankan run.bat untuk membuka NeuNova.');
  else if (command === 'build') {
    await npm(['run', 'build']);
    await npm(['exec', '--', 'cap', 'sync', 'android']);
    console.log(
      '\nWeb produksi dan persiapan Android selesai. dist/ siap; Android Studio: npm run android:open. APK debug: npm run android:apk (memerlukan JDK 21 dan SDK Android 36).',
    );
  } else if (command === 'test') {
    await npm(['run', 'typecheck']);
    await npm(['test']);
    await npm(['run', 'test:scripts']);
    if (process.argv.includes('--e2e')) await npm(['run', 'test:e2e']);
    else console.log('\nTes browser terpisah: npx playwright install chromium, lalu test.bat --e2e.');
  } else throw new Error('Perintah tidak dikenal. Gunakan install, build, atau test.');
} catch (e) {
  console.error(`\n${e.message}`);
  process.exitCode = 1;
}
