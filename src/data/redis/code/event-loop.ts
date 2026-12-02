/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

// Dữ liệu cứng: mã nguồn ví dụ event-loop (TypeScript + Java) và output đã chạy thật.
export const eventLoop = {
  javaFile: "EventLoopDemo.java",
  tsOutput: [
    "① GET rồi SET (2 lệnh) → views = 1 · mất 1 lượt",
    "  INCR (1 lệnh)        → views = 2",
    "② KEYS * quét 1 triệu key (80ms) đứng trước",
    "  GET a    xong sau 0.01ms",
    "  GET b    xong sau 80.02ms",
    "  INCR c   xong sau 80.03ms",
    "  Thay bằng SCAN từng đợt 10ms",
    "  GET a    xong sau 0.01ms",
    "  GET b    xong sau 10.02ms",
    "  INCR c   xong sau 10.03ms",
    "③ 100 lệnh SET, RTT 1.00ms",
    "  từng lệnh một: 101.00ms",
    "  pipeline:      2.00ms (nhanh ~50 lần)",
  ],
  javaOutput: [
    "① GET rồi SET (2 lệnh) → views = 1 · mất 1 lượt",
    "  INCR (1 lệnh)        → views = 2",
    "② KEYS * quét 1 triệu key (80ms) đứng trước",
    "  GET a    xong sau 0.01ms",
    "  GET b    xong sau 80.02ms",
    "  INCR c   xong sau 80.03ms",
    "  Thay bằng SCAN từng đợt 10ms",
    "  GET a    xong sau 0.01ms",
    "  GET b    xong sau 10.02ms",
    "  INCR c   xong sau 10.03ms",
    "③ 100 lệnh SET, RTT 1.00ms",
    "  từng lệnh một: 101.00ms",
    "  pipeline:      2.00ms (nhanh ~50 lần)",
  ],
  typescript: `/** Redis xử lý lệnh tuần tự trên MỘT luồng: mỗi lệnh là nguyên tử, nhưng lệnh chậm chặn tất cả. */
const ms = (us: number) => (us / 1000).toFixed(2) + "ms";

// ① Hai client cùng cộng lượt xem; event loop chạy xen kẽ từng LỆNH của mỗi client
const store = new Map<string, number>();
type Step = () => void;
function interleave(clients: Step[][]) {
  store.set("views", 0);
  const longest = Math.max(...clients.map((c) => c.length));
  for (let i = 0; i < longest; i++) {
    for (const c of clients) if (i < c.length) c[i]();
  }
  return store.get("views");
}
function getThenSet(): Step[] {
  let seen = 0;
  return [
    () => (seen = store.get("views") ?? 0), // GET views
    () => store.set("views", seen + 1), // SET views seen+1
  ];
}
function incr(): Step[] {
  return [() => store.set("views", (store.get("views") ?? 0) + 1)]; // INCR views
}
console.log(\`① GET rồi SET (2 lệnh) → views = \${interleave([getThenSet(), getThenSet()])} · mất 1 lượt\`);
console.log(\`  INCR (1 lệnh)        → views = \${interleave([incr(), incr()])}\`);

// ② Event loop: lệnh nằm trong hàng đợi, chạy lần lượt
type Cmd = { name: string; costUs: number };
function loop(title: string, queue: Cmd[]) {
  console.log(title);
  let clock = 0;
  for (const c of queue) {
    clock += c.costUs;
    if (c.name.startsWith("GET") || c.name.startsWith("INCR")) {
      console.log(\`  \${c.name.padEnd(8)} xong sau \${ms(clock)}\`);
    }
  }
}
loop("② KEYS * quét 1 triệu key (80ms) đứng trước", [
  { name: "GET a", costUs: 10 },
  { name: "KEYS *", costUs: 80000 },
  { name: "GET b", costUs: 10 },
  { name: "INCR c", costUs: 10 },
]);
const scan: Cmd[] = [];
for (let i = 1; i <= 8; i++) scan.push({ name: \`SCAN #\${i}\`, costUs: 10000 });
loop("  Thay bằng SCAN từng đợt 10ms", [
  { name: "GET a", costUs: 10 },
  scan[0],
  { name: "GET b", costUs: 10 },
  { name: "INCR c", costUs: 10 },
  ...scan.slice(1),
]);

// ③ Pipelining: gửi nhiều lệnh trong một lượt mạng
const N = 100;
const RTT = 1000; // 1ms khứ hồi
const COST = 10; // 10µs xử lý mỗi lệnh
const oneByOne = N * (RTT + COST);
const pipelined = RTT + N * COST;
console.log(\`③ \${N} lệnh SET, RTT \${ms(RTT)}\`);
console.log(\`  từng lệnh một: \${ms(oneByOne)}\`);
console.log(\`  pipeline:      \${ms(pipelined)} (nhanh ~\${Math.floor(oneByOne / pipelined)} lần)\`);`,
  java: `import java.util.*;

public class EventLoopDemo {
    /** Redis xử lý lệnh tuần tự trên MỘT luồng: mỗi lệnh là nguyên tử, nhưng lệnh chậm chặn tất cả. */
    static String ms(long us) {
        return String.format(Locale.ROOT, "%.2fms", us / 1000.0);
    }

    // ① Hai client cùng cộng lượt xem; event loop chạy xen kẽ từng LỆNH của mỗi client
    static final Map<String, Integer> store = new HashMap<>();

    static int interleave(List<List<Runnable>> clients) {
        store.put("views", 0);
        int longest = clients.stream().mapToInt(List::size).max().orElse(0);
        for (int i = 0; i < longest; i++) {
            for (List<Runnable> c : clients) if (i < c.size()) c.get(i).run();
        }
        return store.get("views");
    }

    static List<Runnable> getThenSet() {
        int[] seen = {0};
        return List.of(
            () -> seen[0] = store.getOrDefault("views", 0), // GET views
            () -> store.put("views", seen[0] + 1) // SET views seen+1
        );
    }

    static List<Runnable> incr() {
        return List.of(() -> store.merge("views", 1, Integer::sum)); // INCR views
    }

    // ② Event loop: lệnh nằm trong hàng đợi, chạy lần lượt
    record Cmd(String name, long costUs) {}

    static void loop(String title, List<Cmd> queue) {
        System.out.println(title);
        long clock = 0;
        for (Cmd c : queue) {
            clock += c.costUs();
            if (c.name().startsWith("GET") || c.name().startsWith("INCR")) {
                System.out.println("  " + String.format("%-8s", c.name()) + " xong sau " + ms(clock));
            }
        }
    }

    public static void main(String[] args) {
        System.out.println("① GET rồi SET (2 lệnh) → views = " + interleave(List.of(getThenSet(), getThenSet())) + " · mất 1 lượt");
        System.out.println("  INCR (1 lệnh)        → views = " + interleave(List.of(incr(), incr())));

        loop("② KEYS * quét 1 triệu key (80ms) đứng trước", List.of(
            new Cmd("GET a", 10), new Cmd("KEYS *", 80000), new Cmd("GET b", 10), new Cmd("INCR c", 10)));
        List<Cmd> scan = new ArrayList<>();
        for (int i = 1; i <= 8; i++) scan.add(new Cmd("SCAN #" + i, 10000));
        List<Cmd> q = new ArrayList<>(List.of(new Cmd("GET a", 10), scan.get(0), new Cmd("GET b", 10), new Cmd("INCR c", 10)));
        q.addAll(scan.subList(1, scan.size()));
        loop("  Thay bằng SCAN từng đợt 10ms", q);

        // ③ Pipelining: gửi nhiều lệnh trong một lượt mạng
        int n = 100;
        long rtt = 1000; // 1ms khứ hồi
        long cost = 10; // 10µs xử lý mỗi lệnh
        long oneByOne = n * (rtt + cost);
        long pipelined = rtt + n * cost;
        System.out.println("③ " + n + " lệnh SET, RTT " + ms(rtt));
        System.out.println("  từng lệnh một: " + ms(oneByOne));
        System.out.println("  pipeline:      " + ms(pipelined) + " (nhanh ~" + (oneByOne / pipelined) + " lần)");
    }
}`,
};
