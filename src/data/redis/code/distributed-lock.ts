/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

// Dữ liệu cứng: mã nguồn ví dụ distributed-lock (TypeScript + Java) và output đã chạy thật.
export const distributedLock = {
  javaFile: "DistributedLockDemo.java",
  tsOutput: [
    "① Giải phóng bằng DEL thường",
    "  t=0    A: SET lock:order-7 tokA NX PX 3000 → OK",
    "  t=100  B: SET lock:order-7 tokB NX PX 3000 → (nil) (đang có người giữ)",
    "  t=200  A: dừng vì GC pause 4s… khoá tự hết hạn lúc t=3000",
    "  t=3100 B: SET lock:order-7 tokB NX PX 3000 → OK",
    "  t=4200 A: xong việc, DEL lock:order-7 → 1 ✗ xoá nhầm khoá của B",
    "  t=4300 C: SET lock:order-7 tokC NX PX 3000 → OK",
    "  ⇒ khoá đang thuộc tokC — B và C cùng tưởng mình giữ khoá!",
    "② Giải phóng bằng Lua so token",
    "  t=0    A: SET lock:order-7 tokA NX PX 3000 → OK",
    "  t=100  B: SET lock:order-7 tokB NX PX 3000 → (nil) (đang có người giữ)",
    "  t=200  A: dừng vì GC pause 4s… khoá tự hết hạn lúc t=3000",
    "  t=3100 B: SET lock:order-7 tokB NX PX 3000 → OK",
    "  t=4200 A: EVAL compare-and-delete tokA → 0 (không phải khoá của A)",
    "  t=4300 C: SET lock:order-7 tokC NX PX 3000 → (nil)",
    "  ⇒ khoá đang thuộc tokB — an toàn",
    "③ Fencing token (INCR mỗi lần cấp khoá)",
    "  B ghi với token 34 → chấp nhận",
    "  A ghi với token 33 → từ chối (đã thấy 34)",
  ],
  javaOutput: [
    "① Giải phóng bằng DEL thường",
    "  t=0    A: SET lock:order-7 tokA NX PX 3000 → OK",
    "  t=100  B: SET lock:order-7 tokB NX PX 3000 → (nil) (đang có người giữ)",
    "  t=200  A: dừng vì GC pause 4s… khoá tự hết hạn lúc t=3000",
    "  t=3100 B: SET lock:order-7 tokB NX PX 3000 → OK",
    "  t=4200 A: xong việc, DEL lock:order-7 → 1 ✗ xoá nhầm khoá của B",
    "  t=4300 C: SET lock:order-7 tokC NX PX 3000 → OK",
    "  ⇒ khoá đang thuộc tokC — B và C cùng tưởng mình giữ khoá!",
    "② Giải phóng bằng Lua so token",
    "  t=0    A: SET lock:order-7 tokA NX PX 3000 → OK",
    "  t=100  B: SET lock:order-7 tokB NX PX 3000 → (nil) (đang có người giữ)",
    "  t=200  A: dừng vì GC pause 4s… khoá tự hết hạn lúc t=3000",
    "  t=3100 B: SET lock:order-7 tokB NX PX 3000 → OK",
    "  t=4200 A: EVAL compare-and-delete tokA → 0 (không phải khoá của A)",
    "  t=4300 C: SET lock:order-7 tokC NX PX 3000 → (nil)",
    "  ⇒ khoá đang thuộc tokB — an toàn",
    "③ Fencing token (INCR mỗi lần cấp khoá)",
    "  B ghi với token 34 → chấp nhận",
    "  A ghi với token 33 → từ chối (đã thấy 34)",
  ],
  typescript: `/** Redis giữ khoá: SET key token NX PX ttl. Đồng hồ tính bằng ms. */
class Redis {
  keys = new Map<string, { value: string; expireAt: number }>();
  counters = new Map<string, number>();
  alive(k: string, now: number) {
    const e = this.keys.get(k);
    if (e && now >= e.expireAt) this.keys.delete(k);
    return this.keys.get(k);
  }
  setNxPx(k: string, value: string, ttl: number, now: number) {
    if (this.alive(k, now)) return "(nil)";
    this.keys.set(k, { value, expireAt: now + ttl });
    return "OK";
  }
  del(k: string, now: number) {
    return this.alive(k, now) && this.keys.delete(k) ? 1 : 0;
  }
  /** EVAL: if redis.call("GET", KEYS[1]) == ARGV[1] then return redis.call("DEL", KEYS[1]) else return 0 end */
  delIfOwner(k: string, token: string, now: number) {
    return this.alive(k, now)?.value === token ? this.del(k, now) : 0;
  }
  incr(k: string) {
    const n = (this.counters.get(k) ?? 0) + 1;
    this.counters.set(k, n);
    return n;
  }
}

const KEY = "lock:order-7";
function scenario(safeRelease: boolean) {
  const r = new Redis();
  const log = (t: number, who: string, msg: string) => console.log(\`  t=\${String(t).padEnd(4)} \${who}: \${msg}\`);
  log(0, "A", \`SET \${KEY} tokA NX PX 3000 → \${r.setNxPx(KEY, "tokA", 3000, 0)}\`);
  log(100, "B", \`SET \${KEY} tokB NX PX 3000 → \${r.setNxPx(KEY, "tokB", 3000, 100)} (đang có người giữ)\`);
  log(200, "A", "dừng vì GC pause 4s… khoá tự hết hạn lúc t=3000");
  log(3100, "B", \`SET \${KEY} tokB NX PX 3000 → \${r.setNxPx(KEY, "tokB", 3000, 3100)}\`);
  if (safeRelease) {
    log(4200, "A", \`EVAL compare-and-delete tokA → \${r.delIfOwner(KEY, "tokA", 4200)} (không phải khoá của A)\`);
  } else {
    log(4200, "A", \`xong việc, DEL \${KEY} → \${r.del(KEY, 4200)} ✗ xoá nhầm khoá của B\`);
  }
  log(4300, "C", \`SET \${KEY} tokC NX PX 3000 → \${r.setNxPx(KEY, "tokC", 3000, 4300)}\`);
  const holder = r.alive(KEY, 4300)?.value;
  console.log(\`  ⇒ khoá đang thuộc \${holder}\${holder === "tokC" ? " — B và C cùng tưởng mình giữ khoá!" : " — an toàn"}\`);
}

console.log("① Giải phóng bằng DEL thường");
scenario(false);
console.log("② Giải phóng bằng Lua so token");
scenario(true);

// ③ Fencing token: bộ lưu trữ từ chối lệnh ghi mang token cũ
console.log("③ Fencing token (INCR mỗi lần cấp khoá)");
const r = new Redis();
r.counters.set("fence:order-7", 32); // đã cấp 32 lần trước đó
const tokA = r.incr("fence:order-7");
const tokB = r.incr("fence:order-7");
let maxSeen = 0;
function write(who: string, token: number) {
  const ok = token >= maxSeen;
  if (ok) maxSeen = token;
  console.log(\`  \${who} ghi với token \${token} → \${ok ? "chấp nhận" : \`từ chối (đã thấy \${maxSeen})\`}\`);
}
write("B", tokB);
write("A", tokA); // A tỉnh dậy sau GC pause, vẫn tưởng mình giữ khoá`,
  java: `import java.util.*;

public class DistributedLockDemo {
    /** Redis giữ khoá: SET key token NX PX ttl. Đồng hồ tính bằng ms. */
    record Entry(String value, long expireAt) {}

    static class Redis {
        final Map<String, Entry> keys = new HashMap<>();
        final Map<String, Integer> counters = new HashMap<>();

        Entry alive(String k, long now) {
            Entry e = keys.get(k);
            if (e != null && now >= e.expireAt()) keys.remove(k);
            return keys.get(k);
        }
        String setNxPx(String k, String value, long ttl, long now) {
            if (alive(k, now) != null) return "(nil)";
            keys.put(k, new Entry(value, now + ttl));
            return "OK";
        }
        int del(String k, long now) {
            return alive(k, now) != null && keys.remove(k) != null ? 1 : 0;
        }
        /** EVAL: if redis.call("GET", KEYS[1]) == ARGV[1] then return redis.call("DEL", KEYS[1]) else return 0 end */
        int delIfOwner(String k, String token, long now) {
            Entry e = alive(k, now);
            return e != null && e.value().equals(token) ? del(k, now) : 0;
        }
        int incr(String k) {
            return counters.merge(k, 1, Integer::sum);
        }
    }

    static final String KEY = "lock:order-7";

    static void log(long t, String who, String msg) {
        System.out.println("  t=" + String.format("%-4s", t) + " " + who + ": " + msg);
    }

    static void scenario(boolean safeRelease) {
        Redis r = new Redis();
        log(0, "A", "SET " + KEY + " tokA NX PX 3000 → " + r.setNxPx(KEY, "tokA", 3000, 0));
        log(100, "B", "SET " + KEY + " tokB NX PX 3000 → " + r.setNxPx(KEY, "tokB", 3000, 100) + " (đang có người giữ)");
        log(200, "A", "dừng vì GC pause 4s… khoá tự hết hạn lúc t=3000");
        log(3100, "B", "SET " + KEY + " tokB NX PX 3000 → " + r.setNxPx(KEY, "tokB", 3000, 3100));
        if (safeRelease) {
            log(4200, "A", "EVAL compare-and-delete tokA → " + r.delIfOwner(KEY, "tokA", 4200) + " (không phải khoá của A)");
        } else {
            log(4200, "A", "xong việc, DEL " + KEY + " → " + r.del(KEY, 4200) + " ✗ xoá nhầm khoá của B");
        }
        log(4300, "C", "SET " + KEY + " tokC NX PX 3000 → " + r.setNxPx(KEY, "tokC", 3000, 4300));
        Entry e = r.alive(KEY, 4300);
        String holder = e == null ? null : e.value();
        System.out.println("  ⇒ khoá đang thuộc " + holder
            + ("tokC".equals(holder) ? " — B và C cùng tưởng mình giữ khoá!" : " — an toàn"));
    }

    static int maxSeen = 0;

    static void write(String who, int token) {
        boolean ok = token >= maxSeen;
        if (ok) maxSeen = token;
        System.out.println("  " + who + " ghi với token " + token + " → " + (ok ? "chấp nhận" : "từ chối (đã thấy " + maxSeen + ")"));
    }

    public static void main(String[] args) {
        System.out.println("① Giải phóng bằng DEL thường");
        scenario(false);
        System.out.println("② Giải phóng bằng Lua so token");
        scenario(true);

        // ③ Fencing token: bộ lưu trữ từ chối lệnh ghi mang token cũ
        System.out.println("③ Fencing token (INCR mỗi lần cấp khoá)");
        Redis r = new Redis();
        r.counters.put("fence:order-7", 32); // đã cấp 32 lần trước đó
        int tokA = r.incr("fence:order-7");
        int tokB = r.incr("fence:order-7");
        write("B", tokB);
        write("A", tokA); // A tỉnh dậy sau GC pause, vẫn tưởng mình giữ khoá
    }
}`,
};
