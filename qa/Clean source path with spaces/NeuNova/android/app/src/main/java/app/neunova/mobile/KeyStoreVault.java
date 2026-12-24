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
        validate(name); if (value == null || value.length() > 4096) throw new IllegalArgumentException("Invalid credential");
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding"); cipher.init(Cipher.ENCRYPT_MODE, key());
        cipher.updateAAD(name.getBytes(StandardCharsets.UTF_8));
        String encrypted = Base64.encodeToString(cipher.getIV(), Base64.NO_WRAP) + ":" +
            Base64.encodeToString(cipher.doFinal(value.getBytes(StandardCharsets.UTF_8)), Base64.NO_WRAP);
        if (!storage.edit().putString(name, encrypted).commit()) throw new IllegalStateException("Vault storage failed");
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
