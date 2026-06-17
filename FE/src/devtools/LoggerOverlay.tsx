import { useEffect, useMemo, useState } from "react";
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import {
  clearLogs,
  getBreadcrumbs,
  getRecentLogs,
  subscribeLogs,
  type LogEntry,
  type LogLevel,
} from "@/lib/logger";
import { flags } from "@/lib/featureFlags";
import { env } from "@/lib/env";

/**
 * Floating dev-only debug panel. Renders nothing outside `__DEV__` and
 * outside `flags.devOverlay`. Lives over all screens via the root layout.
 */
export function LoggerOverlay() {
  if (!flags.devOverlay) return null;
  return <Overlay />;
}

function Overlay() {
  const [open, setOpen] = useState(false);
  const [_, forceTick] = useState(0);
  const [filter, setFilter] = useState<LogLevel | "all">("all");
  const [tab, setTab] = useState<"logs" | "trail">("logs");

  useEffect(() => {
    const unsub = subscribeLogs(() => forceTick((n) => n + 1));
    return unsub;
  }, []);

  const logs = useMemo(() => {
    const all = getRecentLogs();
    return filter === "all" ? all : all.filter((e) => e.level === filter);
  }, [_, filter]);

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        style={({ pressed }) => [styles.fab, pressed && { opacity: 0.85 }]}
      >
        <Text style={styles.fabText}>{getRecentLogs().length}</Text>
      </Pressable>
      <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <View style={styles.modal}>
          <View style={styles.header}>
            <View>
              <Text style={styles.title}>Debug · {env.APP_ENV}</Text>
              <Text style={styles.subtitle}>
                {env.APP_NAME} v{env.APP_VERSION} · {Platform.OS}
              </Text>
            </View>
            <Pressable onPress={() => setOpen(false)} style={styles.close}>
              <Text style={styles.closeText}>Close</Text>
            </Pressable>
          </View>

          <View style={styles.tabs}>
            <TabBtn label="Logs" active={tab === "logs"} onPress={() => setTab("logs")} />
            <TabBtn label="Breadcrumbs" active={tab === "trail"} onPress={() => setTab("trail")} />
            <Pressable
              onPress={() => {
                clearLogs();
                forceTick((n) => n + 1);
              }}
              style={styles.clearBtn}
            >
              <Text style={styles.clearText}>Clear</Text>
            </Pressable>
          </View>

          {tab === "logs" ? (
            <>
              <View style={styles.filters}>
                {(["all", "debug", "info", "warn", "error"] as const).map((lvl) => (
                  <Pressable
                    key={lvl}
                    onPress={() => setFilter(lvl)}
                    style={[
                      styles.chip,
                      filter === lvl && styles.chipActive,
                    ]}
                  >
                    <Text style={[styles.chipText, filter === lvl && styles.chipTextActive]}>
                      {lvl}
                    </Text>
                  </Pressable>
                ))}
              </View>
              <ScrollView style={styles.list} contentContainerStyle={{ paddingBottom: 24 }}>
                {logs.length === 0 ? (
                  <Text style={styles.empty}>No logs yet.</Text>
                ) : (
                  logs.slice().reverse().map((e, i) => <LogRow key={`${e.ts}-${i}`} entry={e} />)
                )}
              </ScrollView>
            </>
          ) : (
            <ScrollView style={styles.list} contentContainerStyle={{ paddingBottom: 24 }}>
              {getBreadcrumbs().slice().reverse().map((b, i) => (
                <View key={`${b.ts}-${i}`} style={styles.crumb}>
                  <Text style={styles.crumbHead}>
                    [{b.level}] {b.scope}
                  </Text>
                  <Text style={styles.crumbMsg}>{b.msg}</Text>
                  <Text style={styles.crumbTs}>{fmtTime(b.ts)}</Text>
                </View>
              ))}
            </ScrollView>
          )}
        </View>
      </Modal>
    </>
  );
}

