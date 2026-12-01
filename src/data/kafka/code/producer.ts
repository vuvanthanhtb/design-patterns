/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

// Dữ liệu cứng: mã nguồn ví dụ producer (TypeScript + Java) và output đã chạy thật.
export const producer = {
  javaFile: "ProducerDemo.java",
  tsOutput: [
    "send(an, đơn-1) → P0 · batch 1/3",
    "send(null, log-1) → P0 · batch 2/3",
    "send(binh, đơn-2) → P1 · batch 1/3",
    "send(null, log-2) → P0 · batch 3/3",
    "  ⇒ request #1: P0 [đơn-1, log-1, log-2] (batch đầy)",
    "send(an, đơn-3) → P0 · batch 1/3",
    "send(null, log-3) → P1 · batch 2/3",
    "send(an, đơn-4) → P0 · batch 2/3",
    "send(null, log-4) → P1 · batch 3/3",
    "  ⇒ request #2: P1 [đơn-2, log-3, log-4] (batch đầy)",
    "send(chi, đơn-5) → P2 · batch 1/3",
    "  ⇒ request #3: P0 [đơn-3, đơn-4] (hết linger.ms)",
    "  ⇒ request #4: P2 [đơn-5] (hết linger.ms)",
    "9 bản ghi → 4 request (gửi lẻ từng bản ghi: 9 request)",
  ],
  javaOutput: [
    "send(an, đơn-1) → P0 · batch 1/3",
    "send(null, log-1) → P0 · batch 2/3",
    "send(binh, đơn-2) → P1 · batch 1/3",
    "send(null, log-2) → P0 · batch 3/3",
    "  ⇒ request #1: P0 [đơn-1, log-1, log-2] (batch đầy)",
    "send(an, đơn-3) → P0 · batch 1/3",
    "send(null, log-3) → P1 · batch 2/3",
    "send(an, đơn-4) → P0 · batch 2/3",
    "send(null, log-4) → P1 · batch 3/3",
    "  ⇒ request #2: P1 [đơn-2, log-3, log-4] (batch đầy)",
    "send(chi, đơn-5) → P2 · batch 1/3",
    "  ⇒ request #3: P0 [đơn-3, đơn-4] (hết linger.ms)",
    "  ⇒ request #4: P2 [đơn-5] (hết linger.ms)",
    "9 bản ghi → 4 request (gửi lẻ từng bản ghi: 9 request)",
  ],
  typescript: `function fnv1a(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/**
 * Producer gom bản ghi thành batch theo partition rồi mới gửi:
 *  - có key  → partition = hash(key) % số partition
 *  - không key → "sticky partitioner": dồn vào một partition cho tới khi batch đầy
 */
class Producer {
  partitions: number;
  batchSize: number;
  batches = new Map<number, string[]>();
  sticky = 0;
  requests = 0;

  constructor(partitions: number, batchSize: number) {
    this.partitions = partitions;
    this.batchSize = batchSize;
  }

  send(key: string | null, value: string) {
    const p = key === null ? this.sticky : fnv1a(key) % this.partitions;
    const batch = this.batches.get(p) ?? [];
    batch.push(value);
    this.batches.set(p, batch);
    console.log(\`send(\${key ?? "null"}, \${value}) → P\${p} · batch \${batch.length}/\${this.batchSize}\`);
    if (batch.length >= this.batchSize) this.flush(p, "batch đầy");
  }

  /** Hết linger.ms: gửi nốt các batch còn dở. */
  lingerExpired() {
    const ps = [...this.batches.keys()].sort((a, b) => a - b);
    for (const p of ps) this.flush(p, "hết linger.ms");
  }

  flush(p: number, reason: string) {
    const batch = this.batches.get(p)!;
    this.batches.delete(p);
    this.requests++;
    // Batch của partition "dính" đã gửi → bản ghi không key chuyển sang partition kế tiếp
    if (p === this.sticky) this.sticky = (this.sticky + 1) % this.partitions;
    console.log(\`  ⇒ request #\${this.requests}: P\${p} [\${batch.join(", ")}] (\${reason})\`);
  }
}

const producer = new Producer(3, 3);
const records: (string | null)[][] = [
  ["an", "đơn-1"],
  [null, "log-1"],
  ["binh", "đơn-2"],
  [null, "log-2"],
  ["an", "đơn-3"],
  [null, "log-3"],
  ["an", "đơn-4"],
  [null, "log-4"],
  ["chi", "đơn-5"],
];
for (const [key, value] of records) producer.send(key, value!);
producer.lingerExpired();
console.log(\`\${records.length} bản ghi → \${producer.requests} request (gửi lẻ từng bản ghi: \${records.length} request)\`);`,
  java: `import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

public class ProducerDemo {
    static long fnv1a(String s) {
        int h = 0x811c9dc5;
        for (int i = 0; i < s.length(); i++) {
            h ^= s.charAt(i);
            h *= 0x01000193;
        }
        return Integer.toUnsignedLong(h);
    }

    /**
     * Producer gom bản ghi thành batch theo partition rồi mới gửi:
     *  - có key  → partition = hash(key) % số partition
     *  - không key → "sticky partitioner": dồn vào một partition cho tới khi batch đầy
     */
    static class Producer {
        final int partitions;
        final int batchSize;
        final Map<Integer, List<String>> batches = new TreeMap<>();
        int sticky = 0;
        int requests = 0;

        Producer(int partitions, int batchSize) {
            this.partitions = partitions;
            this.batchSize = batchSize;
        }

        void send(String key, String value) {
            int p = key == null ? sticky : (int) (fnv1a(key) % partitions);
            List<String> batch = batches.computeIfAbsent(p, k -> new ArrayList<>());
            batch.add(value);
            System.out.println("send(" + key + ", " + value + ") → P" + p + " · batch " + batch.size() + "/" + batchSize);
            if (batch.size() >= batchSize) flush(p, "batch đầy");
        }

        /** Hết linger.ms: gửi nốt các batch còn dở. */
        void lingerExpired() {
            for (int p : new ArrayList<>(batches.keySet())) flush(p, "hết linger.ms");
        }

        void flush(int p, String reason) {
            List<String> batch = batches.remove(p);
            requests++;
            // Batch của partition "dính" đã gửi → bản ghi không key chuyển sang partition kế tiếp
            if (p == sticky) sticky = (sticky + 1) % partitions;
            System.out.println("  ⇒ request #" + requests + ": P" + p + " " + batch + " (" + reason + ")");
        }
    }

    public static void main(String[] args) {
        Producer producer = new Producer(3, 3);
        String[][] records = {
            {"an", "đơn-1"},
            {null, "log-1"},
            {"binh", "đơn-2"},
            {null, "log-2"},
            {"an", "đơn-3"},
            {null, "log-3"},
            {"an", "đơn-4"},
            {null, "log-4"},
            {"chi", "đơn-5"},
        };
        for (String[] r : records) producer.send(r[0], r[1]);
        producer.lingerExpired();
        System.out.println(records.length + " bản ghi → " + producer.requests
            + " request (gửi lẻ từng bản ghi: " + records.length + " request)");
    }
}`,
};
