/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

// Dữ liệu cứng: mã nguồn ví dụ cdn (TypeScript + Java) và output đã chạy thật.
export const cdn = {
  javaFile: "CdnDemo.java",
  tsOutput: [
    "t=  0s Hà Nội   → POP Singapore MISS    v1  190ms",
    "t=  5s Hà Nội   → POP Singapore HIT     v1   10ms",
    "t=  8s Sài Gòn  → POP Singapore HIT     v1   12ms",
    "t= 10s New York → POP Virginia  MISS    v1   28ms",
    "t= 60s DEPLOY /logo.png v2 → purge cache ở mọi POP",
    "t= 61s Hà Nội   → POP Singapore MISS    v2  190ms",
    "t= 62s Sài Gòn  → POP Singapore HIT     v2   12ms",
    "t=400s Hà Nội   → POP Singapore HẾT HẠN v2  190ms",
    "origin nhận 4/7 request",
    "độ trễ TB: có CDN 90ms · gọi thẳng origin 179ms",
  ],
  javaOutput: [
    "t=  0s Hà Nội   → POP Singapore MISS    v1  190ms",
    "t=  5s Hà Nội   → POP Singapore HIT     v1   10ms",
    "t=  8s Sài Gòn  → POP Singapore HIT     v1   12ms",
    "t= 10s New York → POP Virginia  MISS    v1   28ms",
    "t= 60s DEPLOY /logo.png v2 → purge cache ở mọi POP",
    "t= 61s Hà Nội   → POP Singapore MISS    v2  190ms",
    "t= 62s Sài Gòn  → POP Singapore HIT     v2   12ms",
    "t=400s Hà Nội   → POP Singapore HẾT HẠN v2  190ms",
    "origin nhận 4/7 request",
    "độ trễ TB: có CDN 90ms · gọi thẳng origin 179ms",
  ],
  typescript: `interface Pop { name: string; toOrigin: number; cache: Map<string, { version: string; expires: number }> }
interface User { city: string; pop: Pop; toPop: number; toOrigin: number }

const TTL = 300;
const origin = new Map([["/logo.png", "v1"]]);
const singapore: Pop = { name: "POP Singapore", toOrigin: 180, cache: new Map() };
const virginia: Pop = { name: "POP Virginia", toOrigin: 20, cache: new Map() };
const users: Record<string, User> = {
  hn: { city: "Hà Nội", pop: singapore, toPop: 10, toOrigin: 200 },
  sg: { city: "Sài Gòn", pop: singapore, toPop: 12, toOrigin: 210 },
  ny: { city: "New York", pop: virginia, toPop: 8, toOrigin: 30 },
};
let originHits = 0;
let withCdn = 0;
let direct = 0;
let count = 0;

function get(t: number, u: User, path: string) {
  const entry = u.pop.cache.get(path);
  let ms = u.toPop;
  let status = "HIT ";
  let version: string;
  if (entry && entry.expires > t) {
    version = entry.version;
  } else {
    // MISS: POP lấy từ origin rồi giữ lại TTL giây
    status = entry ? "HẾT HẠN" : "MISS";
    version = origin.get(path)!;
    u.pop.cache.set(path, { version, expires: t + TTL });
    ms += u.pop.toOrigin;
    originHits++;
  }
  count++;
  withCdn += ms;
  direct += u.toOrigin;
  console.log(\`t=\${String(t).padStart(3)}s \${u.city.padEnd(8)} → \${u.pop.name.padEnd(13)} \${status.padEnd(7)} \${version} \${String(ms).padStart(4)}ms\`);
}

function deploy(t: number, path: string, version: string) {
  origin.set(path, version);
  for (const pop of [singapore, virginia]) pop.cache.delete(path); // purge mọi POP
  console.log(\`t=\${String(t).padStart(3)}s DEPLOY \${path} \${version} → purge cache ở mọi POP\`);
}

get(0, users.hn, "/logo.png");
get(5, users.hn, "/logo.png");
get(8, users.sg, "/logo.png");
get(10, users.ny, "/logo.png");
deploy(60, "/logo.png", "v2");
get(61, users.hn, "/logo.png");
get(62, users.sg, "/logo.png");
get(400, users.hn, "/logo.png");
console.log(\`origin nhận \${originHits}/\${count} request\`);
console.log(\`độ trễ TB: có CDN \${Math.round(withCdn / count)}ms · gọi thẳng origin \${Math.round(direct / count)}ms\`);`,
  java: `import java.util.HashMap;
import java.util.List;
import java.util.Map;

public class CdnDemo {
    static final int TTL = 300;
    static final Map<String, String> origin = new HashMap<>(Map.of("/logo.png", "v1"));
    static final Pop singapore = new Pop("POP Singapore", 180);
    static final Pop virginia = new Pop("POP Virginia", 20);
    static int originHits = 0, withCdn = 0, direct = 0, count = 0;

    static void get(int t, User u, String path) {
        Cached entry = u.pop().cache.get(path);
        int ms = u.toPop();
        String status = "HIT ";
        String version;
        if (entry != null && entry.expires() > t) {
            version = entry.version();
        } else {
            // MISS: POP lấy từ origin rồi giữ lại TTL giây
            status = entry != null ? "HẾT HẠN" : "MISS";
            version = origin.get(path);
            u.pop().cache.put(path, new Cached(version, t + TTL));
            ms += u.pop().toOrigin;
            originHits++;
        }
        count++;
        withCdn += ms;
        direct += u.toOrigin();
        System.out.printf("t=%3ds %-8s → %-13s %-7s %s %4dms%n", t, u.city(), u.pop().name, status, version, ms);
    }

    static void deploy(int t, String path, String version) {
        origin.put(path, version);
        for (Pop pop : List.of(singapore, virginia)) pop.cache.remove(path); // purge mọi POP
        System.out.printf("t=%3ds DEPLOY %s %s → purge cache ở mọi POP%n", t, path, version);
    }

    public static void main(String[] args) {
        User hn = new User("Hà Nội", singapore, 10, 200);
        User sg = new User("Sài Gòn", singapore, 12, 210);
        User ny = new User("New York", virginia, 8, 30);
        get(0, hn, "/logo.png");
        get(5, hn, "/logo.png");
        get(8, sg, "/logo.png");
        get(10, ny, "/logo.png");
        deploy(60, "/logo.png", "v2");
        get(61, hn, "/logo.png");
        get(62, sg, "/logo.png");
        get(400, hn, "/logo.png");
        System.out.println("origin nhận " + originHits + "/" + count + " request");
        System.out.println("độ trễ TB: có CDN " + Math.round((double) withCdn / count) + "ms · gọi thẳng origin "
                + Math.round((double) direct / count) + "ms");
    }
}

record Cached(String version, int expires) {}

record User(String city, Pop pop, int toPop, int toOrigin) {}

class Pop {
    final String name;
    final int toOrigin;
    final Map<String, Cached> cache = new HashMap<>();
    Pop(String name, int toOrigin) { this.name = name; this.toOrigin = toOrigin; }
}`,
};
