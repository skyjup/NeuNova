import { useRef } from 'react';
import { Check, ImagePlus, X } from 'lucide-react';
import { useApp } from '../../app/store';
import { saveSettings } from '../../app/bootstrap';
import { THEMES } from '../../themes/engine';
import type { Settings } from '../../types/domain';
import { Field, Button, useAction } from '../../components/common/ui';
export function AppearanceSettings() {
  const settings = useApp((s) => s.settings);
  const { run } = useAction();
  const input = useRef<HTMLInputElement>(null);
  const custom = settings.customTheme;
  const set = (patch: Partial<Settings['customTheme']>) =>
    void run(() =>
      saveSettings({
        ...useApp.getState().settings,
        customTheme: { ...useApp.getState().settings.customTheme, ...patch },
      }),
    );
  return (
    <div className="settings-section">
      <div className="section-intro">
        <div className="eyebrow">BUAT TERASA SEPERTI MILIKMU</div>
        <h2>Suasana yang sesuai ceritamu</h2>
        <p>Perubahan langsung terlihat dan disimpan di perangkat ini.</p>
      </div>
      <div className="theme-grid">
        {THEMES.map((t) => (
          <button
            className={`theme-swatch ${settings.theme === t.id ? 'selected' : ''}`}
            onClick={() => void run(() => saveSettings({ ...settings, theme: t.id }))}
            key={t.id}
          >
            <span className="theme-swatch-preview" style={{ background: t.background }}>
              <span style={{ background: t.surface }} />
              <i style={{ background: t.accent }} />
              <span style={{ color: t.text }}>Aa</span>
              {settings.theme === t.id && <Check size={17} style={{ color: t.accent }} />}
            </span>
            <strong>{t.name}</strong>
          </button>
        ))}
      </div>
      {settings.theme === 'custom' && (
        <div className="settings-block">
          <h3>Palet personal</h3>
          <div className="color-grid">
            {(
              [
                ['background', 'Latar'],
                ['surface', 'Permukaan'],
                ['accent', 'Aksen utama'],
                ['secondary', 'Aksen kedua'],
                ['text', 'Teks'],
                ['border', 'Garis'],
              ] as const
            ).map(([key, label]) => (
              <Field key={key} label={label}>
                <div className="color-input">
                  <input type="color" value={custom[key]} onChange={(e) => set({ [key]: e.target.value })} />
                  <span>{custom[key]}</span>
                </div>
              </Field>
            ))}
          </div>
        </div>
      )}
      <div className="settings-block">
        <h3>Tipografi & bentuk</h3>
        <div className="form-grid">
          <Field label="Font">
            <select value={custom.font} onChange={(e) => set({ font: e.target.value as typeof custom.font })}>
              <option value="Inter">Inter · Modern</option>
              <option value="serif">Serif · Editorial</option>
              <option value="system-ui">Font sistem</option>
            </select>
          </Field>
          <Field label={`Ukuran teks · ${custom.fontSize}px`}>
            <input
              type="range"
              min={12}
              max={20}
              value={custom.fontSize}
              onChange={(e) => set({ fontSize: +e.target.value })}
            />
          </Field>
          <Field label={`Sudut elemen · ${custom.radius}px`}>
            <input
              type="range"
              min={0}
              max={28}
              value={custom.radius}
              onChange={(e) => set({ radius: +e.target.value })}
            />
          </Field>
          <Field label="Gerakan">
            <select
              value={custom.animation}
              onChange={(e) => set({ animation: e.target.value as typeof custom.animation })}
            >
              <option value="full">Halus</option>
              <option value="reduced">Dikurangi</option>
              <option value="none">Tanpa animasi</option>
            </select>
          </Field>
          <Field label="Tampilan percakapan">
            <select
              value={custom.chatStyle}
              onChange={(e) => set({ chatStyle: e.target.value as typeof custom.chatStyle })}
            >
              <option value="editorial">Editorial · Ruang untuk membaca</option>
              <option value="bubbles">Bubble · Percakapan ringkas</option>
            </select>
          </Field>
        </div>
      </div>
      <div className="settings-block">
        <h3>Wallpaper & permukaan</h3>
        <input
          ref={input}
          type="file"
          hidden
          accept="image/png,image/jpeg,image/webp"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            void run(async () => {
              if (file.size > 700000) throw new Error('Maksimum wallpaper 700 KB.');
              const reader = new FileReader();
              const data = await new Promise<string>((resolve, reject) => {
                reader.onload = () => resolve(String(reader.result));
                reader.onerror = reject;
                reader.readAsDataURL(file);
              });
              await saveSettings({ ...settings, customTheme: { ...custom, wallpaper: data } });
            });
          }}
        />
        <div className="inline-actions">
          <Button variant="secondary" onClick={() => input.current?.click()}>
            <ImagePlus size={16} />
            {custom.wallpaper ? 'Ganti wallpaper' : 'Pilih wallpaper lokal'}
          </Button>
          {custom.wallpaper && (
            <Button variant="ghost" onClick={() => set({ wallpaper: '' })}>
              <X size={16} />
              Hapus
            </Button>
          )}
        </div>
        <div className="form-grid range-grid">
          <Field label={`Intensitas latar · ${Math.round(custom.intensity * 100)}%`}>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={custom.intensity}
              onChange={(e) => set({ intensity: +e.target.value })}
            />
          </Field>
          <Field label={`Opasitas permukaan · ${Math.round(custom.transparency * 100)}%`}>
            <input
              type="range"
              min={0.2}
              max={1}
              step={0.05}
              value={custom.transparency}
              onChange={(e) => set({ transparency: +e.target.value })}
            />
          </Field>
          <Field label={`Blur · ${custom.blur}px`}>
            <input
              type="range"
              min={0}
              max={24}
              value={custom.blur}
              onChange={(e) => set({ blur: +e.target.value })}
            />
          </Field>
        </div>
      </div>
    </div>
  );
}
