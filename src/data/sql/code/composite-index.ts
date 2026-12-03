/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

// Dữ liệu cứng: mã nguồn ví dụ composite-index (TypeScript + Java) và output đã chạy thật.
export const compositeIndex = {
  javaFile: "CompositeIndexDemo.java",
  tsOutput: [
    "SELECT * WHERE country='VN' AND city='HN' AND age=30",
    "  Index (country, city, age): quét 12 mục, khớp 12, đọc heap 12 lần",
    "SELECT * WHERE country='VN' AND age=30",
    "  Index (country): quét 2500 mục, khớp 58, đọc heap 58 lần",
    "SELECT * WHERE city='HN' AND age=30",
    '  Seq scan: thiếu cột đầu "country" → đọc 10000 dòng, khớp 47',
    "SELECT * WHERE country='VN' AND city>='HN' AND age=30",
    "  Index (country, city): quét 1000 mục, khớp 24, đọc heap 24 lần",
    "SELECT city, age WHERE country='VN' AND city='HN'",
    "  Index (country, city): quét 500 mục, khớp 500, đọc heap 0 lần → index-only scan",
  ],
  javaOutput: [
    "SELECT * WHERE country='VN' AND city='HN' AND age=30",
    "  Index (country, city, age): quét 12 mục, khớp 12, đọc heap 12 lần",
    "SELECT * WHERE country='VN' AND age=30",
    "  Index (country): quét 2500 mục, khớp 58, đọc heap 58 lần",
    "SELECT * WHERE city='HN' AND age=30",
    '  Seq scan: thiếu cột đầu "country" → đọc 10000 dòng, khớp 47',
    "SELECT * WHERE country='VN' AND city>='HN' AND age=30",
    "  Index (country, city): quét 1000 mục, khớp 24, đọc heap 24 lần",
    "SELECT city, age WHERE country='VN' AND city='HN'",
    "  Index (country, city): quét 500 mục, khớp 500, đọc heap 0 lần → index-only scan",
  ],
  typescript: `/** Bảng users 10000 dòng; chỉ mục kết hợp idx(country, city, age). */
type Row = { id: number; country: string; city: string; age: number };
const COUNTRIES = ["VN", "US", "JP", "DE"];
const CITIES = ["HN", "HCM", "DN", "HP", "CT"];
const rows: Row[] = [];
for (let i = 0; i < 10000; i++) {
  rows.push({
    id: i + 1,
    country: COUNTRIES[i % 4],
    city: CITIES[Math.floor(i / 4) % 5],
    age: 18 + ((i * 7) % 43),
  });
}
const COLS = ["country", "city", "age"];
type Cond = {
  col: "country" | "city" | "age";
  op: "=" | ">=";
  val: string | number;
};

// Index = các bộ (country, city, age, id) đã sắp xếp theo thứ tự cột
const cmp = (a: string | number, b: string | number) =>
  a < b ? -1 : a > b ? 1 : 0;
const index = [...rows].sort(
  (a, b) =>
    cmp(a.country, b.country) ||
    cmp(a.city, b.city) ||
    cmp(a.age, b.age) ||
    a.id - b.id,
);
const ok = (r: Row, c: Cond) =>
  c.op === "=" ? r[c.col] === c.val : r[c.col] >= c.val;
const show = (c: Cond) =>
  \`\${c.col}\${c.op}\${typeof c.val === "string" ? \`'\${c.val}'\` : c.val}\`;

/** Quy tắc tiền tố trái nhất: dùng cột theo thứ tự; dừng ở cột đầu tiên thiếu điều kiện hoặc sau điều kiện khoảng. */
function plan(select: string[], conds: Cond[]) {
  const seek: Cond[] = [];
  for (const col of COLS) {
    const c = conds.find((x) => x.col === col);
    if (!c) break;
    seek.push(c);
    if (c.op !== "=") break;
  }
  const matched = rows.filter((r) => conds.every((c) => ok(r, c))).length;
  console.log(
    \`SELECT \${select.join(", ")} WHERE \${conds.map(show).join(" AND ")}\`,
  );
  if (!seek.length) {
    console.log(
      \`  Seq scan: thiếu cột đầu "country" → đọc \${rows.length} dòng, khớp \${matched}\`,
    );
    return;
  }
  // Các mục khớp phần tiền tố nằm liền nhau trong index → chỉ quét đúng một đoạn
  const scanned = index.filter((r) => seek.every((c) => ok(r, c))).length;
  const covering = select.every((c) => COLS.includes(c));
  const heap = covering ? 0 : matched;
  const used = seek.map((c) => c.col).join(", ");
  console.log(
    \`  Index (\${used}): quét \${scanned} mục, khớp \${matched}, đọc heap \${heap} lần\${covering ? " → index-only scan" : ""}\`,
  );
}

const VN: Cond = { col: "country", op: "=", val: "VN" };
const HN: Cond = { col: "city", op: "=", val: "HN" };
const AGE30: Cond = { col: "age", op: "=", val: 30 };
plan(["*"], [VN, HN, AGE30]);
plan(["*"], [VN, AGE30]);
plan(["*"], [HN, AGE30]);
plan(["*"], [VN, { col: "city", op: ">=", val: "HN" }, AGE30]);
plan(["city", "age"], [VN, HN]);`,
  java: `import java.util.*;

public class CompositeIndexDemo {
    /** Bảng users 10000 dòng; chỉ mục kết hợp idx(country, city, age). */
    record Row(int id, String country, String city, int age) {
        Object get(String col) {
            return switch (col) {
                case "country" -> country;
                case "city" -> city;
                default -> age;
            };
        }
    }
    record Cond(String col, String op, Object val) {}

    static final List<String> COLS = List.of("country", "city", "age");
    static final List<Row> rows = new ArrayList<>();
    static List<Row> index;

    @SuppressWarnings("unchecked")
    static boolean ok(Row r, Cond c) {
        Comparable<Object> v = (Comparable<Object>) r.get(c.col());
        return c.op().equals("=") ? v.equals(c.val()) : v.compareTo(c.val()) >= 0;
    }
    static String show(Cond c) {
        return c.col() + c.op() + (c.val() instanceof String s ? "'" + s + "'" : c.val());
    }

    /** Quy tắc tiền tố trái nhất: dùng cột theo thứ tự; dừng ở cột đầu tiên thiếu điều kiện hoặc sau điều kiện khoảng. */
    static void plan(List<String> select, List<Cond> conds) {
        List<Cond> seek = new ArrayList<>();
        for (String col : COLS) {
            Cond c = conds.stream().filter(x -> x.col().equals(col)).findFirst().orElse(null);
            if (c == null) break;
            seek.add(c);
            if (!c.op().equals("=")) break;
        }
        long matched = rows.stream().filter(r -> conds.stream().allMatch(c -> ok(r, c))).count();
        System.out.println("SELECT " + String.join(", ", select) + " WHERE "
            + String.join(" AND ", conds.stream().map(CompositeIndexDemo::show).toList()));
        if (seek.isEmpty()) {
            System.out.println("  Seq scan: thiếu cột đầu \\"country\\" → đọc " + rows.size() + " dòng, khớp " + matched);
            return;
        }
        // Các mục khớp phần tiền tố nằm liền nhau trong index → chỉ quét đúng một đoạn
        long scanned = index.stream().filter(r -> seek.stream().allMatch(c -> ok(r, c))).count();
        boolean covering = COLS.containsAll(select);
        long heap = covering ? 0 : matched;
        String used = String.join(", ", seek.stream().map(Cond::col).toList());
        System.out.println("  Index (" + used + "): quét " + scanned + " mục, khớp " + matched + ", đọc heap " + heap + " lần"
            + (covering ? " → index-only scan" : ""));
    }

    public static void main(String[] args) {
        String[] countries = {"VN", "US", "JP", "DE"};
        String[] cities = {"HN", "HCM", "DN", "HP", "CT"};
        for (int i = 0; i < 10000; i++) rows.add(new Row(i + 1, countries[i % 4], cities[(i / 4) % 5], 18 + (i * 7) % 43));
        // Index = các bộ (country, city, age, id) đã sắp xếp theo thứ tự cột
        index = new ArrayList<>(rows);
        index.sort(Comparator.comparing(Row::country).thenComparing(Row::city).thenComparingInt(Row::age).thenComparingInt(Row::id));

        Cond vn = new Cond("country", "=", "VN"), hn = new Cond("city", "=", "HN"), age30 = new Cond("age", "=", 30);
        plan(List.of("*"), List.of(vn, hn, age30));
        plan(List.of("*"), List.of(vn, age30));
        plan(List.of("*"), List.of(hn, age30));
        plan(List.of("*"), List.of(vn, new Cond("city", ">=", "HN"), age30));
        plan(List.of("city", "age"), List.of(vn, hn));
    }
}`,
};
