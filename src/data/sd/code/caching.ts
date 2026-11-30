/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

// Dữ liệu cứng: mã nguồn ví dụ caching (TypeScript + Java) và output đã chạy thật.
export const caching = {
  javaFile: "CachingDemo.java",
  tsOutput: [
    "t= 0s GET user:1 → MISS An (đọc DB)",
    "t= 1s GET user:1 → HIT  An",
    "t= 2s GET user:2 → MISS Bình (đọc DB)",
    "t= 3s GET user:1 → HIT  An",
    "        (cache đầy → loại user:2 theo LRU)",
    "t= 4s GET user:3 → MISS Chi (đọc DB)",
    "        (cache đầy → loại user:1 theo LRU)",
    "t= 5s GET user:2 → MISS Bình (đọc DB)",
    "t= 6s UPDATE user:3 = Chi Lê → ghi DB, xoá cache",
    "t= 7s GET user:3 → MISS Chi Lê (đọc DB)",
    "t= 8s GET user:3 → HIT  Chi Lê",
    "t= 9s GET user:2 → HIT  Bình",
    "t=70s GET user:3 → MISS Chi Lê (hết TTL, đọc DB)",
    "10 lượt đọc · 6 lần chạm DB · tỉ lệ hit 40%",
  ],
  javaOutput: [
    "t= 0s GET user:1 → MISS An (đọc DB)",
    "t= 1s GET user:1 → HIT  An",
    "t= 2s GET user:2 → MISS Bình (đọc DB)",
    "t= 3s GET user:1 → HIT  An",
    "        (cache đầy → loại user:2 theo LRU)",
    "t= 4s GET user:3 → MISS Chi (đọc DB)",
    "        (cache đầy → loại user:1 theo LRU)",
    "t= 5s GET user:2 → MISS Bình (đọc DB)",
    "t= 6s UPDATE user:3 = Chi Lê → ghi DB, xoá cache",
    "t= 7s GET user:3 → MISS Chi Lê (đọc DB)",
    "t= 8s GET user:3 → HIT  Chi Lê",
    "t= 9s GET user:2 → HIT  Bình",
    "t=70s GET user:3 → MISS Chi Lê (hết TTL, đọc DB)",
    "10 lượt đọc · 6 lần chạm DB · tỉ lệ hit 40%",
  ],
  typescript: `/** Cache LRU có TTL: Map giữ thứ tự chèn → phần tử đầu là "lâu không dùng nhất". */
class LruCache {
  private map = new Map<string, { value: string; expires: number }>();
  private capacity: number;
  expired = false; // lần get gần nhất trượt vì hết TTL?
  constructor(capacity: number) {
    this.capacity = capacity;
  }

  get(key: string, now: number): string | undefined {
    this.expired = false;
    const e = this.map.get(key);
    if (!e) return undefined;
    this.map.delete(key);
    if (e.expires <= now) {
      this.expired = true;
      return undefined;
    }
    this.map.set(key, e); // đưa xuống cuối = vừa dùng
    return e.value;
  }

  set(key: string, value: string, ttl: number, now: number) {
    this.map.delete(key);
    if (this.map.size >= this.capacity) {
      const oldest = this.map.keys().next().value!;
      this.map.delete(oldest);
      console.log(\`        (cache đầy → loại \${oldest} theo LRU)\`);
    }
    this.map.set(key, { value, expires: now + ttl });
  }

  delete(key: string) {
    this.map.delete(key);
  }
}

const db = new Map([["user:1", "An"], ["user:2", "Bình"], ["user:3", "Chi"]]);
const cache = new LruCache(2);
const TTL = 60;
let reads = 0;
let dbReads = 0;

// Cache-aside: đọc cache trước, trượt thì đọc DB rồi ghi vào cache
function getUser(id: string, now: number) {
  reads++;
  const hit = cache.get(id, now);
  const t = \`t=\${String(now).padStart(2)}s\`;
  if (hit !== undefined) {
    console.log(\`\${t} GET \${id} → HIT  \${hit}\`);
    return;
  }
  const why = cache.expired ? "hết TTL, " : "";
  dbReads++;
  const value = db.get(id)!;
  cache.set(id, value, TTL, now);
  console.log(\`\${t} GET \${id} → MISS \${value} (\${why}đọc DB)\`);
}

// Ghi: cập nhật DB rồi xoá khoá trong cache (lần đọc sau sẽ lấy bản mới)
function updateUser(id: string, name: string, now: number) {
  db.set(id, name);
  cache.delete(id);
  console.log(\`t=\${String(now).padStart(2)}s UPDATE \${id} = \${name} → ghi DB, xoá cache\`);
}

getUser("user:1", 0);
getUser("user:1", 1);
getUser("user:2", 2);
getUser("user:1", 3);
getUser("user:3", 4);
getUser("user:2", 5);
updateUser("user:3", "Chi Lê", 6);
getUser("user:3", 7);
getUser("user:3", 8);
getUser("user:2", 9);
getUser("user:3", 70);
console.log(\`\${reads} lượt đọc · \${dbReads} lần chạm DB · tỉ lệ hit \${Math.round(((reads - dbReads) * 100) / reads)}%\`);`,
  java: `import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.Map;

public class CachingDemo {
    static final Map<String, String> db = new HashMap<>(Map.of("user:1", "An", "user:2", "Bình", "user:3", "Chi"));
    static final LruCache cache = new LruCache(2);
    static final int TTL = 60;
    static int reads = 0, dbReads = 0;

    // Cache-aside: đọc cache trước, trượt thì đọc DB rồi ghi vào cache
    static void getUser(String id, int now) {
        reads++;
        String hit = cache.get(id, now);
        String t = String.format("t=%2ds", now);
        if (hit != null) {
            System.out.println(t + " GET " + id + " → HIT  " + hit);
            return;
        }
        String why = cache.expired ? "hết TTL, " : "";
        dbReads++;
        String value = db.get(id);
        cache.set(id, value, TTL, now);
        System.out.println(t + " GET " + id + " → MISS " + value + " (" + why + "đọc DB)");
    }

    // Ghi: cập nhật DB rồi xoá khoá trong cache (lần đọc sau sẽ lấy bản mới)
    static void updateUser(String id, String name, int now) {
        db.put(id, name);
        cache.delete(id);
        System.out.printf("t=%2ds UPDATE %s = %s → ghi DB, xoá cache%n", now, id, name);
    }

    public static void main(String[] args) {
        getUser("user:1", 0);
        getUser("user:1", 1);
        getUser("user:2", 2);
        getUser("user:1", 3);
        getUser("user:3", 4);
        getUser("user:2", 5);
        updateUser("user:3", "Chi Lê", 6);
        getUser("user:3", 7);
        getUser("user:3", 8);
        getUser("user:2", 9);
        getUser("user:3", 70);
        System.out.println(reads + " lượt đọc · " + dbReads + " lần chạm DB · tỉ lệ hit "
                + Math.round((reads - dbReads) * 100.0 / reads) + "%");
    }
}

/** Cache LRU có TTL: LinkedHashMap giữ thứ tự chèn → phần tử đầu là "lâu không dùng nhất". */
class LruCache {
    record Entry(String value, int expires) {}

    private final LinkedHashMap<String, Entry> map = new LinkedHashMap<>();
    private final int capacity;
    boolean expired = false; // lần get gần nhất trượt vì hết TTL?

    LruCache(int capacity) { this.capacity = capacity; }

    String get(String key, int now) {
        expired = false;
        Entry e = map.remove(key);
        if (e == null) return null;
        if (e.expires() <= now) {
            expired = true;
            return null;
        }
        map.put(key, e); // đưa xuống cuối = vừa dùng
        return e.value();
    }

    void set(String key, String value, int ttl, int now) {
        map.remove(key);
        if (map.size() >= capacity) {
            String oldest = map.keySet().iterator().next();
            map.remove(oldest);
            System.out.println("        (cache đầy → loại " + oldest + " theo LRU)");
        }
        map.put(key, new Entry(value, now + ttl));
    }

    void delete(String key) { map.remove(key); }
}`,
};
