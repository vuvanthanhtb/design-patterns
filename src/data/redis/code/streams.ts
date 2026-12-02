/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

// Dữ liệu cứng: mã nguồn ví dụ streams (TypeScript + Java) và output đã chạy thật.
export const streams = {
  javaFile: "StreamsDemo.java",
  tsOutput: [
    "① Pub/Sub",
    "  PUBLISH orders o1 → (integer) 1",
    "  PUBLISH orders o2 → (integer) 2",
    "  email     nhận [o1, o2]",
    "  analytics nhận [o2]",
    "② Stream + consumer group",
    "  XADD orders * … → 1-0, 2-0, 3-0, 4-0",
    "  t=0     c1 XREADGROUP COUNT 2 → [1-0, 2-0]",
    "  t=0     c2 XREADGROUP COUNT 2 → [3-0, 4-0]",
    "  t=200   c1 XACK 1-0 2-0 → 2",
    "  t=300   c2 sập trước khi XACK",
    "  t=60000 XPENDING → 3-0@c2, 4-0@c2",
    "  t=60000 c1 XAUTOCLAIM min-idle 30000 → [3-0(lần 2), 4-0(lần 2)]",
    "  t=60100 c1 XACK 3-0 4-0 → 2 · XPENDING → trống",
    "  nhóm mới analytics đọc từ 0 → [1-0, 2-0, 3-0, 4-0] (đọc lại được lịch sử)",
  ],
  javaOutput: [
    "① Pub/Sub",
    "  PUBLISH orders o1 → (integer) 1",
    "  PUBLISH orders o2 → (integer) 2",
    "  email     nhận [o1, o2]",
    "  analytics nhận [o2]",
    "② Stream + consumer group",
    "  XADD orders * … → 1-0, 2-0, 3-0, 4-0",
    "  t=0     c1 XREADGROUP COUNT 2 → [1-0, 2-0]",
    "  t=0     c2 XREADGROUP COUNT 2 → [3-0, 4-0]",
    "  t=200   c1 XACK 1-0 2-0 → 2",
    "  t=300   c2 sập trước khi XACK",
    "  t=60000 XPENDING → 3-0@c2, 4-0@c2",
    "  t=60000 c1 XAUTOCLAIM min-idle 30000 → [3-0(lần 2), 4-0(lần 2)]",
    "  t=60100 c1 XACK 3-0 4-0 → 2 · XPENDING → trống",
    "  nhóm mới analytics đọc từ 0 → [1-0, 2-0, 3-0, 4-0] (đọc lại được lịch sử)",
  ],
  typescript: `// ① Pub/Sub: gửi tới ai đang nghe lúc đó, không lưu lại
const subscribers = new Map<string, { online: boolean; got: string[] }>([
  ["email", { online: true, got: [] }],
  ["analytics", { online: false, got: [] }], // đang khởi động lại
]);
function publish(msg: string) {
  let n = 0;
  for (const s of subscribers.values()) {
    if (s.online) {
      s.got.push(msg);
      n++;
    }
  }
  console.log(\`  PUBLISH orders \${msg} → (integer) \${n}\`);
}
console.log("① Pub/Sub");
publish("o1");
subscribers.get("analytics")!.online = true;
publish("o2");
for (const [name, s] of subscribers) console.log(\`  \${name.padEnd(9)} nhận [\${s.got.join(", ")}]\`);

// ② Stream: log bền vững + consumer group có danh sách chờ xác nhận (PEL)
type Pending = { consumer: string; deliveredAt: number; count: number };
class Stream {
  entries: { id: string; data: string }[] = [];
  groups = new Map<string, { lastId: number; pel: Map<string, Pending> }>();
  xadd(data: string) {
    const id = \`\${this.entries.length + 1}-0\`;
    this.entries.push({ id, data });
    return id;
  }
  /** XGROUP CREATE orders <group> <0 | $> */
  createGroup(name: string, fromStart: boolean) {
    this.groups.set(name, { lastId: fromStart ? 0 : this.entries.length, pel: new Map() });
  }
  /** XREADGROUP GROUP g c COUNT n STREAMS orders > */
  read(group: string, consumer: string, count: number, now: number) {
    const g = this.groups.get(group)!;
    const out = this.entries.slice(g.lastId, g.lastId + count);
    g.lastId += out.length;
    for (const e of out) g.pel.set(e.id, { consumer, deliveredAt: now, count: 1 });
    return out.map((e) => e.id);
  }
  ack(group: string, ids: string[]) {
    let n = 0;
    for (const id of ids) if (this.groups.get(group)!.pel.delete(id)) n++;
    return n;
  }
  /** XAUTOCLAIM: chuyển tin chờ quá lâu sang consumer khác. */
  autoclaim(group: string, consumer: string, minIdle: number, now: number) {
    const claimed: string[] = [];
    for (const [id, p] of this.groups.get(group)!.pel) {
      if (now - p.deliveredAt >= minIdle) {
        p.consumer = consumer;
        p.deliveredAt = now;
        p.count++;
        claimed.push(\`\${id}(lần \${p.count})\`);
      }
    }
    return claimed;
  }
  pending(group: string) {
    const pel = this.groups.get(group)!.pel;
    return pel.size === 0 ? "trống" : [...pel].map(([id, p]) => \`\${id}@\${p.consumer}\`).join(", ");
  }
}

console.log("② Stream + consumer group");
const s = new Stream();
s.createGroup("billing", false);
const ids = ["o1", "o2", "o3", "o4"].map((o) => s.xadd(o));
console.log(\`  XADD orders * … → \${ids.join(", ")}\`);
const c1 = s.read("billing", "c1", 2, 0);
const c2 = s.read("billing", "c2", 2, 0);
console.log(\`  t=0     c1 XREADGROUP COUNT 2 → [\${c1.join(", ")}]\`);
console.log(\`  t=0     c2 XREADGROUP COUNT 2 → [\${c2.join(", ")}]\`);
console.log(\`  t=200   c1 XACK \${c1.join(" ")} → \${s.ack("billing", c1)}\`);
console.log("  t=300   c2 sập trước khi XACK");
console.log(\`  t=60000 XPENDING → \${s.pending("billing")}\`);
const claimed = s.autoclaim("billing", "c1", 30000, 60000);
console.log(\`  t=60000 c1 XAUTOCLAIM min-idle 30000 → [\${claimed.join(", ")}]\`);
console.log(\`  t=60100 c1 XACK \${c2.join(" ")} → \${s.ack("billing", c2)} · XPENDING → \${s.pending("billing")}\`);

s.createGroup("analytics", true);
const replay = s.read("analytics", "a1", 10, 60200);
console.log(\`  nhóm mới analytics đọc từ 0 → [\${replay.join(", ")}] (đọc lại được lịch sử)\`);`,
  java: `import java.util.*;

public class StreamsDemo {
    // ① Pub/Sub: gửi tới ai đang nghe lúc đó, không lưu lại
    static class Subscriber {
        boolean online;
        final List<String> got = new ArrayList<>();

        Subscriber(boolean online) {
            this.online = online;
        }
    }

    static final Map<String, Subscriber> subscribers = new LinkedHashMap<>();

    static void publish(String msg) {
        int n = 0;
        for (Subscriber s : subscribers.values()) {
            if (s.online) {
                s.got.add(msg);
                n++;
            }
        }
        System.out.println("  PUBLISH orders " + msg + " → (integer) " + n);
    }

    // ② Stream: log bền vững + consumer group có danh sách chờ xác nhận (PEL)
    static class Pending {
        String consumer;
        long deliveredAt;
        int count = 1;

        Pending(String consumer, long deliveredAt) {
            this.consumer = consumer;
            this.deliveredAt = deliveredAt;
        }
    }

    static class Group {
        int lastId;
        final Map<String, Pending> pel = new LinkedHashMap<>();

        Group(int lastId) {
            this.lastId = lastId;
        }
    }

    record StreamEntry(String id, String data) {}

    static class Stream {
        final List<StreamEntry> entries = new ArrayList<>();
        final Map<String, Group> groups = new HashMap<>();

        String xadd(String data) {
            String id = (entries.size() + 1) + "-0";
            entries.add(new StreamEntry(id, data));
            return id;
        }
        /** XGROUP CREATE orders <group> <0 | $> */
        void createGroup(String name, boolean fromStart) {
            groups.put(name, new Group(fromStart ? 0 : entries.size()));
        }
        /** XREADGROUP GROUP g c COUNT n STREAMS orders > */
        List<String> read(String group, String consumer, int count, long now) {
            Group g = groups.get(group);
            List<StreamEntry> out = entries.subList(g.lastId, Math.min(entries.size(), g.lastId + count));
            g.lastId += out.size();
            for (StreamEntry e : out) g.pel.put(e.id(), new Pending(consumer, now));
            return out.stream().map(StreamEntry::id).toList();
        }
        int ack(String group, List<String> ids) {
            int n = 0;
            for (String id : ids) if (groups.get(group).pel.remove(id) != null) n++;
            return n;
        }
        /** XAUTOCLAIM: chuyển tin chờ quá lâu sang consumer khác. */
        List<String> autoclaim(String group, String consumer, long minIdle, long now) {
            List<String> claimed = new ArrayList<>();
            for (var e : groups.get(group).pel.entrySet()) {
                Pending p = e.getValue();
                if (now - p.deliveredAt >= minIdle) {
                    p.consumer = consumer;
                    p.deliveredAt = now;
                    p.count++;
                    claimed.add(e.getKey() + "(lần " + p.count + ")");
                }
            }
            return claimed;
        }
        String pending(String group) {
            Map<String, Pending> pel = groups.get(group).pel;
            if (pel.isEmpty()) return "trống";
            List<String> parts = new ArrayList<>();
            for (var e : pel.entrySet()) parts.add(e.getKey() + "@" + e.getValue().consumer);
            return String.join(", ", parts);
        }
    }

    public static void main(String[] args) {
        subscribers.put("email", new Subscriber(true));
        subscribers.put("analytics", new Subscriber(false)); // đang khởi động lại
        System.out.println("① Pub/Sub");
        publish("o1");
        subscribers.get("analytics").online = true;
        publish("o2");
        for (var e : subscribers.entrySet()) {
            System.out.println("  " + String.format("%-9s", e.getKey()) + " nhận [" + String.join(", ", e.getValue().got) + "]");
        }

        System.out.println("② Stream + consumer group");
        Stream s = new Stream();
        s.createGroup("billing", false);
        List<String> ids = List.of("o1", "o2", "o3", "o4").stream().map(s::xadd).toList();
        System.out.println("  XADD orders * … → " + String.join(", ", ids));
        List<String> c1 = s.read("billing", "c1", 2, 0);
        List<String> c2 = s.read("billing", "c2", 2, 0);
        System.out.println("  t=0     c1 XREADGROUP COUNT 2 → [" + String.join(", ", c1) + "]");
        System.out.println("  t=0     c2 XREADGROUP COUNT 2 → [" + String.join(", ", c2) + "]");
        System.out.println("  t=200   c1 XACK " + String.join(" ", c1) + " → " + s.ack("billing", c1));
        System.out.println("  t=300   c2 sập trước khi XACK");
        System.out.println("  t=60000 XPENDING → " + s.pending("billing"));
        List<String> claimed = s.autoclaim("billing", "c1", 30000, 60000);
        System.out.println("  t=60000 c1 XAUTOCLAIM min-idle 30000 → [" + String.join(", ", claimed) + "]");
        System.out.println("  t=60100 c1 XACK " + String.join(" ", c2) + " → " + s.ack("billing", c2) + " · XPENDING → " + s.pending("billing"));

        s.createGroup("analytics", true);
        List<String> replay = s.read("analytics", "a1", 10, 60200);
        System.out.println("  nhóm mới analytics đọc từ 0 → [" + String.join(", ", replay) + "] (đọc lại được lịch sử)");
    }
}`,
};
