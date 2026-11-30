/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

// Dữ liệu cứng: mã nguồn ví dụ rate-limiter (TypeScript + Java) và output đã chạy thật.
export const rateLimiter = {
  javaFile: "RateLimiterDemo.java",
  tsOutput: [
    "t=   0ms An   → 200 OK  (còn 2 token)",
    "t= 100ms An   → 200 OK  (còn 1 token)",
    "t= 200ms An   → 200 OK  (còn 0 token)",
    "t= 300ms An   → 429 Too Many Requests (thử lại sau 700ms)",
    "t= 300ms Bình → 200 OK  (còn 2 token)",
    "t= 400ms An   → 429 Too Many Requests (thử lại sau 600ms)",
    "t=1500ms An   → 200 OK  (còn 0 token)",
    "t=1600ms An   → 429 Too Many Requests (thử lại sau 400ms)",
    "t=3600ms An   → 200 OK  (còn 1 token)",
    "chấp nhận 6 · từ chối 3",
  ],
  javaOutput: [
    "t=   0ms An   → 200 OK  (còn 2 token)",
    "t= 100ms An   → 200 OK  (còn 1 token)",
    "t= 200ms An   → 200 OK  (còn 0 token)",
    "t= 300ms An   → 429 Too Many Requests (thử lại sau 700ms)",
    "t= 300ms Bình → 200 OK  (còn 2 token)",
    "t= 400ms An   → 429 Too Many Requests (thử lại sau 600ms)",
    "t=1500ms An   → 200 OK  (còn 0 token)",
    "t=1600ms An   → 429 Too Many Requests (thử lại sau 400ms)",
    "t=3600ms An   → 200 OK  (còn 1 token)",
    "chấp nhận 6 · từ chối 3",
  ],
  typescript: `/** Token bucket: tối đa \`capacity\` token, cứ \`refillMs\` mili-giây được thêm 1 token. */
class TokenBucket {
  private tokens: number;
  private last: number;
  private capacity: number;
  private refillMs: number;
  constructor(capacity: number, refillMs: number, now: number) {
    this.capacity = capacity;
    this.refillMs = refillMs;
    this.tokens = capacity;
    this.last = now;
  }

  private refill(now: number) {
    const add = Math.floor((now - this.last) / this.refillMs);
    if (add > 0) {
      this.tokens = Math.min(this.capacity, this.tokens + add);
      this.last += add * this.refillMs;
    }
  }

  tryTake(now: number): { ok: boolean; left: number; retryAfter: number } {
    this.refill(now);
    if (this.tokens > 0) {
      this.tokens--;
      return { ok: true, left: this.tokens, retryAfter: 0 };
    }
    return { ok: false, left: 0, retryAfter: this.refillMs - (now - this.last) };
  }
}

/** Mỗi client một bucket riêng (thực tế thường lưu trong Redis). */
class RateLimiter {
  private buckets = new Map<string, TokenBucket>();
  accepted = 0;
  rejected = 0;
  hit(client: string, now: number) {
    if (!this.buckets.has(client)) this.buckets.set(client, new TokenBucket(3, 1000, now));
    const r = this.buckets.get(client)!.tryTake(now);
    const head = \`t=\${String(now).padStart(4)}ms \${client.padEnd(4)} →\`;
    if (r.ok) {
      this.accepted++;
      console.log(\`\${head} 200 OK  (còn \${r.left} token)\`);
    } else {
      this.rejected++;
      console.log(\`\${head} 429 Too Many Requests (thử lại sau \${r.retryAfter}ms)\`);
    }
  }
}

const limiter = new RateLimiter();
for (const [t, who] of [
  [0, "An"], [100, "An"], [200, "An"], [300, "An"], [300, "Bình"],
  [400, "An"], [1500, "An"], [1600, "An"], [3600, "An"],
] as [number, string][])
  limiter.hit(who, t);
console.log(\`chấp nhận \${limiter.accepted} · từ chối \${limiter.rejected}\`);`,
  java: `import java.util.HashMap;
import java.util.Map;

public class RateLimiterDemo {
    public static void main(String[] args) {
        RateLimiter limiter = new RateLimiter();
        int[] times = {0, 100, 200, 300, 300, 400, 1500, 1600, 3600};
        String[] who = {"An", "An", "An", "An", "Bình", "An", "An", "An", "An"};
        for (int i = 0; i < times.length; i++) limiter.hit(who[i], times[i]);
        System.out.println("chấp nhận " + limiter.accepted + " · từ chối " + limiter.rejected);
    }
}

/** Token bucket: tối đa capacity token, cứ refillMs mili-giây được thêm 1 token. */
class TokenBucket {
    record Result(boolean ok, int left, long retryAfter) {}

    private final int capacity;
    private final long refillMs;
    private int tokens;
    private long last;

    TokenBucket(int capacity, long refillMs, long now) {
        this.capacity = capacity;
        this.refillMs = refillMs;
        this.tokens = capacity;
        this.last = now;
    }

    private void refill(long now) {
        long add = (now - last) / refillMs;
        if (add > 0) {
            tokens = (int) Math.min(capacity, tokens + add);
            last += add * refillMs;
        }
    }

    Result tryTake(long now) {
        refill(now);
        if (tokens > 0) {
            tokens--;
            return new Result(true, tokens, 0);
        }
        return new Result(false, 0, refillMs - (now - last));
    }
}

/** Mỗi client một bucket riêng (thực tế thường lưu trong Redis). */
class RateLimiter {
    private final Map<String, TokenBucket> buckets = new HashMap<>();
    int accepted = 0, rejected = 0;

    void hit(String client, long now) {
        TokenBucket b = buckets.computeIfAbsent(client, c -> new TokenBucket(3, 1000, now));
        TokenBucket.Result r = b.tryTake(now);
        String head = String.format("t=%4dms %-4s →", now, client);
        if (r.ok()) {
            accepted++;
            System.out.println(head + " 200 OK  (còn " + r.left() + " token)");
        } else {
            rejected++;
            System.out.println(head + " 429 Too Many Requests (thử lại sau " + r.retryAfter() + "ms)");
        }
    }
}`,
};
