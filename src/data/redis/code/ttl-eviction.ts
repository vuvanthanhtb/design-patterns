/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

// Dữ liệu cứng: mã nguồn ví dụ ttl-eviction (TypeScript + Java) và output đã chạy thật.
export const ttlEviction = {
  javaFile: "TtlEvictionDemo.java",
  tsOutput: [
    "① SET session:42 an EX 10 (t=0)",
    '  t=5 GET → "an" · TTL còn 5s',
    "  t=12 GET → (nil) · key hết hạn, bị xoá ngay khi đọc",
    "② Xoá chủ động: 40 key tạm, 30 key đã hết hạn nhưng không ai đọc",
    "  vòng 1: lấy mẫu 20 key, 15 hết hạn (75%) → quét tiếp",
    "  vòng 2: lấy mẫu 20 key, 15 hết hạn (75%) → quét tiếp",
    "  vòng 3: lấy mẫu 10 key, 0 hết hạn (0%) → dừng",
    "  còn 10 key",
    "③ maxmemory = 3 key · SET a b c · GET a ×4 · GET b · GET c · rồi SET d",
    "  allkeys-lru: đuổi a (lâu nhất chưa dùng) → còn [b, c, d] · GET a → miss",
    "  allkeys-lfu: đuổi b (ít dùng nhất: 2 lần) → còn [a, c, d] · GET a → hit",
  ],
  javaOutput: [
    "① SET session:42 an EX 10 (t=0)",
    '  t=5 GET → "an" · TTL còn 5s',
    "  t=12 GET → (nil) · key hết hạn, bị xoá ngay khi đọc",
    "② Xoá chủ động: 40 key tạm, 30 key đã hết hạn nhưng không ai đọc",
    "  vòng 1: lấy mẫu 20 key, 15 hết hạn (75%) → quét tiếp",
    "  vòng 2: lấy mẫu 20 key, 15 hết hạn (75%) → quét tiếp",
    "  vòng 3: lấy mẫu 10 key, 0 hết hạn (0%) → dừng",
    "  còn 10 key",
    "③ maxmemory = 3 key · SET a b c · GET a ×4 · GET b · GET c · rồi SET d",
    "  allkeys-lru: đuổi a (lâu nhất chưa dùng) → còn [b, c, d] · GET a → miss",
    "  allkeys-lfu: đuổi b (ít dùng nhất: 2 lần) → còn [a, c, d] · GET a → hit",
  ],
  typescript: `/** Key có hạn dùng (TTL) và chính sách đuổi key khi chạm maxmemory. */
type Item = { value: string; expireAt: number | null; lastUsed: number; hits: number };

class Cache {
  items = new Map<string, Item>();
  maxKeys: number;
  policy: string;
  tick = 0; // đồng hồ logic cho LRU
  constructor(maxKeys: number, policy: string) {
    this.maxKeys = maxKeys;
    this.policy = policy;
  }
  set(key: string, value: string, now = 0, ttl: number | null = null): string | null {
    let evicted: string | null = null;
    if (!this.items.has(key) && this.items.size >= this.maxKeys) {
      evicted = this.victim();
      this.items.delete(evicted);
    }
    this.items.set(key, { value, expireAt: ttl === null ? null : now + ttl, lastUsed: ++this.tick, hits: 1 });
    return evicted;
  }
  /** Xoá lười: chỉ khi có ai đọc mới kiểm tra hạn. */
  get(key: string, now = 0): string | null {
    const it = this.items.get(key);
    if (!it) return null;
    if (it.expireAt !== null && now >= it.expireAt) {
      this.items.delete(key);
      return null;
    }
    it.lastUsed = ++this.tick;
    it.hits++;
    return it.value;
  }
  /** LRU: lâu nhất chưa dùng · LFU: ít lần dùng nhất (hoà thì lâu nhất). */
  victim(): string {
    let best = "";
    let bestItem: Item | null = null;
    for (const [k, it] of this.items) {
      const better =
        bestItem === null ||
        (this.policy === "lru"
          ? it.lastUsed < bestItem.lastUsed
          : it.hits < bestItem.hits || (it.hits === bestItem.hits && it.lastUsed < bestItem.lastUsed));
      if (better) {
        best = k;
        bestItem = it;
      }
    }
    return best;
  }
}

console.log("① SET session:42 an EX 10 (t=0)");
const c = new Cache(100, "lru");
c.set("session:42", "an", 0, 10);
for (const t of [5, 12]) {
  const v = c.get("session:42", t);
  const it = c.items.get("session:42");
  const ttl = it ? \` · TTL còn \${it.expireAt! - t}s\` : " · key hết hạn, bị xoá ngay khi đọc";
  console.log(\`  t=\${t} GET → \${v === null ? "(nil)" : \`"\${v}"\`}\${ttl}\`);
}

console.log("② Xoá chủ động: 40 key tạm, 30 key đã hết hạn nhưng không ai đọc");
const temp = new Cache(100, "lru");
for (let i = 0; i < 40; i++) temp.set(\`tmp:\${i}\`, "x", 0, i % 4 === 0 ? 1000 : 10);
const now = 60;
let round = 0;
let cursor = 0;
for (;;) {
  round++;
  const keys = [...temp.items.keys()].filter((k) => temp.items.get(k)!.expireAt !== null);
  const sample = keys.slice(cursor % keys.length, (cursor % keys.length) + 20);
  let expired = 0;
  for (const k of sample) {
    if (temp.items.get(k)!.expireAt! <= now) {
      temp.items.delete(k);
      expired++;
    } else cursor++;
  }
  const pct = Math.round((expired * 100) / sample.length);
  console.log(\`  vòng \${round}: lấy mẫu \${sample.length} key, \${expired} hết hạn (\${pct}%) → \${pct > 25 ? "quét tiếp" : "dừng"}\`);
  if (pct <= 25) break;
}
console.log(\`  còn \${temp.items.size} key\`);

console.log("③ maxmemory = 3 key · SET a b c · GET a ×4 · GET b · GET c · rồi SET d");
for (const policy of ["lru", "lfu"]) {
  const m = new Cache(3, policy);
  for (const k of ["a", "b", "c"]) m.set(k, k.toUpperCase());
  for (let i = 0; i < 4; i++) m.get("a");
  m.get("b");
  m.get("c");
  const hits = m.items.get(m.victim())!.hits; // số lần dùng của key sắp bị đuổi
  const out = m.set("d", "D");
  const left = [...m.items.keys()].sort().join(", ");
  const reason = policy === "lru" ? "lâu nhất chưa dùng" : \`ít dùng nhất: \${hits} lần\`;
  const hit = m.get("a") === null ? "miss" : "hit";
  console.log(\`  allkeys-\${policy}: đuổi \${out} (\${reason}) → còn [\${left}] · GET a → \${hit}\`);
}`,
  java: `import java.util.*;

public class TtlEvictionDemo {
    /** Key có hạn dùng (TTL) và chính sách đuổi key khi chạm maxmemory. */
    static class Item {
        String value;
        Long expireAt;
        long lastUsed;
        int hits;

        Item(String value, Long expireAt, long lastUsed) {
            this.value = value;
            this.expireAt = expireAt;
            this.lastUsed = lastUsed;
            this.hits = 1;
        }
    }

    static class Cache {
        final Map<String, Item> items = new LinkedHashMap<>();
        final int maxKeys;
        final String policy;
        long tick = 0; // đồng hồ logic cho LRU

        Cache(int maxKeys, String policy) {
            this.maxKeys = maxKeys;
            this.policy = policy;
        }
        String set(String key, String value, long now, Long ttl) {
            String evicted = null;
            if (!items.containsKey(key) && items.size() >= maxKeys) {
                evicted = victim();
                items.remove(evicted);
            }
            items.put(key, new Item(value, ttl == null ? null : now + ttl, ++tick));
            return evicted;
        }
        String set(String key, String value) {
            return set(key, value, 0, null);
        }
        /** Xoá lười: chỉ khi có ai đọc mới kiểm tra hạn. */
        String get(String key, long now) {
            Item it = items.get(key);
            if (it == null) return null;
            if (it.expireAt != null && now >= it.expireAt) {
                items.remove(key);
                return null;
            }
            it.lastUsed = ++tick;
            it.hits++;
            return it.value;
        }
        /** LRU: lâu nhất chưa dùng · LFU: ít lần dùng nhất (hoà thì lâu nhất). */
        String victim() {
            String best = "";
            Item bestItem = null;
            for (var e : items.entrySet()) {
                Item it = e.getValue();
                boolean better = bestItem == null
                    || (policy.equals("lru")
                        ? it.lastUsed < bestItem.lastUsed
                        : it.hits < bestItem.hits || (it.hits == bestItem.hits && it.lastUsed < bestItem.lastUsed));
                if (better) {
                    best = e.getKey();
                    bestItem = it;
                }
            }
            return best;
        }
    }

    public static void main(String[] args) {
        System.out.println("① SET session:42 an EX 10 (t=0)");
        Cache c = new Cache(100, "lru");
        c.set("session:42", "an", 0, 10L);
        for (long t : new long[] {5, 12}) {
            String v = c.get("session:42", t);
            Item it = c.items.get("session:42");
            String ttl = it != null ? " · TTL còn " + (it.expireAt - t) + "s" : " · key hết hạn, bị xoá ngay khi đọc";
            System.out.println("  t=" + t + " GET → " + (v == null ? "(nil)" : "\\"" + v + "\\"") + ttl);
        }

        System.out.println("② Xoá chủ động: 40 key tạm, 30 key đã hết hạn nhưng không ai đọc");
        Cache temp = new Cache(100, "lru");
        for (int i = 0; i < 40; i++) temp.set("tmp:" + i, "x", 0, i % 4 == 0 ? 1000L : 10L);
        long now = 60;
        int round = 0;
        int cursor = 0;
        for (;;) {
            round++;
            List<String> keys = temp.items.keySet().stream().filter(k -> temp.items.get(k).expireAt != null).toList();
            int from = cursor % keys.size();
            List<String> sample = keys.subList(from, Math.min(keys.size(), from + 20));
            int expired = 0;
            for (String k : sample) {
                if (temp.items.get(k).expireAt <= now) {
                    temp.items.remove(k);
                    expired++;
                } else cursor++;
            }
            long pct = Math.round(expired * 100.0 / sample.size());
            System.out.println("  vòng " + round + ": lấy mẫu " + sample.size() + " key, " + expired + " hết hạn (" + pct + "%) → " + (pct > 25 ? "quét tiếp" : "dừng"));
            if (pct <= 25) break;
        }
        System.out.println("  còn " + temp.items.size() + " key");

        System.out.println("③ maxmemory = 3 key · SET a b c · GET a ×4 · GET b · GET c · rồi SET d");
        for (String policy : List.of("lru", "lfu")) {
            Cache m = new Cache(3, policy);
            for (String k : List.of("a", "b", "c")) m.set(k, k.toUpperCase());
            for (int i = 0; i < 4; i++) m.get("a", 0);
            m.get("b", 0);
            m.get("c", 0);
            int hits = m.items.get(m.victim()).hits; // số lần dùng của key sắp bị đuổi
            String out = m.set("d", "D");
            String left = String.join(", ", new TreeSet<>(m.items.keySet()));
            String reason = policy.equals("lru") ? "lâu nhất chưa dùng" : "ít dùng nhất: " + hits + " lần";
            String hit = m.get("a", 0) == null ? "miss" : "hit";
            System.out.println("  allkeys-" + policy + ": đuổi " + out + " (" + reason + ") → còn [" + left + "] · GET a → " + hit);
        }
    }
}`,
};
