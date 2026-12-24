// @vitest-environment jsdom
import { test, expect, afterEach, vi } from 'vitest';
import { createElement } from 'react';
import { render, fireEvent, cleanup, waitFor } from '@testing-library/react';
import { Modal } from '../../src/components/dialogs/Modal';
import { ProfileEditor } from '../../src/features/settings/ProfileEditor';
import { useApp } from '../../src/app/store';
import { repo } from '../../src/database/repositories/repository';
import { createSession } from '../../src/sessions/service';
import { ProfileSchema } from '../../src/types/domain';
afterEach(() => {
  cleanup();
  document.body.style.overflow = '';
});
test('dialog labels and keyboard Escape call only topmost close handler, focus returns', async () => {
  const opener = document.createElement('button');
  opener.textContent = 'Open dialogs';
  document.body.append(opener);
  opener.focus();
  const parent = vi.fn(),
    child = vi.fn();
  const view = render(
    createElement(
      'div',
      null,
      createElement(Modal, {
        title: 'Parent',
        onClose: parent,
        children: createElement('button', null, 'Parent action'),
      }),
      createElement(Modal, {
        title: 'Child',
        onClose: child,
        children: createElement('input', { 'aria-label': 'Name' }),
      }),
    ),
  );
  expect(view.getAllByRole('dialog')).toHaveLength(2);
  await waitFor(() => expect(document.activeElement).toBe(view.getByLabelText('Name')));
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(child).toHaveBeenCalledOnce();
  expect(parent).not.toHaveBeenCalled();
  view.unmount();
  expect(document.activeElement).toBe(opener);
  opener.remove();
});
test('session identity form persists useGlobal without mutating global profile', async () => {
  const profile = ProfileSchema.parse({ name: 'Global tester' });
  useApp.setState({ profile });
  const session = await createSession('UI isolation', profile);
  const initial = ProfileSchema.parse({ name: 'Local identity' });
  const view = render(createElement(ProfileEditor, { session, initial, initialUseGlobal: true }));
  expect(view.getByRole('switch').getAttribute('aria-checked')).toBe('true');
  fireEvent.change(view.getByLabelText('Nama tampilan'), { target: { value: 'Session only' } });
  fireEvent.click(view.getByRole('button', { name: 'Simpan identitas' }));
  await waitFor(async () =>
    expect((await repo.forSession('session_profiles', session.id))[0].data.name).toBe('Session only'),
  );
  expect(useApp.getState().profile.name).toBe('Global tester');
  expect((await repo.forSession('session_profiles', session.id))[0].useGlobal).toBe(true);
});
