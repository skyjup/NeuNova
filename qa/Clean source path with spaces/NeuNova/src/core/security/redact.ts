const secrets = new Set<string>();
export function registerSecret(secret: string) {
  if (secret) secrets.add(secret);
}
export function forgetSecret(secret: string) {
  secrets.delete(secret);
}
export function redact(value: unknown): string {
  let message = value instanceof Error ? value.message : String(value);
  for (const secret of secrets) message = message.split(secret).join('[REDACTED]');
  return message
    .replace(/authorization\s*[:=]\s*Bearer\s+[^\s,;]+/gi, 'authorization: [REDACTED]')
    .replace(/(AIza[\w-]{20,}|sk-[\w-]{12,}|gsk_[\w-]{12,})/g, '[REDACTED]')
    .replace(/(authorization|x-goog-api-key|api[_-]?key)\s*[:=]\s*[^\s,;]+/gi, '$1: [REDACTED]')
    .slice(0, 1800);
}
