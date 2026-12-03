/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

// Dữ liệu cứng: mã nguồn ví dụ joins (TypeScript + Java) và output đã chạy thật.
export const joins = {
  javaFile: "JoinsDemo.java",
  tsOutput: [
    "orders: 1000 dòng · customers: 100 dòng",
    "Nested loop       → 962 dòng · 100000 phép toán",
    "Index nested loop → 962 dòng ·   5845 phép toán",
    "Hash join         → 962 dòng ·   1100 phép toán",
    "Merge join        → 962 dòng ·  10040 phép toán (sắp xếp 8978 + trộn 1062)",
  ],
  javaOutput: [
    "orders: 1000 dòng · customers: 100 dòng",
    "Nested loop       → 962 dòng · 100000 phép toán",
    "Index nested loop → 962 dòng ·   5845 phép toán",
    "Hash join         → 962 dòng ·   1100 phép toán",
    "Merge join        → 962 dòng ·  10040 phép toán (sắp xếp 8978 + trộn 1062)",
  ],
  typescript: `/** orders (1000 dòng) JOIN customers (100 dòng) ON orders.customer_id = customers.id */
type Customer = { id: number; name: string };
type Order = { id: number; customerId: number };
const customers: Customer[] = [];
for (let i = 0; i < 100; i++)
  customers.push({ id: ((i * 37) % 100) + 1, name: \`KH\${i}\` }); // id xáo trộn
const orders: Order[] = [];
for (let i = 0; i < 1000; i++)
  orders.push({ id: i + 1, customerId: ((i * 53) % 104) + 1 }); // id 101..104 không tồn tại

let ops = 0; // số phép so sánh / băm — thước đo công việc

/** Nested loop: với mỗi order, duyệt cả bảng customers. */
function nestedLoop() {
  let out = 0;
  for (const o of orders)
    for (const c of customers) {
      ops++;
      if (o.customerId === c.id) out++;
    }
  return out;
}

/** Index nested loop: với mỗi order, tìm nhị phân trong index khoá chính của customers. */
function indexNestedLoop() {
  const idx = customers.map((c) => c.id).sort((a, b) => a - b); // index có sẵn, không tính chi phí
  let out = 0;
  for (const o of orders) {
    let lo = 0;
    let hi = idx.length - 1;
    while (lo <= hi) {
      ops++;
      const mid = Math.floor((lo + hi) / 2);
      if (idx[mid] === o.customerId) {
        out++;
        break;
      }
      if (idx[mid] < o.customerId) lo = mid + 1;
      else hi = mid - 1;
    }
  }
  return out;
}

/** Hash join: dựng bảng băm từ bảng nhỏ (build), rồi quét bảng lớn tra băm (probe). */
function hashJoin() {
  const table = new Map<number, Customer>();
  for (const c of customers) {
    ops++;
    table.set(c.id, c);
  }
  let out = 0;
  for (const o of orders) {
    ops++;
    if (table.has(o.customerId)) out++;
  }
  return out;
}

/** Merge sort tự viết để số phép so sánh giống hệt nhau ở mọi ngôn ngữ. */
function sortBy<T>(xs: T[], key: (x: T) => number): T[] {
  if (xs.length <= 1) return xs;
  const mid = Math.floor(xs.length / 2);
  const a = sortBy(xs.slice(0, mid), key);
  const b = sortBy(xs.slice(mid), key);
  const out: T[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    ops++;
    out.push(key(a[i]) <= key(b[j]) ? a[i++] : b[j++]);
  }
  return out.concat(a.slice(i), b.slice(j));
}

/** Merge join: sắp xếp hai bên theo khoá nối rồi đi song song như trộn hai danh sách. */
let sortOps = 0;
function mergeJoin() {
  const os = sortBy(orders, (o) => o.customerId);
  const cs = sortBy(customers, (c) => c.id);
  sortOps = ops;
  let i = 0;
  let j = 0;
  let out = 0;
  while (i < os.length && j < cs.length) {
    ops++;
    if (os[i].customerId < cs[j].id) i++;
    else if (os[i].customerId > cs[j].id) j++;
    else {
      out++;
      i++;
    } // customers.id là khoá chính → mỗi order khớp tối đa 1 dòng
  }
  return out;
}

function run(name: string, f: () => number) {
  ops = 0;
  const out = f();
  console.log(
    \`\${name.padEnd(17)} → \${out} dòng · \${String(ops).padStart(6)} phép toán\`,
  );
}
console.log(
  \`orders: \${orders.length} dòng · customers: \${customers.length} dòng\`,
);
run("Nested loop", nestedLoop);
run("Index nested loop", indexNestedLoop);
run("Hash join", hashJoin);
ops = 0;
const out = mergeJoin();
console.log(
  \`\${"Merge join".padEnd(17)} → \${out} dòng · \${String(ops).padStart(6)} phép toán (sắp xếp \${sortOps} + trộn \${ops - sortOps})\`,
);`,
  java: `import java.util.*;
import java.util.function.Function;
import java.util.function.IntSupplier;

public class JoinsDemo {
    /** orders (1000 dòng) JOIN customers (100 dòng) ON orders.customer_id = customers.id */
    record Customer(int id, String name) {}
    record Order(int id, int customerId) {}

    static final List<Customer> customers = new ArrayList<>();
    static final List<Order> orders = new ArrayList<>();
    static int ops = 0; // số phép so sánh / băm — thước đo công việc
    static int sortOps = 0;

    /** Nested loop: với mỗi order, duyệt cả bảng customers. */
    static int nestedLoop() {
        int out = 0;
        for (Order o : orders) for (Customer c : customers) { ops++; if (o.customerId() == c.id()) out++; }
        return out;
    }

    /** Index nested loop: với mỗi order, tìm nhị phân trong index khoá chính của customers. */
    static int indexNestedLoop() {
        int[] idx = customers.stream().mapToInt(Customer::id).sorted().toArray(); // index có sẵn, không tính chi phí
        int out = 0;
        for (Order o : orders) {
            int lo = 0, hi = idx.length - 1;
            while (lo <= hi) {
                ops++;
                int mid = (lo + hi) / 2;
                if (idx[mid] == o.customerId()) { out++; break; }
                if (idx[mid] < o.customerId()) lo = mid + 1;
                else hi = mid - 1;
            }
        }
        return out;
    }

    /** Hash join: dựng bảng băm từ bảng nhỏ (build), rồi quét bảng lớn tra băm (probe). */
    static int hashJoin() {
        Map<Integer, Customer> table = new HashMap<>();
        for (Customer c : customers) { ops++; table.put(c.id(), c); }
        int out = 0;
        for (Order o : orders) { ops++; if (table.containsKey(o.customerId())) out++; }
        return out;
    }

    /** Merge sort tự viết để số phép so sánh giống hệt nhau ở mọi ngôn ngữ. */
    static <T> List<T> sortBy(List<T> xs, Function<T, Integer> key) {
        if (xs.size() <= 1) return xs;
        int mid = xs.size() / 2;
        List<T> a = sortBy(xs.subList(0, mid), key), b = sortBy(xs.subList(mid, xs.size()), key);
        List<T> out = new ArrayList<>();
        int i = 0, j = 0;
        while (i < a.size() && j < b.size()) { ops++; out.add(key.apply(a.get(i)) <= key.apply(b.get(j)) ? a.get(i++) : b.get(j++)); }
        out.addAll(a.subList(i, a.size()));
        out.addAll(b.subList(j, b.size()));
        return out;
    }

    /** Merge join: sắp xếp hai bên theo khoá nối rồi đi song song như trộn hai danh sách. */
    static int mergeJoin() {
        List<Order> os = sortBy(orders, Order::customerId);
        List<Customer> cs = sortBy(customers, Customer::id);
        sortOps = ops;
        int i = 0, j = 0, out = 0;
        while (i < os.size() && j < cs.size()) {
            ops++;
            if (os.get(i).customerId() < cs.get(j).id()) i++;
            else if (os.get(i).customerId() > cs.get(j).id()) j++;
            else { out++; i++; } // customers.id là khoá chính → mỗi order khớp tối đa 1 dòng
        }
        return out;
    }

    static void run(String name, IntSupplier f) {
        ops = 0;
        int out = f.getAsInt();
        System.out.println(String.format("%-17s", name) + " → " + out + " dòng · " + String.format("%6d", ops) + " phép toán");
    }

    public static void main(String[] args) {
        for (int i = 0; i < 100; i++) customers.add(new Customer((i * 37) % 100 + 1, "KH" + i)); // id xáo trộn
        for (int i = 0; i < 1000; i++) orders.add(new Order(i + 1, (i * 53) % 104 + 1)); // id 101..104 không tồn tại
        System.out.println("orders: " + orders.size() + " dòng · customers: " + customers.size() + " dòng");
        run("Nested loop", JoinsDemo::nestedLoop);
        run("Index nested loop", JoinsDemo::indexNestedLoop);
        run("Hash join", JoinsDemo::hashJoin);
        ops = 0;
        int out = mergeJoin();
        System.out.println(String.format("%-17s", "Merge join") + " → " + out + " dòng · " + String.format("%6d", ops)
            + " phép toán (sắp xếp " + sortOps + " + trộn " + (ops - sortOps) + ")");
    }
}`,
};
