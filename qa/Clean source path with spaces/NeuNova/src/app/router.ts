import { useSyncExternalStore } from 'react';
const subscribe = (callback: () => void) => {
  window.addEventListener('hashchange', callback);
  return () => window.removeEventListener('hashchange', callback);
};
export function useRoute() {
  const hash = useSyncExternalStore(
    subscribe,
    () => window.location.hash,
    () => '#/',
  );
  const value = hash.replace(/^#/, '') || '/';
  const [path, search = ''] = value.split('?');
  return { path, parts: path.split('/').filter(Boolean), params: new URLSearchParams(search) };
}
export function navigate(path: string) {
  window.location.hash = path;
}
