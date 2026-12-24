import { repo, type Repository } from '../../database/repositories/repository';
import { vault } from '../../core/security/vault';
import { PRIMARY_TASKS } from '../../types/defaults';
import type { NodeConfig, Provider } from '../../types/domain';
const cursor = new Map<string, number>();
/** Keys are private. Only stage numbers and node metadata are used for eligibility. */
export async function eligibleStageNodes(
  provider: Provider,
  task = PRIMARY_TASKS[provider],
  sessionId?: string,
  repository: Repository = repo,
) {
  const stages = new Set(await vault.stageNumbers(provider));
  const override = sessionId ? await vault.hasOwn(provider, sessionId) : false;
  return (await repository.all('node_configs'))
    .filter(
      (n) => n.provider === provider && n.task === task && n.enabled && (stages.has(n.slot) || override),
    )
    .sort((a, b) => b.priority - a.priority || a.slot - b.slot);
}
export async function hasTaskKey(provider: Provider, sessionId?: string): Promise<boolean> {
  return (await eligibleStageNodes(provider, PRIMARY_TASKS[provider], sessionId)).length > 0;
}
/** Round-robin only within highest-priority ready stages. Never rotate keys as an error/429 retry. */
export function selectStageNode(nodes: NodeConfig[], scope: string): NodeConfig | undefined {
  if (!nodes.length) return;
  const top = Math.max(...nodes.map((n) => n.priority));
  const group = nodes.filter((n) => n.priority === top).sort((a, b) => a.slot - b.slot);
  const last = cursor.get(scope) ?? 0;
  const selected = group.find((n) => n.slot > last) ?? group[0];
  cursor.set(scope, selected.slot);
  return selected;
}
