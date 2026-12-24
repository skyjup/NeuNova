package app.neunova.mobile;

import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteOpenHelper;
import org.json.JSONArray;
import org.json.JSONObject;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;

/** Typed JSON rows share the TS schema. SQL enforces parent scope and atomicity. */
final class LocalStore extends SQLiteOpenHelper {
    static final String[] TABLES = {
        "sessions", "profiles", "session_profiles", "characters", "character_traits", "relationships", "messages",
        "lore_entries", "lore_categories", "lore_versions", "long_memories", "short_memories", "memory_versions", "memory_logs",
        "world_states", "npc_states", "npc_schedules", "world_events", "ai_configs", "api_providers", "node_configs",
        "token_usage", "request_logs", "task_queue", "imported_assets", "themes", "app_settings", "backups"
    };
    private static final Set<String> VALID = new HashSet<>(Arrays.asList(TABLES));
    private static final Set<String> REQUIRED_SCOPE = new HashSet<>(Arrays.asList(
        "session_profiles", "character_traits", "relationships", "messages", "lore_entries", "lore_categories", "lore_versions",
        "long_memories", "short_memories", "memory_versions", "memory_logs", "world_states", "npc_states", "npc_schedules",
        "world_events", "token_usage", "request_logs", "task_queue"
    ));
    LocalStore(Context context) { this(context, "neunova-local.db"); }
    LocalStore(Context context, String name) { super(context, name, null, 2); setWriteAheadLoggingEnabled(true); }
    @Override public void onConfigure(SQLiteDatabase db) { db.setForeignKeyConstraintsEnabled(true); }
    @Override public void onCreate(SQLiteDatabase db) {
        db.execSQL("CREATE TABLE sessions (id TEXT PRIMARY KEY NOT NULL, session_id TEXT, updated_at TEXT NOT NULL, payload TEXT NOT NULL)");
        for (String table : TABLES) {
            if (!table.equals("sessions")) db.execSQL("CREATE TABLE " + table + " (id TEXT PRIMARY KEY NOT NULL, session_id TEXT" +
                (REQUIRED_SCOPE.contains(table) ? " NOT NULL" : "") + ", updated_at TEXT NOT NULL, payload TEXT NOT NULL," +
                " FOREIGN KEY(session_id) REFERENCES sessions(id) ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED)");
            db.execSQL("CREATE INDEX " + table + "_scope ON " + table + "(session_id)");
            db.execSQL("CREATE INDEX " + table + "_updated ON " + table + "(updated_at)");
        }
    }
    @Override public void onUpgrade(SQLiteDatabase db, int oldVersion, int newVersion) {
        // v2 introduces modified-time indexes. Never drop local narrative data in migrations.
        if (oldVersion < 2) for (String table : TABLES)
            db.execSQL("CREATE INDEX IF NOT EXISTS " + table + "_updated ON " + table + "(updated_at)");
    }
    static String table(String input) {
        if (input == null || !VALID.contains(input)) throw new IllegalArgumentException("Unknown table");
        return input;
    }
    String get(String table, String id) {
        try (Cursor cursor = getReadableDatabase().query(table(table), new String[]{"payload"}, "id=?", new String[]{id}, null, null, null)) {
            return cursor.moveToFirst() ? cursor.getString(0) : null;
        }
    }
    JSONArray list(String table, String scope) {
        JSONArray values = new JSONArray();
        try (Cursor cursor = getReadableDatabase().query(table(table), new String[]{"payload"}, scope == null ? null : "session_id=?",
                scope == null ? null : new String[]{scope}, null, null, "updated_at ASC")) {
            while (cursor.moveToNext()) values.put(cursor.getString(0));
        }
        return values;
    }
    void commit(JSONArray operations) throws Exception {
        if (operations.length() > 100000) throw new IllegalArgumentException("Transaction too large");
        SQLiteDatabase db = getWritableDatabase(); db.beginTransaction();
        try {
            for (int i = 0; i < operations.length(); i++) {
                JSONObject operation = operations.getJSONObject(i); String table = table(operation.getString("table"));
                String type = operation.getString("type");
                if (type.equals("delete")) { db.delete(table, "id=?", new String[]{operation.getString("id")}); continue; }
                if (!type.equals("put")) throw new IllegalArgumentException("Unknown operation");
                JSONObject value = operation.getJSONObject("value"); String id = value.getString("id");
                if (!id.matches("[\\w:.\\-]{1,160}")) throw new IllegalArgumentException("Invalid ID");
                String scope = value.isNull("sessionId") ? null : value.optString("sessionId", null);
                if (REQUIRED_SCOPE.contains(table) && (scope == null || scope.isEmpty())) throw new IllegalArgumentException("Scope required");
                ContentValues row = new ContentValues(); row.put("id", id); row.put("session_id", scope);
                row.put("updated_at", value.getString("updatedAt")); row.put("payload", value.toString());
                // UPDATE before INSERT: INSERT OR REPLACE would cascade-delete a session's children.
                int changed = db.update(table, row, "id=?", new String[]{id});
                if (changed == 0) db.insertOrThrow(table, null, row);
            }
            db.setTransactionSuccessful();
        } finally { db.endTransaction(); }
    }
}
