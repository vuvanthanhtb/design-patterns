/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

// Dữ liệu cứng: mã nguồn ví dụ data-types (TypeScript + Java) và output đã chạy thật.
export const dataTypes = {
  javaFile: "DataTypesDemo.java",
  tsOutput: [
    "String — bộ đếm nguyên tử",
    "> INCR page:home:views               (integer) 1",
    "> INCR page:home:views               (integer) 2",
    "Hash — một object nhiều trường",
    "> HSET user:42 name An               (integer) 1",
    "> HSET user:42 city Huế              (integer) 1",
    '> HGET user:42 name                  "An"',
    "List — dòng thời gian mới nhất trước",
    "> LPUSH feed:42 bài-1                (integer) 1",
    "> LPUSH feed:42 bài-2 bài-3          (integer) 3",
    "> LRANGE feed:42 0 1                 [bài-3, bài-2]",
    "Set — tập không trùng",
    "> SADD tags:bài-1 redis cache redis  (integer) 2",
    "> SMEMBERS tags:bài-1                [redis, cache]",
    "Sorted Set — bảng xếp hạng",
    '> ZINCRBY rank 120 an                "120"',
    '> ZINCRBY rank 300 binh              "300"',
    '> ZINCRBY rank 210 chi               "210"',
    '> ZINCRBY rank 150 an                "270"',
    "> ZREVRANGE rank 0 2 WITHSCORES      [binh:300, an:270, chi:210]",
    "Sai kiểu dữ liệu",
    "> INCR user:42                       (error) WRONGTYPE",
  ],
  javaOutput: [
    "String — bộ đếm nguyên tử",
    "> INCR page:home:views               (integer) 1",
    "> INCR page:home:views               (integer) 2",
    "Hash — một object nhiều trường",
    "> HSET user:42 name An               (integer) 1",
    "> HSET user:42 city Huế              (integer) 1",
    '> HGET user:42 name                  "An"',
    "List — dòng thời gian mới nhất trước",
    "> LPUSH feed:42 bài-1                (integer) 1",
    "> LPUSH feed:42 bài-2 bài-3          (integer) 3",
    "> LRANGE feed:42 0 1                 [bài-3, bài-2]",
    "Set — tập không trùng",
    "> SADD tags:bài-1 redis cache redis  (integer) 2",
    "> SMEMBERS tags:bài-1                [redis, cache]",
    "Sorted Set — bảng xếp hạng",
    '> ZINCRBY rank 120 an                "120"',
    '> ZINCRBY rank 300 binh              "300"',
    '> ZINCRBY rank 210 chi               "210"',
    '> ZINCRBY rank 150 an                "270"',
    "> ZREVRANGE rank 0 2 WITHSCORES      [binh:300, an:270, chi:210]",
    "Sai kiểu dữ liệu",
    "> INCR user:42                       (error) WRONGTYPE",
  ],
  typescript: `/** Mini Redis: mỗi key giữ đúng một kiểu dữ liệu, lệnh sai kiểu bị từ chối. */
type Entry = { type: string; value: unknown };

class MiniRedis {
  data = new Map<string, Entry>();

  /** Lấy giá trị của key, tạo mới nếu chưa có; sai kiểu → WRONGTYPE. */
  of<T>(key: string, type: string, init: () => T): T {
    let e = this.data.get(key);
    if (!e) {
      e = { type, value: init() };
      this.data.set(key, e);
    }
    if (e.type !== type) {
      throw new Error("WRONGTYPE Operation against a key holding the wrong kind of value");
    }
    return e.value as T;
  }

  incr(key: string): number {
    const e = this.data.get(key);
    const n = (e ? Number(this.of<string>(key, "string", () => "0")) : 0) + 1;
    this.data.set(key, { type: "string", value: String(n) });
    return n;
  }
  hset(key: string, field: string, value: string): number {
    const h = this.of(key, "hash", () => new Map<string, string>());
    const isNew = !h.has(field);
    h.set(field, value);
    return isNew ? 1 : 0;
  }
  hget(key: string, field: string): string | null {
    return this.of(key, "hash", () => new Map<string, string>()).get(field) ?? null;
  }
  lpush(key: string, ...values: string[]): number {
    const l = this.of<string[]>(key, "list", () => []);
    for (const v of values) l.unshift(v);
    return l.length;
  }
  lrange(key: string, start: number, stop: number): string[] {
    const l = this.of<string[]>(key, "list", () => []);
    return l.slice(start, stop < 0 ? l.length + stop + 1 : stop + 1);
  }
  sadd(key: string, ...members: string[]): number {
    const s = this.of(key, "set", () => new Set<string>());
    let added = 0;
    for (const m of members) {
      if (!s.has(m)) {
        s.add(m);
        added++;
      }
    }
    return added;
  }
  smembers(key: string): string[] {
    return [...this.of(key, "set", () => new Set<string>())];
  }
  zincrby(key: string, by: number, member: string): string {
    const z = this.of(key, "zset", () => new Map<string, number>());
    const score = (z.get(member) ?? 0) + by;
    z.set(member, score);
    return String(score);
  }
  /** Xếp hạng giảm dần theo điểm (bảng xếp hạng). */
  zrevrange(key: string, start: number, stop: number): string[] {
    const z = this.of(key, "zset", () => new Map<string, number>());
    return [...z.entries()]
      .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? 1 : -1))
      .slice(start, stop + 1)
      .map(([m, s]) => \`\${m}:\${s}\`);
  }
}

const r = new MiniRedis();
function run(cmd: string, fn: () => unknown) {
  let out: string;
  try {
    const v = fn();
    if (v === null) out = "(nil)";
    else if (typeof v === "number") out = \`(integer) \${v}\`;
    else if (Array.isArray(v)) out = \`[\${v.join(", ")}]\`;
    else out = \`"\${v}"\`;
  } catch (e) {
    out = \`(error) \${(e as Error).message.split(" ")[0]}\`;
  }
  console.log(\`> \${cmd.padEnd(34)} \${out}\`);
}

console.log("String — bộ đếm nguyên tử");
run("INCR page:home:views", () => r.incr("page:home:views"));
run("INCR page:home:views", () => r.incr("page:home:views"));
console.log("Hash — một object nhiều trường");
run("HSET user:42 name An", () => r.hset("user:42", "name", "An"));
run("HSET user:42 city Huế", () => r.hset("user:42", "city", "Huế"));
run("HGET user:42 name", () => r.hget("user:42", "name"));
console.log("List — dòng thời gian mới nhất trước");
run("LPUSH feed:42 bài-1", () => r.lpush("feed:42", "bài-1"));
run("LPUSH feed:42 bài-2 bài-3", () => r.lpush("feed:42", "bài-2", "bài-3"));
run("LRANGE feed:42 0 1", () => r.lrange("feed:42", 0, 1));
console.log("Set — tập không trùng");
run("SADD tags:bài-1 redis cache redis", () => r.sadd("tags:bài-1", "redis", "cache", "redis"));
run("SMEMBERS tags:bài-1", () => r.smembers("tags:bài-1"));
console.log("Sorted Set — bảng xếp hạng");
run("ZINCRBY rank 120 an", () => r.zincrby("rank", 120, "an"));
run("ZINCRBY rank 300 binh", () => r.zincrby("rank", 300, "binh"));
run("ZINCRBY rank 210 chi", () => r.zincrby("rank", 210, "chi"));
run("ZINCRBY rank 150 an", () => r.zincrby("rank", 150, "an"));
run("ZREVRANGE rank 0 2 WITHSCORES", () => r.zrevrange("rank", 0, 2));
console.log("Sai kiểu dữ liệu");
run("INCR user:42", () => r.incr("user:42"));`,
  java: `import java.util.*;
import java.util.function.Supplier;

public class DataTypesDemo {
    /** Mini Redis: mỗi key giữ đúng một kiểu dữ liệu, lệnh sai kiểu bị từ chối. */
    record Entry(String type, Object value) {}

    static class MiniRedis {
        final Map<String, Entry> data = new HashMap<>();

        /** Lấy giá trị của key, tạo mới nếu chưa có; sai kiểu → WRONGTYPE. */
        @SuppressWarnings("unchecked")
        <T> T of(String key, String type, Supplier<T> init) {
            Entry e = data.computeIfAbsent(key, k -> new Entry(type, init.get()));
            if (!e.type().equals(type)) {
                throw new IllegalStateException("WRONGTYPE Operation against a key holding the wrong kind of value");
            }
            return (T) e.value();
        }

        long incr(String key) {
            long n = (data.containsKey(key) ? Long.parseLong(this.<String>of(key, "string", () -> "0")) : 0) + 1;
            data.put(key, new Entry("string", String.valueOf(n)));
            return n;
        }
        long hset(String key, String field, String value) {
            Map<String, String> h = of(key, "hash", HashMap::new);
            boolean isNew = !h.containsKey(field);
            h.put(field, value);
            return isNew ? 1 : 0;
        }
        String hget(String key, String field) {
            return this.<Map<String, String>>of(key, "hash", HashMap::new).get(field);
        }
        long lpush(String key, String... values) {
            List<String> l = of(key, "list", ArrayList::new);
            for (String v : values) l.add(0, v);
            return l.size();
        }
        List<String> lrange(String key, int start, int stop) {
            List<String> l = of(key, "list", ArrayList::new);
            return l.subList(start, stop < 0 ? l.size() + stop + 1 : stop + 1);
        }
        long sadd(String key, String... members) {
            Set<String> s = of(key, "set", LinkedHashSet::new);
            long added = 0;
            for (String m : members) if (s.add(m)) added++;
            return added;
        }
        List<String> smembers(String key) {
            return new ArrayList<>(this.<Set<String>>of(key, "set", LinkedHashSet::new));
        }
        String zincrby(String key, long by, String member) {
            Map<String, Long> z = of(key, "zset", LinkedHashMap::new);
            long score = z.getOrDefault(member, 0L) + by;
            z.put(member, score);
            return String.valueOf(score);
        }
        /** Xếp hạng giảm dần theo điểm (bảng xếp hạng). */
        List<String> zrevrange(String key, int start, int stop) {
            Map<String, Long> z = of(key, "zset", LinkedHashMap::new);
            return z.entrySet().stream()
                .sorted((a, b) -> !a.getValue().equals(b.getValue())
                    ? Long.compare(b.getValue(), a.getValue())
                    : b.getKey().compareTo(a.getKey()))
                .skip(start).limit(stop - start + 1)
                .map(e -> e.getKey() + ":" + e.getValue())
                .toList();
        }
    }

    static final MiniRedis r = new MiniRedis();

    static void run(String cmd, Supplier<Object> fn) {
        String out;
        try {
            Object v = fn.get();
            if (v == null) out = "(nil)";
            else if (v instanceof Long n) out = "(integer) " + n;
            else if (v instanceof List<?> list) out = "[" + String.join(", ", list.stream().map(Object::toString).toList()) + "]";
            else out = "\\"" + v + "\\"";
        } catch (IllegalStateException e) {
            out = "(error) " + e.getMessage().split(" ")[0];
        }
        System.out.println("> " + String.format("%-34s", cmd) + " " + out);
    }

    public static void main(String[] args) {
        System.out.println("String — bộ đếm nguyên tử");
        run("INCR page:home:views", () -> r.incr("page:home:views"));
        run("INCR page:home:views", () -> r.incr("page:home:views"));
        System.out.println("Hash — một object nhiều trường");
        run("HSET user:42 name An", () -> r.hset("user:42", "name", "An"));
        run("HSET user:42 city Huế", () -> r.hset("user:42", "city", "Huế"));
        run("HGET user:42 name", () -> r.hget("user:42", "name"));
        System.out.println("List — dòng thời gian mới nhất trước");
        run("LPUSH feed:42 bài-1", () -> r.lpush("feed:42", "bài-1"));
        run("LPUSH feed:42 bài-2 bài-3", () -> r.lpush("feed:42", "bài-2", "bài-3"));
        run("LRANGE feed:42 0 1", () -> r.lrange("feed:42", 0, 1));
        System.out.println("Set — tập không trùng");
        run("SADD tags:bài-1 redis cache redis", () -> r.sadd("tags:bài-1", "redis", "cache", "redis"));
        run("SMEMBERS tags:bài-1", () -> r.smembers("tags:bài-1"));
        System.out.println("Sorted Set — bảng xếp hạng");
        run("ZINCRBY rank 120 an", () -> r.zincrby("rank", 120, "an"));
        run("ZINCRBY rank 300 binh", () -> r.zincrby("rank", 300, "binh"));
        run("ZINCRBY rank 210 chi", () -> r.zincrby("rank", 210, "chi"));
        run("ZINCRBY rank 150 an", () -> r.zincrby("rank", 150, "an"));
        run("ZREVRANGE rank 0 2 WITHSCORES", () -> r.zrevrange("rank", 0, 2));
        System.out.println("Sai kiểu dữ liệu");
        run("INCR user:42", () -> r.incr("user:42"));
    }
}`,
};
