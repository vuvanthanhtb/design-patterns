/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

// Dữ liệu cứng: mã nguồn ví dụ replication (TypeScript + Java) và output đã chạy thật.
export const replication = {
  javaFile: "ReplicationDemo.java",
  tsOutput: [
    "t= 0s An   WRITE city=Hà Nội → primary (seq 1)",
    "t= 1s Bình READ  city ← replica-1 = ∅ (chưa nhận được)",
    "t= 3s Bình READ  city ← replica-1 = Hà Nội",
    "t= 3s Chi  READ  city ← replica-2 = ∅ (chưa nhận được)",
    "t= 6s Chi  READ  city ← replica-2 = Hà Nội",
    "t=10s An   WRITE city=Đà Nẵng → primary (seq 2)",
    "t=11s An   READ  city ← primary   = Đà Nẵng  [read-your-writes]",
    "t=11s Bình READ  city ← replica-1 = Hà Nội",
    "t=13s ✕ primary sập → bầu replica có log mới nhất",
    "       replica-1: đã áp dụng tới seq 2",
    "       replica-2: đã áp dụng tới seq 1",
    "       replica-1 → PRIMARY mới",
    "t=14s An   WRITE city=Huế → replica-1 (seq 3)",
    "t=20s Bình READ  city ← replica-2 = Huế",
  ],
  javaOutput: [
    "t= 0s An   WRITE city=Hà Nội → primary (seq 1)",
    "t= 1s Bình READ  city ← replica-1 = ∅ (chưa nhận được)",
    "t= 3s Bình READ  city ← replica-1 = Hà Nội",
    "t= 3s Chi  READ  city ← replica-2 = ∅ (chưa nhận được)",
    "t= 6s Chi  READ  city ← replica-2 = Hà Nội",
    "t=10s An   WRITE city=Đà Nẵng → primary (seq 2)",
    "t=11s An   READ  city ← primary   = Đà Nẵng  [read-your-writes]",
    "t=11s Bình READ  city ← replica-1 = Hà Nội",
    "t=13s ✕ primary sập → bầu replica có log mới nhất",
    "       replica-1: đã áp dụng tới seq 2",
    "       replica-2: đã áp dụng tới seq 1",
    "       replica-1 → PRIMARY mới",
    "t=14s An   WRITE city=Huế → replica-1 (seq 3)",
    "t=20s Bình READ  city ← replica-2 = Huế",
  ],
  typescript: `interface Entry { seq: number; key: string; value: string; at: number }

/** Một bản sao: áp dụng log của leader sau \`lag\` giây (sao chép bất đồng bộ). */
class Replica {
  name: string;
  lag: number;
  data = new Map<string, string>();
  applied = 0;
  constructor(name: string, lag: number) {
    this.name = name;
    this.lag = lag;
  }
  catchUp(log: Entry[], now: number) {
    for (const e of log)
      if (e.seq > this.applied && e.at + this.lag <= now) {
        this.data.set(e.key, e.value);
        this.applied = e.seq;
      }
  }
}

const log: Entry[] = [];
let leader = new Replica("primary", 0);
let followers = [new Replica("replica-1", 2), new Replica("replica-2", 5)];
const lastWrite = new Map<string, number>();
const t = (now: number) => \`t=\${String(now).padStart(2)}s\`;

function write(now: number, user: string, key: string, value: string) {
  log.push({ seq: log.length + 1, key, value, at: now });
  leader.catchUp(log, now);
  lastWrite.set(user, now);
  console.log(\`\${t(now)} \${user.padEnd(4)} WRITE \${key}=\${value} → \${leader.name} (seq \${log.length})\`);
}

// Read-your-writes: ai vừa ghi trong 5s thì đọc từ leader, còn lại đọc replica
function read(now: number, user: string, key: string, replica: Replica) {
  const fresh = now - (lastWrite.get(user) ?? -99) < 5;
  const node = fresh ? leader : replica;
  node.catchUp(log, now);
  const v = node.data.get(key) ?? "∅ (chưa nhận được)";
  console.log(\`\${t(now)} \${user.padEnd(4)} READ  \${key} ← \${node.name.padEnd(9)} = \${v}\${fresh ? "  [read-your-writes]" : ""}\`);
}

function failover(now: number) {
  console.log(\`\${t(now)} ✕ \${leader.name} sập → bầu replica có log mới nhất\`);
  for (const f of followers) f.catchUp(log, now);
  const best = followers.reduce((a, b) => (b.applied > a.applied ? b : a));
  for (const f of followers) console.log(\`       \${f.name}: đã áp dụng tới seq \${f.applied}\`);
  followers = followers.filter((f) => f !== best);
  best.lag = 0;
  leader = best;
  console.log(\`       \${best.name} → PRIMARY mới\`);
}

write(0, "An", "city", "Hà Nội");
read(1, "Bình", "city", followers[0]);
read(3, "Bình", "city", followers[0]);
read(3, "Chi", "city", followers[1]);
read(6, "Chi", "city", followers[1]);
write(10, "An", "city", "Đà Nẵng");
read(11, "An", "city", followers[1]);
read(11, "Bình", "city", followers[0]);
failover(13);
write(14, "An", "city", "Huế");
read(20, "Bình", "city", followers[0]);`,
  java: `import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

public class ReplicationDemo {
    static final List<Entry> log = new ArrayList<>();
    static Replica leader = new Replica("primary", 0);
    static List<Replica> followers = new ArrayList<>(List.of(new Replica("replica-1", 2), new Replica("replica-2", 5)));
    static final Map<String, Integer> lastWrite = new HashMap<>();

    static String t(int now) { return String.format("t=%2ds", now); }

    static void write(int now, String user, String key, String value) {
        log.add(new Entry(log.size() + 1, key, value, now));
        leader.catchUp(log, now);
        lastWrite.put(user, now);
        System.out.printf("%s %-4s WRITE %s=%s → %s (seq %d)%n", t(now), user, key, value, leader.name, log.size());
    }

    // Read-your-writes: ai vừa ghi trong 5s thì đọc từ leader, còn lại đọc replica
    static void read(int now, String user, String key, Replica replica) {
        boolean fresh = now - lastWrite.getOrDefault(user, -99) < 5;
        Replica node = fresh ? leader : replica;
        node.catchUp(log, now);
        String v = node.data.getOrDefault(key, "∅ (chưa nhận được)");
        System.out.printf("%s %-4s READ  %s ← %-9s = %s%s%n", t(now), user, key, node.name, v, fresh ? "  [read-your-writes]" : "");
    }

    static void failover(int now) {
        System.out.println(t(now) + " ✕ " + leader.name + " sập → bầu replica có log mới nhất");
        for (Replica f : followers) f.catchUp(log, now);
        Replica best = followers.get(0);
        for (Replica f : followers) if (f.applied > best.applied) best = f;
        for (Replica f : followers) System.out.println("       " + f.name + ": đã áp dụng tới seq " + f.applied);
        followers.remove(best);
        best.lag = 0;
        leader = best;
        System.out.println("       " + best.name + " → PRIMARY mới");
    }

    public static void main(String[] args) {
        write(0, "An", "city", "Hà Nội");
        read(1, "Bình", "city", followers.get(0));
        read(3, "Bình", "city", followers.get(0));
        read(3, "Chi", "city", followers.get(1));
        read(6, "Chi", "city", followers.get(1));
        write(10, "An", "city", "Đà Nẵng");
        read(11, "An", "city", followers.get(1));
        read(11, "Bình", "city", followers.get(0));
        failover(13);
        write(14, "An", "city", "Huế");
        read(20, "Bình", "city", followers.get(0));
    }
}

record Entry(int seq, String key, String value, int at) {}

/** Một bản sao: áp dụng log của leader sau lag giây (sao chép bất đồng bộ). */
class Replica {
    final String name;
    int lag;
    final Map<String, String> data = new HashMap<>();
    int applied = 0;

    Replica(String name, int lag) { this.name = name; this.lag = lag; }

    void catchUp(List<Entry> log, int now) {
        for (Entry e : log)
            if (e.seq() > applied && e.at() + lag <= now) {
                data.put(e.key(), e.value());
                applied = e.seq();
            }
    }
}`,
};
