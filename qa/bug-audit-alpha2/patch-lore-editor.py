from pathlib import Path
p=Path('src/lore/LoreEditor.tsx');s=p.read_text()
s=s.replace('  BookOpen,\n', '  BookOpen,\n  Link2,\n  AlertTriangle,\n',1)
s=s.replace("import { repo, putOp }", "import { repo }")
s=s.replace("schemas, stamp, uid, type LoreEntry", "schemas, stamp, type LoreEntry")
s=s.replace("import { saveLore, removeLore, duplicateLore } from './engine';", "import { saveLore, removeLore, restoreLore, importLocalLore, duplicateLore, loreFields, loreLinkMembers, LoreConflictError } from './engine';\nimport { LoreLinks } from './LoreLinks';")
s=s.replace('  onDelete,\n}:', '  onDelete,\n  onSelect,\n}:',1)
s=s.replace('  onDelete: () => void;\n}', '  onDelete: () => void;\n  onSelect: (id: string) => void;\n}',1)
s=s.replace("  const [history, setHistory] = useState(false);", "  const [history, setHistory] = useState(false);\n  const [linksOpen, setLinksOpen] = useState(false);\n  const [conflict, setConflict] = useState(false);",1)
s=s.replace("  const saved = useRef(JSON.stringify(value));", """  const base = useRef(entry);
  const blocked = useRef(false);
  const inFlight = useRef(false);
  const remote = useRef<LoreEntry | undefined>(undefined);
  const alive = useRef(true);
  const tail = useRef<Promise<unknown>>(Promise.resolve());""",1)
pos=s.index('  const count =',s.index('function SectionEditor'))
s=s[:pos]+"""  const { data: linked } = useLiveQuery(() => loreLinkMembers(entry.id, entry.sessionId), [entry.id, entry.sessionId], []);
"""+s[pos:]
start=s.index('  const update = (patch:',s.index('function SectionEditor'))
end=s.index("  const undoRedo =",start)
s=s[:start]+'''  const install = (next: LoreEntry, resetUndo = false) => {
    base.current = next;
    current.current = next;
    dirty.current = false;
    blocked.current = false;
    if (resetUndo) { undo.current = []; redo.current = []; }
    if (alive.current) { setValue(next); setState('Tersimpan'); setError(''); setConflict(false); }
  };
  const reconcile = (next: LoreEntry) => {
    if (next.version <= base.current.version) return;
    if (dirty.current && JSON.stringify(loreFields(next)) !== JSON.stringify(loreFields(current.current))) {
      remote.current = next;
      blocked.current = true;
      if (alive.current) { setConflict(true); setState('Konflik revisi'); setError('Ada revisi baru di tab atau percakapan tertaut. Drafmu tidak ditimpa dan belum disimpan.'); }
    } else install(next, true);
  };
  useEffect(() => {
    if (inFlight.current) remote.current = entry;
    else reconcile(entry);
  }, [entry]);
  const update = (patch: Partial<LoreEntry>) => {
    undo.current.push(current.current);
    if (undo.current.length > 60) undo.current.shift();
    redo.current = [];
    const next = { ...current.current, ...patch };
    current.current = next;
    dirty.current = true;
    setValue(next);
    setState(blocked.current ? 'Konflik revisi' : 'Menyimpan…');
  };
  const persist = (): Promise<LoreEntry> => {
    const job = tail.current.catch(() => undefined).then(async () => {
      if (deleted.current || !dirty.current) return base.current;
      if (blocked.current) throw new LoreConflictError('Selesaikan konflik revisi terlebih dahulu.', remote.current);
      const snapshot = current.current;
      inFlight.current = true;
      try {
        const saved = await saveLore({ ...snapshot, version: base.current.version }, limit);
        base.current = saved;
        if (current.current === snapshot) install(saved);
        else {
          const pending = { ...current.current, version: saved.version, updatedAt: saved.updatedAt, linkId: saved.linkId };
          current.current = pending;
          if (alive.current) { setValue(pending); setError(''); }
        }
        return saved;
      } catch (e) {
        if (e instanceof LoreConflictError) {
          blocked.current = true;
          remote.current = e.latest;
          if (alive.current) setConflict(true);
        }
        if (alive.current) { setState('Belum tersimpan'); setError(redact(e)); }
        throw e;
      } finally {
        inFlight.current = false;
        const pending = remote.current;
        remote.current = undefined;
        if (pending) reconcile(pending);
      }
    });
    tail.current = job;
    return job;
  };
  const persistRef = useRef(persist);
  persistRef.current = persist;
  useEffect(() => {
    if (!dirty.current || conflict) return;
    const timer = setTimeout(() => void persistRef.current().catch(e => useApp.getState().toast(`Lore belum tersimpan: ${redact(e)}`, 'error')), 650);
    return () => clearTimeout(timer);
  }, [value, conflict]);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      if (dirty.current && !blocked.current && !deleted.current)
        void persistRef.current().catch(e => useApp.getState().toast(`Lore belum tersimpan: ${redact(e)}`, 'error'));
    };
  }, []);
'''+s[end:]
s=s.replace("                  dirty.current = false;\n                  deleted.current = true;\n                  await removeLore(current.current);", "                  await persistRef.current();\n                  await removeLore(current.current);\n                  dirty.current = false;\n                  deleted.current = true;",1)
s=s.replace("                    'Versi sebelumnya tetap ada dalam riwayat sesi.',", "                    'Versi terbaru tetap ada dalam riwayat sesi. Jika tertaut, bagian di percakapan lain tidak ikut dihapus.',",1)
# Insert scope bar and conflict resolution above the title field, retaining existing layout and controls.
needle='''      <input
        className="lore-title-input"'''
