/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

// Dữ liệu cứng: mã nguồn ví dụ transactions-lua (TypeScript + Java) và output đã chạy thật.
export const transactionsLua = {
  javaFile: "TransactionsLuaDemo.java",
  tsOutput: [
    "① MULTI/EXEC không WATCH: bán quá số vé",
    "  an GET stock → 1 · binh GET stock → 1",
    "  an EXEC   → [0 | 1]",
    "  binh EXEC → [-1 | 2]",
    "  ⇒ stock=-1 · buyers=an,binh",
    "② WATCH stock: giao dịch sau bị huỷ, client phải thử lại",
    "  an GET stock → 1 · binh GET stock → 1",
    "  an EXEC   → [0 | 1]",
    "  binh EXEC → (nil) — key bị đổi, huỷ giao dịch",
    "  ⇒ stock=0 · buyers=an",
    "③ Lệnh lỗi trong MULTI không làm rollback lệnh khác",
    "  EXEC → [OK | ERR value is not an integer | OK]",
    "  ⇒ a=1 · b=2 (đã ghi dù lệnh giữa lỗi)",
    "④ Lua script: kiểm tra và trừ vé trong MỘT lệnh nguyên tử",
    "  EVAL … an   → 1",
    "  EVAL … binh → 0",
    "  ⇒ stock=0 · buyers=an",
  ],
  javaOutput: [
    "① MULTI/EXEC không WATCH: bán quá số vé",
    "  an GET stock → 1 · binh GET stock → 1",
    "  an EXEC   → [0 | 1]",
    "  binh EXEC → [-1 | 2]",
    "  ⇒ stock=-1 · buyers=an,binh",
    "② WATCH stock: giao dịch sau bị huỷ, client phải thử lại",
    "  an GET stock → 1 · binh GET stock → 1",
    "  an EXEC   → [0 | 1]",
    "  binh EXEC → (nil) — key bị đổi, huỷ giao dịch",
    "  ⇒ stock=0 · buyers=an",
    "③ Lệnh lỗi trong MULTI không làm rollback lệnh khác",
    "  EXEC → [OK | ERR value is not an integer | OK]",
    "  ⇒ a=1 · b=2 (đã ghi dù lệnh giữa lỗi)",
    "④ Lua script: kiểm tra và trừ vé trong MỘT lệnh nguyên tử",
    "  EVAL … an   → 1",
    "  EVAL … binh → 0",
    "  ⇒ stock=0 · buyers=an",
  ],
  typescript: `/** Kho vé chỉ còn 1 vé; hai người cùng mua. Mỗi key có số phiên bản để WATCH phát hiện thay đổi. */
class Store {
  data = new Map<string, string>();
  version = new Map<string, number>();
  get(k: string) {
    return this.data.get(k) ?? null;
  }
  set(k: string, v: string) {
    this.data.set(k, v);
    this.version.set(k, (this.version.get(k) ?? 0) + 1);
    return "OK";
  }
  incrBy(k: string, by: number) {
    const cur = this.get(k) ?? "0";
    if (!/^-?\\d+$/.test(cur)) throw new Error("ERR value is not an integer");
    const n = Number(cur) + by;
    this.set(k, String(n));
    return n;
  }
  rpush(k: string, v: string) {
    const list = this.get(k) ? this.get(k)!.split(",") : [];
    list.push(v);
    this.set(k, list.join(","));
    return list.length;
  }
}

type Cmd = { text: string; run: () => unknown };
/** MULTI…EXEC: lệnh được xếp hàng rồi chạy liền một mạch; WATCH huỷ cả khối nếu key đã đổi. */
class Client {
  db: Store;
  name: string;
  watched = new Map<string, number>();
  queue: Cmd[] = [];
  constructor(db: Store, name: string) {
    this.db = db;
    this.name = name;
  }
  watch(k: string) {
    this.watched.set(k, this.db.version.get(k) ?? 0);
  }
  multi(...cmds: Cmd[]) {
    this.queue = cmds;
  }
  exec(): string {
    for (const [k, v] of this.watched) {
      if ((this.db.version.get(k) ?? 0) !== v) {
        this.watched.clear();
        return "(nil) — key bị đổi, huỷ giao dịch";
      }
    }
    const out = this.queue.map((c) => {
      try {
        return String(c.run());
      } catch (e) {
        return (e as Error).message;
      }
    });
    this.watched.clear();
    return \`[\${out.join(" | ")}]\`;
  }
}

function buy(db: Store, c: Client): Cmd[] {
  return [
    { text: "DECR stock", run: () => db.incrBy("stock", -1) },
    { text: \`RPUSH buyers \${c.name}\`, run: () => db.rpush("buyers", c.name) },
  ];
}

function race(useWatch: boolean) {
  const db = new Store();
  db.set("stock", "1");
  const a = new Client(db, "an");
  const b = new Client(db, "binh");
  if (useWatch) {
    a.watch("stock");
    b.watch("stock");
  }
  // cả hai cùng đọc thấy còn 1 vé rồi mới mở giao dịch
  console.log(\`  an GET stock → \${db.get("stock")} · binh GET stock → \${db.get("stock")}\`);
  a.multi(...buy(db, a));
  b.multi(...buy(db, b));
  console.log(\`  an EXEC   → \${a.exec()}\`);
  console.log(\`  binh EXEC → \${b.exec()}\`);
  console.log(\`  ⇒ stock=\${db.get("stock")} · buyers=\${db.get("buyers")}\`);
}

console.log("① MULTI/EXEC không WATCH: bán quá số vé");
race(false);
console.log("② WATCH stock: giao dịch sau bị huỷ, client phải thử lại");
race(true);

console.log("③ Lệnh lỗi trong MULTI không làm rollback lệnh khác");
const db = new Store();
db.set("name", "An");
const c = new Client(db, "chi");
c.multi(
  { text: "SET a 1", run: () => db.set("a", "1") },
  { text: "INCR name", run: () => db.incrBy("name", 1) },
  { text: "SET b 2", run: () => db.set("b", "2") },
);
console.log(\`  EXEC → \${c.exec()}\`);
console.log(\`  ⇒ a=\${db.get("a")} · b=\${db.get("b")} (đã ghi dù lệnh giữa lỗi)\`);

console.log("④ Lua script: kiểm tra và trừ vé trong MỘT lệnh nguyên tử");
const shop = new Store();
shop.set("stock", "1");
// EVAL "if tonumber(redis.call('GET', KEYS[1])) > 0 then
//         redis.call('DECR', KEYS[1]); redis.call('RPUSH', KEYS[2], ARGV[1]); return 1
//       end return 0" 2 stock buyers <tên>
const buyScript = (who: string) => {
  if (Number(shop.get("stock")) > 0) {
    shop.incrBy("stock", -1);
    shop.rpush("buyers", who);
    return 1;
  }
  return 0;
};
console.log(\`  EVAL … an   → \${buyScript("an")}\`);
console.log(\`  EVAL … binh → \${buyScript("binh")}\`);
console.log(\`  ⇒ stock=\${shop.get("stock")} · buyers=\${shop.get("buyers")}\`);`,
  java: `import java.util.*;
import java.util.function.Supplier;

public class TransactionsLuaDemo {
    /** Kho vé chỉ còn 1 vé; hai người cùng mua. Mỗi key có số phiên bản để WATCH phát hiện thay đổi. */
    static class Store {
        final Map<String, String> data = new HashMap<>();
        final Map<String, Integer> version = new HashMap<>();

        String get(String k) {
            return data.get(k);
        }
        String set(String k, String v) {
            data.put(k, v);
            version.merge(k, 1, Integer::sum);
            return "OK";
        }
        long incrBy(String k, long by) {
            String cur = data.getOrDefault(k, "0");
            if (!cur.matches("-?\\\\d+")) throw new IllegalStateException("ERR value is not an integer");
            long n = Long.parseLong(cur) + by;
            set(k, String.valueOf(n));
            return n;
        }
        int rpush(String k, String v) {
            List<String> list = get(k) != null ? new ArrayList<>(List.of(get(k).split(","))) : new ArrayList<>();
            list.add(v);
            set(k, String.join(",", list));
            return list.size();
        }
    }

    record Cmd(String text, Supplier<Object> run) {}

    /** MULTI…EXEC: lệnh được xếp hàng rồi chạy liền một mạch; WATCH huỷ cả khối nếu key đã đổi. */
    static class Client {
        final Store db;
        final String name;
        final Map<String, Integer> watched = new LinkedHashMap<>();
        List<Cmd> queue = List.of();

        Client(Store db, String name) {
            this.db = db;
            this.name = name;
        }
        void watch(String k) {
            watched.put(k, db.version.getOrDefault(k, 0));
        }
        void multi(Cmd... cmds) {
            queue = List.of(cmds);
        }
        String exec() {
            for (var w : watched.entrySet()) {
                if (!db.version.getOrDefault(w.getKey(), 0).equals(w.getValue())) {
                    watched.clear();
                    return "(nil) — key bị đổi, huỷ giao dịch";
                }
            }
            List<String> out = new ArrayList<>();
            for (Cmd c : queue) {
                try {
                    out.add(String.valueOf(c.run().get()));
                } catch (IllegalStateException e) {
                    out.add(e.getMessage());
                }
            }
            watched.clear();
            return "[" + String.join(" | ", out) + "]";
        }
    }

    static Cmd[] buy(Store db, Client c) {
        return new Cmd[] {
            new Cmd("DECR stock", () -> db.incrBy("stock", -1)),
            new Cmd("RPUSH buyers " + c.name, () -> db.rpush("buyers", c.name)),
        };
    }

    static void race(boolean useWatch) {
        Store db = new Store();
        db.set("stock", "1");
        Client a = new Client(db, "an");
        Client b = new Client(db, "binh");
        if (useWatch) {
            a.watch("stock");
            b.watch("stock");
        }
        // cả hai cùng đọc thấy còn 1 vé rồi mới mở giao dịch
        System.out.println("  an GET stock → " + db.get("stock") + " · binh GET stock → " + db.get("stock"));
        a.multi(buy(db, a));
        b.multi(buy(db, b));
        System.out.println("  an EXEC   → " + a.exec());
        System.out.println("  binh EXEC → " + b.exec());
        System.out.println("  ⇒ stock=" + db.get("stock") + " · buyers=" + db.get("buyers"));
    }

    public static void main(String[] args) {
        System.out.println("① MULTI/EXEC không WATCH: bán quá số vé");
        race(false);
        System.out.println("② WATCH stock: giao dịch sau bị huỷ, client phải thử lại");
        race(true);

        System.out.println("③ Lệnh lỗi trong MULTI không làm rollback lệnh khác");
        Store db = new Store();
        db.set("name", "An");
        Client c = new Client(db, "chi");
        c.multi(
            new Cmd("SET a 1", () -> db.set("a", "1")),
            new Cmd("INCR name", () -> db.incrBy("name", 1)),
            new Cmd("SET b 2", () -> db.set("b", "2")));
        System.out.println("  EXEC → " + c.exec());
        System.out.println("  ⇒ a=" + db.get("a") + " · b=" + db.get("b") + " (đã ghi dù lệnh giữa lỗi)");

        System.out.println("④ Lua script: kiểm tra và trừ vé trong MỘT lệnh nguyên tử");
        Store shop = new Store();
        shop.set("stock", "1");
        // EVAL "if tonumber(redis.call('GET', KEYS[1])) > 0 then
        //         redis.call('DECR', KEYS[1]); redis.call('RPUSH', KEYS[2], ARGV[1]); return 1
        //       end return 0" 2 stock buyers <tên>
        java.util.function.Function<String, Integer> buyScript = who -> {
            if (Long.parseLong(shop.get("stock")) > 0) {
                shop.incrBy("stock", -1);
                shop.rpush("buyers", who);
                return 1;
            }
            return 0;
        };
        System.out.println("  EVAL … an   → " + buyScript.apply("an"));
        System.out.println("  EVAL … binh → " + buyScript.apply("binh"));
        System.out.println("  ⇒ stock=" + shop.get("stock") + " · buyers=" + shop.get("buyers"));
    }
}`,
};
