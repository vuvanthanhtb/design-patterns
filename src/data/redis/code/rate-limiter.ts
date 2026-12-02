/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

// Dữ liệu cứng: mã nguồn ví dụ rate-limiter (TypeScript + Java) và output đã chạy thật.
export const rateLimiter = {
  javaFile: "RateLimiterDemo.java",
  tsOutput: [
    "  t(s)  cửa sổ cố định  cửa sổ trượt",
    "    55  ✓ cho qua       ✓ cho qua",
    "    56  ✓ cho qua       ✓ cho qua",
    "    57  ✓ cho qua       ✓ cho qua",
    "    58  ✓ cho qua       ✓ cho qua",
    "    59  ✓ cho qua       ✓ cho qua",
    "    60  ✓ cho qua       ✗ 429",
    "    61  ✓ cho qua       ✗ 429",
    "    62  ✓ cho qua       ✗ 429",
    "    63  ✓ cho qua       ✗ 429",
    "    64  ✓ cho qua       ✗ 429",
    "   116  ✗ 429           ✓ cho qua",
    "Trong 10 giây (55‥64): cố định cho qua 10 · trượt cho qua 5 (giới hạn 5/60s)",
    "Bộ nhớ: cố định 1 số đếm/cửa sổ · trượt giữ 4 mốc thời gian trong ZSET",
  ],
  javaOutput: [
    "  t(s)  cửa sổ cố định  cửa sổ trượt",
    "    55  ✓ cho qua       ✓ cho qua",
    "    56  ✓ cho qua       ✓ cho qua",
    "    57  ✓ cho qua       ✓ cho qua",
    "    58  ✓ cho qua       ✓ cho qua",
    "    59  ✓ cho qua       ✓ cho qua",
    "    60  ✓ cho qua       ✗ 429",
    "    61  ✓ cho qua       ✗ 429",
    "    62  ✓ cho qua       ✗ 429",
    "    63  ✓ cho qua       ✗ 429",
    "    64  ✓ cho qua       ✗ 429",
    "   116  ✗ 429           ✓ cho qua",
    "Trong 10 giây (55‥64): cố định cho qua 10 · trượt cho qua 5 (giới hạn 5/60s)",
    "Bộ nhớ: cố định 1 số đếm/cửa sổ · trượt giữ 4 mốc thời gian trong ZSET",
  ],
  typescript: `/** Giới hạn 5 request / 60 giây cho mỗi người dùng. */
const LIMIT = 5;
const WINDOW = 60;

/** Cửa sổ cố định: INCR rl:u1:<phút>, lần đầu thì EXPIRE 60. */
class FixedWindow {
  counters = new Map<string, number>();
  allow(user: string, t: number) {
    const key = \`rl:\${user}:\${Math.floor(t / WINDOW)}\`;
    const n = (this.counters.get(key) ?? 0) + 1;
    this.counters.set(key, n);
    return n <= LIMIT;
  }
}

/**
 * Cửa sổ trượt bằng Sorted Set (chạy trong 1 script Lua):
 * ZREMRANGEBYSCORE key -inf t-60 · ZCARD key · nếu < 5 thì ZADD key t t
 */
class SlidingLog {
  zsets = new Map<string, number[]>();
  allow(user: string, t: number) {
    const key = \`rl:\${user}\`;
    const z = (this.zsets.get(key) ?? []).filter((s) => s > t - WINDOW);
    const ok = z.length < LIMIT;
    if (ok) z.push(t);
    this.zsets.set(key, z);
    return ok;
  }
  size(user: string) {
    return (this.zsets.get(\`rl:\${user}\`) ?? []).length;
  }
}

const times = [55, 56, 57, 58, 59, 60, 61, 62, 63, 64, 116];
const fixed = new FixedWindow();
const sliding = new SlidingLog();
const passed = { fixed: 0, sliding: 0 };
console.log("  t(s)  cửa sổ cố định  cửa sổ trượt");
for (const t of times) {
  const f = fixed.allow("u1", t);
  const s = sliding.allow("u1", t);
  if (t <= 64) {
    if (f) passed.fixed++;
    if (s) passed.sliding++;
  }
  const mark = (ok: boolean) => (ok ? "✓ cho qua" : "✗ 429");
  console.log(\`  \${String(t).padStart(4)}  \${mark(f).padEnd(14)}  \${mark(s)}\`);
}
console.log(\`Trong 10 giây (55‥64): cố định cho qua \${passed.fixed} · trượt cho qua \${passed.sliding} (giới hạn \${LIMIT}/\${WINDOW}s)\`);
console.log(\`Bộ nhớ: cố định 1 số đếm/cửa sổ · trượt giữ \${sliding.size("u1")} mốc thời gian trong ZSET\`);`,
  java: `import java.util.*;

public class RateLimiterDemo {
    /** Giới hạn 5 request / 60 giây cho mỗi người dùng. */
    static final int LIMIT = 5;
    static final int WINDOW = 60;

    /** Cửa sổ cố định: INCR rl:u1:<phút>, lần đầu thì EXPIRE 60. */
    static class FixedWindow {
        final Map<String, Integer> counters = new HashMap<>();

        boolean allow(String user, int t) {
            String key = "rl:" + user + ":" + (t / WINDOW);
            return counters.merge(key, 1, Integer::sum) <= LIMIT;
        }
    }

    /**
     * Cửa sổ trượt bằng Sorted Set (chạy trong 1 script Lua):
     * ZREMRANGEBYSCORE key -inf t-60 · ZCARD key · nếu < 5 thì ZADD key t t
     */
    static class SlidingLog {
        final Map<String, List<Integer>> zsets = new HashMap<>();

        boolean allow(String user, int t) {
            String key = "rl:" + user;
            List<Integer> z = new ArrayList<>(zsets.getOrDefault(key, List.of()).stream().filter(s -> s > t - WINDOW).toList());
            boolean ok = z.size() < LIMIT;
            if (ok) z.add(t);
            zsets.put(key, z);
            return ok;
        }
        int size(String user) {
            return zsets.getOrDefault("rl:" + user, List.of()).size();
        }
    }

    static String mark(boolean ok) {
        return ok ? "✓ cho qua" : "✗ 429";
    }

    public static void main(String[] args) {
        int[] times = {55, 56, 57, 58, 59, 60, 61, 62, 63, 64, 116};
        FixedWindow fixed = new FixedWindow();
        SlidingLog sliding = new SlidingLog();
        int passedFixed = 0, passedSliding = 0;
        System.out.println("  t(s)  cửa sổ cố định  cửa sổ trượt");
        for (int t : times) {
            boolean f = fixed.allow("u1", t);
            boolean s = sliding.allow("u1", t);
            if (t <= 64) {
                if (f) passedFixed++;
                if (s) passedSliding++;
            }
            System.out.println("  " + String.format("%4d", t) + "  " + String.format("%-14s", mark(f)) + "  " + mark(s));
        }
        System.out.println("Trong 10 giây (55‥64): cố định cho qua " + passedFixed + " · trượt cho qua " + passedSliding
            + " (giới hạn " + LIMIT + "/" + WINDOW + "s)");
        System.out.println("Bộ nhớ: cố định 1 số đếm/cửa sổ · trượt giữ " + sliding.size("u1") + " mốc thời gian trong ZSET");
    }
}`,
};
