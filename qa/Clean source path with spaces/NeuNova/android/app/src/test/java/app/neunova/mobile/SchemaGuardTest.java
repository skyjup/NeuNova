package app.neunova.mobile;
import org.junit.Test;
import static org.junit.Assert.*;
import java.util.Arrays;
import java.util.HashSet;
public class SchemaGuardTest {
    @Test public void uniqueTableWhitelistIncludesCriticalData() {
        assertEquals(LocalStore.TABLES.length, new HashSet<>(Arrays.asList(LocalStore.TABLES)).size());
        assertEquals("sessions", LocalStore.table("sessions"));
        assertEquals("memory_versions", LocalStore.table("memory_versions"));
        assertEquals("task_queue", LocalStore.table("task_queue"));
    }
    @Test public void invalidSqlIdentifiersRejected() {
        for (String value : new String[]{"messages; DROP TABLE sessions", "../keys", "sqlite_master", "", null}) {
            try { LocalStore.table(value); fail("Unsafe table accepted"); } catch (IllegalArgumentException expected) { }
        }
    }
}
