import { KeyboardResize } from '@capacitor/keyboard';
import type { CapacitorConfig } from '@capacitor/cli';
const config: CapacitorConfig = {
  appId: 'app.neunova.mobile',
  appName: 'NeuNova',
  webDir: 'dist',
  loggingBehavior: 'none',
  android: { backgroundColor: '#0c0c10' },
  plugins: { Keyboard: { resize: KeyboardResize.Body } },
};
export default config;