insert='''      <div className="lore-linkbar">
        <span>{linked.length > 1 ? <Link2 size={15} /> : <Shield size={15} />}
          {linked.length > 1 ? `Lore tertaut · ${linked.length} percakapan` : 'Lore lokal · hanya percakapan ini'}
        </span>
        <Button variant="ghost" disabled={conflict} onClick={() => void run(async () => { await persistRef.current(); setLinksOpen(true); })}>
          <Link2 size={14} />{linked.length > 1 ? 'Kelola tautan' : 'Tautkan lore'}
        </Button>
      </div>
      {linked.length > 1 && <p className="small muted lore-link-impact">Perubahan bagian ini tersinkron ke: {linked.filter(p => p.entry.sessionId !== entry.sessionId).map(p => p.session.title).join(', ')}. Memori tetap terpisah.</p>}
      {conflict && <div className="lore-conflict" role="alert">
        <strong><AlertTriangle size={16} />Draf belum disimpan karena revisi berubah</strong>
        <p>Jangan tutup editor sebelum menyimpan draf sebagai bagian baru atau memilih revisi terbaru. Tidak ada versi yang ditimpa otomatis.</p>
        <div className="inline-actions">
          <Button variant="secondary" onClick={() => void run(async () => {
            if (!await confirmAction('Muat revisi terbaru?', 'Isian draf ini akan diganti. Pilih Simpan draf sebagai bagian baru jika ingin mempertahankannya.')) return;
            const latest = await repo.get('lore_entries', entry.id, entry.sessionId);
            if (!latest) throw new Error('Bagian sudah dihapus. Simpan draf sebagai bagian baru untuk mempertahankannya.');
            install(latest, true);
          })}>Muat revisi terbaru</Button>
          <Button onClick={() => void run(async () => {
            const copy = await saveLore(schemas.lore_entries.parse({ ...stamp(), sessionId: entry.sessionId, ...loreFields(current.current), title: `${current.current.title.slice(0, 150)} · draf` }), limit);
            dirty.current = false; blocked.current = false;
            onSelect(copy.id);
          }, 'Draf disimpan sebagai lore lokal baru; revisi sebelumnya tidak diubah.')}>Simpan draf sebagai bagian baru</Button>
        </div>
      </div>}
      <input
        className="lore-title-input"'''
assert needle in s;s=s.replace(needle,insert,1)
s=s.replace("      {history && (\n        <Modal", "      {linksOpen && <LoreLinks entry={value} onClose={() => setLinksOpen(false)} />}\n      {history && (\n        <Modal",1)
s=s.replace("              const total = [...entries, ...lore].reduce((n, e) => n + e.content.length, 0);\n              if (total > limit) throw new Error('Gabungan lore melebihi kapasitas sesi.');\n",'')
s=s.replace("                await repo.transaction(\n                  lore.map((l) => putOp('lore_entries', { ...l, id: uid(), sessionId })),\n                );", "                await importLocalLore(lore, sessionId, limit);")
s=s.replace("            onDelete={() => setSelected(undefined)}", "            onDelete={() => setSelected(undefined)}\n            onSelect={setSelected}",1)
start=s.index('                        await saveLore(',s.index('<Modal title="Bagian yang dihapus"'))
end=s.index('                        setRecycle(false);',start)
s=s[:start]+"                        await restoreLore(v.id, sessionId, limit);\n"+s[end:]
s=s.replace("<Modal title=\"Bagian yang dihapus\" onClose", "<Modal title=\"Bagian yang dihapus\" subtitle=\"Pemulihan membuat bagian lokal; tautan lama tidak diaktifkan otomatis.\" onClose")
p.write_text(s)
p=Path('src/features/chat/Inspector.tsx');s=p.read_text().replace('subtitle="Ruang di balik cerita. Semua perubahan hanya berlaku untuk sesi ini."','subtitle="Memori dan data cerita khusus sesi ini. Hanya lore yang kamu tautkan manual yang tersinkron."');p.write_text(s)
