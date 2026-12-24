/** Only rewrite identity/reference fields; narrative prose is never rewritten. */
const references = new Set([
  'id',
  'sessionId',
  'characterId',
  'fromId',
  'toId',
  'memoryId',
  'versionId',
  'entryId',
  'linkId',
  'replyTo',
  'replacesId',
  'sourceMessageId',
  'requestId',
  'nodeId',
  'parentId',
]);
const referenceLists = new Set(['characterIds', 'sourceMessageIds', 'evidence']);
export function remapReferences(value: unknown, ids: Map<string, string>, key = ''): unknown {
  if (typeof value === 'string')
    return references.has(key) || referenceLists.has(key) ? (ids.get(value) ?? value) : value;
  if (Array.isArray(value)) return value.map((v) => remapReferences(v, ids, key));
  if (value && typeof value === 'object')
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, remapReferences(v, ids, k)]));
  return value;
}
