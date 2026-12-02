/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

// Dữ liệu cứng: mã nguồn ví dụ persistence (TypeScript + Java) và output đã chạy thật.
export const persistence = {
  javaFile: "PersistenceDemo.java",
  tsOutput: [
    "Đã ghi 96 lệnh INCR trước khi sập (counter = 96)",
    "  RDB snapshot mỗi 60s         khôi phục counter=60 · mất 36 lệnh · fork + ghi cả dataset",
    "  AOF appendfsync always       khôi phục counter=96 · mất  0 lệnh · 96 lần fsync",
    "  AOF appendfsync everysec     khôi phục counter=95 · mất  1 lệnh · 95 lần fsync",
    "  AOF appendfsync no (OS ~30s) khôi phục counter=90 · mất  6 lệnh · OS tự xả",
    'BGREWRITEAOF: 96 dòng (1248 byte) → 1 dòng "SET counter 96" (15 byte)',
  ],
  javaOutput: [
    "Đã ghi 96 lệnh INCR trước khi sập (counter = 96)",
    "  RDB snapshot mỗi 60s         khôi phục counter=60 · mất 36 lệnh · fork + ghi cả dataset",
    "  AOF appendfsync always       khôi phục counter=96 · mất  0 lệnh · 96 lần fsync",
    "  AOF appendfsync everysec     khôi phục counter=95 · mất  1 lệnh · 95 lần fsync",
    "  AOF appendfsync no (OS ~30s) khôi phục counter=90 · mất  6 lệnh · OS tự xả",
    'BGREWRITEAOF: 96 dòng (1248 byte) → 1 dòng "SET counter 96" (15 byte)',
  ],
  typescript: `/** Mỗi giây có 1 lệnh INCR counter (t = 0.5s, 1.5s, …); máy sập lúc t = 95.8s. */
const WRITES: number[] = [];
for (let i = 0; i < 96; i++) WRITES.push(i * 1000 + 500); // mốc thời gian (ms)
const CRASH = 95800;

/** Số lệnh còn trên đĩa khi sập = số lệnh ghi trước lần lưu bền vững cuối cùng. */
function durable(lastPersistAt: number) {
  return WRITES.filter((t) => t <= lastPersistAt).length;
}
function lastTick(every: number) {
  return Math.floor(CRASH / every) * every;
}

const total = WRITES.filter((t) => t < CRASH).length;
console.log(\`Đã ghi \${total} lệnh INCR trước khi sập (counter = \${total})\`);
const rows: [string, number, string][] = [
  ["RDB snapshot mỗi 60s", durable(lastTick(60000)), "fork + ghi cả dataset"],
  ["AOF appendfsync always", total, \`\${total} lần fsync\`],
  ["AOF appendfsync everysec", durable(lastTick(1000)), \`\${Math.floor(CRASH / 1000)} lần fsync\`],
  ["AOF appendfsync no (OS ~30s)", durable(lastTick(30000)), "OS tự xả"],
];
for (const [name, kept, cost] of rows) {
  console.log(\`  \${name.padEnd(28)} khôi phục counter=\${String(kept).padStart(2)} · mất \${String(total - kept).padStart(2)} lệnh · \${cost}\`);
}

// AOF phình to vì ghi lại MỌI lệnh; BGREWRITEAOF thay bằng trạng thái hiện tại
const aof = WRITES.map(() => "INCR counter");
const rewritten = [\`SET counter \${aof.length}\`];
const bytes = (lines: string[]) => lines.reduce((n, l) => n + l.length + 1, 0);
console.log(\`BGREWRITEAOF: \${aof.length} dòng (\${bytes(aof)} byte) → \${rewritten.length} dòng "\${rewritten[0]}" (\${bytes(rewritten)} byte)\`);`,
  java: `import java.util.*;

public class PersistenceDemo {
    /** Mỗi giây có 1 lệnh INCR counter (t = 0.5s, 1.5s, …); máy sập lúc t = 95.8s. */
    static final List<Long> WRITES = new ArrayList<>();
    static final long CRASH = 95800;

    /** Số lệnh còn trên đĩa khi sập = số lệnh ghi trước lần lưu bền vững cuối cùng. */
    static int durable(long lastPersistAt) {
        return (int) WRITES.stream().filter(t -> t <= lastPersistAt).count();
    }
    static long lastTick(long every) {
        return CRASH / every * every;
    }
    static int bytes(List<String> lines) {
        return lines.stream().mapToInt(l -> l.length() + 1).sum();
    }

    public static void main(String[] args) {
        for (int i = 0; i < 96; i++) WRITES.add(i * 1000L + 500); // mốc thời gian (ms)
        int total = (int) WRITES.stream().filter(t -> t < CRASH).count();
        System.out.println("Đã ghi " + total + " lệnh INCR trước khi sập (counter = " + total + ")");
        Object[][] rows = {
            {"RDB snapshot mỗi 60s", durable(lastTick(60000)), "fork + ghi cả dataset"},
            {"AOF appendfsync always", total, total + " lần fsync"},
            {"AOF appendfsync everysec", durable(lastTick(1000)), (CRASH / 1000) + " lần fsync"},
            {"AOF appendfsync no (OS ~30s)", durable(lastTick(30000)), "OS tự xả"},
        };
        for (Object[] r : rows) {
            int kept = (int) r[1];
            System.out.println("  " + String.format("%-28s", r[0]) + " khôi phục counter=" + String.format("%2d", kept)
                + " · mất " + String.format("%2d", total - kept) + " lệnh · " + r[2]);
        }

        // AOF phình to vì ghi lại MỌI lệnh; BGREWRITEAOF thay bằng trạng thái hiện tại
        List<String> aof = WRITES.stream().map(t -> "INCR counter").toList();
        List<String> rewritten = List.of("SET counter " + aof.size());
        System.out.println("BGREWRITEAOF: " + aof.size() + " dòng (" + bytes(aof) + " byte) → " + rewritten.size()
            + " dòng \\"" + rewritten.get(0) + "\\" (" + bytes(rewritten) + " byte)");
    }
}`,
};
