package app.neunova.mobile;

import android.app.Activity;
import android.content.Intent;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/** Explicit user-chosen destination; no broad filesystem/storage permission. */
@CapacitorPlugin(name = "NeuNovaFiles")
public final class NeuNovaFilesPlugin extends Plugin {
    @PluginMethod public void save(PluginCall call) {
        String content = call.getString("content");
        if (content == null || content.getBytes(StandardCharsets.UTF_8).length > 26 * 1024 * 1024) { call.reject("File terlalu besar."); return; }
        String type = "text/csv".equals(call.getString("type")) ? "text/csv" : "application/json";
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(type);
        intent.putExtra(Intent.EXTRA_TITLE, call.getString("filename", "neunova.json").replaceAll("[^a-zA-Z0-9._-]", "_"));
        startActivityForResult(call, intent, "fileChosen");
    }
    @ActivityCallback private void fileChosen(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null || result.getData().getData() == null) { call.reject("Ekspor dibatalkan."); return; }
        bridge.execute(() -> {
            try (OutputStream stream = getContext().getContentResolver().openOutputStream(result.getData().getData(), "wt")) {
                if (stream == null) throw new IllegalStateException("No stream");
                stream.write(call.getString("content", "").getBytes(StandardCharsets.UTF_8)); stream.flush(); call.resolve(new JSObject().put("saved", true));
            } catch (Exception e) { call.reject("Tidak dapat menulis file ekspor."); }
        });
    }
}
