/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

// Dữ liệu cứng: mã nguồn ví dụ sentinel (TypeScript + Java) và output đã chạy thật.
export const sentinel = {
  javaFile: "SentinelDemo.java",
  tsOutput: [
    "t=0      m1 ngừng trả lời PING",
    "t=5000   s1: +sdown m1 · 1/3 sentinel đồng ý",
    "t=5300   s2: +sdown m1 · 2/3 sentinel đồng ý",
    "         s2: +odown m1 (quorum 2)",
    "epoch 1: s2 nhận 3/3 phiếu (cần 2) → leader s2",
    "  r1 priority=100 offset=1200",
    "  r2 priority=100 offset=1350 ← chọn",
    "  r3 priority=0 offset=1390 bỏ qua (priority 0)",
    "s2 → r2: REPLICAOF NO ONE",
    "s2 → r1: REPLICAOF r2",
    "s2 → r3: REPLICAOF r2",
    "client hỏi SENTINEL get-master-addr-by-name → r2",
    "m1 quay lại (offset 1400) → REPLICAOF r2, mất 50 byte ghi chưa kịp sao chép",
  ],
  javaOutput: [
    "t=0      m1 ngừng trả lời PING",
    "t=5000   s1: +sdown m1 · 1/3 sentinel đồng ý",
    "t=5300   s2: +sdown m1 · 2/3 sentinel đồng ý",
    "         s2: +odown m1 (quorum 2)",
    "epoch 1: s2 nhận 3/3 phiếu (cần 2) → leader s2",
    "  r1 priority=100 offset=1200",
    "  r2 priority=100 offset=1350 ← chọn",
    "  r3 priority=0 offset=1390 bỏ qua (priority 0)",
    "s2 → r2: REPLICAOF NO ONE",
    "s2 → r1: REPLICAOF r2",
    "s2 → r3: REPLICAOF r2",
    "client hỏi SENTINEL get-master-addr-by-name → r2",
    "m1 quay lại (offset 1400) → REPLICAOF r2, mất 50 byte ghi chưa kịp sao chép",
  ],
  typescript: `/** 3 Sentinel canh master m1; quorum = 2; down-after-milliseconds = 5000. */
const QUORUM = 2;
const DOWN_AFTER = 5000;
const sentinels = [
  { name: "s1", lastPong: 0 },
  { name: "s2", lastPong: 300 },
  { name: "s3", lastPong: 900 },
];
const replicas = [
  { name: "r1", priority: 100, offset: 1200 },
  { name: "r2", priority: 100, offset: 1350 },
  { name: "r3", priority: 0, offset: 1390 }, // priority 0: không bao giờ được chọn
];

console.log("t=0      m1 ngừng trả lời PING");
// ① Mỗi sentinel tự kết luận "chủ quan" (SDOWN) khi quá DOWN_AFTER không có PONG
const sdown: string[] = [];
let odownBy = "";
const events = sentinels.map((s) => ({ s, t: s.lastPong + DOWN_AFTER })).sort((a, b) => a.t - b.t);
for (const { s, t } of events) {
  sdown.push(s.name);
  console.log(\`t=\${String(t).padEnd(6)} \${s.name}: +sdown m1 · \${sdown.length}/\${sentinels.length} sentinel đồng ý\`);
  // ② Đủ quorum → "khách quan" (ODOWN), sentinel này đứng ra xin làm leader
  if (sdown.length >= QUORUM) {
    odownBy = s.name;
    console.log(\`         \${s.name}: +odown m1 (quorum \${QUORUM})\`);
    break;
  }
}

// ③ Bầu leader cho epoch mới: mỗi sentinel bỏ phiếu cho người xin đầu tiên
const epoch = 1;
const votes = sentinels.map(() => odownBy);
const needed = Math.floor(sentinels.length / 2) + 1;
const got = votes.filter((v) => v === odownBy).length;
console.log(\`epoch \${epoch}: \${odownBy} nhận \${got}/\${sentinels.length} phiếu (cần \${needed}) → leader \${odownBy}\`);

// ④ Chọn replica: bỏ priority 0, ưu tiên priority nhỏ, rồi offset lớn (ít mất dữ liệu nhất)
const best = replicas
  .filter((r) => r.priority > 0)
  .sort((a, b) => a.priority - b.priority || b.offset - a.offset || (a.name < b.name ? -1 : 1))[0];
for (const r of replicas) {
  const why = r.priority === 0 ? "bỏ qua (priority 0)" : r === best ? "← chọn" : "";
  console.log(\`  \${r.name} priority=\${r.priority} offset=\${r.offset} \${why}\`.trimEnd());
}
console.log(\`\${odownBy} → \${best.name}: REPLICAOF NO ONE\`);
for (const r of replicas) if (r !== best) console.log(\`\${odownBy} → \${r.name}: REPLICAOF \${best.name}\`);
console.log(\`client hỏi SENTINEL get-master-addr-by-name → \${best.name}\`);

// ⑤ Master cũ quay lại: bị hạ thành replica, phần ghi chưa kịp sao chép bị mất
const oldOffset = 1400;
console.log(\`m1 quay lại (offset \${oldOffset}) → REPLICAOF \${best.name}, mất \${oldOffset - best.offset} byte ghi chưa kịp sao chép\`);`,
  java: `import java.util.*;

public class SentinelDemo {
    /** 3 Sentinel canh master m1; quorum = 2; down-after-milliseconds = 5000. */
    static final int QUORUM = 2;
    static final int DOWN_AFTER = 5000;

    record Sentinel(String name, int lastPong) {}
    record Replica(String name, int priority, int offset) {}

    public static void main(String[] args) {
        List<Sentinel> sentinels = List.of(new Sentinel("s1", 0), new Sentinel("s2", 300), new Sentinel("s3", 900));
        List<Replica> replicas = List.of(
            new Replica("r1", 100, 1200),
            new Replica("r2", 100, 1350),
            new Replica("r3", 0, 1390)); // priority 0: không bao giờ được chọn

        System.out.println("t=0      m1 ngừng trả lời PING");
        // ① Mỗi sentinel tự kết luận "chủ quan" (SDOWN) khi quá DOWN_AFTER không có PONG
        List<String> sdown = new ArrayList<>();
        String odownBy = "";
        List<Sentinel> events = new ArrayList<>(sentinels);
        events.sort(Comparator.comparingInt(s -> s.lastPong() + DOWN_AFTER));
        for (Sentinel s : events) {
            int t = s.lastPong() + DOWN_AFTER;
            sdown.add(s.name());
            System.out.println("t=" + String.format("%-6s", t) + " " + s.name() + ": +sdown m1 · " + sdown.size() + "/"
                + sentinels.size() + " sentinel đồng ý");
            // ② Đủ quorum → "khách quan" (ODOWN), sentinel này đứng ra xin làm leader
            if (sdown.size() >= QUORUM) {
                odownBy = s.name();
                System.out.println("         " + s.name() + ": +odown m1 (quorum " + QUORUM + ")");
                break;
            }
        }

        // ③ Bầu leader cho epoch mới: mỗi sentinel bỏ phiếu cho người xin đầu tiên
        int epoch = 1;
        String leader = odownBy;
        List<String> votes = sentinels.stream().map(s -> leader).toList();
        int needed = sentinels.size() / 2 + 1;
        long got = votes.stream().filter(v -> v.equals(leader)).count();
        System.out.println("epoch " + epoch + ": " + leader + " nhận " + got + "/" + sentinels.size() + " phiếu (cần "
            + needed + ") → leader " + leader);

        // ④ Chọn replica: bỏ priority 0, ưu tiên priority nhỏ, rồi offset lớn (ít mất dữ liệu nhất)
        Replica best = replicas.stream()
            .filter(r -> r.priority() > 0)
            .sorted(Comparator.comparingInt(Replica::priority)
                .thenComparing(Comparator.comparingInt(Replica::offset).reversed())
                .thenComparing(Replica::name))
            .findFirst().orElseThrow();
        for (Replica r : replicas) {
            String why = r.priority() == 0 ? "bỏ qua (priority 0)" : r == best ? "← chọn" : "";
            System.out.println(("  " + r.name() + " priority=" + r.priority() + " offset=" + r.offset() + " " + why).stripTrailing());
        }
        System.out.println(leader + " → " + best.name() + ": REPLICAOF NO ONE");
        for (Replica r : replicas) if (r != best) System.out.println(leader + " → " + r.name() + ": REPLICAOF " + best.name());
        System.out.println("client hỏi SENTINEL get-master-addr-by-name → " + best.name());

        // ⑤ Master cũ quay lại: bị hạ thành replica, phần ghi chưa kịp sao chép bị mất
        int oldOffset = 1400;
        System.out.println("m1 quay lại (offset " + oldOffset + ") → REPLICAOF " + best.name() + ", mất "
            + (oldOffset - best.offset()) + " byte ghi chưa kịp sao chép");
    }
}`,
};
