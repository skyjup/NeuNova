from pathlib import Path
p=Path('src/ai/orchestrator/chat.ts')
s=p.read_text()
s=s.replace("import { now, stamp, schemas, type Message, type Settings }", "import { now, stamp, schemas, type Message, type Settings }")
s=s.replace("import { repo, putOp } from '../../database/repositories/repository';", "import { repo, putOp } from '../../database/repositories/repository';\nimport type { Operation } from '../../database/driver';")
s=s.replace("  existingUser?: Message,\n) {", "  existingUser?: Message,\n  replacing?: Message,\n) {")
s=s.replace("    controller.signal.throwIfAborted();\n    const user =", """    controller.signal.throwIfAborted();
    if (existingUser && (existingUser.sessionId !== sessionId || existingUser.role !== 'user'))
      throw new Error('Pesan sumber di luar percakapan.');
    if (replacing) {
      const stored = await repo.get('messages', replacing.id, sessionId);
      const transcript = await repo.forSession('messages', sessionId);
      if (!stored || stored.role !== 'assistant' || stored.replyTo !== existingUser?.id ||
          stored.updatedAt !== replacing.updatedAt || stored.content !== replacing.content ||
          transcript.some(m => m.createdAt > stored.createdAt))
        throw new Error('Respons berubah. Muat ulang sebelum membuat ulang respons terakhir.');
    }
    const user =""",1)
s=s.replace("      replyTo: user.id,\n    });", "      replyTo: user.id,\n      ...(replacing ? { replacesId: replacing.id } : {}),\n    });",1)
s=s.replace("        existingUser?.id,\n      );", "        existingUser?.id,\n        repo,\n        replacing ? [replacing.id] : [],\n      );",1)
s=s.replace("        if (!current) throw new Error('Sesi tidak ditemukan.');\n        controller.signal.throwIfAborted();", "        if (!current) throw new Error('Sesi tidak ditemukan.');\n        if (current.continuityEpoch !== session.continuityEpoch)\n          throw new Error('Percakapan berubah; coba lagi.');\n        controller.signal.throwIfAborted();",1)
s=s.replace("        controller.signal.throwIfAborted();\n        await repo.transaction([\n          putOp('messages', {", """        controller.signal.throwIfAborted();
        const original = replacing ? await repo.get('messages', replacing.id, sessionId) : undefined;
        if (replacing && (!original || original.updatedAt !== replacing.updatedAt || original.content !== replacing.content))
          throw new Error('Respons lama berubah. Pengganti tidak diterapkan.');
        await repo.locked(`memory:${sessionId}`, async () => {
        const memoryOps = replacing ? await invalidatedMemoryOperations(sessionId, new Set([replacing.id])) : [];
        controller.signal.throwIfAborted();
        await repo.transaction([
          ...(replacing ? [{ type: 'delete' as const, table: 'messages' as const, id: replacing.id }] : []),
          ...memoryOps,
          putOp('messages', {""",1)
s=s.replace("            status: 'complete',\n            reviews,", "            status: 'complete',\n            replacesId: undefined,\n            reviews,",1)
s=s.replace("            completedRounds: latest.completedRounds + 1,", "            completedRounds: latest.completedRounds + 1 - (original?.status === 'complete' ? 1 : 0),\n            continuityEpoch: latest.continuityEpoch + (replacing ? 1 : 0),",1)
s=s.replace("        ]);\n      });\n    } catch (error)", "        ]);\n        });\n      });\n    } catch (error)",1)
s=s.replace("        if (stored)\n          await repo.put('messages', {", """        if (stored && replacing) {
          // Failed/cancelled replacement is provisional only: never remove or downgrade the original.
          await repo.remove('messages', assistant.id, sessionId);
        } else if (stored)
          await repo.put('messages', {""",1)
s=s.replace("      if (!controller.signal.aborted) throw error;\n      return;", """      if (replacing)
        useApp.getState().toast('Regenerasi tidak diterapkan. Jawaban lama dan memorinya tetap tersimpan.', 'info');
      if (!controller.signal.aborted) throw error;
      return;""",1)
start=s.index('    const memoryOps = [];',s.index('export async function invalidateConversation'))
end=s.index('    const keep = messages.filter', start)
old=s[start:end]
helper=old.replace('    const memoryOps = [];','  const memoryOps: Operation[] = [];').replace('removed.has(id)','removed.has(id)')
helper='async function invalidatedMemoryOperations(sessionId: string, removed: Set<string>): Promise<Operation[]> {\n'+helper+'  return memoryOps;\n}\n'
s=s[:start]+"    await repo.locked(`memory:${sessionId}`, async () => {\n    const memoryOps = await invalidatedMemoryOperations(sessionId, removed);\n"+s[end:]
s=s.replace("    ]);\n  });\n}\nexport async function regenerate", "    ]);\n    });\n  });\n}\nexport async function regenerate",1)
s=s.replace("export async function invalidateConversation",helper+"export async function invalidateConversation",1)
s=s.replace("  await invalidateConversation(message.sessionId, message.id);\n  await sendMessage(message.sessionId, user.content, settings, user.mode, user);", "  await sendMessage(message.sessionId, user.content, settings, user.mode, user, message);")
p.write_text(s)
p=Path('src/types/domain.ts'); s=p.read_text().replace("    replyTo: id.optional(),", "    replyTo: id.optional(),\n    replacesId: id.optional(),"); p.write_text(s)
p=Path('src/core/remap.ts'); s=p.read_text().replace("  'replyTo',", "  'replyTo',\n  'replacesId',"); p.write_text(s)
p=Path('src/import-export/packages.ts'); s=p.read_text().replace("        if ('replyTo' in v && v.replyTo) check(v.replyTo, v.sessionId, 'messages', true);", "        if ('replyTo' in v && v.replyTo) check(v.replyTo, v.sessionId, 'messages', true);\n        if ('replacesId' in v && v.replacesId) check(v.replacesId, v.sessionId, 'messages', true);"); p.write_text(s)
p=Path('src/app/bootstrap.ts'); s=p.read_text().replace("            interrupted.map((m) =>\n              putOp('messages', {", "            interrupted.map((m) => m.replacesId\n              ? { type: 'delete' as const, table: 'messages' as const, id: m.id }\n              : putOp('messages', {"); p.write_text(s)
