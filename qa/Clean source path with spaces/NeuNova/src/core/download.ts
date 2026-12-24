import { Capacitor, registerPlugin } from '@capacitor/core';
interface NativeFiles {
  save(options: { filename: string; content: string; type: string }): Promise<{ saved: boolean }>;
}
const files = registerPlugin<NativeFiles>('NeuNovaFiles');
export async function downloadText(filename: string, value: string, type = 'application/json') {
  const safeName = filename.replace(/[^a-zA-Z0-9._-]/g, '_');
  if (Capacitor.isNativePlatform()) {
    await files.save({ filename: safeName, content: value, type: type.split(';')[0] });
    return;
  }
  const url = URL.createObjectURL(new Blob([value], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = safeName;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}
