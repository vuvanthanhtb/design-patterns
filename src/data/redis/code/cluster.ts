/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

// Dữ liệu cứng: mã nguồn ví dụ cluster (TypeScript + Java) và output đã chạy thật.
export const cluster = {
  javaFile: "ClusterDemo.java",
  tsOutput: [
    'kiểm tra: CRC16("123456789") = 0x31C3 (chuẩn 0x31C3)',
    "  user:1           slot 10778 → node B",
    "  user:2           slot  6777 → node B",
    "  user:3           slot  2648 → node A",
    "  {user:1}:cart    slot 10778 → node B",
    "  {user:1}:orders  slot 10778 → node B",
    "Client mới khởi động, chưa có bản đồ slot:",
    "  GET user:2 → node A: -MOVED 6777 B · cập nhật bản đồ, gửi lại",
    "  GET user:2 → node B: OK",
    "  GET user:2 → node B: OK",
    "Resharding: slot 6777 chuyển từ B sang C",
    "  GET user:2 → node B: -MOVED 6777 C · cập nhật bản đồ, gửi lại",
    "  GET user:2 → node C: OK",
    "Lệnh nhiều key phải cùng slot:",
    "  MGET user:1 user:2 → -CROSSSLOT Keys in request don't hash to the same slot",
    "  MGET {user:1}:cart {user:1}:orders → OK (slot 10778)",
  ],
  javaOutput: [
    'kiểm tra: CRC16("123456789") = 0x31C3 (chuẩn 0x31C3)',
    "  user:1           slot 10778 → node B",
    "  user:2           slot  6777 → node B",
    "  user:3           slot  2648 → node A",
    "  {user:1}:cart    slot 10778 → node B",
    "  {user:1}:orders  slot 10778 → node B",
    "Client mới khởi động, chưa có bản đồ slot:",
    "  GET user:2 → node A: -MOVED 6777 B · cập nhật bản đồ, gửi lại",
    "  GET user:2 → node B: OK",
    "  GET user:2 → node B: OK",
    "Resharding: slot 6777 chuyển từ B sang C",
    "  GET user:2 → node B: -MOVED 6777 C · cập nhật bản đồ, gửi lại",
    "  GET user:2 → node C: OK",
    "Lệnh nhiều key phải cùng slot:",
    "  MGET user:1 user:2 → -CROSSSLOT Keys in request don't hash to the same slot",
    "  MGET {user:1}:cart {user:1}:orders → OK (slot 10778)",
  ],
  typescript: `/** CRC16-XMODEM — đúng hàm Redis Cluster dùng: slot = CRC16(key) mod 16384. */
function crc16(s: string): number {
  let crc = 0;
  for (let i = 0; i < s.length; i++) {
    crc ^= s.charCodeAt(i) << 8;
    for (let b = 0; b < 8; b++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc;
}

/** Hash tag: nếu key có {…} không rỗng thì chỉ băm phần trong ngoặc. */
function slotOf(key: string): number {
  const open = key.indexOf("{");
  if (open >= 0) {
    const close = key.indexOf("}", open + 1);
    if (close > open + 1) key = key.slice(open + 1, close);
  }
  return crc16(key) % 16384;
}

// Mỗi master giữ một dải slot
const ranges: [string, number, number][] = [
  ["A", 0, 5460],
  ["B", 5461, 10922],
  ["C", 10923, 16383],
];
const owner = (slot: number) => ranges.find(([, lo, hi]) => slot >= lo && slot <= hi)![0];

console.log(\`kiểm tra: CRC16("123456789") = 0x\${crc16("123456789").toString(16).toUpperCase()} (chuẩn 0x31C3)\`);
for (const key of ["user:1", "user:2", "user:3", "{user:1}:cart", "{user:1}:orders"]) {
  const slot = slotOf(key);
  console.log(\`  \${key.padEnd(16)} slot \${String(slot).padStart(5)} → node \${owner(slot)}\`);
}

// Client giữ bản đồ slot → node; node trả MOVED khi bản đồ đã cũ
const clientMap = new Map<number, string>();
function get(key: string, serverOwner: (s: number) => string) {
  const slot = slotOf(key);
  const target = clientMap.get(slot) ?? "A"; // chưa biết → hỏi đại một node
  const real = serverOwner(slot);
  if (target !== real) {
    console.log(\`  GET \${key} → node \${target}: -MOVED \${slot} \${real} · cập nhật bản đồ, gửi lại\`);
    clientMap.set(slot, real);
  }
  console.log(\`  GET \${key} → node \${real}: OK\`);
}
console.log("Client mới khởi động, chưa có bản đồ slot:");
get("user:2", owner);
get("user:2", owner);

const moved = slotOf("user:2");
console.log(\`Resharding: slot \${moved} chuyển từ \${owner(moved)} sang C\`);
get("user:2", (s) => (s === moved ? "C" : owner(s)));

function mget(keys: string[]) {
  const slots = new Set(keys.map(slotOf));
  const res = slots.size > 1 ? "-CROSSSLOT Keys in request don't hash to the same slot" : \`OK (slot \${[...slots][0]})\`;
  console.log(\`  MGET \${keys.join(" ")} → \${res}\`);
}
console.log("Lệnh nhiều key phải cùng slot:");
mget(["user:1", "user:2"]);
mget(["{user:1}:cart", "{user:1}:orders"]);`,
  java: `import java.util.*;
import java.util.function.IntFunction;

public class ClusterDemo {
    /** CRC16-XMODEM — đúng hàm Redis Cluster dùng: slot = CRC16(key) mod 16384. */
    static int crc16(String s) {
        int crc = 0;
        for (int i = 0; i < s.length(); i++) {
            crc ^= s.charAt(i) << 8;
            for (int b = 0; b < 8; b++) {
                crc = (crc & 0x8000) != 0 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
            }
        }
        return crc;
    }

    /** Hash tag: nếu key có {…} không rỗng thì chỉ băm phần trong ngoặc. */
    static int slotOf(String key) {
        int open = key.indexOf('{');
        if (open >= 0) {
            int close = key.indexOf('}', open + 1);
            if (close > open + 1) key = key.substring(open + 1, close);
        }
        return crc16(key) % 16384;
    }

    // Mỗi master giữ một dải slot
    record Range(String node, int lo, int hi) {}
    static final List<Range> RANGES = List.of(new Range("A", 0, 5460), new Range("B", 5461, 10922), new Range("C", 10923, 16383));

    static String owner(int slot) {
        return RANGES.stream().filter(r -> slot >= r.lo() && slot <= r.hi()).findFirst().orElseThrow().node();
    }

    // Client giữ bản đồ slot → node; node trả MOVED khi bản đồ đã cũ
    static final Map<Integer, String> clientMap = new HashMap<>();

    static void get(String key, IntFunction<String> serverOwner) {
        int slot = slotOf(key);
        String target = clientMap.getOrDefault(slot, "A"); // chưa biết → hỏi đại một node
        String real = serverOwner.apply(slot);
        if (!target.equals(real)) {
            System.out.println("  GET " + key + " → node " + target + ": -MOVED " + slot + " " + real + " · cập nhật bản đồ, gửi lại");
            clientMap.put(slot, real);
        }
        System.out.println("  GET " + key + " → node " + real + ": OK");
    }

    static void mget(List<String> keys) {
        Set<Integer> slots = new LinkedHashSet<>();
        for (String k : keys) slots.add(slotOf(k));
        String res = slots.size() > 1
            ? "-CROSSSLOT Keys in request don't hash to the same slot"
            : "OK (slot " + slots.iterator().next() + ")";
        System.out.println("  MGET " + String.join(" ", keys) + " → " + res);
    }

    public static void main(String[] args) {
        System.out.println("kiểm tra: CRC16(\\"123456789\\") = 0x" + Integer.toHexString(crc16("123456789")).toUpperCase() + " (chuẩn 0x31C3)");
        for (String key : List.of("user:1", "user:2", "user:3", "{user:1}:cart", "{user:1}:orders")) {
            int slot = slotOf(key);
            System.out.println("  " + String.format("%-16s", key) + " slot " + String.format("%5d", slot) + " → node " + owner(slot));
        }

        System.out.println("Client mới khởi động, chưa có bản đồ slot:");
        get("user:2", ClusterDemo::owner);
        get("user:2", ClusterDemo::owner);

        int moved = slotOf("user:2");
        System.out.println("Resharding: slot " + moved + " chuyển từ " + owner(moved) + " sang C");
        get("user:2", s -> s == moved ? "C" : owner(s));

        System.out.println("Lệnh nhiều key phải cùng slot:");
        mget(List.of("user:1", "user:2"));
        mget(List.of("{user:1}:cart", "{user:1}:orders"));
    }
}`,
};
