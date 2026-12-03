/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

// Dữ liệu cứng: mã nguồn ví dụ pagination (TypeScript + Java) và output đã chạy thật.
export const pagination = {
  javaFile: "PaginationDemo.java",
  tsOutput: [
    "Bảng posts 1000000 dòng, 20 dòng/trang:",
    "  trang      1: OFFSET đọc      20 dòng · keyset (đầu)        đọc 20 dòng · khớp: true",
    "  trang    100: OFFSET đọc    2000 dòng · keyset id < 998021  đọc 20 dòng · khớp: true",
    "  trang  10000: OFFSET đọc  200000 dòng · keyset id < 800021  đọc 20 dòng · khớp: true",
    "  trang  50000: OFFSET đọc 1000000 dòng · keyset id < 21      đọc 20 dòng · khớp: true",
    "Trang 1: id 100…81",
    "+ bài 101 mới: OFFSET trang 2 = 81…62 (lặp lại 81) · keyset = 80…61",
    "- xoá bài 95: OFFSET trang 2 = 79…60 (bỏ sót 80) · keyset = 80…61",
  ],
  javaOutput: [
    "Bảng posts 1000000 dòng, 20 dòng/trang:",
    "  trang      1: OFFSET đọc      20 dòng · keyset (đầu)        đọc 20 dòng · khớp: true",
    "  trang    100: OFFSET đọc    2000 dòng · keyset id < 998021  đọc 20 dòng · khớp: true",
    "  trang  10000: OFFSET đọc  200000 dòng · keyset id < 800021  đọc 20 dòng · khớp: true",
    "  trang  50000: OFFSET đọc 1000000 dòng · keyset id < 21      đọc 20 dòng · khớp: true",
    "Trang 1: id 100…81",
    "+ bài 101 mới: OFFSET trang 2 = 81…62 (lặp lại 81) · keyset = 80…61",
    "- xoá bài 95: OFFSET trang 2 = 79…60 (bỏ sót 80) · keyset = 80…61",
  ],
  typescript: `/** OFFSET vs keyset (seek) pagination trên bảng posts sắp theo id giảm dần, mỗi trang 20 dòng. */
const SIZE = 20;

/** LIMIT 20 OFFSET k: CSDL vẫn phải đọc rồi vứt đi k dòng đầu. */
function offsetPage(ids: number[], page: number) {
  const skip = (page - 1) * SIZE;
  return {
    rows: ids.slice(skip, skip + SIZE),
    read: Math.min(ids.length, skip + SIZE),
  };
}
/** WHERE id < :last ORDER BY id DESC LIMIT 20: nhảy thẳng tới vị trí bằng index (3 trang) rồi đọc 20 dòng. */
function keysetPage(ids: number[], last: number | null) {
  const start = last === null ? 0 : ids.findIndex((id) => id < last);
  return { rows: start < 0 ? [] : ids.slice(start, start + SIZE), read: SIZE };
}

// 1. Chi phí: 1 000 000 bài, đọc trang sâu dần
const N = 1_000_000;
const big = Array.from({ length: N }, (_, i) => N - i);
console.log(\`Bảng posts \${N} dòng, \${SIZE} dòng/trang:\`);
for (const page of [1, 100, 10_000, 50_000]) {
  const o = offsetPage(big, page);
  const prevLast = page === 1 ? null : big[(page - 1) * SIZE - 1]; // id cuối của trang trước
  const k = keysetPage(big, prevLast);
  const same = o.rows.every((id, i) => id === k.rows[i]);
  console.log(
    \`  trang \${String(page).padStart(6)}: OFFSET đọc \${String(o.read).padStart(7)} dòng · keyset \${(prevLast === null ? "(đầu)" : \`id < \${prevLast}\`).padEnd(12)} đọc \${k.read} dòng · khớp: \${same}\`,
  );
}

// 2. Đúng đắn: dữ liệu thay đổi giữa hai lần bấm "trang sau"
const feed = Array.from({ length: 100 }, (_, i) => 100 - i); // id 100 … 1, mới nhất trước
const p1 = offsetPage(feed, 1).rows;
const last = p1[p1.length - 1];
console.log(\`Trang 1: id \${p1[0]}…\${last}\`);

const withInsert = [101, ...feed]; // có bài mới đăng
const o2 = offsetPage(withInsert, 2).rows;
const k2 = keysetPage(withInsert, last).rows;
console.log(
  \`+ bài 101 mới: OFFSET trang 2 = \${o2[0]}…\${o2[o2.length - 1]} (lặp lại \${o2.filter((id) => p1.includes(id)).join(", ")}) · keyset = \${k2[0]}…\${k2[k2.length - 1]}\`,
);

const withDelete = feed.filter((id) => id !== 95); // một bài ở trang 1 bị xoá
const d2 = offsetPage(withDelete, 2).rows;
const kd = keysetPage(withDelete, last).rows;
const missed = feed.filter((id) => id < last && id > d2[0]);
console.log(
  \`- xoá bài 95: OFFSET trang 2 = \${d2[0]}…\${d2[d2.length - 1]} (bỏ sót \${missed.join(", ")}) · keyset = \${kd[0]}…\${kd[kd.length - 1]}\`,
);`,
  java: `import java.util.*;
import java.util.stream.Collectors;
import java.util.stream.IntStream;

public class PaginationDemo {
    /** OFFSET vs keyset (seek) pagination trên bảng posts sắp theo id giảm dần, mỗi trang 20 dòng. */
    static final int SIZE = 20;
    record Page(List<Integer> rows, int read) {}

    /** LIMIT 20 OFFSET k: CSDL vẫn phải đọc rồi vứt đi k dòng đầu. */
    static Page offsetPage(List<Integer> ids, int page) {
        int skip = (page - 1) * SIZE;
        int end = Math.min(ids.size(), skip + SIZE);
        return new Page(ids.subList(Math.min(skip, end), end), end);
    }
    /** WHERE id < :last ORDER BY id DESC LIMIT 20: nhảy thẳng tới vị trí bằng index (3 trang) rồi đọc 20 dòng. */
    static Page keysetPage(List<Integer> ids, Integer last) {
        int start = 0;
        if (last != null) {
            start = -1;
            for (int i = 0; i < ids.size(); i++) if (ids.get(i) < last) { start = i; break; }
        }
        List<Integer> rows = start < 0 ? List.of() : ids.subList(start, Math.min(ids.size(), start + SIZE));
        return new Page(rows, SIZE);
    }
    static String range(List<Integer> rows) {
        return rows.get(0) + "…" + rows.get(rows.size() - 1);
    }

    public static void main(String[] args) {
        // 1. Chi phí: 1 000 000 bài, đọc trang sâu dần
        int n = 1_000_000;
        List<Integer> big = IntStream.range(0, n).map(i -> n - i).boxed().toList();
        System.out.println("Bảng posts " + n + " dòng, " + SIZE + " dòng/trang:");
        for (int page : new int[] {1, 100, 10_000, 50_000}) {
            Page o = offsetPage(big, page);
            Integer prevLast = page == 1 ? null : big.get((page - 1) * SIZE - 1); // id cuối của trang trước
            Page k = keysetPage(big, prevLast);
            boolean same = o.rows().equals(k.rows());
            System.out.println("  trang " + String.format("%6d", page) + ": OFFSET đọc " + String.format("%7d", o.read()) + " dòng · keyset "
                + String.format("%-12s", prevLast == null ? "(đầu)" : "id < " + prevLast) + " đọc " + k.read() + " dòng · khớp: " + same);
        }

        // 2. Đúng đắn: dữ liệu thay đổi giữa hai lần bấm "trang sau"
        List<Integer> feed = IntStream.range(0, 100).map(i -> 100 - i).boxed().toList(); // id 100 … 1, mới nhất trước
        List<Integer> p1 = offsetPage(feed, 1).rows();
        int last = p1.get(p1.size() - 1);
        System.out.println("Trang 1: id " + range(p1));

        List<Integer> withInsert = new ArrayList<>(List.of(101)); // có bài mới đăng
        withInsert.addAll(feed);
        List<Integer> o2 = offsetPage(withInsert, 2).rows();
        List<Integer> k2 = keysetPage(withInsert, last).rows();
        String dup = o2.stream().filter(p1::contains).map(String::valueOf).collect(Collectors.joining(", "));
        System.out.println("+ bài 101 mới: OFFSET trang 2 = " + range(o2) + " (lặp lại " + dup + ") · keyset = " + range(k2));

        List<Integer> withDelete = feed.stream().filter(id -> id != 95).toList(); // một bài ở trang 1 bị xoá
        List<Integer> d2 = offsetPage(withDelete, 2).rows();
        List<Integer> kd = keysetPage(withDelete, last).rows();
        String missed = feed.stream().filter(id -> id < last && id > d2.get(0)).map(String::valueOf).collect(Collectors.joining(", "));
        System.out.println("- xoá bài 95: OFFSET trang 2 = " + range(d2) + " (bỏ sót " + missed + ") · keyset = " + range(kd));
    }
}`,
};
