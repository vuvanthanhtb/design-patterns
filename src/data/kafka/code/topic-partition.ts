/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

// Dữ liệu cứng: mã nguồn ví dụ topic-partition (TypeScript + Java) và output đã chạy thật.
export const topicPartition = {
  javaFile: "TopicPartitionDemo.java",
  tsOutput: [
    'Topic "orders" · 3 partition',
    "  an   tạo đơn    → P0 @ offset 0",
    "  binh tạo đơn    → P1 @ offset 0",
    "  an   thanh toán → P0 @ offset 1",
    "  chi  tạo đơn    → P2 @ offset 0",
    "  an   giao hàng  → P0 @ offset 2",
    "  binh huỷ đơn    → P1 @ offset 1",
    "P0: 0:an/tạo đơn  1:an/thanh toán  2:an/giao hàng",
    "P1: 0:binh/tạo đơn  1:binh/huỷ đơn",
    "P2: 0:chi/tạo đơn",
    "an luôn vào P0, đọc đúng thứ tự: tạo đơn → thanh toán → giao hàng",
    "Consumer khác đọc lại P0 từ offset 1: 2 bản ghi (log không bị xoá khi đọc)",
  ],
  javaOutput: [
    'Topic "orders" · 3 partition',
    "  an   tạo đơn    → P0 @ offset 0",
    "  binh tạo đơn    → P1 @ offset 0",
    "  an   thanh toán → P0 @ offset 1",
    "  chi  tạo đơn    → P2 @ offset 0",
    "  an   giao hàng  → P0 @ offset 2",
    "  binh huỷ đơn    → P1 @ offset 1",
    "P0: 0:an/tạo đơn  1:an/thanh toán  2:an/giao hàng",
    "P1: 0:binh/tạo đơn  1:binh/huỷ đơn",
    "P2: 0:chi/tạo đơn",
    "an luôn vào P0, đọc đúng thứ tự: tạo đơn → thanh toán → giao hàng",
    "Consumer khác đọc lại P0 từ offset 1: 2 bản ghi (log không bị xoá khi đọc)",
  ],
  typescript: `/** FNV-1a 32-bit — Kafka thật dùng murmur2; ở đây chọn hàm băm cho cùng kết quả ở TS và Java. */
function fnv1a(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

interface Rec {
  offset: number;
  key: string;
  value: string;
}

/** Topic = tập các partition; mỗi partition là một log chỉ ghi nối đuôi. */
class Topic {
  name: string;
  partitions: Rec[][] = [];

  constructor(name: string, count: number) {
    this.name = name;
    for (let i = 0; i < count; i++) this.partitions.push([]);
  }

  /** Cùng key → cùng partition → giữ đúng thứ tự cho key đó. */
  append(key: string, value: string): number[] {
    const p = fnv1a(key) % this.partitions.length;
    const log = this.partitions[p];
    log.push({ offset: log.length, key, value });
    return [p, log.length - 1];
  }

  /** Đọc KHÔNG xoá: consumer chỉ tự nhớ vị trí (offset) của mình. */
  read(p: number, from: number): Rec[] {
    return this.partitions[p].slice(from);
  }
}

const orders = new Topic("orders", 3);
const events = [
  ["an", "tạo đơn"],
  ["binh", "tạo đơn"],
  ["an", "thanh toán"],
  ["chi", "tạo đơn"],
  ["an", "giao hàng"],
  ["binh", "huỷ đơn"],
];
console.log(\`Topic "\${orders.name}" · \${orders.partitions.length} partition\`);
for (const [key, value] of events) {
  const [p, o] = orders.append(key, value);
  console.log(\`  \${key.padEnd(4)} \${value.padEnd(10)} → P\${p} @ offset \${o}\`);
}
for (let p = 0; p < orders.partitions.length; p++) {
  const recs = orders.read(p, 0);
  const text = recs.map((r) => \`\${r.offset}:\${r.key}/\${r.value}\`).join("  ");
  console.log(\`P\${p}: \${text || "(trống)"}\`);
}
const pa = fnv1a("an") % 3;
const story = orders
  .read(pa, 0)
  .filter((r) => r.key === "an")
  .map((r) => r.value)
  .join(" → ");
console.log(\`an luôn vào P\${pa}, đọc đúng thứ tự: \${story}\`);
console.log(\`Consumer khác đọc lại P\${pa} từ offset 1: \${orders.read(pa, 1).length} bản ghi (log không bị xoá khi đọc)\`);`,
  java: `import java.util.ArrayList;
import java.util.List;
import java.util.stream.Collectors;

public class TopicPartitionDemo {
    /** FNV-1a 32-bit — Kafka thật dùng murmur2; ở đây chọn hàm băm cho cùng kết quả ở TS và Java. */
    static long fnv1a(String s) {
        int h = 0x811c9dc5;
        for (int i = 0; i < s.length(); i++) {
            h ^= s.charAt(i);
            h *= 0x01000193;
        }
        return Integer.toUnsignedLong(h);
    }

    record Rec(int offset, String key, String value) {}

    /** Topic = tập các partition; mỗi partition là một log chỉ ghi nối đuôi. */
    static class Topic {
        final String name;
        final List<List<Rec>> partitions = new ArrayList<>();

        Topic(String name, int count) {
            this.name = name;
            for (int i = 0; i < count; i++) partitions.add(new ArrayList<>());
        }

        /** Cùng key → cùng partition → giữ đúng thứ tự cho key đó. */
        int[] append(String key, String value) {
            int p = (int) (fnv1a(key) % partitions.size());
            List<Rec> log = partitions.get(p);
            log.add(new Rec(log.size(), key, value));
            return new int[] {p, log.size() - 1};
        }

        /** Đọc KHÔNG xoá: consumer chỉ tự nhớ vị trí (offset) của mình. */
        List<Rec> read(int p, int from) {
            List<Rec> log = partitions.get(p);
            return log.subList(Math.min(from, log.size()), log.size());
        }
    }

    public static void main(String[] args) {
        Topic orders = new Topic("orders", 3);
        String[][] events = {
            {"an", "tạo đơn"},
            {"binh", "tạo đơn"},
            {"an", "thanh toán"},
            {"chi", "tạo đơn"},
            {"an", "giao hàng"},
            {"binh", "huỷ đơn"},
        };
        System.out.println("Topic \\"" + orders.name + "\\" · " + orders.partitions.size() + " partition");
        for (String[] e : events) {
            int[] po = orders.append(e[0], e[1]);
            System.out.println("  " + String.format("%-4s", e[0]) + " " + String.format("%-10s", e[1]) + " → P" + po[0] + " @ offset " + po[1]);
        }
        for (int p = 0; p < orders.partitions.size(); p++) {
            String text = orders.read(p, 0).stream()
                .map(r -> r.offset() + ":" + r.key() + "/" + r.value())
                .collect(Collectors.joining("  "));
            System.out.println("P" + p + ": " + (text.isEmpty() ? "(trống)" : text));
        }
        int pa = (int) (fnv1a("an") % 3);
        String story = orders.read(pa, 0).stream()
            .filter(r -> r.key().equals("an"))
            .map(Rec::value)
            .collect(Collectors.joining(" → "));
        System.out.println("an luôn vào P" + pa + ", đọc đúng thứ tự: " + story);
        System.out.println("Consumer khác đọc lại P" + pa + " từ offset 1: " + orders.read(pa, 1).size()
            + " bản ghi (log không bị xoá khi đọc)");
    }
}`,
};
