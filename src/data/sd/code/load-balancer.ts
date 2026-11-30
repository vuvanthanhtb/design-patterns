/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

// Dữ liệu cứng: mã nguồn ví dụ load-balancer (TypeScript + Java) và output đã chạy thật.
export const loadBalancer = {
  javaFile: "LoadBalancerDemo.java",
  tsOutput: [
    "== Round-robin ==",
    "req#1 → app-1",
    "req#2 → app-2",
    "req#3 → app-3",
    "  [health check] app-2 DOWN",
    "req#4 → app-1",
    "req#5 → app-3",
    "req#6 → app-1",
    "  [health check] app-2 UP",
    "req#7 → app-2",
    "phân phối: app-1:3 app-2:2 app-3:2",
    "== Least connections ==",
    "t=0s req#1 (5s) → app-1   đang xử lý 1/0/0",
    "t=0s req#2 (1s) → app-2   đang xử lý 1/1/0",
    "t=0s req#3 (1s) → app-3   đang xử lý 1/1/1",
    "t=1s req#4 (1s) → app-2   đang xử lý 1/1/0",
    "t=2s req#5 (1s) → app-2   đang xử lý 1/1/0",
    "t=3s req#6 (1s) → app-2   đang xử lý 1/1/0",
    "phân phối: app-1:1 app-2:4 app-3:1",
  ],
  javaOutput: [
    "== Round-robin ==",
    "req#1 → app-1",
    "req#2 → app-2",
    "req#3 → app-3",
    "  [health check] app-2 DOWN",
    "req#4 → app-1",
    "req#5 → app-3",
    "req#6 → app-1",
    "  [health check] app-2 UP",
    "req#7 → app-2",
    "phân phối: app-1:3 app-2:2 app-3:2",
    "== Least connections ==",
    "t=0s req#1 (5s) → app-1   đang xử lý 1/0/0",
    "t=0s req#2 (1s) → app-2   đang xử lý 1/1/0",
    "t=0s req#3 (1s) → app-3   đang xử lý 1/1/1",
    "t=1s req#4 (1s) → app-2   đang xử lý 1/1/0",
    "t=2s req#5 (1s) → app-2   đang xử lý 1/1/0",
    "t=3s req#6 (1s) → app-2   đang xử lý 1/1/0",
    "phân phối: app-1:1 app-2:4 app-3:1",
  ],
  typescript: `interface Server {
  name: string;
  healthy: boolean;
  active: number; // số request đang xử lý
  served: number;
}

class LoadBalancer {
  private servers: Server[];
  private cursor = 0;
  constructor(names: string[]) {
    this.servers = names.map((name) => ({ name, healthy: true, active: 0, served: 0 }));
  }

  setHealth(name: string, healthy: boolean) {
    this.servers.find((s) => s.name === name)!.healthy = healthy;
    console.log(\`  [health check] \${name} \${healthy ? "UP" : "DOWN"}\`);
  }

  /** Round-robin: lần lượt từng máy, bỏ qua máy không khoẻ. */
  roundRobin(): Server {
    const n = this.servers.length;
    for (let i = 0; i < n; i++) {
      const k = (this.cursor + i) % n;
      if (this.servers[k].healthy) {
        this.cursor = (k + 1) % n;
        return this.servers[k];
      }
    }
    throw new Error("503 Service Unavailable");
  }

  /** Least connections: máy khoẻ đang xử lý ít request nhất. */
  leastConnections(): Server {
    let best: Server | null = null;
    for (const s of this.servers)
      if (s.healthy && (best === null || s.active < best.active)) best = s;
    if (best === null) throw new Error("503 Service Unavailable");
    return best;
  }

  load() {
    return this.servers.map((s) => s.active).join("/");
  }
  stats() {
    return this.servers.map((s) => \`\${s.name}:\${s.served}\`).join(" ");
  }
}

console.log("== Round-robin ==");
const rr = new LoadBalancer(["app-1", "app-2", "app-3"]);
for (let i = 1; i <= 7; i++) {
  if (i === 4) rr.setHealth("app-2", false);
  if (i === 7) rr.setHealth("app-2", true);
  const s = rr.roundRobin();
  s.served++;
  console.log(\`req#\${i} → \${s.name}\`);
}
console.log(\`phân phối: \${rr.stats()}\`);

console.log("== Least connections ==");
const lc = new LoadBalancer(["app-1", "app-2", "app-3"]);
const running: { end: number; server: Server }[] = [];
// [thời điểm bắt đầu, thời gian xử lý] — request #1 rất chậm
const plan: [number, number][] = [[0, 5], [0, 1], [0, 1], [1, 1], [2, 1], [3, 1]];
plan.forEach(([t, dur], i) => {
  for (let k = running.length - 1; k >= 0; k--)
    if (running[k].end <= t) {
      running[k].server.active--;
      running.splice(k, 1);
    }
  const s = lc.leastConnections();
  s.active++;
  s.served++;
  running.push({ end: t + dur, server: s });
  console.log(\`t=\${t}s req#\${i + 1} (\${dur}s) → \${s.name}   đang xử lý \${lc.load()}\`);
});
console.log(\`phân phối: \${lc.stats()}\`);`,
  java: `import java.util.ArrayList;
import java.util.List;
import java.util.stream.Collectors;

public class LoadBalancerDemo {
    public static void main(String[] args) {
        System.out.println("== Round-robin ==");
        LoadBalancer rr = new LoadBalancer("app-1", "app-2", "app-3");
        for (int i = 1; i <= 7; i++) {
            if (i == 4) rr.setHealth("app-2", false);
            if (i == 7) rr.setHealth("app-2", true);
            Server s = rr.roundRobin();
            s.served++;
            System.out.println("req#" + i + " → " + s.name);
        }
        System.out.println("phân phối: " + rr.stats());

        System.out.println("== Least connections ==");
        LoadBalancer lc = new LoadBalancer("app-1", "app-2", "app-3");
        List<Job> running = new ArrayList<>();
        // {thời điểm bắt đầu, thời gian xử lý} — request #1 rất chậm
        int[][] plan = {{0, 5}, {0, 1}, {0, 1}, {1, 1}, {2, 1}, {3, 1}};
        for (int i = 0; i < plan.length; i++) {
            int t = plan[i][0], dur = plan[i][1];
            running.removeIf(j -> {
                if (j.end() > t) return false;
                j.server().active--;
                return true;
            });
            Server s = lc.leastConnections();
            s.active++;
            s.served++;
            running.add(new Job(t + dur, s));
            System.out.println("t=" + t + "s req#" + (i + 1) + " (" + dur + "s) → " + s.name + "   đang xử lý " + lc.load());
        }
        System.out.println("phân phối: " + lc.stats());
    }
}

class Server {
    final String name;
    boolean healthy = true;
    int active = 0; // số request đang xử lý
    int served = 0;
    Server(String name) { this.name = name; }
}

record Job(int end, Server server) {}

class LoadBalancer {
    private final List<Server> servers = new ArrayList<>();
    private int cursor = 0;

    LoadBalancer(String... names) {
        for (String n : names) servers.add(new Server(n));
    }

    void setHealth(String name, boolean healthy) {
        servers.stream().filter(s -> s.name.equals(name)).findFirst().orElseThrow().healthy = healthy;
        System.out.println("  [health check] " + name + " " + (healthy ? "UP" : "DOWN"));
    }

    /** Round-robin: lần lượt từng máy, bỏ qua máy không khoẻ. */
    Server roundRobin() {
        int n = servers.size();
        for (int i = 0; i < n; i++) {
            int k = (cursor + i) % n;
            if (servers.get(k).healthy) {
                cursor = (k + 1) % n;
                return servers.get(k);
            }
        }
        throw new IllegalStateException("503 Service Unavailable");
    }

    /** Least connections: máy khoẻ đang xử lý ít request nhất. */
    Server leastConnections() {
        Server best = null;
        for (Server s : servers)
            if (s.healthy && (best == null || s.active < best.active)) best = s;
        if (best == null) throw new IllegalStateException("503 Service Unavailable");
        return best;
    }

    String load() {
        return servers.stream().map(s -> String.valueOf(s.active)).collect(Collectors.joining("/"));
    }

    String stats() {
        return servers.stream().map(s -> s.name + ":" + s.served).collect(Collectors.joining(" "));
    }
}`,
};