function LogRow({ entry }: { entry: LogEntry }) {
  const color =
    entry.level === "error"
      ? "#ff6b6b"
      : entry.level === "warn"
        ? "#f4b942"
        : entry.level === "info"
          ? "#7cd1ff"
          : "#9aa0a6";
  return (
    <View style={styles.row}>
      <View style={styles.rowHead}>
        <Text style={[styles.level, { color }]}>{entry.level.toUpperCase()}</Text>
        <Text style={styles.scope}>{entry.scope}</Text>
        <Text style={styles.ts}>{fmtTime(entry.ts)}</Text>
      </View>
      <Text style={styles.msg}>{entry.msg}</Text>
      {entry.data ? (
        <Text style={styles.json}>{safeJson(entry.data)}</Text>
      ) : null}
      {entry.err ? (
        <Text style={[styles.json, { color: "#ff8a8a" }]}>
          {entry.err.name}: {entry.err.message}
        </Text>
      ) : null}
      {entry.requestId ? <Text style={styles.req}>req {entry.requestId}</Text> : null}
    </View>
  );
}

function TabBtn({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles.tab, active && styles.tabActive]}>
      <Text style={[styles.tabText, active && styles.tabTextActive]}>{label}</Text>
    </Pressable>
  );
}

function fmtTime(ts: number) {
  const d = new Date(ts);
  return d.toISOString().split("T")[1].replace("Z", "");
}

function safeJson(v: unknown) {
  try {
    return JSON.stringify(v, null, 2);
  } catch {
    return String(v);
  }
}

const styles = StyleSheet.create({
  fab: {
    position: "absolute",
    bottom: 110,
    right: 14,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(7,21,33,0.9)",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 9999,
  },
  fabText: {
    color: "#FFD15C",
    fontSize: 12,
    fontWeight: "600",
  },
  modal: {
    flex: 1,
    backgroundColor: "#0b121a",
    paddingTop: Platform.OS === "ios" ? 54 : 30,
    paddingHorizontal: 16,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  title: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "600",
  },
  subtitle: {
    color: "#7e8a99",
    fontSize: 11,
    marginTop: 2,
  },
  close: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: "#1a2734",
  },
  closeText: {
    color: "#fff",
    fontSize: 12,
  },
  tabs: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 10,
    alignItems: "center",
  },
  tab: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 14,
    backgroundColor: "#1a2734",
  },
  tabActive: {
    backgroundColor: "#7A0830",
  },
  tabText: { color: "#7e8a99", fontSize: 12, fontWeight: "600" },
  tabTextActive: { color: "#fff" },
  clearBtn: {
    marginLeft: "auto",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 14,
    backgroundColor: "#332",
  },
  clearText: { color: "#f4b942", fontSize: 12 },
  filters: {
    flexDirection: "row",
    gap: 6,
    marginBottom: 8,
    flexWrap: "wrap",
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: "#1a2734",
  },
  chipActive: {
    backgroundColor: "#7A0830",
  },
  chipText: { color: "#7e8a99", fontSize: 10.5 },
  chipTextActive: { color: "#fff" },
  list: { flex: 1 },
  empty: { color: "#7e8a99", textAlign: "center", marginTop: 24 },
  row: {
    backgroundColor: "#11181f",
    borderRadius: 10,
    padding: 10,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: "#1a2734",
  },
  rowHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 4,
  },
  level: { fontSize: 10, fontWeight: "700" },
  scope: { color: "#9aa0a6", fontSize: 11 },
  ts: { color: "#5b6573", fontSize: 10, marginLeft: "auto" },
  msg: { color: "#e7ecf2", fontSize: 12 },
  json: { color: "#9aa0a6", fontSize: 10.5, marginTop: 4, fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace" },
  req: { color: "#5b6573", fontSize: 9.5, marginTop: 3 },
  crumb: {
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: "#1a2734",
  },
  crumbHead: { color: "#9aa0a6", fontSize: 10 },
  crumbMsg: { color: "#e7ecf2", fontSize: 12 },
  crumbTs: { color: "#5b6573", fontSize: 9.5, marginTop: 2 },
});
