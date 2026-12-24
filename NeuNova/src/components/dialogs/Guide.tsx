import { Sparkles, KeyRound, BookOpen, ShieldCheck, ArrowRight } from 'lucide-react';
import { Modal } from './Modal';
import { Button } from '../common/ui';
import { NovaMark } from '../common/Brand';
import { useApp } from '../../app/store';
import { navigate } from '../../app/router';
export function Guide() {
  const close = () => useApp.setState({ guideOpen: false });
  return (
    <Modal
      title="Selamat datang di NeuNova"
      subtitle="Dunia kompleks. Pengalaman bercerita yang natural."
      onClose={close}
    >
      <div className="modal-body guide-body">
        <NovaMark size={74} orbit />
        <h2>
          Mulai kecil.
          <br />
          Biarkan imajinasi berkembang.
        </h2>
        <div className="guide-step">
          <span>01</span>
          <div>
            <h3>
              <Sparkles size={17} />
              Pilih titik awal
            </h3>
            <p>
              Jelajahi dunia original atau buat cerita kosong. Setiap sesi memiliki identitas, lore, dan
              memori terpisah.
            </p>
          </div>
        </div>
        <div className="guide-step">
          <span>02</span>
          <div>
            <h3>
              <KeyRound size={17} />
              Hubungkan provider
            </h3>
            <p>
              Tempel semua kunci sekaligus lewat kolom JSON di Provider AI. T1–T13 berisi 39 kunci, tanpa
              kunci Cortex. Tambahkan stage berikutnya kapan saja; model bisa diganti dan diuji.
            </p>
          </div>
        </div>
        <div className="guide-step">
          <span>03</span>
          <div>
            <h3>
              <BookOpen size={17} />
              Jadikan ceritanya milikmu
            </h3>
            <p>
              Gunakan tanda kutip untuk dialog, tanda * untuk aksi, dan OOC untuk arahan. Kirim “-” untuk
              melanjutkan dunia tanpa menambah tindakan pemain.
            </p>
          </div>
        </div>
        <p className="info-note">
          <ShieldCheck size={19} />
          Data cerita tersimpan lokal. AI memerlukan internet dan mengirim konteks terpilih ke provider.
          Simpan cadangan secara rutin.
        </p>
      </div>
      <div className="modal-footer">
        <Button variant="ghost" onClick={close}>
          Aku mengerti
        </Button>
        <Button
          onClick={() => {
            close();
            navigate('/settings?tab=providers');
          }}
        >
          Atur provider
          <ArrowRight size={16} />
        </Button>
      </div>
    </Modal>
  );
}
