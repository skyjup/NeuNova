package app.neunova.mobile;

import android.content.Context;
import androidx.test.platform.app.InstrumentationRegistry;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Test;
import org.junit.runner.RunWith;
import static org.junit.Assert.*;

@RunWith(AndroidJUnit4.class)
public class StorageInstrumentedTest {
    private JSONObject op(String table, String id, String session) throws Exception {
        JSONObject value = new JSONObject().put("id", id).put("updatedAt", "2026-12-23T00:00:00.000Z");
        if (session != null) value.put("sessionId", session);
        return new JSONObject().put("type", "put").put("table", table).put("value", value);
    }
    @Test public void scopeTransactionAndCascade() throws Exception {
        Context context = InstrumentationRegistry.getInstrumentation().getTargetContext(); context.deleteDatabase("neunova-test.db");
        LocalStore db = new LocalStore(context, "neunova-test.db");
        try {
            db.commit(new JSONArray().put(op("sessions", "s1", null)).put(op("sessions", "s2", null)).put(op("messages", "m1", "s1")));
            assertEquals(1, db.list("messages", "s1").length()); assertEquals(0, db.list("messages", "s2").length());
            db.commit(new JSONArray().put(op("sessions", "s1", null))); assertNotNull(db.get("messages", "m1"));
            try { db.commit(new JSONArray().put(op("messages", "m2", "s1")).put(op("messages", "bad", "missing"))); fail("Orphan accepted"); }
            catch (Exception expected) { assertNull(db.get("messages", "m2")); }
            db.commit(new JSONArray().put(new JSONObject().put("type", "delete").put("table", "sessions").put("id", "s1")));
            assertNull(db.get("messages", "m1"));
        } finally { db.close(); context.deleteDatabase("neunova-test.db"); }
    }
    @Test public void keystoreRoundTripAndScope() throws Exception {
        KeyStoreVault vault = new KeyStoreVault(InstrumentationRegistry.getInstrumentation().getTargetContext());
        String scope = "instrumentation-test:gemini";
        try { vault.set(scope, "test-only-noncredential"); assertEquals("test-only-noncredential", vault.get(scope)); assertNull(vault.get("different-test:gemini")); }
        finally { vault.remove(scope); }
        assertNull(vault.get(scope));
    }
}
