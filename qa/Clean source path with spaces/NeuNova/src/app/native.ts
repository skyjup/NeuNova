import { Capacitor } from '@capacitor/core';
import { App as NativeApp } from '@capacitor/app';
import { Keyboard } from '@capacitor/keyboard';
import { useApp } from './store';
export async function setupNative() {
  if (!Capacitor.isNativePlatform()) return () => undefined;
  let keyboardOpen = false;
  const show = await Keyboard.addListener('keyboardDidShow', () => {
    keyboardOpen = true;
  });
  const hide = await Keyboard.addListener('keyboardDidHide', () => {
    keyboardOpen = false;
  });
  const pause = await NativeApp.addListener('appStateChange', ({ isActive }) => {
    if (!isActive) window.dispatchEvent(new Event('neunova:pause'));
  });
  const back = await NativeApp.addListener('backButton', ({ canGoBack }) => {
    if (keyboardOpen) {
      void Keyboard.hide();
      return;
    }
    if (document.querySelector('[data-modal]')) {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      return;
    }
    const overlay = document.querySelector<HTMLElement>('.menu-scrim');
    if (overlay) {
      overlay.click();
      return;
    }
    if (useApp.getState().mobileMenu) {
      useApp.setState({ mobileMenu: false });
      return;
    }
    if (window.location.hash && window.location.hash !== '#/') {
      if (canGoBack) window.history.back();
      else window.location.hash = '/';
      return;
    }
    void NativeApp.exitApp();
  });
  return () => {
    void show.remove();
    void hide.remove();
    void back.remove();
    void pause.remove();
  };
}
