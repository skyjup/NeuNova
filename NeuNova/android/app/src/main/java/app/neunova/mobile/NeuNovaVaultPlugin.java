package app.neunova.mobile;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(name = "NeuNovaVault")
public final class NeuNovaVaultPlugin extends Plugin {
    private KeyStoreVault vault;
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    @Override public void load() { vault = new KeyStoreVault(getContext()); }
    @PluginMethod public void get(PluginCall call) {
        worker.execute(() -> { try {
            JSObject result = new JSObject(); String value = vault.get(call.getString("key"));
            if (value != null) result.put("value", value); call.resolve(result);
        } catch (Exception e) { call.reject("Vault tidak dapat dibuka. Kunci mungkin tidak lagi tersedia; masukkan ulang kredensial."); } });
    }
    @PluginMethod public void set(PluginCall call) {
        worker.execute(() -> { try { vault.set(call.getString("key"), call.getString("value")); call.resolve(); }
            catch (Exception e) { call.reject("Kredensial tidak tersimpan. Android Keystore gagal."); } });
    }
    @PluginMethod public void remove(PluginCall call) {
        worker.execute(() -> { try { vault.remove(call.getString("key")); call.resolve(); }
            catch (Exception e) { call.reject("Penghapusan kredensial gagal."); } });
    }
    @PluginMethod public void setMany(PluginCall call) {
        worker.execute(() -> { try { vault.setMany(call.getArray("entries")); call.resolve(); }
            catch (Exception e) { call.reject("Batch kredensial tidak tersimpan. Periksa Android Keystore dan ruang penyimpanan."); } });
    }
    @PluginMethod public void listKeys(PluginCall call) {
        worker.execute(() -> { try { JSObject result = new JSObject(); result.put("keys", vault.listKeys()); call.resolve(result); }
            catch (Exception e) { call.reject("Daftar lingkup kredensial tidak tersedia."); } });
    }
    @Override protected void handleOnDestroy() { worker.shutdown(); }
}
