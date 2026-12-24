import { repo, putOp } from '../database/repositories/repository';
import { defaultNodes, defaultSettings } from '../types/defaults';
import { now, stamp, type Settings, type Profile } from '../types/domain';
import { BUILTIN_STORIES } from './seed';
import { useApp } from './store';
import { redact } from '../core/security/redact';
let initialization: Promise<void> | undefined;
export async function bootstrap() {
  return (initialization ??= repo
    .locked('bootstrap', async () => {
      const existing = await repo.get('app_settings', 'settings');
      const settings = existing ?? defaultSettings();
      if (!existing)
        await repo.transaction([
          putOp('app_settings', settings),
          putOp('profiles', { ...stamp(), id: 'me', data: useApp.getState().profile }),
          ...defaultNodes(settings).map((n) => putOp('node_configs', n)),
          ...BUILTIN_STORIES.map((s) => putOp('imported_assets', s)),
        ]);
      const profile = await repo.get('profiles', 'me');
      for (const session of await repo.all('sessions')) {
        const recover = async () => {
          const interrupted = (await repo.forSession('messages', session.id)).filter(
            (m) => m.status === 'streaming',
          );
          await repo.transaction(
            interrupted.map((m) =>
              m.replacesId
                ? { type: 'delete' as const, table: 'messages' as const, id: m.id }
                : putOp('messages', {
                    ...m,
                    status: 'cancelled' as const,
                    error: 'Generasi terhenti ketika aplikasi ditutup.',
                    updatedAt: now(),
                  }),
            ),
          );
        };
        if (typeof navigator !== 'undefined' && navigator.locks)
          await navigator.locks.request(
            `neunova:generation:${session.id}`,
            { ifAvailable: true },
            async (lock) => {
              if (lock) await recover();
            },
          );
        else await recover();
      }
      const recoverQueue = async () => {
        for (const session of await repo.all('sessions')) {
          const jobs = (await repo.forSession('task_queue', session.id)).filter(
            (j) => j.status === 'working',
          );
          await repo.transaction(
            jobs.map((j) =>
              putOp('task_queue', {
                ...j,
                status: 'failed' as const,
                error: 'Tugas terputus. Tinjau dan ulangi dari Cortex.',
                updatedAt: now(),
              }),
            ),
          );
        }
      };
      if (typeof navigator !== 'undefined' && navigator.locks)
        await navigator.locks.request('neunova:maintenance-worker', { ifAvailable: true }, async (lock) => {
          if (lock) await recoverQueue();
        });
      else await recoverQueue();
      const nodes = await repo.all('node_configs');
      const busy = (
        await Promise.all(
          (await repo.all('sessions')).map(
            async (s) =>
              (await repo.forSession('messages', s.id)).some((m) => m.status === 'streaming') ||
              (await repo.forSession('task_queue', s.id)).some((j) => j.status === 'working'),
          ),
        )
      ).some(Boolean);
      if (!busy)
        await repo.transaction(
          nodes
            .filter((n) => n.status === 'WORKING' || n.status === 'PENDING')
            .map((n) =>
              putOp('node_configs', { ...n, status: n.enabled ? ('READY' as const) : ('DISABLED' as const) }),
            ),
        );
      useApp.setState({ ready: true, settings, profile: profile?.data ?? useApp.getState().profile });
    })
    .catch((error) => {
      useApp.setState({ fatal: redact(error) });
      throw error;
    }));
}
export async function saveSettings(settings: Settings) {
  const next = { ...settings, updatedAt: now() };
  await repo.put('app_settings', next);
  useApp.getState().setSettings(next);
}
export async function saveProfile(profile: Profile) {
  const previous = await repo.get('profiles', 'me');
  await repo.put('profiles', { ...(previous ?? stamp()), id: 'me', data: profile, updatedAt: now() });
  useApp.getState().setProfile(profile);
}
