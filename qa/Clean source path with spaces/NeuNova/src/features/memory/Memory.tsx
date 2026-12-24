import { Brain, ArrowUpRight, Plus } from 'lucide-react';
import { useLiveQuery } from '../../hooks/useLiveQuery';
import { repo } from '../../database/repositories/repository';
import { PageHeading, EmptyState, Button } from '../../components/common/ui';
import { navigate, useRoute } from '../../app/router';
import { MemoryPanel } from './MemoryPanel';
import { useApp } from '../../app/store';
export default function Memory() {
  const { data: sessions } = useLiveQuery(() => repo.all('sessions'), [], []);
  const { params } = useRoute();
  const id =
    params.get('session') ?? sessions.sort((a, b) => b.lastActivity.localeCompare(a.lastActivity))[0]?.id;
  const session = sessions.find((s) => s.id === id);
  return (
    <div className="page memory-page">
      <PageHeading
        eyebrow="YANG MEMBUAT CERITA TETAP UTUH"
        title="Dunia yang mengingat"
        description="Fakta, hubungan, dan momen penting—dengan sumber dan riwayatnya."
        actions={
          session && (
            <Button variant="secondary" onClick={() => navigate(`/chat/${session.id}`)}>
              Buka cerita
              <ArrowUpRight size={16} />
            </Button>
          )
        }
      />
      {sessions.length ? (
        <>
          <div className="session-scope">
            <Brain size={20} />
            <div>
              <span className="eyebrow">MEMORI KHUSUS SESI</span>
              <select
                aria-label="Pilih sesi memori"
                value={id}
                onChange={(e) => navigate(`/memory?session=${e.target.value}`)}
              >
                {sessions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title}
                  </option>
                ))}
              </select>
            </div>
            <span className="scope-label">Tidak dibagikan dengan sesi lain</span>
          </div>
          {session && <MemoryPanel key={session.id} sessionId={session.id} />}
        </>
      ) : (
        <EmptyState
          icon={<Brain size={30} />}
          title="Setiap cerita meninggalkan jejak"
          description="Mulai sesi untuk membangun memori yang persisten dan terpisah dari cerita lain."
          action={
            <Button onClick={() => useApp.setState({ newSession: true })}>
              <Plus size={16} />
              Mulai sebuah cerita
            </Button>
          }
        />
      )}
    </div>
  );
}
