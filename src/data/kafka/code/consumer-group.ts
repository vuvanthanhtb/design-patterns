/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

// Dữ liệu cứng: mã nguồn ví dụ consumer-group (TypeScript + Java) và output đã chạy thật.
export const consumerGroup = {
  javaFile: "ConsumerGroupDemo.java",
  tsOutput: [
    "[billing · gen 1] c1 tham gia",
    "   c1: P0,P1,P2,P3,P4,P5",
    "[billing · gen 2] c2 tham gia",
    "   c1: P0,P1,P2 · c2: P3,P4,P5",
    "[billing · gen 3] c3 tham gia",
    "   c1: P0,P1 · c2: P2,P3 · c3: P4,P5",
    "[billing · gen 4] c2 mất heartbeat (session.timeout)",
    "   c1: P0,P1,P2 · c3: P3,P4,P5",
    "[billing · gen 5] thêm c4…c8 → 7 consumer cho 6 partition",
    "   c1: P0 · c3: P1 · c4: P2 · c5: P3 · c6: P4 · c7: P5 · c8: (rảnh)",
    "[analytics · gen 1] a1 tham gia",
    "   a1: P0,P1,P2,P3,P4,P5",
    "Hai group độc lập: mỗi group nhận đủ 6 partition, có offset riêng.",
  ],
  javaOutput: [
    "[billing · gen 1] c1 tham gia",
    "   c1: P0,P1,P2,P3,P4,P5",
    "[billing · gen 2] c2 tham gia",
    "   c1: P0,P1,P2 · c2: P3,P4,P5",
    "[billing · gen 3] c3 tham gia",
    "   c1: P0,P1 · c2: P2,P3 · c3: P4,P5",
    "[billing · gen 4] c2 mất heartbeat (session.timeout)",
    "   c1: P0,P1,P2 · c3: P3,P4,P5",
    "[billing · gen 5] thêm c4…c8 → 7 consumer cho 6 partition",
    "   c1: P0 · c3: P1 · c4: P2 · c5: P3 · c6: P4 · c7: P5 · c8: (rảnh)",
    "[analytics · gen 1] a1 tham gia",
    "   a1: P0,P1,P2,P3,P4,P5",
    "Hai group độc lập: mỗi group nhận đủ 6 partition, có offset riêng.",
  ],
  typescript: `/**
 * Group coordinator chia partition cho các thành viên (chiến lược "range"):
 * mỗi partition chỉ thuộc đúng MỘT consumer trong group.
 */
class ConsumerGroup {
  name: string;
  partitions: number;
  members: string[] = [];
  generation = 0;

  constructor(name: string, partitions: number) {
    this.name = name;
    this.partitions = partitions;
  }

  join(id: string) {
    this.members.push(id);
    this.rebalance(\`\${id} tham gia\`);
  }

  leave(id: string, why: string) {
    this.members = this.members.filter((m) => m !== id);
    this.rebalance(\`\${id} \${why}\`);
  }

  assignment(): Map<string, number[]> {
    const out = new Map<string, number[]>();
    const sorted = [...this.members].sort();
    const per = Math.floor(this.partitions / sorted.length);
    const extra = this.partitions % sorted.length;
    let next = 0;
    sorted.forEach((m, i) => {
      const n = per + (i < extra ? 1 : 0);
      const ps: number[] = [];
      for (let k = 0; k < n; k++) ps.push(next++);
      out.set(m, ps);
    });
    return out;
  }

  rebalance(reason: string) {
    this.generation++;
    const parts: string[] = [];
    for (const [m, ps] of this.assignment()) {
      parts.push(\`\${m}: \${ps.length ? ps.map((p) => \`P\${p}\`).join(",") : "(rảnh)"}\`);
    }
    console.log(\`[\${this.name} · gen \${this.generation}] \${reason}\`);
    console.log(\`   \${parts.join(" · ")}\`);
  }
}

const billing = new ConsumerGroup("billing", 6);
billing.join("c1");
billing.join("c2");
billing.join("c3");
billing.leave("c2", "mất heartbeat (session.timeout)");
for (const id of ["c4", "c5", "c6", "c7", "c8"]) billing.members.push(id);
billing.rebalance("thêm c4…c8 → 7 consumer cho 6 partition");

const analytics = new ConsumerGroup("analytics", 6);
analytics.join("a1");
console.log("Hai group độc lập: mỗi group nhận đủ 6 partition, có offset riêng.");`,
  java: `import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

public class ConsumerGroupDemo {
    /**
     * Group coordinator chia partition cho các thành viên (chiến lược "range"):
     * mỗi partition chỉ thuộc đúng MỘT consumer trong group.
     */
    static class ConsumerGroup {
        final String name;
        final int partitions;
        List<String> members = new ArrayList<>();
        int generation = 0;

        ConsumerGroup(String name, int partitions) {
            this.name = name;
            this.partitions = partitions;
        }

        void join(String id) {
            members.add(id);
            rebalance(id + " tham gia");
        }

        void leave(String id, String why) {
            members.remove(id);
            rebalance(id + " " + why);
        }

        Map<String, List<Integer>> assignment() {
            Map<String, List<Integer>> out = new LinkedHashMap<>();
            List<String> sorted = new ArrayList<>(members);
            sorted.sort(null);
            int per = partitions / sorted.size();
            int extra = partitions % sorted.size();
            int next = 0;
            for (int i = 0; i < sorted.size(); i++) {
                int n = per + (i < extra ? 1 : 0);
                List<Integer> ps = new ArrayList<>();
                for (int k = 0; k < n; k++) ps.add(next++);
                out.put(sorted.get(i), ps);
            }
            return out;
        }

        void rebalance(String reason) {
            generation++;
            List<String> parts = new ArrayList<>();
            for (var e : assignment().entrySet()) {
                String ps = e.getValue().isEmpty()
                    ? "(rảnh)"
                    : e.getValue().stream().map(p -> "P" + p).collect(Collectors.joining(","));
                parts.add(e.getKey() + ": " + ps);
            }
            System.out.println("[" + name + " · gen " + generation + "] " + reason);
            System.out.println("   " + String.join(" · ", parts));
        }
    }

    public static void main(String[] args) {
        ConsumerGroup billing = new ConsumerGroup("billing", 6);
        billing.join("c1");
        billing.join("c2");
        billing.join("c3");
        billing.leave("c2", "mất heartbeat (session.timeout)");
        for (String id : new String[] {"c4", "c5", "c6", "c7", "c8"}) billing.members.add(id);
        billing.rebalance("thêm c4…c8 → 7 consumer cho 6 partition");

        ConsumerGroup analytics = new ConsumerGroup("analytics", 6);
        analytics.join("a1");
        System.out.println("Hai group độc lập: mỗi group nhận đủ 6 partition, có offset riêng.");
    }
}`,
};
