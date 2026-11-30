/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

// Dữ liệu cứng: mã nguồn ví dụ sharding (TypeScript + Java) và output đã chạy thật.
export const sharding = {
  javaFile: "ShardingDemo.java",
  tsOutput: [
    "user:42   hash= 795573122 → mod 3: shard-C · vòng băm: shard-C",
    "user:7    hash=1931105341 → mod 3: shard-B · vòng băm: shard-A",
    "user:2026 hash=2110588890 → mod 3: shard-A · vòng băm: shard-C",
    "Thêm shard-D (3 → 4 máy), 10000 key:",
    "  hash % N        : 7559 key phải chuyển (75.6%)",
    "  consistent hash : 2552 key phải chuyển (25.5%)",
    "Phân bố sau khi thêm: A=3039 B=2307 C=2102 D=2552",
  ],
  javaOutput: [
    "user:42   hash= 795573122 → mod 3: shard-C · vòng băm: shard-C",
    "user:7    hash=1931105341 → mod 3: shard-B · vòng băm: shard-A",
    "user:2026 hash=2110588890 → mod 3: shard-A · vòng băm: shard-C",
    "Thêm shard-D (3 → 4 máy), 10000 key:",
    "  hash % N        : 7559 key phải chuyển (75.6%)",
    "  consistent hash : 2552 key phải chuyển (25.5%)",
    "Phân bố sau khi thêm: A=3039 B=2307 C=2102 D=2552",
  ],
  typescript: `/** FNV-1a 32-bit — hàm băm đơn giản, cho cùng kết quả ở mọi ngôn ngữ. */
function fnv1a(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Vòng băm nhất quán: mỗi máy có 100 điểm ảo trên vòng 0…2³²−1. */
class HashRing {
  private points: { hash: number; node: string }[] = [];
  constructor(nodes: string[]) {
    for (const n of nodes)
      for (let v = 0; v < 100; v++) this.points.push({ hash: fnv1a(\`\${n}#\${v}\`), node: n });
    this.points.sort((a, b) => a.hash - b.hash || (a.node < b.node ? -1 : 1));
  }
  /** Key thuộc về điểm đầu tiên theo chiều kim đồng hồ. */
  nodeFor(key: string): string {
    const h = fnv1a(key);
    let lo = 0;
    let hi = this.points.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (this.points[mid].hash < h) lo = mid + 1;
      else hi = mid;
    }
    return this.points[lo % this.points.length].node;
  }
}

const modN = (key: string, nodes: string[]) => nodes[fnv1a(key) % nodes.length];
const pct = (n: number, total: number) => {
  const x = Math.round((n * 1000) / total);
  return \`\${Math.floor(x / 10)}.\${x % 10}%\`;
};

const three = ["shard-A", "shard-B", "shard-C"];
const four = [...three, "shard-D"];
const ring3 = new HashRing(three);
const ring4 = new HashRing(four);

for (const key of ["user:42", "user:7", "user:2026"])
  console.log(\`\${key.padEnd(9)} hash=\${String(fnv1a(key)).padStart(10)} → mod 3: \${modN(key, three)} · vòng băm: \${ring3.nodeFor(key)}\`);

const N = 10000;
let movedMod = 0;
let movedRing = 0;
const load: Record<string, number> = {};
for (let i = 0; i < N; i++) {
  const key = \`user:\${i}\`;
  if (modN(key, three) !== modN(key, four)) movedMod++;
  const after = ring4.nodeFor(key);
  if (ring3.nodeFor(key) !== after) movedRing++;
  load[after] = (load[after] ?? 0) + 1;
}
console.log(\`Thêm shard-D (3 → 4 máy), \${N} key:\`);
console.log(\`  hash % N        : \${movedMod} key phải chuyển (\${pct(movedMod, N)})\`);
console.log(\`  consistent hash : \${movedRing} key phải chuyển (\${pct(movedRing, N)})\`);
console.log(\`Phân bố sau khi thêm: \${four.map((n) => \`\${n.slice(6)}=\${load[n]}\`).join(" ")}\`);`,
  java: `import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

public class ShardingDemo {
    /** FNV-1a 32-bit — hàm băm đơn giản, cho cùng kết quả ở mọi ngôn ngữ. */
    static long fnv1a(String s) {
        int h = 0x811c9dc5;
        for (int i = 0; i < s.length(); i++) {
            h ^= s.charAt(i);
            h *= 0x01000193;
        }
        return Integer.toUnsignedLong(h);
    }

    static String modN(String key, List<String> nodes) {
        return nodes.get((int) (fnv1a(key) % nodes.size()));
    }

    static String pct(int n, int total) {
        long x = Math.round(n * 1000.0 / total);
        return (x / 10) + "." + (x % 10) + "%";
    }

    public static void main(String[] args) {
        List<String> three = List.of("shard-A", "shard-B", "shard-C");
        List<String> four = List.of("shard-A", "shard-B", "shard-C", "shard-D");
        HashRing ring3 = new HashRing(three);
        HashRing ring4 = new HashRing(four);

        for (String key : List.of("user:42", "user:7", "user:2026"))
            System.out.printf("%-9s hash=%10d → mod 3: %s · vòng băm: %s%n", key, fnv1a(key), modN(key, three), ring3.nodeFor(key));

        int n = 10000, movedMod = 0, movedRing = 0;
        Map<String, Integer> load = new HashMap<>();
        for (int i = 0; i < n; i++) {
            String key = "user:" + i;
            if (!modN(key, three).equals(modN(key, four))) movedMod++;
            String after = ring4.nodeFor(key);
            if (!ring3.nodeFor(key).equals(after)) movedRing++;
            load.merge(after, 1, Integer::sum);
        }
        System.out.println("Thêm shard-D (3 → 4 máy), " + n + " key:");
        System.out.println("  hash % N        : " + movedMod + " key phải chuyển (" + pct(movedMod, n) + ")");
        System.out.println("  consistent hash : " + movedRing + " key phải chuyển (" + pct(movedRing, n) + ")");
        StringBuilder sb = new StringBuilder("Phân bố sau khi thêm:");
        for (String node : four) sb.append(" ").append(node.substring(6)).append("=").append(load.get(node));
        System.out.println(sb);
    }
}

/** Vòng băm nhất quán: mỗi máy có 100 điểm ảo trên vòng 0…2³²−1. */
class HashRing {
    record Point(long hash, String node) {}

    private final List<Point> points = new ArrayList<>();

    HashRing(List<String> nodes) {
        for (String n : nodes)
            for (int v = 0; v < 100; v++) points.add(new Point(ShardingDemo.fnv1a(n + "#" + v), n));
        points.sort(Comparator.comparingLong(Point::hash).thenComparing(Point::node));
    }

    /** Key thuộc về điểm đầu tiên theo chiều kim đồng hồ. */
    String nodeFor(String key) {
        long h = ShardingDemo.fnv1a(key);
        int lo = 0, hi = points.size();
        while (lo < hi) {
            int mid = (lo + hi) >> 1;
            if (points.get(mid).hash() < h) lo = mid + 1;
            else hi = mid;
        }
        return points.get(lo % points.size()).node();
    }
}`,
};
