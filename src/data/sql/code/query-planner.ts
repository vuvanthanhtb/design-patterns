/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

// Dữ liệu cứng: mã nguồn ví dụ query-planner (TypeScript + Java) và output đã chạy thật.
export const queryPlanner = {
  javaFile: "QueryPlannerDemo.java",
  tsOutput: [
    "Seq Scan luôn tốn 20000 (đọc hết 10000 trang)",
    "độ chọn lọc  số dòng   Seq     Index    → planner chọn",
    "  0.01%       100   20000     413  → Index Scan",
    "  0.10%      1000   20000    4027  → Index Scan",
    "  0.40%      4000   20000   16072  → Index Scan",
    "  0.50%      5000   20000   20087  → Seq Scan",
    "  1.00%     10000   20000   40162  → Seq Scan",
    " 10.00%    100000   20000  401512  → Seq Scan",
    "Hoà vốn ở ~4978 dòng (0.50% bảng)",
    "WHERE status = …  (ước lượng từ thống kê)",
    "  'delivered' ≈ 900000 dòng → Seq Scan",
    "  'shipped'   ≈  80000 dòng → Seq Scan",
    "  'pending'   ≈  18000 dòng → Seq Scan",
    "  'refunded'  ≈   2000 dòng → Index Scan",
    "Thống kê cũ: ước 2000 dòng 'refunded', thực tế 300000",
    "  Index Scan chi phí thật 1204512 so với Seq Scan 20000 → chậm gấp 60.2 lần",
    "  Sau ANALYZE: ước 300000 dòng → Seq Scan",
  ],
  javaOutput: [
    "Seq Scan luôn tốn 20000 (đọc hết 10000 trang)",
    "độ chọn lọc  số dòng   Seq     Index    → planner chọn",
    "  0.01%       100   20000     413  → Index Scan",
    "  0.10%      1000   20000    4027  → Index Scan",
    "  0.40%      4000   20000   16072  → Index Scan",
    "  0.50%      5000   20000   20087  → Seq Scan",
    "  1.00%     10000   20000   40162  → Seq Scan",
    " 10.00%    100000   20000  401512  → Seq Scan",
    "Hoà vốn ở ~4978 dòng (0.50% bảng)",
    "WHERE status = …  (ước lượng từ thống kê)",
    "  'delivered' ≈ 900000 dòng → Seq Scan",
    "  'shipped'   ≈  80000 dòng → Seq Scan",
    "  'pending'   ≈  18000 dòng → Seq Scan",
    "  'refunded'  ≈   2000 dòng → Index Scan",
    "Thống kê cũ: ước 2000 dòng 'refunded', thực tế 300000",
    "  Index Scan chi phí thật 1204512 so với Seq Scan 20000 → chậm gấp 60.2 lần",
    "  Sau ANALYZE: ước 300000 dòng → Seq Scan",
  ],
  typescript: `/** Mô hình chi phí kiểu PostgreSQL: orders 1 000 000 dòng trên 10 000 trang. */
const ROWS = 1_000_000;
const PAGES = 10_000;
const SEQ_PAGE = 1.0; // đọc trang tuần tự
const RANDOM_PAGE = 4.0; // đọc trang ngẫu nhiên (nhảy theo index)
const CPU_TUPLE = 0.01; // xử lý một dòng
const CPU_INDEX = 0.005; // xử lý một mục index

const seqCost = () => PAGES * SEQ_PAGE + ROWS * CPU_TUPLE;
/** Index scan: xuống cây (3 trang) rồi mỗi dòng khớp là một lần đọc trang ngẫu nhiên (dữ liệu không xếp theo cột này). */
const indexCost = (rows: number) =>
  3 * RANDOM_PAGE + rows * (RANDOM_PAGE + CPU_INDEX + CPU_TUPLE);
const fmt = (n: number) => String(Math.round(n)).padStart(7);

function choose(rows: number) {
  const s = seqCost();
  const i = indexCost(rows);
  return { s, i, pick: i < s ? "Index Scan" : "Seq Scan" };
}

console.log(
  \`Seq Scan luôn tốn \${fmt(seqCost()).trim()} (đọc hết \${PAGES} trang)\`,
);
console.log("độ chọn lọc  số dòng   Seq     Index    → planner chọn");
for (const sel of [0.0001, 0.001, 0.004, 0.005, 0.01, 0.1]) {
  const rows = Math.round(ROWS * sel);
  const { s, i, pick } = choose(rows);
  console.log(
    \`\${(sel * 100).toFixed(2).padStart(6)}%   \${String(rows).padStart(7)} \${fmt(s)} \${fmt(i)}  → \${pick}\`,
  );
}
// Điểm hoà vốn: indexCost(r) = seqCost
const breakEven = Math.floor(
  (seqCost() - 3 * RANDOM_PAGE) / (RANDOM_PAGE + CPU_INDEX + CPU_TUPLE),
);
console.log(
  \`Hoà vốn ở ~\${breakEven} dòng (\${((breakEven / ROWS) * 100).toFixed(2)}% bảng)\`,
);

// Planner ước lượng số dòng nhờ thống kê (ANALYZE): tần suất các giá trị phổ biến của cột status
const stats: Record<string, number> = {
  delivered: 0.9,
  shipped: 0.08,
  pending: 0.018,
  refunded: 0.002,
};
console.log("WHERE status = …  (ước lượng từ thống kê)");
for (const [status, freq] of Object.entries(stats)) {
  const rows = Math.round(ROWS * freq);
  console.log(
    \`  '\${status}'\`.padEnd(14) +
      \`≈ \${String(rows).padStart(6)} dòng → \${choose(rows).pick}\`,
  );
}

// Thống kê cũ: một đợt hoàn tiền hàng loạt làm 'refunded' thành 30% nhưng chưa ANALYZE lại
const estimated = Math.round(ROWS * stats.refunded);
const actual = Math.round(ROWS * 0.3);
const plan = choose(estimated).pick;
console.log(\`Thống kê cũ: ước \${estimated} dòng 'refunded', thực tế \${actual}\`);
console.log(
  \`  \${plan} chi phí thật \${fmt(indexCost(actual)).trim()} so với Seq Scan \${fmt(seqCost()).trim()} → chậm gấp \${(indexCost(actual) / seqCost()).toFixed(1)} lần\`,
);
console.log(\`  Sau ANALYZE: ước \${actual} dòng → \${choose(actual).pick}\`);`,
  java: `import java.util.*;

public class QueryPlannerDemo {
    /** Mô hình chi phí kiểu PostgreSQL: orders 1 000 000 dòng trên 10 000 trang. */
    static final int ROWS = 1_000_000;
    static final int PAGES = 10_000;
    static final double SEQ_PAGE = 1.0; // đọc trang tuần tự
    static final double RANDOM_PAGE = 4.0; // đọc trang ngẫu nhiên (nhảy theo index)
    static final double CPU_TUPLE = 0.01; // xử lý một dòng
    static final double CPU_INDEX = 0.005; // xử lý một mục index

    static double seqCost() {
        return PAGES * SEQ_PAGE + ROWS * CPU_TUPLE;
    }
    /** Index scan: xuống cây (3 trang) rồi mỗi dòng khớp là một lần đọc trang ngẫu nhiên (dữ liệu không xếp theo cột này). */
    static double indexCost(long rows) {
        return 3 * RANDOM_PAGE + rows * (RANDOM_PAGE + CPU_INDEX + CPU_TUPLE);
    }
    static String fmt(double n) {
        return String.format("%7d", Math.round(n));
    }
    static String pick(long rows) {
        return indexCost(rows) < seqCost() ? "Index Scan" : "Seq Scan";
    }

    public static void main(String[] args) {
        System.out.println("Seq Scan luôn tốn " + fmt(seqCost()).trim() + " (đọc hết " + PAGES + " trang)");
        System.out.println("độ chọn lọc  số dòng   Seq     Index    → planner chọn");
        for (double sel : new double[] {0.0001, 0.001, 0.004, 0.005, 0.01, 0.1}) {
            long rows = Math.round(ROWS * sel);
            System.out.println(String.format(Locale.ROOT, "%6.2f", sel * 100) + "%   " + String.format("%7d", rows) + " "
                + fmt(seqCost()) + " " + fmt(indexCost(rows)) + "  → " + pick(rows));
        }
        // Điểm hoà vốn: indexCost(r) = seqCost
        long breakEven = (long) Math.floor((seqCost() - 3 * RANDOM_PAGE) / (RANDOM_PAGE + CPU_INDEX + CPU_TUPLE));
        System.out.println("Hoà vốn ở ~" + breakEven + " dòng (" + String.format(Locale.ROOT, "%.2f", (double) breakEven / ROWS * 100) + "% bảng)");

        // Planner ước lượng số dòng nhờ thống kê (ANALYZE): tần suất các giá trị phổ biến của cột status
        Map<String, Double> stats = new LinkedHashMap<>();
        stats.put("delivered", 0.9);
        stats.put("shipped", 0.08);
        stats.put("pending", 0.018);
        stats.put("refunded", 0.002);
        System.out.println("WHERE status = …  (ước lượng từ thống kê)");
        stats.forEach((status, freq) -> {
            long rows = Math.round(ROWS * freq);
            System.out.println(String.format("%-14s", "  '" + status + "'") + "≈ " + String.format("%6d", rows) + " dòng → " + pick(rows));
        });

        // Thống kê cũ: một đợt hoàn tiền hàng loạt làm 'refunded' thành 30% nhưng chưa ANALYZE lại
        long estimated = Math.round(ROWS * stats.get("refunded"));
        long actual = Math.round(ROWS * 0.3);
        System.out.println("Thống kê cũ: ước " + estimated + " dòng 'refunded', thực tế " + actual);
        System.out.println("  " + pick(estimated) + " chi phí thật " + fmt(indexCost(actual)).trim() + " so với Seq Scan " + fmt(seqCost()).trim()
            + " → chậm gấp " + String.format(Locale.ROOT, "%.1f", indexCost(actual) / seqCost()) + " lần");
        System.out.println("  Sau ANALYZE: ước " + actual + " dòng → " + pick(actual));
    }
}`,
};
