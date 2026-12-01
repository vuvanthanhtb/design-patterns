/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

// Dữ liệu cứng: mã nguồn ví dụ replication-isr (TypeScript + Java) và output đã chạy thật.
export const replicationIsr = {
  javaFile: "ReplicationIsrDemo.java",
  tsOutput: [
    "m0: leader ghi @ 0",
    "m1: leader ghi @ 1",
    "m2: leader ghi @ 2",
    "b2, b3 fetch kịp:",
    "   LEO b1*=3 b2=3 b3=3 · ISR=[b1,b2,b3] · HW=3",
    "m3: leader ghi @ 3",
    "m4: leader ghi @ 4",
    "b3 chậm > replica.lag.time.max.ms → rời ISR:",
    "   LEO b1*=5 b2=5 b3=3 · ISR=[b1,b2] · HW=5",
    "m5: leader ghi @ 5",
    "b2 chưa kịp fetch m5 → m5 nằm trên HW, consumer chưa thấy:",
    "   LEO b1*=6 b2=5 b3=3 · ISR=[b1,b2] · HW=5",
    "b1 sập → leader mới b2 (chọn trong ISR)",
    "   LEO b1=5 b2*=5 b3=3 · ISR=[b2] · HW=5",
    "m5 chưa committed nên bị cắt bỏ — producer acks=all chưa nhận ack, sẽ gửi lại.",
    "m5: NOT_ENOUGH_REPLICAS (ISR=1 < 2)",
    "b3 bắt kịp leader mới → vào lại ISR:",
    "   LEO b1=5 b2*=5 b3=5 · ISR=[b2,b3] · HW=5",
    "m5: leader ghi @ 5",
  ],
  javaOutput: [
    "m0: leader ghi @ 0",
    "m1: leader ghi @ 1",
    "m2: leader ghi @ 2",
    "b2, b3 fetch kịp:",
    "   LEO b1*=3 b2=3 b3=3 · ISR=[b1,b2,b3] · HW=3",
    "m3: leader ghi @ 3",
    "m4: leader ghi @ 4",
    "b3 chậm > replica.lag.time.max.ms → rời ISR:",
    "   LEO b1*=5 b2=5 b3=3 · ISR=[b1,b2] · HW=5",
    "m5: leader ghi @ 5",
    "b2 chưa kịp fetch m5 → m5 nằm trên HW, consumer chưa thấy:",
    "   LEO b1*=6 b2=5 b3=3 · ISR=[b1,b2] · HW=5",
    "b1 sập → leader mới b2 (chọn trong ISR)",
    "   LEO b1=5 b2*=5 b3=3 · ISR=[b2] · HW=5",
    "m5 chưa committed nên bị cắt bỏ — producer acks=all chưa nhận ack, sẽ gửi lại.",
    "m5: NOT_ENOUGH_REPLICAS (ISR=1 < 2)",
    "b3 bắt kịp leader mới → vào lại ISR:",
    "   LEO b1=5 b2*=5 b3=5 · ISR=[b2,b3] · HW=5",
    "m5: leader ghi @ 5",
  ],
  typescript: `/** Một bản sao của partition nằm trên một broker. LEO = log end offset. */
class Replica {
  id: string;
  log: string[] = [];

  constructor(id: string) {
    this.id = id;
  }
}

/**
 * Partition có replication.factor = 3. Leader nhận ghi, follower tự kéo (fetch) dữ liệu.
 * ISR = các bản sao bắt kịp leader. High watermark (HW) = LEO nhỏ nhất trong ISR:
 * consumer chỉ đọc được tới HW, và chỉ bản ghi dưới HW mới được coi là "committed".
 */
class Partition {
  replicas: Replica[];
  leader: Replica;
  isr: string[];
  hw = 0;
  minIsr = 2;

  constructor(ids: string[]) {
    this.replicas = ids.map((id) => new Replica(id));
    this.leader = this.replicas[0];
    this.isr = [...ids];
  }

  get(id: string): Replica {
    return this.replicas.find((r) => r.id === id)!;
  }

  produce(value: string): string {
    if (this.isr.length < this.minIsr) return \`\${value}: NOT_ENOUGH_REPLICAS (ISR=\${this.isr.length} < \${this.minIsr})\`;
    this.leader.log.push(value);
    return \`\${value}: leader ghi @ \${this.leader.log.length - 1}\`;
  }

  /** Follower kéo phần còn thiếu từ leader. */
  fetch(id: string) {
    const f = this.get(id);
    f.log = this.leader.log.slice();
    if (!this.isr.includes(id)) this.isr.push(id);
    this.updateHw();
  }

  /** Follower không fetch quá replica.lag.time.max.ms → bị loại khỏi ISR. */
  shrink(id: string) {
    this.isr = this.isr.filter((x) => x !== id);
    this.updateHw();
  }

  updateHw() {
    this.hw = Math.min(...this.isr.map((id) => this.get(id).log.length));
  }

  /** Leader sập: controller chọn bản sao kế tiếp TRONG ISR; mọi bản sao cắt log về HW. */
  failLeader() {
    const old = this.leader.id;
    this.isr = this.isr.filter((x) => x !== old);
    this.leader = this.get(this.isr[0]);
    for (const r of this.replicas) r.log = r.log.slice(0, this.hw);
    return \`\${old} sập → leader mới \${this.leader.id} (chọn trong ISR)\`;
  }

  state(): string {
    const leos = this.replicas.map((r) => \`\${r.id}\${r === this.leader ? "*" : ""}=\${r.log.length}\`).join(" ");
    return \`   LEO \${leos} · ISR=[\${this.isr.join(",")}] · HW=\${this.hw}\`;
  }
}

const p = new Partition(["b1", "b2", "b3"]);
for (const v of ["m0", "m1", "m2"]) console.log(p.produce(v));
p.fetch("b2");
p.fetch("b3");
console.log("b2, b3 fetch kịp:");
console.log(p.state());

console.log(p.produce("m3"));
console.log(p.produce("m4"));
p.fetch("b2");
p.shrink("b3");
console.log("b3 chậm > replica.lag.time.max.ms → rời ISR:");
console.log(p.state());

console.log(p.produce("m5"));
console.log("b2 chưa kịp fetch m5 → m5 nằm trên HW, consumer chưa thấy:");
console.log(p.state());

console.log(p.failLeader());
console.log(p.state());
console.log("m5 chưa committed nên bị cắt bỏ — producer acks=all chưa nhận ack, sẽ gửi lại.");

console.log(p.produce("m5"));
p.fetch("b3");
console.log("b3 bắt kịp leader mới → vào lại ISR:");
console.log(p.state());
console.log(p.produce("m5"));`,
  java: `import java.util.ArrayList;
import java.util.List;
import java.util.stream.Collectors;

public class ReplicationIsrDemo {
    /** Một bản sao của partition nằm trên một broker. LEO = log end offset. */
    static class Replica {
        final String id;
        List<String> log = new ArrayList<>();

        Replica(String id) {
            this.id = id;
        }
    }

    /**
     * Partition có replication.factor = 3. Leader nhận ghi, follower tự kéo (fetch) dữ liệu.
     * ISR = các bản sao bắt kịp leader. High watermark (HW) = LEO nhỏ nhất trong ISR:
     * consumer chỉ đọc được tới HW, và chỉ bản ghi dưới HW mới được coi là "committed".
     */
    static class Partition {
        final List<Replica> replicas = new ArrayList<>();
        Replica leader;
        List<String> isr;
        int hw = 0;
        final int minIsr = 2;

        Partition(List<String> ids) {
            for (String id : ids) replicas.add(new Replica(id));
            leader = replicas.get(0);
            isr = new ArrayList<>(ids);
        }

        Replica get(String id) {
            return replicas.stream().filter(r -> r.id.equals(id)).findFirst().orElseThrow();
        }

        String produce(String value) {
            if (isr.size() < minIsr) return value + ": NOT_ENOUGH_REPLICAS (ISR=" + isr.size() + " < " + minIsr + ")";
            leader.log.add(value);
            return value + ": leader ghi @ " + (leader.log.size() - 1);
        }

        /** Follower kéo phần còn thiếu từ leader. */
        void fetch(String id) {
            get(id).log = new ArrayList<>(leader.log);
            if (!isr.contains(id)) isr.add(id);
            updateHw();
        }

        /** Follower không fetch quá replica.lag.time.max.ms → bị loại khỏi ISR. */
        void shrink(String id) {
            isr.remove(id);
            updateHw();
        }

        void updateHw() {
            hw = isr.stream().mapToInt(id -> get(id).log.size()).min().orElse(0);
        }

        /** Leader sập: controller chọn bản sao kế tiếp TRONG ISR; mọi bản sao cắt log về HW. */
        String failLeader() {
            String old = leader.id;
            isr.remove(old);
            leader = get(isr.get(0));
            for (Replica r : replicas) r.log = new ArrayList<>(r.log.subList(0, Math.min(hw, r.log.size())));
            return old + " sập → leader mới " + leader.id + " (chọn trong ISR)";
        }

        String state() {
            String leos = replicas.stream()
                .map(r -> r.id + (r == leader ? "*" : "") + "=" + r.log.size())
                .collect(Collectors.joining(" "));
            return "   LEO " + leos + " · ISR=[" + String.join(",", isr) + "] · HW=" + hw;
        }
    }

    public static void main(String[] args) {
        Partition p = new Partition(List.of("b1", "b2", "b3"));
        for (String v : List.of("m0", "m1", "m2")) System.out.println(p.produce(v));
        p.fetch("b2");
        p.fetch("b3");
        System.out.println("b2, b3 fetch kịp:");
        System.out.println(p.state());

        System.out.println(p.produce("m3"));
        System.out.println(p.produce("m4"));
        p.fetch("b2");
        p.shrink("b3");
        System.out.println("b3 chậm > replica.lag.time.max.ms → rời ISR:");
        System.out.println(p.state());

        System.out.println(p.produce("m5"));
        System.out.println("b2 chưa kịp fetch m5 → m5 nằm trên HW, consumer chưa thấy:");
        System.out.println(p.state());

        System.out.println(p.failLeader());
        System.out.println(p.state());
        System.out.println("m5 chưa committed nên bị cắt bỏ — producer acks=all chưa nhận ack, sẽ gửi lại.");

        System.out.println(p.produce("m5"));
        p.fetch("b3");
        System.out.println("b3 bắt kịp leader mới → vào lại ISR:");
        System.out.println(p.state());
        System.out.println(p.produce("m5"));
    }
}`,
};
