/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

// Dữ liệu cứng: mã nguồn ví dụ unique-id (TypeScript + Java) và output đã chạy thật.
export const uniqueId = {
  javaFile: "UniqueIdDemo.java",
  tsOutput: [
    "máy-1 t=T+0ms → 53579717017604096  (ms=1780000000000 máy=1 seq=0)",
    "máy-1 t=T+0ms → 53579717017604097  (ms=1780000000000 máy=1 seq=1)",
    "máy-2 t=T+0ms → 53579717017608192  (ms=1780000000000 máy=2 seq=0)",
    "máy-1 t=T+1ms → 53579717021798400  (ms=1780000000001 máy=1 seq=0)",
    "máy-2 t=T+3ms → 53579717030191104  (ms=1780000000003 máy=2 seq=0)",
    "máy-1 t=T-1ms → ✕ đồng hồ chạy lùi 2ms — từ chối sinh ID",
    "5 ID, không trùng: true · sắp theo giá trị = sắp theo thời gian: true",
  ],
  javaOutput: [
    "máy-1 t=T+0ms → 53579717017604096  (ms=1780000000000 máy=1 seq=0)",
    "máy-1 t=T+0ms → 53579717017604097  (ms=1780000000000 máy=1 seq=1)",
    "máy-2 t=T+0ms → 53579717017608192  (ms=1780000000000 máy=2 seq=0)",
    "máy-1 t=T+1ms → 53579717021798400  (ms=1780000000001 máy=1 seq=0)",
    "máy-2 t=T+3ms → 53579717030191104  (ms=1780000000003 máy=2 seq=0)",
    "máy-1 t=T-1ms → ✕ đồng hồ chạy lùi 2ms — từ chối sinh ID",
    "5 ID, không trùng: true · sắp theo giá trị = sắp theo thời gian: true",
  ],
  typescript: `/**
 * Snowflake ID 64 bit: [41 bit thời gian (ms từ EPOCH)] [10 bit máy] [12 bit số thứ tự]
 * → mỗi máy sinh tới 4096 ID/ms, không cần hỏi ai, và ID tăng theo thời gian.
 */
const EPOCH = 1767225600000n; // 2026-01-01T00:00:00Z

class Snowflake {
  private worker: bigint;
  private lastMs = -1n;
  private seq = 0n;
  constructor(worker: number) {
    this.worker = BigInt(worker);
  }

  next(nowMs: bigint): bigint {
    if (nowMs < this.lastMs) throw new Error(\`đồng hồ chạy lùi \${this.lastMs - nowMs}ms — từ chối sinh ID\`);
    if (nowMs === this.lastMs) {
      this.seq = (this.seq + 1n) & 4095n;
      if (this.seq === 0n) throw new Error("hết 4096 ID trong 1ms — chờ ms kế tiếp");
    } else {
      this.seq = 0n;
    }
    this.lastMs = nowMs;
    return ((nowMs - EPOCH) << 22n) | (this.worker << 12n) | this.seq;
  }
}

function parse(id: bigint) {
  return \`ms=\${(id >> 22n) + EPOCH} máy=\${(id >> 12n) & 1023n} seq=\${id & 4095n}\`;
}

const T = 1780000000000n; // một thời điểm năm 2026
const w1 = new Snowflake(1);
const w2 = new Snowflake(2);
const ids: bigint[] = [];
const gen = (name: string, w: Snowflake, ms: bigint) => {
  try {
    const id = w.next(ms);
    ids.push(id);
    console.log(\`\${name} t=T+\${ms - T}ms → \${id}  (\${parse(id)})\`);
  } catch (e) {
    console.log(\`\${name} t=T\${ms - T}ms → ✕ \${(e as Error).message}\`);
  }
};

gen("máy-1", w1, T);
gen("máy-1", w1, T);
gen("máy-2", w2, T);
gen("máy-1", w1, T + 1n);
gen("máy-2", w2, T + 3n);
gen("máy-1", w1, T - 1n);
const sorted = [...ids].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
console.log(\`\${ids.length} ID, không trùng: \${new Set(ids).size === ids.length} · sắp theo giá trị = sắp theo thời gian: \${sorted.every((id, i) => i === 0 || id >> 22n >= sorted[i - 1] >> 22n)}\`);`,
  java: `import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;

public class UniqueIdDemo {
    static final long T = 1780000000000L; // một thời điểm năm 2026
    static final List<Long> ids = new ArrayList<>();

    static String parse(long id) {
        return "ms=" + ((id >> 22) + Snowflake.EPOCH) + " máy=" + ((id >> 12) & 1023) + " seq=" + (id & 4095);
    }

    static void gen(String name, Snowflake w, long ms) {
        try {
            long id = w.next(ms);
            ids.add(id);
            System.out.println(name + " t=T+" + (ms - T) + "ms → " + id + "  (" + parse(id) + ")");
        } catch (IllegalStateException e) {
            System.out.println(name + " t=T" + (ms - T) + "ms → ✕ " + e.getMessage());
        }
    }

    public static void main(String[] args) {
        Snowflake w1 = new Snowflake(1), w2 = new Snowflake(2);
        gen("máy-1", w1, T);
        gen("máy-1", w1, T);
        gen("máy-2", w2, T);
        gen("máy-1", w1, T + 1);
        gen("máy-2", w2, T + 3);
        gen("máy-1", w1, T - 1);
        List<Long> sorted = new ArrayList<>(ids);
        sorted.sort(null);
        boolean byTime = true;
        for (int i = 1; i < sorted.size(); i++) if ((sorted.get(i) >> 22) < (sorted.get(i - 1) >> 22)) byTime = false;
        System.out.println(ids.size() + " ID, không trùng: " + (new HashSet<>(ids).size() == ids.size())
                + " · sắp theo giá trị = sắp theo thời gian: " + byTime);
    }
}

/**
 * Snowflake ID 64 bit: [41 bit thời gian (ms từ EPOCH)] [10 bit máy] [12 bit số thứ tự]
 * → mỗi máy sinh tới 4096 ID/ms, không cần hỏi ai, và ID tăng theo thời gian.
 */
class Snowflake {
    static final long EPOCH = 1767225600000L; // 2026-01-01T00:00:00Z
    private final long worker;
    private long lastMs = -1;
    private long seq = 0;

    Snowflake(long worker) { this.worker = worker; }

    long next(long nowMs) {
        if (nowMs < lastMs) throw new IllegalStateException("đồng hồ chạy lùi " + (lastMs - nowMs) + "ms — từ chối sinh ID");
        if (nowMs == lastMs) {
            seq = (seq + 1) & 4095;
            if (seq == 0) throw new IllegalStateException("hết 4096 ID trong 1ms — chờ ms kế tiếp");
        } else {
            seq = 0;
        }
        lastMs = nowMs;
        return ((nowMs - EPOCH) << 22) | (worker << 12) | seq;
    }
}`,
};
