/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

// Dữ liệu cứng: mã nguồn ví dụ b-tree-index (TypeScript + Java) và output đã chạy thật.
export const bTreeIndex = {
  javaFile: "BTreeIndexDemo.java",
  tsOutput: [
    "Bảng users: 100000 dòng · 1000 trang heap (100 dòng/trang)",
    "B+Tree trên id: fanout 100 · tầng = [1, 10, 1000] nút · cao 3 tầng",
    "WHERE id = 73421",
    "  Seq scan : đọc 1000 trang heap, so sánh 100000 dòng",
    "  Index    : gốc → nút trong #7 → lá #734 → heap #734 = 4 trang (khoá có trong lá)",
    "WHERE id BETWEEN 50000 AND 50999 → 1000 dòng",
    "  Index    : 2 trang nội bộ + 11 lá + 11 trang heap = 24 trang",
    "WHERE email = 'u73421@mail.com' (không có index)",
    "  Seq scan : đọc 1000 trang heap",
    "  cao 1 tầng → chứa tới 100 khoá",
    "  cao 2 tầng → chứa tới 10000 khoá",
    "  cao 3 tầng → chứa tới 1000000 khoá",
    "  cao 4 tầng → chứa tới 100000000 khoá",
  ],
  javaOutput: [
    "Bảng users: 100000 dòng · 1000 trang heap (100 dòng/trang)",
    "B+Tree trên id: fanout 100 · tầng = [1, 10, 1000] nút · cao 3 tầng",
    "WHERE id = 73421",
    "  Seq scan : đọc 1000 trang heap, so sánh 100000 dòng",
    "  Index    : gốc → nút trong #7 → lá #734 → heap #734 = 4 trang (khoá có trong lá)",
    "WHERE id BETWEEN 50000 AND 50999 → 1000 dòng",
    "  Index    : 2 trang nội bộ + 11 lá + 11 trang heap = 24 trang",
    "WHERE email = 'u73421@mail.com' (không có index)",
    "  Seq scan : đọc 1000 trang heap",
    "  cao 1 tầng → chứa tới 100 khoá",
    "  cao 2 tầng → chứa tới 10000 khoá",
    "  cao 3 tầng → chứa tới 1000000 khoá",
    "  cao 4 tầng → chứa tới 100000000 khoá",
  ],
  typescript: `/** Bảng users: id 1..100000, mỗi trang heap chứa 100 dòng → 1000 trang. */
const ROWS = 100_000;
const PER_PAGE = 100;
const FANOUT = 100; // mỗi nút B+Tree (một trang 8KB) chứa ~100 khoá

type BNode = { no: number; keys: number[]; children: BNode[] };

// Xây cây từ dưới lên: lá chứa khoá đã sắp xếp, nút trong chứa khoá ngăn cách
let level: BNode[] = [];
for (let i = 0; i < ROWS / FANOUT; i++) {
  const keys: number[] = [];
  for (let k = 1; k <= FANOUT; k++) keys.push(i * FANOUT + k);
  level.push({ no: i, keys, children: [] });
}
const leaves = level;
const sizes: number[] = [leaves.length];
while (level.length > 1) {
  const up: BNode[] = [];
  for (let i = 0; i < level.length; i += FANOUT) {
    const children = level.slice(i, i + FANOUT);
    up.push({
      no: up.length,
      keys: children.slice(1).map((c) => c.keys[0]),
      children,
    });
  }
  level = up;
  sizes.unshift(level.length);
}
const root = level[0];
const heapPage = (id: number) => Math.floor((id - 1) / PER_PAGE);

/** Đi từ gốc xuống lá: ở mỗi nút chọn nhánh theo số khoá ngăn cách ≤ key. */
function descend(key: number) {
  const path: string[] = ["gốc"];
  let node = root;
  while (node.children.length) {
    const i = node.keys.filter((k) => k <= key).length;
    node = node.children[i];
    path.push(
      node.children.length ? \`nút trong #\${node.no}\` : \`lá #\${node.no}\`,
    );
  }
  return { leaf: node, path };
}

console.log(
  \`Bảng users: \${ROWS} dòng · \${ROWS / PER_PAGE} trang heap (\${PER_PAGE} dòng/trang)\`,
);
console.log(
  \`B+Tree trên id: fanout \${FANOUT} · tầng = [\${sizes.join(", ")}] nút · cao \${sizes.length} tầng\`,
);

const id = 73421;
const { leaf, path } = descend(id);
console.log(\`WHERE id = \${id}\`);
console.log(
  \`  Seq scan : đọc \${ROWS / PER_PAGE} trang heap, so sánh \${ROWS} dòng\`,
);
console.log(
  \`  Index    : \${path.join(" → ")} → heap #\${heapPage(id)} = \${path.length + 1} trang (khoá \${leaf.keys.includes(id) ? "có" : "không"} trong lá)\`,
);

// Truy vấn khoảng: xuống tới lá đầu, rồi đi ngang theo con trỏ anh em giữa các lá
const lo = 50000;
const hi = 50999;
const first = descend(lo);
let leafNo = first.leaf.no;
let leafCount = 0;
let matched = 0;
const pages = new Set<number>();
while (leafNo < leaves.length) {
  leafCount++;
  const ks = leaves[leafNo].keys;
  for (const k of ks)
    if (k >= lo && k <= hi) {
      matched++;
      pages.add(heapPage(k));
    }
  if (ks[ks.length - 1] >= hi) break;
  leafNo++;
}
const inner = first.path.length - 1;
console.log(\`WHERE id BETWEEN \${lo} AND \${hi} → \${matched} dòng\`);
console.log(
  \`  Index    : \${inner} trang nội bộ + \${leafCount} lá + \${pages.size} trang heap = \${inner + leafCount + pages.size} trang\`,
);
console.log(\`WHERE email = 'u\${id}@mail.com' (không có index)\`);
console.log(\`  Seq scan : đọc \${ROWS / PER_PAGE} trang heap\`);
let cap = 1;
for (let h = 1; h <= 4; h++) {
  cap *= FANOUT;
  console.log(\`  cao \${h} tầng → chứa tới \${cap} khoá\`);
}`,
  java: `import java.util.*;

public class BTreeIndexDemo {
    /** Bảng users: id 1..100000, mỗi trang heap chứa 100 dòng → 1000 trang. */
    static final int ROWS = 100_000;
    static final int PER_PAGE = 100;
    static final int FANOUT = 100; // mỗi nút B+Tree (một trang 8KB) chứa ~100 khoá

    record BNode(int no, List<Integer> keys, List<BNode> children) {}
    record Descent(BNode leaf, List<String> path) {}

    static BNode root;
    static List<BNode> leaves;

    static int heapPage(int id) {
        return (id - 1) / PER_PAGE;
    }

    /** Đi từ gốc xuống lá: ở mỗi nút chọn nhánh theo số khoá ngăn cách ≤ key. */
    static Descent descend(int key) {
        List<String> path = new ArrayList<>(List.of("gốc"));
        BNode node = root;
        while (!node.children().isEmpty()) {
            int i = (int) node.keys().stream().filter(k -> k <= key).count();
            node = node.children().get(i);
            path.add(node.children().isEmpty() ? "lá #" + node.no() : "nút trong #" + node.no());
        }
        return new Descent(node, path);
    }

    public static void main(String[] args) {
        // Xây cây từ dưới lên: lá chứa khoá đã sắp xếp, nút trong chứa khoá ngăn cách
        List<BNode> level = new ArrayList<>();
        for (int i = 0; i < ROWS / FANOUT; i++) {
            List<Integer> keys = new ArrayList<>();
            for (int k = 1; k <= FANOUT; k++) keys.add(i * FANOUT + k);
            level.add(new BNode(i, keys, List.of()));
        }
        leaves = level;
        List<Integer> sizes = new ArrayList<>(List.of(leaves.size()));
        while (level.size() > 1) {
            List<BNode> up = new ArrayList<>();
            for (int i = 0; i < level.size(); i += FANOUT) {
                List<BNode> children = level.subList(i, Math.min(i + FANOUT, level.size()));
                List<Integer> keys = children.stream().skip(1).map(c -> c.keys().get(0)).toList();
                up.add(new BNode(up.size(), keys, children));
            }
            level = up;
            sizes.add(0, level.size());
        }
        root = level.get(0);

        System.out.println("Bảng users: " + ROWS + " dòng · " + ROWS / PER_PAGE + " trang heap (" + PER_PAGE + " dòng/trang)");
        System.out.println("B+Tree trên id: fanout " + FANOUT + " · tầng = " + sizes + " nút · cao " + sizes.size() + " tầng");

        int id = 73421;
        Descent d = descend(id);
        System.out.println("WHERE id = " + id);
        System.out.println("  Seq scan : đọc " + ROWS / PER_PAGE + " trang heap, so sánh " + ROWS + " dòng");
        System.out.println("  Index    : " + String.join(" → ", d.path()) + " → heap #" + heapPage(id) + " = " + (d.path().size() + 1)
            + " trang (khoá " + (d.leaf().keys().contains(id) ? "có" : "không") + " trong lá)");

        // Truy vấn khoảng: xuống tới lá đầu, rồi đi ngang theo con trỏ anh em giữa các lá
        int lo = 50000, hi = 50999;
        Descent first = descend(lo);
        int leafNo = first.leaf().no(), leafCount = 0, matched = 0;
        Set<Integer> pages = new HashSet<>();
        while (leafNo < leaves.size()) {
            leafCount++;
            List<Integer> ks = leaves.get(leafNo).keys();
            for (int k : ks) if (k >= lo && k <= hi) { matched++; pages.add(heapPage(k)); }
            if (ks.get(ks.size() - 1) >= hi) break;
            leafNo++;
        }
        int inner = first.path().size() - 1;
        System.out.println("WHERE id BETWEEN " + lo + " AND " + hi + " → " + matched + " dòng");
        System.out.println("  Index    : " + inner + " trang nội bộ + " + leafCount + " lá + " + pages.size() + " trang heap = "
            + (inner + leafCount + pages.size()) + " trang");
        System.out.println("WHERE email = 'u" + id + "@mail.com' (không có index)");
        System.out.println("  Seq scan : đọc " + ROWS / PER_PAGE + " trang heap");
        long cap = 1;
        for (int h = 1; h <= 4; h++) {
            cap *= FANOUT;
            System.out.println("  cao " + h + " tầng → chứa tới " + cap + " khoá");
        }
    }
}`,
};
