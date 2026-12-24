package app.neunova.mobile;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import org.json.JSONArray;
import org.json.JSONObject;
import java.util.HashSet;
import java.util.Map;

/** AES-GCM key is non-exportable; hardware backing depends on the device. */
final class KeyStoreVault {
    private static final String ALIAS = "NeuNova.Credentials.v1";
    private final SharedPreferences storage;
    KeyStoreVault(Context context) { storage = context.getSharedPreferences("neunova-vault", Context.MODE_PRIVATE); }
    private synchronized SecretKey key() throws Exception {
        KeyStore store = KeyStore.getInstance("AndroidKeyStore"); store.load(null);
        if (!store.containsAlias(ALIAS)) {
            KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
            generator.init(new KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).setKeySize(256).build());
            generator.generateKey();
        }
        return (SecretKey) store.getKey(ALIAS, null);
    }
    private String validate(String name) {
        if (name == null || !name.matches("[\\w.\\-:]{1,160}:(gemini|openrouter|groq)")) throw new IllegalArgumentException("Invalid scope");
        return name;
    }
    void set(String name, String value) throws Exception {
        setMany(new JSONArray().put(new JSONObject().put("key", name).put("value", value)));
    }
    /** Validate/encrypt the whole batch before one SharedPreferences commit. */
    synchronized void setMany(JSONArray entries) throws Exception {
        if (entries == null || entries.length() > 3000) throw new IllegalArgumentException("Invalid batch");
        SharedPreferences.Editor editor = storage.edit();
        HashSet<String> touched = new HashSet<>();
        Map<String, ?> previous = storage.getAll();
        for (int index = 0; index < entries.length(); index++) {
            JSONObject entry = entries.getJSONObject(index);
            String name = validate(entry.getString("key"));
            String value = entry.getString("value");
            if (value.length() > 4096 || !touched.add(name)) throw new IllegalArgumentException("Invalid credential batch");
            if (value.isEmpty()) { editor.remove(name); continue; }
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding"); cipher.init(Cipher.ENCRYPT_MODE, key());
            cipher.updateAAD(name.getBytes(StandardCharsets.UTF_8));
            String encrypted = Base64.encodeToString(cipher.getIV(), Base64.NO_WRAP) + ":" +
                Base64.encodeToString(cipher.doFinal(value.getBytes(StandardCharsets.UTF_8)), Base64.NO_WRAP);
            editor.putString(name, encrypted);
        }
        if (!editor.commit()) {
            SharedPreferences.Editor rollback = storage.edit();
            for (String name : touched) {
                Object old = previous.get(name);
                if (old instanceof String) rollback.putString(name, (String) old); else rollback.remove(name);
            }
            rollback.commit();
            throw new IllegalStateException("Vault storage failed");
        }
    }
    JSONArray listKeys() {
        JSONArray result = new JSONArray();
        for (String name : storage.getAll().keySet()) {
            try { result.put(validate(name)); } catch (IllegalArgumentException ignored) { }
        }
        return result;
    }
    String get(String name) throws Exception {
        validate(name); String data = storage.getString(name, null); if (data == null) return null;
        String[] parts = data.split(":", 2); Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.DECRYPT_MODE, key(), new GCMParameterSpec(128, Base64.decode(parts[0], Base64.NO_WRAP)));
        cipher.updateAAD(name.getBytes(StandardCharsets.UTF_8));
        return new String(cipher.doFinal(Base64.decode(parts[1], Base64.NO_WRAP)), StandardCharsets.UTF_8);
    }
    void remove(String name) { if (!storage.edit().remove(validate(name)).commit()) throw new IllegalStateException("Vault storage failed"); }
}
