/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

// Dữ liệu cứng: mã nguồn ví dụ isolation-levels (TypeScript + Java) và output đã chạy thật.
export const isolationLevels = {
  javaFile: "IsolationLevelsDemo.java",
  tsOutput: [
    "Hiện tượng            READ UNCOMMITTED  READ COMMITTED  REPEATABLE READ  SERIALIZABLE",
    "Dirty read            xảy ra            —               —                —",
    "Non-repeatable read   xảy ra            xảy ra          —                —",
    "Phantom read          xảy ra            xảy ra          —                —",
    "Lost update           xảy ra            xảy ra          huỷ T2           huỷ T2",
    "Write skew            xảy ra            xảy ra          xảy ra           huỷ T2",
  ],
  javaOutput: [
    "Hiện tượng            READ UNCOMMITTED  READ COMMITTED  REPEATABLE READ  SERIALIZABLE",
    "Dirty read            xảy ra            —               —                —",
    "Non-repeatable read   xảy ra            xảy ra          —                —",
    "Phantom read          xảy ra            xảy ra          —                —",
    "Lost update           xảy ra            xảy ra          huỷ T2           huỷ T2",
    "Write skew            xảy ra            xảy ra          xảy ra           huỷ T2",
  ],
  typescript: `/** Mô phỏng 4 mức cô lập trên một kho nhiều phiên bản (giống PostgreSQL ở RR/Serializable). */
type Level = "RU" | "RC" | "RR" | "SER";
type Ver = { val: number | null; tx: number; commitSeq: number | null }; // val null = đã xoá
type Tx = {
  id: number;
  level: Level;
  snap: number | null;
  reads: Set<string>;
  writes: Set<string>;
  doneSeq: number | null;
  startSeq: number;
};

class Db {
  data = new Map<string, Ver[]>();
  seq = 0; // bộ đếm commit
  txs: Tx[] = [];
  constructor(init: Record<string, number>) {
    for (const [k, v] of Object.entries(init))
      this.data.set(k, [{ val: v, tx: 0, commitSeq: 0 }]);
  }
  begin(level: Level): Tx {
    const t = {
      id: this.txs.length + 1,
      level,
      snap: null,
      reads: new Set<string>(),
      writes: new Set<string>(),
      doneSeq: null,
      startSeq: this.seq,
    };
    this.txs.push(t);
    return t;
  }
  /** Mốc nhìn thấy: RC chụp lại mỗi câu lệnh, RR/SER giữ snapshot từ câu lệnh đầu tiên. */
  private horizon(t: Tx) {
    if (t.level === "RC") return this.seq;
    if (t.snap === null) t.snap = this.seq;
    return t.snap;
  }
  private visible(t: Tx, key: string): number | null {
    const vs = this.data.get(key) ?? [];
    const h = t.level === "RU" ? Infinity : this.horizon(t);
    for (let i = vs.length - 1; i >= 0; i--) {
      const v = vs[i];
      if (v.tx === t.id) return v.val;
      if (t.level === "RU" && v.commitSeq !== -1) return v.val; // thấy cả bản chưa commit
      if (v.commitSeq !== null && v.commitSeq >= 0 && v.commitSeq <= h)
        return v.val;
    }
    return null;
  }
  read(t: Tx, key: string) {
    t.reads.add(key);
    return this.visible(t, key);
  }
  /** Đếm các key có tiền tố và giá trị thoả điều kiện (truy vấn theo điều kiện → có thể gặp "bóng ma"). */
  count(t: Tx, prefix: string, pred: (v: number) => boolean) {
    let n = 0;
    for (const k of this.data.keys())
      if (k.startsWith(prefix)) {
        const v = this.read(t, k);
        if (v !== null && pred(v)) n++;
      }
    return n;
  }
  write(t: Tx, key: string, val: number) {
    this.horizon(t);
    const vs = this.data.get(key) ?? [];
    // RR/SER: "người cập nhật đầu tiên thắng" — có bản commit mới hơn snapshot thì báo lỗi
    if (
      (t.level === "RR" || t.level === "SER") &&
      vs.some(
        (v) => v.commitSeq !== null && v.commitSeq > t.snap! && v.tx !== t.id,
      )
    ) {
      throw new Error("could not serialize access due to concurrent update");
    }
    vs.push({ val, tx: t.id, commitSeq: null });
    this.data.set(key, vs);
    t.writes.add(key);
  }
  commit(t: Tx) {
    if (t.level === "SER") {
      // SSI rút gọn: có giao dịch đồng thời đã commit mà hai bên đọc–ghi chéo nhau → chu trình → huỷ
      for (const o of this.txs) {
        if (o === t || o.doneSeq === null || o.doneSeq <= t.startSeq) continue;
        const iRead = [...t.reads].some((k) => o.writes.has(k));
        const theyRead = [...o.reads].some((k) => t.writes.has(k));
        if (iRead && theyRead) {
          this.rollback(t);
          throw new Error(
            "could not serialize access due to read/write dependencies",
          );
        }
      }
    }
    t.doneSeq = ++this.seq;
    for (const vs of this.data.values())
      for (const v of vs) if (v.tx === t.id) v.commitSeq = t.doneSeq;
  }
  rollback(t: Tx) {
    for (const vs of this.data.values())
      for (const v of vs) if (v.tx === t.id) v.commitSeq = -1; // -1 = đã huỷ
  }
}

/** Mỗi kịch bản trả về: "xảy ra" (dữ liệu sai), "—" (không xảy ra) hoặc "huỷ T2" (CSDL báo lỗi, ứng dụng thử lại). */
const HAPPENS = "xảy ra";
const SAFE = "—";
const ABORT = "huỷ T2";
const ok = (bad: boolean) => (bad ? HAPPENS : SAFE);
const scenarios: [string, (lv: Level) => string][] = [
  [
    "Dirty read",
    (lv) => {
      const db = new Db({ acc: 100 });
      const t1 = db.begin(lv),
        t2 = db.begin(lv);
      db.write(t2, "acc", 0); // T2 sửa nhưng chưa commit
      const seen = db.read(t1, "acc");
      db.rollback(t2);
      return ok(seen === 0);
    },
  ],
  [
    "Non-repeatable read",
    (lv) => {
      const db = new Db({ acc: 100 });
      const t1 = db.begin(lv),
        t2 = db.begin(lv);
      const a = db.read(t1, "acc");
      db.write(t2, "acc", 0);
      db.commit(t2);
      return ok(db.read(t1, "acc") !== a);
    },
  ],
  [
    "Phantom read",
    (lv) => {
      const db = new Db({ "order:1": 80, "order:2": 120 });
      const t1 = db.begin(lv),
        t2 = db.begin(lv);
      const a = db.count(t1, "order:", (v) => v > 50);
      db.write(t2, "order:3", 90); // INSERT dòng mới thoả điều kiện
      db.commit(t2);
      return ok(db.count(t1, "order:", (v) => v > 50) !== a);
    },
  ],
  [
    "Lost update",
    (lv) => {
      const db = new Db({ stock: 10 });
      const t1 = db.begin(lv),
        t2 = db.begin(lv);
      const s1 = db.read(t1, "stock")!,
        s2 = db.read(t2, "stock")!;
      db.write(t1, "stock", s1 - 1);
      db.commit(t1);
      try {
        db.write(t2, "stock", s2 - 1);
        db.commit(t2);
      } catch {
        return ABORT;
      } // bị chặn → không mất
      return ok(db.read(db.begin("RC"), "stock") === 9); // bán 2 mà kho chỉ giảm 1
    },
  ],
  [
    "Write skew",
    (lv) => {
      // Quy tắc: luôn phải có ít nhất 1 bác sĩ trực. Hai người cùng xin nghỉ.
      const db = new Db({ "oncall:alice": 1, "oncall:bob": 1 });
      const t1 = db.begin(lv),
        t2 = db.begin(lv);
      const n1 = db.count(t1, "oncall:", (v) => v === 1),
        n2 = db.count(t2, "oncall:", (v) => v === 1);
      if (n1 >= 2) db.write(t1, "oncall:alice", 0);
      if (n2 >= 2) db.write(t2, "oncall:bob", 0);
      db.commit(t1);
      try {
        db.commit(t2);
      } catch {
        return ABORT;
      }
      return ok(db.count(db.begin("RC"), "oncall:", (v) => v === 1) === 0);
    },
  ],
];

const LEVELS: Level[] = ["RU", "RC", "RR", "SER"];
console.log(
  "Hiện tượng            READ UNCOMMITTED  READ COMMITTED  REPEATABLE READ  SERIALIZABLE",
);
for (const [name, run] of scenarios) {
  const cells = LEVELS.map(run);
  console.log(
    name.padEnd(22) +
      cells[0].padEnd(18) +
      cells[1].padEnd(16) +
      cells[2].padEnd(17) +
      cells[3],
  );
}`,
  java: `import java.util.*;
import java.util.function.Function;
import java.util.function.IntPredicate;

public class IsolationLevelsDemo {
    /** Mô phỏng 4 mức cô lập trên một kho nhiều phiên bản (giống PostgreSQL ở RR/Serializable). */
    enum Level { RU, RC, RR, SER }

    static final class Ver {
        final Integer val; // null = đã xoá
        final int tx;
        Integer commitSeq; // null = chưa commit, -1 = đã huỷ
        Ver(Integer val, int tx, Integer commitSeq) { this.val = val; this.tx = tx; this.commitSeq = commitSeq; }
    }

    static final class Tx {
        final int id;
        final Level level;
        Integer snap = null;
        final Set<String> reads = new HashSet<>(), writes = new HashSet<>();
        Integer doneSeq = null;
        final int startSeq;
        Tx(int id, Level level, int startSeq) { this.id = id; this.level = level; this.startSeq = startSeq; }
    }

    static final class Db {
        final Map<String, List<Ver>> data = new LinkedHashMap<>();
        int seq = 0; // bộ đếm commit
        final List<Tx> txs = new ArrayList<>();

        Db(Map<String, Integer> init) {
            init.forEach((k, v) -> data.put(k, new ArrayList<>(List.of(new Ver(v, 0, 0)))));
        }
        Tx begin(Level level) {
            Tx t = new Tx(txs.size() + 1, level, seq);
            txs.add(t);
            return t;
        }
        /** Mốc nhìn thấy: RC chụp lại mỗi câu lệnh, RR/SER giữ snapshot từ câu lệnh đầu tiên. */
        int horizon(Tx t) {
            if (t.level == Level.RC) return seq;
            if (t.snap == null) t.snap = seq;
            return t.snap;
        }
        Integer visible(Tx t, String key) {
            List<Ver> vs = data.getOrDefault(key, List.of());
            int h = t.level == Level.RU ? Integer.MAX_VALUE : horizon(t);
            for (int i = vs.size() - 1; i >= 0; i--) {
                Ver v = vs.get(i);
                if (v.tx == t.id) return v.val;
                if (t.level == Level.RU && !Objects.equals(v.commitSeq, -1)) return v.val; // thấy cả bản chưa commit
                if (v.commitSeq != null && v.commitSeq >= 0 && v.commitSeq <= h) return v.val;
            }
            return null;
        }
        Integer read(Tx t, String key) {
            t.reads.add(key);
            return visible(t, key);
        }
        /** Đếm các key có tiền tố và giá trị thoả điều kiện (truy vấn theo điều kiện → có thể gặp "bóng ma"). */
        int count(Tx t, String prefix, IntPredicate pred) {
            int n = 0;
            for (String k : new ArrayList<>(data.keySet())) {
                if (!k.startsWith(prefix)) continue;
                Integer v = read(t, k);
                if (v != null && pred.test(v)) n++;
            }
            return n;
        }
        void write(Tx t, String key, int val) {
            horizon(t);
            List<Ver> vs = data.computeIfAbsent(key, k -> new ArrayList<>());
            // RR/SER: "người cập nhật đầu tiên thắng" — có bản commit mới hơn snapshot thì báo lỗi
            if ((t.level == Level.RR || t.level == Level.SER)
                && vs.stream().anyMatch(v -> v.commitSeq != null && v.commitSeq > t.snap && v.tx != t.id)) {
                throw new IllegalStateException("could not serialize access due to concurrent update");
            }
            vs.add(new Ver(val, t.id, null));
            t.writes.add(key);
        }
        void commit(Tx t) {
            if (t.level == Level.SER) {
                // SSI rút gọn: có giao dịch đồng thời đã commit mà hai bên đọc–ghi chéo nhau → chu trình → huỷ
                for (Tx o : txs) {
                    if (o == t || o.doneSeq == null || o.doneSeq <= t.startSeq) continue;
                    boolean iRead = t.reads.stream().anyMatch(o.writes::contains);
                    boolean theyRead = o.reads.stream().anyMatch(t.writes::contains);
                    if (iRead && theyRead) {
                        rollback(t);
                        throw new IllegalStateException("could not serialize access due to read/write dependencies");
                    }
                }
            }
            t.doneSeq = ++seq;
            for (List<Ver> vs : data.values()) for (Ver v : vs) if (v.tx == t.id) v.commitSeq = t.doneSeq;
        }
        void rollback(Tx t) {
            for (List<Ver> vs : data.values()) for (Ver v : vs) if (v.tx == t.id) v.commitSeq = -1; // -1 = đã huỷ
        }
    }

    /** Mỗi kịch bản trả về: "xảy ra" (dữ liệu sai), "—" (không xảy ra) hoặc "huỷ T2" (CSDL báo lỗi, ứng dụng thử lại). */
    static final String HAPPENS = "xảy ra", SAFE = "—", ABORT = "huỷ T2";
    static String ok(boolean bad) {
        return bad ? HAPPENS : SAFE;
    }
    static Map<String, Integer> init(Object... kv) {
        Map<String, Integer> m = new LinkedHashMap<>();
        for (int i = 0; i < kv.length; i += 2) m.put((String) kv[i], (Integer) kv[i + 1]);
        return m;
    }

    static String dirtyRead(Level lv) {
        Db db = new Db(init("acc", 100));
        Tx t1 = db.begin(lv), t2 = db.begin(lv);
        db.write(t2, "acc", 0); // T2 sửa nhưng chưa commit
        Integer seen = db.read(t1, "acc");
        db.rollback(t2);
        return ok(Objects.equals(seen, 0));
    }
    static String nonRepeatable(Level lv) {
        Db db = new Db(init("acc", 100));
        Tx t1 = db.begin(lv), t2 = db.begin(lv);
        Integer a = db.read(t1, "acc");
        db.write(t2, "acc", 0);
        db.commit(t2);
        return ok(!Objects.equals(db.read(t1, "acc"), a));
    }
    static String phantom(Level lv) {
        Db db = new Db(init("order:1", 80, "order:2", 120));
        Tx t1 = db.begin(lv), t2 = db.begin(lv);
        int a = db.count(t1, "order:", v -> v > 50);
        db.write(t2, "order:3", 90); // INSERT dòng mới thoả điều kiện
        db.commit(t2);
        return ok(db.count(t1, "order:", v -> v > 50) != a);
    }
    static String lostUpdate(Level lv) {
        Db db = new Db(init("stock", 10));
        Tx t1 = db.begin(lv), t2 = db.begin(lv);
        int s1 = db.read(t1, "stock"), s2 = db.read(t2, "stock");
        db.write(t1, "stock", s1 - 1);
        db.commit(t1);
        try {
            db.write(t2, "stock", s2 - 1);
            db.commit(t2);
        } catch (IllegalStateException e) {
            return ABORT; // bị chặn → không mất
        }
        return ok(Objects.equals(db.read(db.begin(Level.RC), "stock"), 9)); // bán 2 mà kho chỉ giảm 1
    }
    static String writeSkew(Level lv) {
        // Quy tắc: luôn phải có ít nhất 1 bác sĩ trực. Hai người cùng xin nghỉ.
        Db db = new Db(init("oncall:alice", 1, "oncall:bob", 1));
        Tx t1 = db.begin(lv), t2 = db.begin(lv);
        int n1 = db.count(t1, "oncall:", v -> v == 1), n2 = db.count(t2, "oncall:", v -> v == 1);
        if (n1 >= 2) db.write(t1, "oncall:alice", 0);
        if (n2 >= 2) db.write(t2, "oncall:bob", 0);
        db.commit(t1);
        try {
            db.commit(t2);
        } catch (IllegalStateException e) {
            return ABORT;
        }
        return ok(db.count(db.begin(Level.RC), "oncall:", v -> v == 1) == 0);
    }

    public static void main(String[] args) {
        Map<String, Function<Level, String>> scenarios = new LinkedHashMap<>();
        scenarios.put("Dirty read", IsolationLevelsDemo::dirtyRead);
        scenarios.put("Non-repeatable read", IsolationLevelsDemo::nonRepeatable);
        scenarios.put("Phantom read", IsolationLevelsDemo::phantom);
        scenarios.put("Lost update", IsolationLevelsDemo::lostUpdate);
        scenarios.put("Write skew", IsolationLevelsDemo::writeSkew);
        System.out.println("Hiện tượng            READ UNCOMMITTED  READ COMMITTED  REPEATABLE READ  SERIALIZABLE");
        scenarios.forEach((name, run) -> {
            List<String> c = Arrays.stream(Level.values()).map(run).toList();
            System.out.println(String.format("%-22s%-18s%-16s%-17s%s", name, c.get(0), c.get(1), c.get(2), c.get(3)));
        });
    }
}`,
};
