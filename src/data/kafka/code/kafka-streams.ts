/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

// Dữ liệu cứng: mã nguồn ví dụ kafka-streams (TypeScript + Java) và output đã chạy thật.
export const kafkaStreams = {
  javaFile: "KafkaStreamsDemo.java",
  tsOutput: [
    "t=  5s /home  → [0,60) /home=1",
    "t= 12s /cart  → [0,60) /cart=1",
    "t= 40s /home  → [0,60) /home=2",
    "t= 63s /home  → [60,120) /home=1",
    "t= 55s /cart  → [0,60) /cart=2",
    "t= 75s /cart  → [60,120) /cart=1",
    "   ⇒ đóng [0,60) lúc stream-time 75s, phát: /home=2 /cart=2",
    "t= 50s /home  → TRỄ, cửa sổ [0,60) đã đóng · bỏ qua",
    "t=131s /cart  → [120,180) /cart=1",
    "   ⇒ đóng [60,120) lúc stream-time 131s, phát: /home=1 /cart=1",
    "changelog topic: 7 cập nhật — instance mới đọc lại để khôi phục store",
  ],
  javaOutput: [
    "t=  5s /home  → [0,60) /home=1",
    "t= 12s /cart  → [0,60) /cart=1",
    "t= 40s /home  → [0,60) /home=2",
    "t= 63s /home  → [60,120) /home=1",
    "t= 55s /cart  → [0,60) /cart=2",
    "t= 75s /cart  → [60,120) /cart=1",
    "   ⇒ đóng [0,60) lúc stream-time 75s, phát: /home=2 /cart=2",
    "t= 50s /home  → TRỄ, cửa sổ [0,60) đã đóng · bỏ qua",
    "t=131s /cart  → [120,180) /cart=1",
    "   ⇒ đóng [60,120) lúc stream-time 131s, phát: /home=1 /cart=1",
    "changelog topic: 7 cập nhật — instance mới đọc lại để khôi phục store",
  ],
  typescript: `/**
 * Kafka Streams: đếm lượt click theo trang trong cửa sổ "tumbling" 60 giây.
 *   clicks.groupByKey().windowedBy(TimeWindows.ofSizeAndGrace(60s, 10s)).count()
 * Thời gian dựa trên timestamp của sự kiện (event-time), không phải lúc nhận.
 */
const SIZE = 60;
const GRACE = 10;

class WindowedCount {
  store = new Map<string, number>(); // state store (sao lưu ở changelog topic)
  closed = new Set<number>();
  streamTime = 0;
  changelog = 0;

  process(page: string, ts: number) {
    const start = Math.floor(ts / SIZE) * SIZE;
    const label = \`t=\${String(ts).padStart(3)}s \${page.padEnd(6)}\`;
    if (this.closed.has(start)) {
      console.log(\`\${label} → TRỄ, cửa sổ [\${start},\${start + SIZE}) đã đóng · bỏ qua\`);
      return;
    }
    const key = \`\${start}|\${page}\`;
    const count = (this.store.get(key) ?? 0) + 1;
    this.store.set(key, count);
    this.changelog++;
    this.streamTime = Math.max(this.streamTime, ts);
    console.log(\`\${label} → [\${start},\${start + SIZE}) \${page}=\${count}\`);
    this.closeWindows();
  }

  /** Cửa sổ đóng khi stream-time ≥ end + grace → phát kết quả cuối (suppress). */
  closeWindows() {
    const starts = [...new Set([...this.store.keys()].map((k) => Number(k.split("|")[0])))].sort((a, b) => a - b);
    for (const s of starts) {
      if (this.closed.has(s) || this.streamTime < s + SIZE + GRACE) continue;
      this.closed.add(s);
      const parts: string[] = [];
      for (const [k, v] of this.store) {
        const [ks, page] = k.split("|");
        if (Number(ks) === s) parts.push(\`\${page}=\${v}\`);
      }
      console.log(\`   ⇒ đóng [\${s},\${s + SIZE}) lúc stream-time \${this.streamTime}s, phát: \${parts.join(" ")}\`);
    }
  }
}

const app = new WindowedCount();
const clicks: [string, number][] = [
  ["/home", 5],
  ["/cart", 12],
  ["/home", 40],
  ["/home", 63],
  ["/cart", 55], // đến muộn nhưng còn trong grace 10s
  ["/cart", 75],
  ["/home", 50], // quá muộn
  ["/cart", 131],
];
for (const [page, ts] of clicks) app.process(page, ts);
console.log(\`changelog topic: \${app.changelog} cập nhật — instance mới đọc lại để khôi phục store\`);`,
  java: `import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;

public class KafkaStreamsDemo {
    /**
     * Kafka Streams: đếm lượt click theo trang trong cửa sổ "tumbling" 60 giây.
     *   clicks.groupByKey().windowedBy(TimeWindows.ofSizeAndGrace(60s, 10s)).count()
     * Thời gian dựa trên timestamp của sự kiện (event-time), không phải lúc nhận.
     */
    static final int SIZE = 60;
    static final int GRACE = 10;

    static class WindowedCount {
        final Map<String, Integer> store = new LinkedHashMap<>(); // state store (sao lưu ở changelog topic)
        final Set<Integer> closed = new HashSet<>();
        int streamTime = 0;
        int changelog = 0;

        void process(String page, int ts) {
            int start = Math.floorDiv(ts, SIZE) * SIZE;
            String label = "t=" + String.format("%3d", ts) + "s " + String.format("%-6s", page);
            if (closed.contains(start)) {
                System.out.println(label + " → TRỄ, cửa sổ [" + start + "," + (start + SIZE) + ") đã đóng · bỏ qua");
                return;
            }
            String key = start + "|" + page;
            int count = store.getOrDefault(key, 0) + 1;
            store.put(key, count);
            changelog++;
            streamTime = Math.max(streamTime, ts);
            System.out.println(label + " → [" + start + "," + (start + SIZE) + ") " + page + "=" + count);
            closeWindows();
        }

        /** Cửa sổ đóng khi stream-time ≥ end + grace → phát kết quả cuối (suppress). */
        void closeWindows() {
            TreeSet<Integer> starts = new TreeSet<>();
            for (String k : store.keySet()) starts.add(Integer.parseInt(k.split("\\\\|")[0]));
            for (int s : starts) {
                if (closed.contains(s) || streamTime < s + SIZE + GRACE) continue;
                closed.add(s);
                List<String> parts = new ArrayList<>();
                for (var e : store.entrySet()) {
                    String[] kp = e.getKey().split("\\\\|");
                    if (Integer.parseInt(kp[0]) == s) parts.add(kp[1] + "=" + e.getValue());
                }
                System.out.println("   ⇒ đóng [" + s + "," + (s + SIZE) + ") lúc stream-time " + streamTime
                    + "s, phát: " + String.join(" ", parts));
            }
        }
    }

    public static void main(String[] args) {
        WindowedCount app = new WindowedCount();
        Object[][] clicks = {
            {"/home", 5},
            {"/cart", 12},
            {"/home", 40},
            {"/home", 63},
            {"/cart", 55}, // đến muộn nhưng còn trong grace 10s
            {"/cart", 75},
            {"/home", 50}, // quá muộn
            {"/cart", 131},
        };
        for (Object[] c : clicks) app.process((String) c[0], (int) c[1]);
        System.out.println("changelog topic: " + app.changelog + " cập nhật — instance mới đọc lại để khôi phục store");
    }
}`,
};
