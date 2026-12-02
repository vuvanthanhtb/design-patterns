/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

// Dữ liệu cứng: mã nguồn ví dụ replication (TypeScript + Java) và output đã chạy thật.
export const replication = {
  javaFile: "ReplicationDemo.java",
  tsOutput: [
    "r1 PSYNC ? -1 → +FULLRESYNC 8f3a 0 · gửi snapshot RDB 2 key",
    "r2 PSYNC ? -1 → +FULLRESYNC 8f3a 0 · gửi snapshot RDB 2 key",
    "SET k1 v1 · master=9 r1=9 r2=9",
    "SET k2 v2 · master=18 r1=18 r2=18",
    "SET k3 v3 · master=27 r1=27 r2=27",
    "r1, r2 mất kết nối ở offset 27",
    "SET k4 v4 · master=36 r1=✕ r2=✕",
    "SET k5 v5 · master=45 r1=✕ r2=✕",
    "r1 PSYNC 8f3a 27 → +CONTINUE · gửi 18 byte (2 lệnh) (backlog giữ 13‥45)",
    "SET k6 v6 · master=54 r1=54 r2=✕",
    "SET k7 v7 · master=63 r1=63 r2=✕",
    "SET k8 v8 · master=72 r1=72 r2=✕",
    "r2 PSYNC 8f3a 27 → +FULLRESYNC 8f3a 72 · gửi snapshot RDB 10 key (backlog chỉ còn 40‥72)",
    "⇒ master=72 r1=72 r2=72 · master 10 key · r1 10 key · r2 10 key",
  ],
  javaOutput: [
    "r1 PSYNC ? -1 → +FULLRESYNC 8f3a 0 · gửi snapshot RDB 2 key",
    "r2 PSYNC ? -1 → +FULLRESYNC 8f3a 0 · gửi snapshot RDB 2 key",
    "SET k1 v1 · master=9 r1=9 r2=9",
    "SET k2 v2 · master=18 r1=18 r2=18",
    "SET k3 v3 · master=27 r1=27 r2=27",
    "r1, r2 mất kết nối ở offset 27",
    "SET k4 v4 · master=36 r1=✕ r2=✕",
    "SET k5 v5 · master=45 r1=✕ r2=✕",
    "r1 PSYNC 8f3a 27 → +CONTINUE · gửi 18 byte (2 lệnh) (backlog giữ 13‥45)",
    "SET k6 v6 · master=54 r1=54 r2=✕",
    "SET k7 v7 · master=63 r1=63 r2=✕",
    "SET k8 v8 · master=72 r1=72 r2=✕",
    "r2 PSYNC 8f3a 27 → +FULLRESYNC 8f3a 72 · gửi snapshot RDB 10 key (backlog chỉ còn 40‥72)",
    "⇒ master=72 r1=72 r2=72 · master 10 key · r1 10 key · r2 10 key",
  ],
  typescript: `/**
 * Master đánh số mọi byte lệnh ghi bằng replication offset và giữ các byte gần nhất
 * trong replication backlog. Replica nối lại gửi PSYNC <replid> <offset>:
 *  - offset còn trong backlog → +CONTINUE, chỉ gửi phần thiếu
 *  - quá xa                   → +FULLRESYNC, gửi lại toàn bộ snapshot RDB
 */
const REPLID = "8f3a";
const BACKLOG = 32; // byte (thực tế mặc định 1MB)

class Master {
  offset = 0;
  data = new Map<string, string>();
  log: { start: number; cmd: string }[] = [];
  replicas: Replica[] = [];
  write(key: string, value: string) {
    const cmd = \`SET \${key} \${value}\`;
    this.data.set(key, value);
    this.log.push({ start: this.offset, cmd });
    this.offset += cmd.length;
    for (const r of this.replicas) if (r.online) r.apply(cmd); // bất đồng bộ, không chờ ack
    return cmd;
  }
  psync(r: Replica): string {
    const from = this.offset - BACKLOG;
    if (r.replid === REPLID && r.offset >= from) {
      const missing = this.log.filter((e) => e.start >= r.offset);
      const before = r.offset;
      for (const e of missing) r.apply(e.cmd);
      return \`+CONTINUE · gửi \${this.offset - before} byte (\${missing.length} lệnh)\`;
    }
    r.data = new Map(this.data);
    r.offset = this.offset;
    r.replid = REPLID;
    return \`+FULLRESYNC \${REPLID} \${this.offset} · gửi snapshot RDB \${this.data.size} key\`;
  }
}

class Replica {
  name: string;
  replid = "?";
  offset = -1;
  online = true;
  data = new Map<string, string>();
  constructor(name: string) {
    this.name = name;
  }
  apply(cmd: string) {
    const [, k, v] = cmd.split(" ");
    this.data.set(k, v);
    this.offset += cmd.length;
  }
}

const m = new Master();
const r1 = new Replica("r1");
const r2 = new Replica("r2");
m.replicas.push(r1, r2);
m.data.set("a", "1"); // dữ liệu có sẵn trước khi gắn replica
m.data.set("b", "2");
const state = () => \`master=\${m.offset} r1=\${r1.online ? r1.offset : "✕"} r2=\${r2.online ? r2.offset : "✕"}\`;

for (const r of [r1, r2]) console.log(\`\${r.name} PSYNC ? -1 → \${m.psync(r)}\`);
for (let i = 1; i <= 3; i++) console.log(\`\${m.write(\`k\${i}\`, \`v\${i}\`)} · \${state()}\`);

r1.online = false;
r2.online = false;
console.log(\`r1, r2 mất kết nối ở offset \${r1.offset}\`);
for (let i = 4; i <= 5; i++) console.log(\`\${m.write(\`k\${i}\`, \`v\${i}\`)} · \${state()}\`);
r1.online = true;
console.log(\`r1 PSYNC \${r1.replid} \${r1.offset} → \${m.psync(r1)} (backlog giữ \${m.offset - BACKLOG}‥\${m.offset})\`);
for (let i = 6; i <= 8; i++) console.log(\`\${m.write(\`k\${i}\`, \`v\${i}\`)} · \${state()}\`);
r2.online = true;
console.log(\`r2 PSYNC \${r2.replid} \${r2.offset} → \${m.psync(r2)} (backlog chỉ còn \${m.offset - BACKLOG}‥\${m.offset})\`);
console.log(\`⇒ \${state()} · master \${m.data.size} key · r1 \${r1.data.size} key · r2 \${r2.data.size} key\`);`,
  java: `import java.util.*;

public class ReplicationDemo {
    /**
     * Master đánh số mọi byte lệnh ghi bằng replication offset và giữ các byte gần nhất
     * trong replication backlog. Replica nối lại gửi PSYNC <replid> <offset>:
     *  - offset còn trong backlog → +CONTINUE, chỉ gửi phần thiếu
     *  - quá xa                   → +FULLRESYNC, gửi lại toàn bộ snapshot RDB
     */
    static final String REPLID = "8f3a";
    static final int BACKLOG = 32; // byte (thực tế mặc định 1MB)

    record LogEntry(int start, String cmd) {}

    static class Master {
        int offset = 0;
        Map<String, String> data = new LinkedHashMap<>();
        final List<LogEntry> log = new ArrayList<>();
        final List<Replica> replicas = new ArrayList<>();

        String write(String key, String value) {
            String cmd = "SET " + key + " " + value;
            data.put(key, value);
            log.add(new LogEntry(offset, cmd));
            offset += cmd.length();
            for (Replica r : replicas) if (r.online) r.apply(cmd); // bất đồng bộ, không chờ ack
            return cmd;
        }

        String psync(Replica r) {
            int from = offset - BACKLOG;
            if (r.replid.equals(REPLID) && r.offset >= from) {
                List<LogEntry> missing = log.stream().filter(e -> e.start() >= r.offset).toList();
                int before = r.offset;
                for (LogEntry e : missing) r.apply(e.cmd());
                return "+CONTINUE · gửi " + (offset - before) + " byte (" + missing.size() + " lệnh)";
            }
            r.data = new LinkedHashMap<>(data);
            r.offset = offset;
            r.replid = REPLID;
            return "+FULLRESYNC " + REPLID + " " + offset + " · gửi snapshot RDB " + data.size() + " key";
        }
    }

    static class Replica {
        final String name;
        String replid = "?";
        int offset = -1;
        boolean online = true;
        Map<String, String> data = new LinkedHashMap<>();

        Replica(String name) {
            this.name = name;
        }
        void apply(String cmd) {
            String[] p = cmd.split(" ");
            data.put(p[1], p[2]);
            offset += cmd.length();
        }
    }

    static final Master m = new Master();
    static final Replica r1 = new Replica("r1");
    static final Replica r2 = new Replica("r2");

    static String state() {
        return "master=" + m.offset + " r1=" + (r1.online ? r1.offset : "✕") + " r2=" + (r2.online ? r2.offset : "✕");
    }

    public static void main(String[] args) {
        m.replicas.addAll(List.of(r1, r2));
        m.data.put("a", "1"); // dữ liệu có sẵn trước khi gắn replica
        m.data.put("b", "2");

        for (Replica r : List.of(r1, r2)) System.out.println(r.name + " PSYNC ? -1 → " + m.psync(r));
        for (int i = 1; i <= 3; i++) System.out.println(m.write("k" + i, "v" + i) + " · " + state());

        r1.online = false;
        r2.online = false;
        System.out.println("r1, r2 mất kết nối ở offset " + r1.offset);
        for (int i = 4; i <= 5; i++) System.out.println(m.write("k" + i, "v" + i) + " · " + state());
        r1.online = true;
        System.out.println("r1 PSYNC " + r1.replid + " " + r1.offset + " → " + m.psync(r1)
            + " (backlog giữ " + (m.offset - BACKLOG) + "‥" + m.offset + ")");
        for (int i = 6; i <= 8; i++) System.out.println(m.write("k" + i, "v" + i) + " · " + state());
        r2.online = true;
        System.out.println("r2 PSYNC " + r2.replid + " " + r2.offset + " → " + m.psync(r2)
            + " (backlog chỉ còn " + (m.offset - BACKLOG) + "‥" + m.offset + ")");
        System.out.println("⇒ " + state() + " · master " + m.data.size() + " key · r1 " + r1.data.size()
            + " key · r2 " + r2.data.size() + " key");
    }
}`,
};
