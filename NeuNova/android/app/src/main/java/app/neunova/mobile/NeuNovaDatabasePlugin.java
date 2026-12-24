package app.neunova.mobile;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONArray;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(name = "NeuNovaDatabase")
public final class NeuNovaDatabasePlugin extends Plugin {
    private LocalStore store;
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    @Override public void load() { store = new LocalStore(getContext()); }
    @PluginMethod public void get(PluginCall call) {
        worker.execute(() -> { try {
            String value = store.get(call.getString("table"), call.getString("id")); JSObject result = new JSObject();
            if (value != null) result.put("value", value); call.resolve(result);
        } catch (Exception e) { call.reject("Pembacaan SQLite gagal; data tidak diubah."); } });
    }
    @PluginMethod public void list(PluginCall call) {
        worker.execute(() -> { try {
            JSObject result = new JSObject(); result.put("values", store.list(call.getString("table"), call.getString("sessionId"))); call.resolve(result);
        } catch (Exception e) { call.reject("Kueri SQLite gagal; data tidak diubah."); } });
    }
    @PluginMethod public void commit(PluginCall call) {
        worker.execute(() -> { try {
            store.commit(new JSONArray(call.getString("operations", "[]"))); call.resolve();
        } catch (Exception e) { call.reject("Transaksi SQLite dibatalkan. Periksa skema, referensi, dan ruang penyimpanan."); } });
    }
    @Override protected void handleOnDestroy() { worker.execute(() -> store.close()); worker.shutdown(); }
}
