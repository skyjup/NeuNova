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
    @Test public void bulkStageCredentialsCommitTogetherAndRejectInvalidBatch() throws Exception {
        KeyStoreVault vault = new KeyStoreVault(InstrumentationRegistry.getInstrumentation().getTargetContext());
        String a = "instrumentation-stage.14:gemini", b = "instrumentation-stage.15:groq";
        try {
            vault.setMany(new JSONArray().put(new JSONObject().put("key",a).put("value","fixture-fourteen")).put(new JSONObject().put("key",b).put("value","fixture-fifteen")));
            assertEquals("fixture-fourteen",vault.get(a)); assertEquals("fixture-fifteen",vault.get(b));
            assertTrue(vault.listKeys().toString().contains(a));
            try {
                vault.setMany(new JSONArray().put(new JSONObject().put("key",a).put("value","must-not-commit")).put(new JSONObject().put("key","invalid scope!").put("value","bad")));
                fail("Invalid batch accepted");
            } catch (IllegalArgumentException expected) { assertEquals("fixture-fourteen",vault.get(a)); }
        } finally { vault.remove(a); vault.remove(b); }
    }
    @Test public void linkedLoreBatchRetainsSessionScopedMemoryAndRollsBack() throws Exception {
        Context context = InstrumentationRegistry.getInstrumentation().getTargetContext();
        context.deleteDatabase("neunova-lore-test.db");
        LocalStore db = new LocalStore(context, "neunova-lore-test.db");
        try {
            JSONObject a = op("lore_entries", "lore-a", "a"), b = op("lore_entries", "lore-b", "b");
            a.getJSONObject("value").put("linkId", "group-1").put("content", "shared");
            b.getJSONObject("value").put("linkId", "group-1").put("content", "shared");
            db.commit(new JSONArray().put(op("sessions", "a", null)).put(op("sessions", "b", null))
                .put(a).put(b).put(op("long_memories", "memory-a", "a")).put(op("short_memories", "memory-b", "b")));
            assertEquals("group-1", new JSONObject(db.get("lore_entries", "lore-b")).getString("linkId"));
            assertEquals(0, db.list("long_memories", "b").length());
            assertEquals(0, db.list("short_memories", "a").length());
            a.getJSONObject("value").put("content", "must-rollback");
            try { db.commit(new JSONArray().put(a).put(op("lore_entries", "orphan", "missing"))); fail("Orphan accepted"); }
            catch (Exception expected) { assertEquals("shared", new JSONObject(db.get("lore_entries", "lore-a")).getString("content")); }
            db.commit(new JSONArray().put(new JSONObject().put("type", "delete").put("table", "sessions").put("id", "a")));
            assertNull(db.get("lore_entries", "lore-a"));
            assertEquals("shared", new JSONObject(db.get("lore_entries", "lore-b")).getString("content"));
            assertEquals(1, db.list("short_memories", "b").length());
        } finally { db.close(); context.deleteDatabase("neunova-lore-test.db"); }
    }

}
