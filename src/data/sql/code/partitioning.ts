/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

// Dữ liệu cứng: mã nguồn ví dụ partitioning (TypeScript + Java) và output đã chạy thật.
export const partitioning = {
  javaFile: "PartitioningDemo.java",
  tsOutput: [
    "orders: 120000 dòng trong 12 tháng",
    "Range partition theo tháng:",
    "  WHERE month = 3        → quét  1/12 phân vùng,  10000 dòng, khớp 10000",
    "  WHERE customer_id = 42 → quét 12/12 phân vùng, 120000 dòng, khớp 120",
    "  Xoá dữ liệu tháng 1: DELETE đụng 10000 dòng · DROP PARTITION đụng 0 dòng (chỉ xoá file)",
    "Hash shard theo customer_id % 4: kích thước [30000, 30000, 30000, 30000]",
    "  WHERE customer_id = 42 → chỉ hỏi shard 2: 120 đơn",
    "  Doanh thu tháng 3 → hỏi cả 4 shard [65000000, 62500000, 65000000, 62500000] rồi cộng = 255000000",
    "  Kiểm tra: khớp với bảng gốc",
  ],
  javaOutput: [
    "orders: 120000 dòng trong 12 tháng",
    "Range partition theo tháng:",
    "  WHERE month = 3        → quét  1/12 phân vùng,  10000 dòng, khớp 10000",
    "  WHERE customer_id = 42 → quét 12/12 phân vùng, 120000 dòng, khớp 120",
    "  Xoá dữ liệu tháng 1: DELETE đụng 10000 dòng · DROP PARTITION đụng 0 dòng (chỉ xoá file)",
    "Hash shard theo customer_id % 4: kích thước [30000, 30000, 30000, 30000]",
    "  WHERE customer_id = 42 → chỉ hỏi shard 2: 120 đơn",
    "  Doanh thu tháng 3 → hỏi cả 4 shard [65000000, 62500000, 65000000, 62500000] rồi cộng = 255000000",
    "  Kiểm tra: khớp với bảng gốc",
  ],
  typescript: `/** Partitioning (chia bảng trong một máy) và sharding (chia dữ liệu ra nhiều máy). */
type Order = { id: number; month: number; customerId: number; amount: number };
const orders: Order[] = [];
for (let i = 0; i < 120_000; i++) {
  orders.push({
    id: i + 1,
    month: Math.floor(i / 10_000) + 1,
    customerId: ((i * 7919) % 1000) + 1,
    amount: ((i % 50) + 1) * 1000,
  });
}
console.log(\`orders: \${orders.length} dòng trong 12 tháng\`);

// 1. Range partition theo tháng: mỗi tháng là một bảng con
const parts = new Map<number, Order[]>();
for (const o of orders) {
  if (!parts.has(o.month)) parts.set(o.month, []);
  parts.get(o.month)!.push(o);
}

/** Planner loại bỏ (prune) những phân vùng mà điều kiện WHERE chắc chắn không khớp. */
function query(
  label: string,
  pred: (o: Order) => boolean,
  monthKey: number | null,
) {
  const scanned = [...parts].filter(
    ([m]) => monthKey === null || m === monthKey,
  );
  const rows = scanned.reduce((n, [, os]) => n + os.length, 0);
  const hit = scanned.reduce((n, [, os]) => n + os.filter(pred).length, 0);
  console.log(
    \`  \${label.padEnd(22)} → quét \${String(scanned.length).padStart(2)}/12 phân vùng, \${String(rows).padStart(6)} dòng, khớp \${hit}\`,
  );
}
console.log("Range partition theo tháng:");
query("WHERE month = 3", (o) => o.month === 3, 3);
query("WHERE customer_id = 42", (o) => o.customerId === 42, null);
console.log(
  \`  Xoá dữ liệu tháng 1: DELETE đụng \${parts.get(1)!.length} dòng · DROP PARTITION đụng 0 dòng (chỉ xoá file)\`,
);

// 2. Hash sharding theo customer_id: 4 máy, mỗi máy giữ một phần khách hàng
const SHARDS = 4;
const shardOf = (customerId: number) => customerId % SHARDS;
const shards: Order[][] = Array.from({ length: SHARDS }, () => []);
for (const o of orders) shards[shardOf(o.customerId)].push(o);
console.log(
  \`Hash shard theo customer_id % \${SHARDS}: kích thước [\${shards.map((s) => s.length).join(", ")}]\`,
);

const c42 = shards[shardOf(42)].filter((o) => o.customerId === 42);
console.log(
  \`  WHERE customer_id = 42 → chỉ hỏi shard \${shardOf(42)}: \${c42.length} đơn\`,
);
// Truy vấn không chứa khoá shard: hỏi mọi máy rồi gộp kết quả (scatter-gather)
const perShard = shards.map((s) =>
  s.filter((o) => o.month === 3).reduce((sum, o) => sum + o.amount, 0),
);
const total = perShard.reduce((a, b) => a + b, 0);
console.log(
  \`  Doanh thu tháng 3 → hỏi cả \${SHARDS} shard [\${perShard.join(", ")}] rồi cộng = \${total}\`,
);
console.log(
  \`  Kiểm tra: \${total === orders.filter((o) => o.month === 3).reduce((s, o) => s + o.amount, 0) ? "khớp" : "lệch"} với bảng gốc\`,
);`,
  java: `import java.util.*;
import java.util.function.Predicate;
import java.util.stream.Collectors;

public class PartitioningDemo {
    /** Partitioning (chia bảng trong một máy) và sharding (chia dữ liệu ra nhiều máy). */
    record Order(int id, int month, int customerId, long amount) {}

    static final List<Order> orders = new ArrayList<>();
    static final Map<Integer, List<Order>> parts = new LinkedHashMap<>();
    static final int SHARDS = 4;

    /** Planner loại bỏ (prune) những phân vùng mà điều kiện WHERE chắc chắn không khớp. */
    static void query(String label, Predicate<Order> pred, Integer monthKey) {
        List<List<Order>> scanned = parts.entrySet().stream()
            .filter(e -> monthKey == null || e.getKey().equals(monthKey)).map(Map.Entry::getValue).toList();
        int rows = scanned.stream().mapToInt(List::size).sum();
        long hit = scanned.stream().mapToLong(os -> os.stream().filter(pred).count()).sum();
        System.out.println("  " + String.format("%-22s", label) + " → quét " + String.format("%2d", scanned.size()) + "/12 phân vùng, "
            + String.format("%6d", rows) + " dòng, khớp " + hit);
    }
    static int shardOf(int customerId) {
        return customerId % SHARDS;
    }

    public static void main(String[] args) {
        for (int i = 0; i < 120_000; i++) orders.add(new Order(i + 1, i / 10_000 + 1, (int) ((i * 7919L) % 1000) + 1, (i % 50 + 1) * 1000L));
        System.out.println("orders: " + orders.size() + " dòng trong 12 tháng");

        // 1. Range partition theo tháng: mỗi tháng là một bảng con
        for (Order o : orders) parts.computeIfAbsent(o.month(), k -> new ArrayList<>()).add(o);
        System.out.println("Range partition theo tháng:");
        query("WHERE month = 3", o -> o.month() == 3, 3);
        query("WHERE customer_id = 42", o -> o.customerId() == 42, null);
        System.out.println("  Xoá dữ liệu tháng 1: DELETE đụng " + parts.get(1).size() + " dòng · DROP PARTITION đụng 0 dòng (chỉ xoá file)");

        // 2. Hash sharding theo customer_id: 4 máy, mỗi máy giữ một phần khách hàng
        List<List<Order>> shards = new ArrayList<>();
        for (int s = 0; s < SHARDS; s++) shards.add(new ArrayList<>());
        for (Order o : orders) shards.get(shardOf(o.customerId())).add(o);
        System.out.println("Hash shard theo customer_id % " + SHARDS + ": kích thước ["
            + shards.stream().map(s -> String.valueOf(s.size())).collect(Collectors.joining(", ")) + "]");

        long c42 = shards.get(shardOf(42)).stream().filter(o -> o.customerId() == 42).count();
        System.out.println("  WHERE customer_id = 42 → chỉ hỏi shard " + shardOf(42) + ": " + c42 + " đơn");
        // Truy vấn không chứa khoá shard: hỏi mọi máy rồi gộp kết quả (scatter-gather)
        List<Long> perShard = shards.stream().map(s -> s.stream().filter(o -> o.month() == 3).mapToLong(Order::amount).sum()).toList();
        long total = perShard.stream().mapToLong(Long::longValue).sum();
        System.out.println("  Doanh thu tháng 3 → hỏi cả " + SHARDS + " shard ["
            + perShard.stream().map(String::valueOf).collect(Collectors.joining(", ")) + "] rồi cộng = " + total);
        long direct = orders.stream().filter(o -> o.month() == 3).mapToLong(Order::amount).sum();
        System.out.println("  Kiểm tra: " + (total == direct ? "khớp" : "lệch") + " với bảng gốc");
    }
}`,
};
