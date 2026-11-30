/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

// Dữ liệu cứng: mã nguồn ví dụ url-shortener (TypeScript + Java) và output đã chạy thật.
export const urlShortener = {
  javaFile: "UrlShortenerDemo.java",
  tsOutput: [
    "POST https://vnexpress.net/du-lich/da-lat… → 15FTGg (id 1000000000)",
    "POST https://github.com/vuvanthanhtb → 15FTGh (id 1000000001)",
    "POST https://vnexpress.net/du-lich/da-lat… → 15FTGg (đã có, dùng lại)",
    "GET /15FTGg → 301 → https://vnexpress.net/du-lich/da-lat-mua-hoa-da-quy-4812345.html (cache MISS → DB)",
    "GET /15FTGg → 301 → https://vnexpress.net/du-lich/da-lat-mua-hoa-da-quy-4812345.html (cache HIT)",
    "GET /15FTGh → 301 → https://github.com/vuvanthanhtb (cache MISS → DB)",
    "GET /15FTGg → 301 → https://vnexpress.net/du-lich/da-lat-mua-hoa-da-quy-4812345.html (cache HIT)",
    "GET /zzzzzz → 404 Not Found (cache MISS → DB)",
    "lượt click: 15FTGg=3 15FTGh=1",
    "dung lượng 6 ký tự: 62^6 = 56800235584 mã",
  ],
  javaOutput: [
    "POST https://vnexpress.net/du-lich/da-lat… → 15FTGg (id 1000000000)",
    "POST https://github.com/vuvanthanhtb → 15FTGh (id 1000000001)",
    "POST https://vnexpress.net/du-lich/da-lat… → 15FTGg (đã có, dùng lại)",
    "GET /15FTGg → 301 → https://vnexpress.net/du-lich/da-lat-mua-hoa-da-quy-4812345.html (cache MISS → DB)",
    "GET /15FTGg → 301 → https://vnexpress.net/du-lich/da-lat-mua-hoa-da-quy-4812345.html (cache HIT)",
    "GET /15FTGh → 301 → https://github.com/vuvanthanhtb (cache MISS → DB)",
    "GET /15FTGg → 301 → https://vnexpress.net/du-lich/da-lat-mua-hoa-da-quy-4812345.html (cache HIT)",
    "GET /zzzzzz → 404 Not Found (cache MISS → DB)",
    "lượt click: 15FTGg=3 15FTGh=1",
    "dung lượng 6 ký tự: 62^6 = 56800235584 mã",
  ],
  typescript: `const ALPHABET = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";

/** Đổi số nguyên sang base62: 6 ký tự đủ cho 62⁶ ≈ 56,8 tỉ mã. */
function base62(n: number): string {
  let s = "";
  do {
    s = ALPHABET[n % 62] + s;
    n = Math.floor(n / 62);
  } while (n > 0);
  return s;
}

class UrlShortener {
  private counter = 1_000_000_000; // ID tăng dần (thực tế: Snowflake / dải ID cấp cho từng máy)
  private db = new Map<string, string>(); // code → URL gốc
  private byUrl = new Map<string, string>(); // URL gốc → code (chống tạo trùng)
  private cache = new Map<string, string>();
  clicks = new Map<string, number>();

  shorten(url: string): string {
    const existing = this.byUrl.get(url);
    if (existing) return \`\${existing} (đã có, dùng lại)\`;
    const id = this.counter++;
    const code = base62(id);
    this.db.set(code, url);
    this.byUrl.set(url, code);
    return \`\${code} (id \${id})\`;
  }

  resolve(code: string): string {
    let url = this.cache.get(code);
    let from = "cache HIT";
    if (url === undefined) {
      url = this.db.get(code);
      from = "cache MISS → DB";
      if (url === undefined) return \`404 Not Found (\${from})\`;
      this.cache.set(code, url);
    }
    this.clicks.set(code, (this.clicks.get(code) ?? 0) + 1);
    return \`301 → \${url} (\${from})\`;
  }
}

const s = new UrlShortener();
const a = "https://vnexpress.net/du-lich/da-lat-mua-hoa-da-quy-4812345.html";
const b = "https://github.com/vuvanthanhtb";
console.log(\`POST \${a.slice(0, 36)}… → \${s.shorten(a)}\`);
console.log(\`POST \${b} → \${s.shorten(b)}\`);
console.log(\`POST \${a.slice(0, 36)}… → \${s.shorten(a)}\`);
const codeA = base62(1_000_000_000);
const codeB = base62(1_000_000_001);
for (const code of [codeA, codeA, codeB, codeA, "zzzzzz"]) console.log(\`GET /\${code} → \${s.resolve(code)}\`);
console.log(\`lượt click: \${[...s.clicks].map(([c, n]) => \`\${c}=\${n}\`).join(" ")}\`);
console.log(\`dung lượng 6 ký tự: 62^6 = \${62 ** 6} mã\`);`,
  java: `import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.stream.Collectors;

public class UrlShortenerDemo {
    static final String ALPHABET = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";

    /** Đổi số nguyên sang base62: 6 ký tự đủ cho 62⁶ ≈ 56,8 tỉ mã. */
    static String base62(long n) {
        StringBuilder s = new StringBuilder();
        do {
            s.insert(0, ALPHABET.charAt((int) (n % 62)));
            n /= 62;
        } while (n > 0);
        return s.toString();
    }

    public static void main(String[] args) {
        UrlShortener s = new UrlShortener();
        String a = "https://vnexpress.net/du-lich/da-lat-mua-hoa-da-quy-4812345.html";
        String b = "https://github.com/vuvanthanhtb";
        System.out.println("POST " + a.substring(0, 36) + "… → " + s.shorten(a));
        System.out.println("POST " + b + " → " + s.shorten(b));
        System.out.println("POST " + a.substring(0, 36) + "… → " + s.shorten(a));
        String codeA = base62(1_000_000_000L), codeB = base62(1_000_000_001L);
        for (String code : new String[] {codeA, codeA, codeB, codeA, "zzzzzz"})
            System.out.println("GET /" + code + " → " + s.resolve(code));
        System.out.println("lượt click: " + s.clicks.entrySet().stream()
                .map(e -> e.getKey() + "=" + e.getValue()).collect(Collectors.joining(" ")));
        System.out.println("dung lượng 6 ký tự: 62^6 = " + (long) Math.pow(62, 6) + " mã");
    }
}

class UrlShortener {
    private long counter = 1_000_000_000L; // ID tăng dần (thực tế: Snowflake / dải ID cấp cho từng máy)
    private final Map<String, String> db = new HashMap<>(); // code → URL gốc
    private final Map<String, String> byUrl = new HashMap<>(); // URL gốc → code (chống tạo trùng)
    private final Map<String, String> cache = new HashMap<>();
    final Map<String, Integer> clicks = new LinkedHashMap<>();

    String shorten(String url) {
        String existing = byUrl.get(url);
        if (existing != null) return existing + " (đã có, dùng lại)";
        long id = counter++;
        String code = UrlShortenerDemo.base62(id);
        db.put(code, url);
        byUrl.put(url, code);
        return code + " (id " + id + ")";
    }

    String resolve(String code) {
        String url = cache.get(code);
        String from = "cache HIT";
        if (url == null) {
            url = db.get(code);
            from = "cache MISS → DB";
            if (url == null) return "404 Not Found (" + from + ")";
            cache.put(code, url);
        }
        clicks.merge(code, 1, Integer::sum);
        return "301 → " + url + " (" + from + ")";
    }
}`,
};
