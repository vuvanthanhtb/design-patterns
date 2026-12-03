/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

// Dữ liệu cứng: mã nguồn ví dụ wal-recovery (TypeScript + Java) và output đã chạy thật.
export const walRecovery = {
  javaFile: "WalRecoveryDemo.java",
  tsOutput: [
    "WAL trước khi sập:",
    "  1: T1 BEGIN",
    "  2: T1 UPDATE A 500→400",
    "  3: T2 BEGIN",
    "  4: T2 UPDATE C 200→150",
    "  5: T1 UPDATE B 300→400",
    "  6: T1 COMMIT",
    "  7: T2 UPDATE D 0→50",
    "Sập! Đĩa: A=500 B=400 C=150 D=0 (tổng 1050) ← sai, nửa vời",
    "Phân tích: commit = [T1] · chưa commit = [T2]",
    "Redo: áp lại 2 bản ghi, bỏ qua 2 (trang đã có) → A=400 B=400 C=150 D=50 (tổng 1000)",
    "Undo T2: 8:CLR D 50→0 · 9:CLR C 150→200",
    "Sau khôi phục: A=400 B=400 C=200 D=0 (tổng 1000) ✓ T1 còn, T2 biến mất",
  ],
  javaOutput: [
    "WAL trước khi sập:",
    "  1: T1 BEGIN",
    "  2: T1 UPDATE A 500→400",
    "  3: T2 BEGIN",
    "  4: T2 UPDATE C 200→150",
    "  5: T1 UPDATE B 300→400",
    "  6: T1 COMMIT",
    "  7: T2 UPDATE D 0→50",
    "Sập! Đĩa: A=500 B=400 C=150 D=0 (tổng 1050) ← sai, nửa vời",
    "Phân tích: commit = [T1] · chưa commit = [T2]",
    "Redo: áp lại 2 bản ghi, bỏ qua 2 (trang đã có) → A=400 B=400 C=150 D=50 (tổng 1000)",
    "Undo T2: 8:CLR D 50→0 · 9:CLR C 150→200",
    "Sau khôi phục: A=400 B=400 C=200 D=0 (tổng 1000) ✓ T1 còn, T2 biến mất",
  ],
  typescript: `/** WAL + khôi phục kiểu ARIES: redo lặp lại lịch sử, rồi undo giao dịch chưa commit. */
type Rec = {
  lsn: number;
  tx: string;
  type: "BEGIN" | "UPDATE" | "COMMIT" | "CLR" | "ABORT";
  key?: string;
  before?: number;
  after?: number;
};
type Page = { value: number; pageLsn: number };

const wal: Rec[] = [];
const log = (r: Omit<Rec, "lsn">) => {
  const rec = { ...r, lsn: wal.length + 1 };
  wal.push(rec);
  return rec;
};
const mem: Record<string, Page> = {}; // buffer pool (RAM)
const disk: Record<string, Page> = {}; // file dữ liệu
for (const [k, v] of [
  ["A", 500],
  ["B", 300],
  ["C", 200],
  ["D", 0],
] as const) {
  mem[k] = { value: v, pageLsn: 0 };
  disk[k] = { value: v, pageLsn: 0 };
}

/** Mọi thay đổi ghi vào WAL TRƯỚC, rồi mới sửa trang trong RAM. */
function update(tx: string, key: string, after: number) {
  const r = log({ tx, type: "UPDATE", key, before: mem[key].value, after });
  mem[key] = { value: after, pageLsn: r.lsn };
}
const flushPage = (key: string) => {
  disk[key] = { ...mem[key] };
};
const show = (db: Record<string, Page>) =>
  Object.entries(db)
    .map(([k, p]) => \`\${k}=\${p.value}\`)
    .join(" ") +
  \` (tổng \${Object.values(db).reduce((s, p) => s + p.value, 0)})\`;

// T1 chuyển 100 từ A sang B; T2 chuyển 50 từ C sang D nhưng chưa kịp commit
log({ tx: "T1", type: "BEGIN" });
update("T1", "A", 400);
log({ tx: "T2", type: "BEGIN" });
update("T2", "C", 150);
update("T1", "B", 400);
log({ tx: "T1", type: "COMMIT" }); // commit = fsync WAL tới LSN này; KHÔNG cần ghi trang dữ liệu
update("T2", "D", 50);
flushPage("B"); // buffer pool tự xả vài trang bẩn (steal) — kể cả trang của T2 chưa commit
flushPage("C");
console.log("WAL trước khi sập:");
for (const r of wal)
  console.log(
    \`  \${r.lsn}: \${r.tx} \${r.type}\${r.key ? \` \${r.key} \${r.before}→\${r.after}\` : ""}\`,
  );
console.log(\`Sập! Đĩa: \${show(disk)} ← sai, nửa vời\`);

// 1. Phân tích: giao dịch nào đã commit?
const committed = new Set(
  wal.filter((r) => r.type === "COMMIT").map((r) => r.tx),
);
const losers = [...new Set(wal.map((r) => r.tx))].filter(
  (t) => !committed.has(t),
);
console.log(
  \`Phân tích: commit = [\${[...committed].join(", ")}] · chưa commit = [\${losers.join(", ")}]\`,
);

// 2. Redo: phát lại mọi UPDATE mà trang trên đĩa chưa có (rec.lsn > pageLsn)
let applied = 0;
let skipped = 0;
for (const r of wal) {
  if (r.type !== "UPDATE") continue;
  const p = disk[r.key!];
  if (r.lsn > p.pageLsn) {
    disk[r.key!] = { value: r.after!, pageLsn: r.lsn };
    applied++;
  } else skipped++;
}
console.log(
  \`Redo: áp lại \${applied} bản ghi, bỏ qua \${skipped} (trang đã có) → \${show(disk)}\`,
);

// 3. Undo: đi ngược WAL, trả lại giá trị cũ cho giao dịch chưa commit, ghi CLR
for (const r of [...wal].reverse()) {
  if (r.type !== "UPDATE" || !losers.includes(r.tx)) continue;
  const clr = log({
    tx: r.tx,
    type: "CLR",
    key: r.key,
    before: r.after,
    after: r.before,
  });
  disk[r.key!] = { value: r.before!, pageLsn: clr.lsn };
}
for (const t of losers) log({ tx: t, type: "ABORT" });
console.log(
  \`Undo \${losers.join(", ")}: \${wal
    .filter((r) => r.type === "CLR")
    .map((r) => \`\${r.lsn}:CLR \${r.key} \${r.before}→\${r.after}\`)
    .join(" · ")}\`,
);
console.log(\`Sau khôi phục: \${show(disk)} ✓ T1 còn, T2 biến mất\`);`,
  java: `import java.util.*;
import java.util.stream.Collectors;

public class WalRecoveryDemo {
    /** WAL + khôi phục kiểu ARIES: redo lặp lại lịch sử, rồi undo giao dịch chưa commit. */
    record Rec(int lsn, String tx, String type, String key, Integer before, Integer after) {}
    record Page(int value, int pageLsn) {}

    static final List<Rec> wal = new ArrayList<>();
    static final Map<String, Page> mem = new LinkedHashMap<>(); // buffer pool (RAM)
    static final Map<String, Page> disk = new LinkedHashMap<>(); // file dữ liệu

    static Rec log(String tx, String type, String key, Integer before, Integer after) {
        Rec r = new Rec(wal.size() + 1, tx, type, key, before, after);
        wal.add(r);
        return r;
    }
    static Rec log(String tx, String type) {
        return log(tx, type, null, null, null);
    }

    /** Mọi thay đổi ghi vào WAL TRƯỚC, rồi mới sửa trang trong RAM. */
    static void update(String tx, String key, int after) {
        Rec r = log(tx, "UPDATE", key, mem.get(key).value(), after);
        mem.put(key, new Page(after, r.lsn()));
    }
    static void flushPage(String key) {
        disk.put(key, mem.get(key));
    }
    static String show(Map<String, Page> db) {
        String vals = db.entrySet().stream().map(e -> e.getKey() + "=" + e.getValue().value()).collect(Collectors.joining(" "));
        return vals + " (tổng " + db.values().stream().mapToInt(Page::value).sum() + ")";
    }

    public static void main(String[] args) {
        String[] keys = {"A", "B", "C", "D"};
        int[] init = {500, 300, 200, 0};
        for (int i = 0; i < keys.length; i++) {
            mem.put(keys[i], new Page(init[i], 0));
            disk.put(keys[i], new Page(init[i], 0));
        }

        // T1 chuyển 100 từ A sang B; T2 chuyển 50 từ C sang D nhưng chưa kịp commit
        log("T1", "BEGIN");
        update("T1", "A", 400);
        log("T2", "BEGIN");
        update("T2", "C", 150);
        update("T1", "B", 400);
        log("T1", "COMMIT"); // commit = fsync WAL tới LSN này; KHÔNG cần ghi trang dữ liệu
        update("T2", "D", 50);
        flushPage("B"); // buffer pool tự xả vài trang bẩn (steal) — kể cả trang của T2 chưa commit
        flushPage("C");
        System.out.println("WAL trước khi sập:");
        for (Rec r : wal) {
            System.out.println("  " + r.lsn() + ": " + r.tx() + " " + r.type() + (r.key() != null ? " " + r.key() + " " + r.before() + "→" + r.after() : ""));
        }
        System.out.println("Sập! Đĩa: " + show(disk) + " ← sai, nửa vời");

        // 1. Phân tích: giao dịch nào đã commit?
        Set<String> committed = wal.stream().filter(r -> r.type().equals("COMMIT")).map(Rec::tx).collect(Collectors.toCollection(LinkedHashSet::new));
        List<String> losers = wal.stream().map(Rec::tx).distinct().filter(t -> !committed.contains(t)).toList();
        System.out.println("Phân tích: commit = [" + String.join(", ", committed) + "] · chưa commit = [" + String.join(", ", losers) + "]");

        // 2. Redo: phát lại mọi UPDATE mà trang trên đĩa chưa có (rec.lsn > pageLsn)
        int applied = 0, skipped = 0;
        for (Rec r : wal) {
            if (!r.type().equals("UPDATE")) continue;
            if (r.lsn() > disk.get(r.key()).pageLsn()) { disk.put(r.key(), new Page(r.after(), r.lsn())); applied++; }
            else skipped++;
        }
        System.out.println("Redo: áp lại " + applied + " bản ghi, bỏ qua " + skipped + " (trang đã có) → " + show(disk));

        // 3. Undo: đi ngược WAL, trả lại giá trị cũ cho giao dịch chưa commit, ghi CLR
        List<Rec> reversed = new ArrayList<>(wal);
        Collections.reverse(reversed);
        for (Rec r : reversed) {
            if (!r.type().equals("UPDATE") || !losers.contains(r.tx())) continue;
            Rec clr = log(r.tx(), "CLR", r.key(), r.after(), r.before());
            disk.put(r.key(), new Page(r.before(), clr.lsn()));
        }
        for (String t : losers) log(t, "ABORT");
        String clrs = wal.stream().filter(r -> r.type().equals("CLR"))
            .map(r -> r.lsn() + ":CLR " + r.key() + " " + r.before() + "→" + r.after()).collect(Collectors.joining(" · "));
        System.out.println("Undo " + String.join(", ", losers) + ": " + clrs);
        System.out.println("Sau khôi phục: " + show(disk) + " ✓ T1 còn, T2 biến mất");
    }
}`,
};
