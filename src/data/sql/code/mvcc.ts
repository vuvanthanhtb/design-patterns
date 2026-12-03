/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

// Dữ liệu cứng: mã nguồn ví dụ mvcc (TypeScript + Java) và output đã chạy thật.
export const mvcc = {
  javaFile: "MvccDemo.java",
  tsOutput: [
    "T100 INSERT balance=500 → (xmin=100, xmax=—) · COMMIT",
    "T101 bắt đầu: snapshot thấy các xid < 102 đã commit",
    "T102 UPDATE balance=400 → bản cũ xmax=102, bản mới (xmin=102, xmax=—)",
    "  chưa commit: T101 thấy 500 · T102 thấy 400 · T103 thấy 500",
    "T102 COMMIT: T101 vẫn thấy 500 · T104 (mới) thấy 400 · không ai phải chờ khoá",
    "Thêm 1000 UPDATE → 1002 phiên bản: 1 sống, 1001 chết (bloat)",
    "VACUUM khi T101 còn mở: horizon = 101 → dọn 0 phiên bản",
    "T101 COMMIT rồi VACUUM: horizon = 1105 → dọn 1001, còn 1 (balance=1400)",
  ],
  javaOutput: [
    "T100 INSERT balance=500 → (xmin=100, xmax=—) · COMMIT",
    "T101 bắt đầu: snapshot thấy các xid < 102 đã commit",
    "T102 UPDATE balance=400 → bản cũ xmax=102, bản mới (xmin=102, xmax=—)",
    "  chưa commit: T101 thấy 500 · T102 thấy 400 · T103 thấy 500",
    "T102 COMMIT: T101 vẫn thấy 500 · T104 (mới) thấy 400 · không ai phải chờ khoá",
    "Thêm 1000 UPDATE → 1002 phiên bản: 1 sống, 1001 chết (bloat)",
    "VACUUM khi T101 còn mở: horizon = 101 → dọn 0 phiên bản",
    "T101 COMMIT rồi VACUUM: horizon = 1105 → dọn 1001, còn 1 (balance=1400)",
  ],
  typescript: `/** MVCC kiểu PostgreSQL: mỗi UPDATE tạo phiên bản mới; xmin/xmax cho biết phiên bản sống trong khoảng giao dịch nào. */
type Tuple = { xmin: number; xmax: number | null; balance: number };
type Snap = { xid: number; xmax: number; active: Set<number> };

const heap: Tuple[] = [];
const committed = new Set<number>();
const running = new Set<number>();
let nextXid = 100;

function begin(): Snap {
  const xid = nextXid++;
  const snap = { xid, xmax: nextXid, active: new Set(running) }; // xid ≥ xmax hoặc đang chạy → vô hình
  running.add(xid);
  return snap;
}
function commit(s: Snap) {
  running.delete(s.xid);
  committed.add(s.xid);
}

const inView = (x: number, s: Snap) =>
  x === s.xid || (committed.has(x) && x < s.xmax && !s.active.has(x));
const visible = (t: Tuple, s: Snap) =>
  inView(t.xmin, s) && !(t.xmax !== null && inView(t.xmax, s));
const read = (s: Snap) => heap.find((t) => visible(t, s))?.balance;

/** UPDATE không ghi đè: đánh dấu xmax lên bản cũ, chèn bản mới với xmin = xid hiện tại. */
function update(s: Snap, balance: number) {
  const old = heap.find((t) => visible(t, s))!;
  old.xmax = s.xid;
  heap.push({ xmin: s.xid, xmax: null, balance });
}

/** VACUUM chỉ dọn phiên bản mà mọi giao dịch đang chạy đều không thể còn cần. */
function vacuum() {
  const horizon = Math.min(nextXid, ...running);
  const before = heap.length;
  for (let i = heap.length - 1; i >= 0; i--) {
    const t = heap[i];
    if (t.xmax !== null && committed.has(t.xmax) && t.xmax < horizon)
      heap.splice(i, 1);
  }
  return { horizon, removed: before - heap.length };
}

const t100 = begin();
heap.push({ xmin: t100.xid, xmax: null, balance: 500 });
commit(t100);
console.log("T100 INSERT balance=500 → (xmin=100, xmax=—) · COMMIT");

const t101 = begin(); // giao dịch báo cáo chạy lâu (REPEATABLE READ: giữ một snapshot)
console.log(\`T101 bắt đầu: snapshot thấy các xid < \${t101.xmax} đã commit\`);

const t102 = begin();
update(t102, 400);
console.log(
  "T102 UPDATE balance=400 → bản cũ xmax=102, bản mới (xmin=102, xmax=—)",
);
const t103 = begin();
console.log(
  \`  chưa commit: T101 thấy \${read(t101)} · T102 thấy \${read(t102)} · T103 thấy \${read(t103)}\`,
);
commit(t103);
commit(t102);
const t104 = begin();
console.log(
  \`T102 COMMIT: T101 vẫn thấy \${read(t101)} · T104 (mới) thấy \${read(t104)} · không ai phải chờ khoá\`,
);
commit(t104);

for (let i = 0; i < 1000; i++) {
  const t = begin();
  update(t, 400 + i + 1);
  commit(t);
}
const dead = heap.filter((t) => t.xmax !== null).length;
console.log(
  \`Thêm 1000 UPDATE → \${heap.length} phiên bản: \${heap.length - dead} sống, \${dead} chết (bloat)\`,
);

let v = vacuum();
console.log(
  \`VACUUM khi T101 còn mở: horizon = \${v.horizon} → dọn \${v.removed} phiên bản\`,
);
commit(t101);
v = vacuum();
console.log(
  \`T101 COMMIT rồi VACUUM: horizon = \${v.horizon} → dọn \${v.removed}, còn \${heap.length} (balance=\${heap[0].balance})\`,
);`,
  java: `import java.util.*;

public class MvccDemo {
    /** MVCC kiểu PostgreSQL: mỗi UPDATE tạo phiên bản mới; xmin/xmax cho biết phiên bản sống trong khoảng giao dịch nào. */
    static final class Tuple {
        final int xmin;
        Integer xmax = null;
        final int balance;
        Tuple(int xmin, int balance) { this.xmin = xmin; this.balance = balance; }
    }
    record Snap(int xid, int xmax, Set<Integer> active) {}
    record Vacuum(int horizon, int removed) {}

    static final List<Tuple> heap = new ArrayList<>();
    static final Set<Integer> committed = new HashSet<>();
    static final Set<Integer> running = new TreeSet<>();
    static int nextXid = 100;

    static Snap begin() {
        int xid = nextXid++;
        Snap snap = new Snap(xid, nextXid, new HashSet<>(running)); // xid ≥ xmax hoặc đang chạy → vô hình
        running.add(xid);
        return snap;
    }
    static void commit(Snap s) {
        running.remove(s.xid());
        committed.add(s.xid());
    }

    static boolean inView(int x, Snap s) {
        return x == s.xid() || (committed.contains(x) && x < s.xmax() && !s.active().contains(x));
    }
    static boolean visible(Tuple t, Snap s) {
        return inView(t.xmin, s) && !(t.xmax != null && inView(t.xmax, s));
    }
    static int read(Snap s) {
        return heap.stream().filter(t -> visible(t, s)).findFirst().orElseThrow().balance;
    }

    /** UPDATE không ghi đè: đánh dấu xmax lên bản cũ, chèn bản mới với xmin = xid hiện tại. */
    static void update(Snap s, int balance) {
        Tuple old = heap.stream().filter(t -> visible(t, s)).findFirst().orElseThrow();
        old.xmax = s.xid();
        heap.add(new Tuple(s.xid(), balance));
    }

    /** VACUUM chỉ dọn phiên bản mà mọi giao dịch đang chạy đều không thể còn cần. */
    static Vacuum vacuum() {
        int horizon = running.stream().mapToInt(Integer::intValue).min().orElse(nextXid);
        horizon = Math.min(horizon, nextXid);
        int before = heap.size();
        final int h = horizon;
        heap.removeIf(t -> t.xmax != null && committed.contains(t.xmax) && t.xmax < h);
        return new Vacuum(horizon, before - heap.size());
    }

    public static void main(String[] args) {
        Snap t100 = begin();
        heap.add(new Tuple(t100.xid(), 500));
        commit(t100);
        System.out.println("T100 INSERT balance=500 → (xmin=100, xmax=—) · COMMIT");

        Snap t101 = begin(); // giao dịch báo cáo chạy lâu (REPEATABLE READ: giữ một snapshot)
        System.out.println("T101 bắt đầu: snapshot thấy các xid < " + t101.xmax() + " đã commit");

        Snap t102 = begin();
        update(t102, 400);
        System.out.println("T102 UPDATE balance=400 → bản cũ xmax=102, bản mới (xmin=102, xmax=—)");
        Snap t103 = begin();
        System.out.println("  chưa commit: T101 thấy " + read(t101) + " · T102 thấy " + read(t102) + " · T103 thấy " + read(t103));
        commit(t103);
        commit(t102);
        Snap t104 = begin();
        System.out.println("T102 COMMIT: T101 vẫn thấy " + read(t101) + " · T104 (mới) thấy " + read(t104) + " · không ai phải chờ khoá");
        commit(t104);

        for (int i = 0; i < 1000; i++) {
            Snap t = begin();
            update(t, 400 + i + 1);
            commit(t);
        }
        long dead = heap.stream().filter(t -> t.xmax != null).count();
        System.out.println("Thêm 1000 UPDATE → " + heap.size() + " phiên bản: " + (heap.size() - dead) + " sống, " + dead + " chết (bloat)");

        Vacuum v = vacuum();
        System.out.println("VACUUM khi T101 còn mở: horizon = " + v.horizon() + " → dọn " + v.removed() + " phiên bản");
        commit(t101);
        v = vacuum();
        System.out.println("T101 COMMIT rồi VACUUM: horizon = " + v.horizon() + " → dọn " + v.removed() + ", còn " + heap.size()
            + " (balance=" + heap.get(0).balance + ")");
    }
}`,
};
