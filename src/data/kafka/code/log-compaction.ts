/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

// Dữ liệu cứng: mã nguồn ví dụ log-compaction (TypeScript + Java) và output đã chạy thật.
export const logCompaction = {
  javaFile: "LogCompactionDemo.java",
  tsOutput: [
    "Log gốc (8 bản ghi): 0:an=Hà Nội 1:giang=Sa Pa 2:an=Đà Nẵng 3:binh=Huế 4:binh=∅ 5:an=Cần Thơ 6:chi=Vinh 7:chi=Nha Trang",
    "delete, retention 4 ngày (4): 4:binh=∅ 5:an=Cần Thơ 6:chi=Vinh 7:chi=Nha Trang",
    "  → key không cập nhật gần đây bị mất hẳn: giang",
    "compact (4): 1:giang=Sa Pa 4:binh=∅ 5:an=Cần Thơ 7:chi=Nha Trang",
    "sau delete.retention.ms, tombstone bị dọn (3): 1:giang=Sa Pa 5:an=Cần Thơ 7:chi=Nha Trang",
    "Consumer mới dựng lại bảng: { giang: Sa Pa, an: Cần Thơ, chi: Nha Trang }",
  ],
  javaOutput: [
    "Log gốc (8 bản ghi): 0:an=Hà Nội 1:giang=Sa Pa 2:an=Đà Nẵng 3:binh=Huế 4:binh=∅ 5:an=Cần Thơ 6:chi=Vinh 7:chi=Nha Trang",
    "delete, retention 4 ngày (4): 4:binh=∅ 5:an=Cần Thơ 6:chi=Vinh 7:chi=Nha Trang",
    "  → key không cập nhật gần đây bị mất hẳn: giang",
    "compact (4): 1:giang=Sa Pa 4:binh=∅ 5:an=Cần Thơ 7:chi=Nha Trang",
    "sau delete.retention.ms, tombstone bị dọn (3): 1:giang=Sa Pa 5:an=Cần Thơ 7:chi=Nha Trang",
    "Consumer mới dựng lại bảng: { giang: Sa Pa, an: Cần Thơ, chi: Nha Trang }",
  ],
  typescript: `/** Topic "user-city": mỗi bản ghi là (key, value) kèm ngày ghi; value null = tombstone (xoá key). */
interface Rec {
  offset: number;
  day: number;
  key: string;
  value: string | null;
}

const raw: [number, string, string | null][] = [
  [1, "an", "Hà Nội"],
  [1, "giang", "Sa Pa"],
  [2, "an", "Đà Nẵng"],
  [3, "binh", "Huế"],
  [5, "binh", null],
  [6, "an", "Cần Thơ"],
  [7, "chi", "Vinh"],
  [8, "chi", "Nha Trang"],
];
const log: Rec[] = raw.map(([day, key, value], offset) => ({ offset, day, key, value }));

const fmt = (recs: Rec[]) => recs.map((r) => \`\${r.offset}:\${r.key}=\${r.value ?? "∅"}\`).join(" ");

console.log(\`Log gốc (\${log.length} bản ghi): \${fmt(log)}\`);

// cleanup.policy=delete — xoá theo thời gian, không quan tâm key
const today = 8;
const retentionDays = 4;
const kept = log.filter((r) => today - r.day < retentionDays);
console.log(\`delete, retention \${retentionDays} ngày (\${kept.length}): \${fmt(kept)}\`);
const gone = [...new Set(log.map((r) => r.key))].filter((k) => !kept.some((r) => r.key === k));
console.log(\`  → key không cập nhật gần đây bị mất hẳn: \${gone.join(", ")}\`);

// cleanup.policy=compact — giữ bản ghi MỚI NHẤT của mỗi key, offset giữ nguyên
function compact(recs: Rec[], dropTombstones: boolean): Rec[] {
  const latest = new Map<string, number>();
  for (const r of recs) latest.set(r.key, r.offset);
  return recs.filter((r) => latest.get(r.key) === r.offset && !(dropTombstones && r.value === null));
}
const compacted = compact(log, false);
console.log(\`compact (\${compacted.length}): \${fmt(compacted)}\`);
const cleaned = compact(log, true);
console.log(\`sau delete.retention.ms, tombstone bị dọn (\${cleaned.length}): \${fmt(cleaned)}\`);

// Consumer mới đọc từ đầu → dựng lại đúng trạng thái hiện tại
const state = new Map<string, string>();
for (const r of compacted) {
  if (r.value === null) state.delete(r.key);
  else state.set(r.key, r.value);
}
const view = [...state].map(([k, v]) => \`\${k}: \${v}\`).join(", ");
console.log(\`Consumer mới dựng lại bảng: { \${view} }\`);`,
  java: `import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

public class LogCompactionDemo {
    /** Topic "user-city": mỗi bản ghi là (key, value) kèm ngày ghi; value null = tombstone (xoá key). */
    record Rec(int offset, int day, String key, String value) {}

    static String fmt(List<Rec> recs) {
        return recs.stream()
            .map(r -> r.offset() + ":" + r.key() + "=" + (r.value() == null ? "∅" : r.value()))
            .collect(Collectors.joining(" "));
    }

    /** cleanup.policy=compact — giữ bản ghi MỚI NHẤT của mỗi key, offset giữ nguyên. */
    static List<Rec> compact(List<Rec> recs, boolean dropTombstones) {
        Map<String, Integer> latest = new HashMap<>();
        for (Rec r : recs) latest.put(r.key(), r.offset());
        return recs.stream()
            .filter(r -> latest.get(r.key()) == r.offset() && !(dropTombstones && r.value() == null))
            .toList();
    }

    public static void main(String[] args) {
        Object[][] raw = {
            {1, "an", "Hà Nội"},
            {1, "giang", "Sa Pa"},
            {2, "an", "Đà Nẵng"},
            {3, "binh", "Huế"},
            {5, "binh", null},
            {6, "an", "Cần Thơ"},
            {7, "chi", "Vinh"},
            {8, "chi", "Nha Trang"},
        };
        List<Rec> log = new ArrayList<>();
        for (int i = 0; i < raw.length; i++) {
            log.add(new Rec(i, (int) raw[i][0], (String) raw[i][1], (String) raw[i][2]));
        }
        System.out.println("Log gốc (" + log.size() + " bản ghi): " + fmt(log));

        // cleanup.policy=delete — xoá theo thời gian, không quan tâm key
        int today = 8;
        int retentionDays = 4;
        List<Rec> kept = log.stream().filter(r -> today - r.day() < retentionDays).toList();
        System.out.println("delete, retention " + retentionDays + " ngày (" + kept.size() + "): " + fmt(kept));
        List<String> gone = new LinkedHashSet<>(log.stream().map(Rec::key).toList()).stream()
            .filter(k -> kept.stream().noneMatch(r -> r.key().equals(k)))
            .toList();
        System.out.println("  → key không cập nhật gần đây bị mất hẳn: " + String.join(", ", gone));

        List<Rec> compacted = compact(log, false);
        System.out.println("compact (" + compacted.size() + "): " + fmt(compacted));
        List<Rec> cleaned = compact(log, true);
        System.out.println("sau delete.retention.ms, tombstone bị dọn (" + cleaned.size() + "): " + fmt(cleaned));

        // Consumer mới đọc từ đầu → dựng lại đúng trạng thái hiện tại
        Map<String, String> state = new LinkedHashMap<>();
        for (Rec r : compacted) {
            if (r.value() == null) state.remove(r.key());
            else state.put(r.key(), r.value());
        }
        String view = state.entrySet().stream()
            .map(e -> e.getKey() + ": " + e.getValue())
            .collect(Collectors.joining(", "));
        System.out.println("Consumer mới dựng lại bảng: { " + view + " }");
    }
}`,
};
