/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

// Dữ liệu cứng: mã nguồn ví dụ cache-aside (TypeScript + Java) và output đã chạy thật.
export const cacheAside = {
  javaFile: "CacheAsideDemo.java",
  tsOutput: [
    "① Đọc",
    "  GET sp:7 → 120000 (miss → DB ~50ms → SET EX 60)",
    "  GET sp:7 → 120000 (cache hit, ~1ms)",
    "② Ghi: đổi giá thành 99000",
    "  quên xoá cache → 120000 (cache hit, ~1ms) ✗ giá cũ tới khi hết TTL",
    "  UPDATE DB + DEL → 99000 (miss → DB ~50ms → SET EX 60)",
    "③ 50 request cùng lúc khi sp:7 vừa hết hạn",
    "  không khoá : 50 truy vấn DB",
    "  có khoá NX : 1 truy vấn DB · 49 request chờ rồi đọc trúng cache",
    "④ 1000 key nạp cùng lúc, TTL 3600s",
    "  TTL cố định     → hết hạn trong 1 phút, phút đông nhất 1000 key",
    "  TTL ± ngẫu nhiên → hết hạn trong 13 phút, phút đông nhất 95 key",
  ],
  javaOutput: [
    "① Đọc",
    "  GET sp:7 → 120000 (miss → DB ~50ms → SET EX 60)",
    "  GET sp:7 → 120000 (cache hit, ~1ms)",
    "② Ghi: đổi giá thành 99000",
    "  quên xoá cache → 120000 (cache hit, ~1ms) ✗ giá cũ tới khi hết TTL",
    "  UPDATE DB + DEL → 99000 (miss → DB ~50ms → SET EX 60)",
    "③ 50 request cùng lúc khi sp:7 vừa hết hạn",
    "  không khoá : 50 truy vấn DB",
    "  có khoá NX : 1 truy vấn DB · 49 request chờ rồi đọc trúng cache",
    "④ 1000 key nạp cùng lúc, TTL 3600s",
    "  TTL cố định     → hết hạn trong 1 phút, phút đông nhất 1000 key",
    "  TTL ± ngẫu nhiên → hết hạn trong 13 phút, phút đông nhất 95 key",
  ],
  typescript: `function fnv1a(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

const db = new Map<string, number>([["sp:7", 120000]]);
let dbQueries = 0;
const cache = new Map<string, number>(); // Redis

/** Cache-aside: đọc cache trước; trượt thì đọc DB rồi ghi lại vào cache (SET … EX 60). */
function getPrice(id: string): string {
  const hit = cache.get(id);
  if (hit !== undefined) return \`\${hit} (cache hit, ~1ms)\`;
  dbQueries++;
  const v = db.get(id)!;
  cache.set(id, v);
  return \`\${v} (miss → DB ~50ms → SET EX 60)\`;
}
/** Ghi: cập nhật DB trước rồi XOÁ cache, lần đọc sau tự nạp giá mới. */
function updatePrice(id: string, price: number, invalidate: boolean) {
  db.set(id, price);
  if (invalidate) cache.delete(id);
}

console.log("① Đọc");
console.log(\`  GET sp:7 → \${getPrice("sp:7")}\`);
console.log(\`  GET sp:7 → \${getPrice("sp:7")}\`);
console.log("② Ghi: đổi giá thành 99000");
updatePrice("sp:7", 99000, false);
console.log(\`  quên xoá cache → \${getPrice("sp:7")} ✗ giá cũ tới khi hết TTL\`);
updatePrice("sp:7", 99000, true);
console.log(\`  UPDATE DB + DEL → \${getPrice("sp:7")}\`);

// ③ Cache stampede: key nóng hết hạn, 50 request ập tới cùng lúc
function stampede(useLock: boolean) {
  cache.delete("sp:7");
  dbQueries = 0;
  let lockHolder = -1;
  const waiting: number[] = [];
  // cả 50 request đọc cache trước khi ai kịp nạp lại → đều trượt
  for (let r = 0; r < 50; r++) {
    if (!useLock) dbQueries++; // ai cũng tự đi hỏi DB
    else if (lockHolder < 0) lockHolder = r; // SET lock:sp:7 1 NX EX 5 → thắng
    else waiting.push(r); // NX thất bại → chờ một chút rồi đọc lại cache
  }
  if (useLock) dbQueries++; // chỉ request giữ khoá đọc DB
  cache.set("sp:7", db.get("sp:7")!); // nạp lại cache (rồi DEL lock)
  const hits = waiting.filter(() => cache.has("sp:7")).length;
  console.log(\`  \${useLock ? "có khoá NX " : "không khoá "}: \${dbQueries} truy vấn DB\${useLock ? \` · \${hits} request chờ rồi đọc trúng cache\` : ""}\`);
}
console.log("③ 50 request cùng lúc khi sp:7 vừa hết hạn");
stampede(false);
stampede(true);

// ④ 1000 key nạp cùng lúc với TTL 3600s: hết hạn dồn một chỗ → thêm jitter ±10%
function peak(jitter: boolean) {
  const perMinute = new Map<number, number>();
  for (let i = 0; i < 1000; i++) {
    const ttl = 3600 + (jitter ? (fnv1a(\`sp:\${i}\`) % 721) - 360 : 0);
    const minute = Math.floor(ttl / 60);
    perMinute.set(minute, (perMinute.get(minute) ?? 0) + 1);
  }
  return \`\${perMinute.size} phút, phút đông nhất \${Math.max(...perMinute.values())} key\`;
}
console.log("④ 1000 key nạp cùng lúc, TTL 3600s");
console.log(\`  TTL cố định     → hết hạn trong \${peak(false)}\`);
console.log(\`  TTL ± ngẫu nhiên → hết hạn trong \${peak(true)}\`);`,
  java: `import java.util.*;

public class CacheAsideDemo {
    static int fnv1a(String s) {
        int h = 0x811c9dc5;
        for (int i = 0; i < s.length(); i++) {
            h ^= s.charAt(i);
            h *= 0x01000193;
        }
        return h;
    }

    static final Map<String, Integer> db = new HashMap<>(Map.of("sp:7", 120000));
    static int dbQueries = 0;
    static final Map<String, Integer> cache = new HashMap<>(); // Redis

    /** Cache-aside: đọc cache trước; trượt thì đọc DB rồi ghi lại vào cache (SET … EX 60). */
    static String getPrice(String id) {
        Integer hit = cache.get(id);
        if (hit != null) return hit + " (cache hit, ~1ms)";
        dbQueries++;
        int v = db.get(id);
        cache.put(id, v);
        return v + " (miss → DB ~50ms → SET EX 60)";
    }

    /** Ghi: cập nhật DB trước rồi XOÁ cache, lần đọc sau tự nạp giá mới. */
    static void updatePrice(String id, int price, boolean invalidate) {
        db.put(id, price);
        if (invalidate) cache.remove(id);
    }

    // ③ Cache stampede: key nóng hết hạn, 50 request ập tới cùng lúc
    static void stampede(boolean useLock) {
        cache.remove("sp:7");
        dbQueries = 0;
        int lockHolder = -1;
        List<Integer> waiting = new ArrayList<>();
        // cả 50 request đọc cache trước khi ai kịp nạp lại → đều trượt
        for (int r = 0; r < 50; r++) {
            if (!useLock) dbQueries++; // ai cũng tự đi hỏi DB
            else if (lockHolder < 0) lockHolder = r; // SET lock:sp:7 1 NX EX 5 → thắng
            else waiting.add(r); // NX thất bại → chờ một chút rồi đọc lại cache
        }
        if (useLock) dbQueries++; // chỉ request giữ khoá đọc DB
        cache.put("sp:7", db.get("sp:7")); // nạp lại cache (rồi DEL lock)
        long hits = waiting.stream().filter(r -> cache.containsKey("sp:7")).count();
        System.out.println("  " + (useLock ? "có khoá NX " : "không khoá ") + ": " + dbQueries + " truy vấn DB"
            + (useLock ? " · " + hits + " request chờ rồi đọc trúng cache" : ""));
    }

    // ④ 1000 key nạp cùng lúc với TTL 3600s: hết hạn dồn một chỗ → thêm jitter ±10%
    static String peak(boolean jitter) {
        Map<Integer, Integer> perMinute = new HashMap<>();
        for (int i = 0; i < 1000; i++) {
            int ttl = 3600 + (jitter ? (int) (Integer.toUnsignedLong(fnv1a("sp:" + i)) % 721) - 360 : 0);
            perMinute.merge(ttl / 60, 1, Integer::sum);
        }
        return perMinute.size() + " phút, phút đông nhất " + Collections.max(perMinute.values()) + " key";
    }

    public static void main(String[] args) {
        System.out.println("① Đọc");
        System.out.println("  GET sp:7 → " + getPrice("sp:7"));
        System.out.println("  GET sp:7 → " + getPrice("sp:7"));
        System.out.println("② Ghi: đổi giá thành 99000");
        updatePrice("sp:7", 99000, false);
        System.out.println("  quên xoá cache → " + getPrice("sp:7") + " ✗ giá cũ tới khi hết TTL");
        updatePrice("sp:7", 99000, true);
        System.out.println("  UPDATE DB + DEL → " + getPrice("sp:7"));

        System.out.println("③ 50 request cùng lúc khi sp:7 vừa hết hạn");
        stampede(false);
        stampede(true);

        System.out.println("④ 1000 key nạp cùng lúc, TTL 3600s");
        System.out.println("  TTL cố định     → hết hạn trong " + peak(false));
        System.out.println("  TTL ± ngẫu nhiên → hết hạn trong " + peak(true));
    }
}`,
};
