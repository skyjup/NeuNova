import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { create } from 'zustand';
import { X } from 'lucide-react';
import { Button, ErrorNote, Field, IconButton } from '../common/ui';
let openModals = 0;
export function Modal({
  title,
  subtitle,
  children,
  onClose,
  size = '',
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  onClose: () => void;
  size?: 'wide' | 'small' | '';
}) {
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    openModals++;
    document.body.style.overflow = 'hidden';
    const focus = () =>
      (
        ref.current?.querySelector<HTMLElement>('input:not([hidden]),textarea,select') ??
        ref.current?.querySelector<HTMLElement>('button,[tabindex="0"]')
      )?.focus();
    const timer = setTimeout(focus, 30);
    const key = (e: KeyboardEvent) => {
      if (ref.current !== [...document.querySelectorAll('[data-modal]')].at(-1)) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeRef.current();
      }
      if (e.key === 'Tab') {
        const elements = ref.current?.querySelectorAll<HTMLElement>(
          'button:not([disabled]),input:not([disabled]),textarea:not([disabled]),select:not([disabled]),[tabindex="0"]',
        );
        if (!elements?.length) return;
        const first = elements[0],
          last = elements[elements.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', key);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('keydown', key);
      openModals--;
      if (!openModals) document.body.style.overflow = '';
      previous?.focus();
    };
  }, []);
  return createPortal(
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={ref}
        data-modal
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`modal ${size}`}
      >
        <div className="modal-heading">
          <div>
            <h2>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <IconButton label="Tutup dialog" onClick={onClose}>
            <X size={20} />
          </IconButton>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}
interface AskOptions {
  title: string;
  description: string;
  confirm?: string;
  danger?: boolean;
  input?: { label: string; initial: string; maxLength?: number };
  resolve: (result: string | boolean) => void;
}
const useAsk = create<{ current?: AskOptions }>(() => ({}));
export function confirmAction(title: string, description: string, danger = false) {
  return new Promise<boolean>((resolve) => {
    useAsk.setState({
      current: {
        title,
        description,
        danger,
        confirm: danger ? 'Ya, lanjutkan' : 'Lanjutkan',
        resolve: (value) => resolve(!!value),
      },
    });
  });
}
export function promptText(title: string, label: string, initial = '', maxLength = 120) {
  return new Promise<string | false>((resolve) => {
    useAsk.setState({
      current: {
        title,
        description: '',
        input: { label, initial, maxLength },
        confirm: 'Simpan',
        resolve: (value) => resolve(typeof value === 'string' ? value : false),
      },
    });
  });
}
function AskContent({ options }: { options: AskOptions }) {
  const [value, setValue] = useState(options.input?.initial ?? '');
  const [error, setError] = useState('');
  const close = (result: string | boolean) => {
    useAsk.setState({ current: undefined });
    options.resolve(result);
  };
  return (
    <Modal size="small" title={options.title} onClose={() => close(false)}>
      <div className="modal-body">
        {options.description && <p className="muted">{options.description}</p>}
        {options.input && (
          <Field label={options.input.label}>
            <input
              autoFocus
              value={value}
              maxLength={options.input.maxLength}
              onChange={(e) => setValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && value.trim()) close(value.trim());
              }}
            />
          </Field>
        )}
        <ErrorNote error={error} />
      </div>
      <div className="modal-footer">
        <Button variant="ghost" onClick={() => close(false)}>
          Batal
        </Button>
        <Button
          variant={options.danger ? 'danger' : 'primary'}
          onClick={() => {
            if (options.input && !value.trim()) {
              setError('Isi kolom ini terlebih dahulu.');
              return;
            }
            close(options.input ? value.trim() : true);
          }}
        >
          {options.confirm}
        </Button>
      </div>
    </Modal>
  );
}
export function AskHost() {
  const current = useAsk((s) => s.current);
  return current ? <AskContent key={current.title} options={current} /> : null;
}
