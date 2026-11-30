/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

// Dữ liệu cứng: mã nguồn ví dụ news-feed (TypeScript + Java) và output đã chạy thật.
export const newsFeed = {
  javaFile: "NewsFeedDemo.java",
  tsOutput: [
    't1 An đăng "Đi Đà Lạt cuối tuần" → fan-out 2 bảng tin (Bình, Chi)',
    't2 Sơn Tùng đăng "MV mới lên sóng" → 1000000 follower ≥ ngưỡng: KHÔNG fan-out, lưu riêng',
    't3 An đăng "Ảnh hồ Xuân Hương" → fan-out 2 bảng tin (Bình, Chi)',
    "Bình mở bảng tin (dựng sẵn 2 + kéo thêm 1):",
    "   t3 An       Ảnh hồ Xuân Hương",
    "   t2 Sơn Tùng MV mới lên sóng",
    "   t1 An       Đi Đà Lạt cuối tuần",
    "Chi mở bảng tin (dựng sẵn 2 + kéo thêm 0):",
    "   t3 An       Ảnh hồ Xuân Hương",
    "   t1 An       Đi Đà Lạt cuối tuần",
    "số lần ghi bảng tin: hybrid 4 · fan-out toàn bộ 1000004",
  ],
  javaOutput: [
    't1 An đăng "Đi Đà Lạt cuối tuần" → fan-out 2 bảng tin (Bình, Chi)',
    't2 Sơn Tùng đăng "MV mới lên sóng" → 1000000 follower ≥ ngưỡng: KHÔNG fan-out, lưu riêng',
    't3 An đăng "Ảnh hồ Xuân Hương" → fan-out 2 bảng tin (Bình, Chi)',
    "Bình mở bảng tin (dựng sẵn 2 + kéo thêm 1):",
    "   t3 An       Ảnh hồ Xuân Hương",
    "   t2 Sơn Tùng MV mới lên sóng",
    "   t1 An       Đi Đà Lạt cuối tuần",
    "Chi mở bảng tin (dựng sẵn 2 + kéo thêm 0):",
    "   t3 An       Ảnh hồ Xuân Hương",
    "   t1 An       Đi Đà Lạt cuối tuần",
    "số lần ghi bảng tin: hybrid 4 · fan-out toàn bộ 1000004",
  ],
  typescript: `interface Post { id: number; author: string; text: string; at: number }

const CELEBRITY = 10_000; // trên ngưỡng này thì không fan-out lúc ghi
const followers: Record<string, { count: number; list: string[] }> = {
  An: { count: 2, list: ["Bình", "Chi"] },
  "Sơn Tùng": { count: 1_000_000, list: ["Bình" /* …999 999 người khác */] },
};
const following: Record<string, string[]> = { Bình: ["An", "Sơn Tùng"], Chi: ["An"] };

const feeds = new Map<string, Post[]>(); // bảng tin dựng sẵn cho từng người (cache)
const celebrityPosts: Post[] = [];
let fanoutWrites = 0;
let naiveWrites = 0;
let nextId = 1;

function publish(at: number, author: string, text: string) {
  const post: Post = { id: nextId++, author, text, at };
  const f = followers[author];
  naiveWrites += f.count;
  if (f.count >= CELEBRITY) {
    celebrityPosts.push(post); // fan-out on read: người đọc tự kéo về
    console.log(\`t\${at} \${author} đăng "\${text}" → \${f.count} follower ≥ ngưỡng: KHÔNG fan-out, lưu riêng\`);
    return;
  }
  for (const u of f.list) {
    // fan-out on write: chép post-id vào bảng tin từng follower
    feeds.set(u, [post, ...(feeds.get(u) ?? [])]);
    fanoutWrites++;
  }
  console.log(\`t\${at} \${author} đăng "\${text}" → fan-out \${f.list.length} bảng tin (\${f.list.join(", ")})\`);
}

function readFeed(user: string) {
  const pre = feeds.get(user) ?? [];
  const pulled = celebrityPosts.filter((p) => following[user].includes(p.author));
  const merged = [...pre, ...pulled].sort((a, b) => b.at - a.at);
  console.log(\`\${user} mở bảng tin (dựng sẵn \${pre.length} + kéo thêm \${pulled.length}):\`);
  for (const p of merged) console.log(\`   t\${p.at} \${p.author.padEnd(8)} \${p.text}\`);
}

publish(1, "An", "Đi Đà Lạt cuối tuần");
publish(2, "Sơn Tùng", "MV mới lên sóng");
publish(3, "An", "Ảnh hồ Xuân Hương");
readFeed("Bình");
readFeed("Chi");
console.log(\`số lần ghi bảng tin: hybrid \${fanoutWrites} · fan-out toàn bộ \${naiveWrites}\`);`,
  java: `import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

public class NewsFeedDemo {
    static final int CELEBRITY = 10_000; // trên ngưỡng này thì không fan-out lúc ghi
    static final Map<String, Followers> followers = Map.of(
            "An", new Followers(2, List.of("Bình", "Chi")),
            "Sơn Tùng", new Followers(1_000_000, List.of("Bình" /* …999 999 người khác */)));
    static final Map<String, List<String>> following = Map.of("Bình", List.of("An", "Sơn Tùng"), "Chi", List.of("An"));

    static final Map<String, List<Post>> feeds = new HashMap<>(); // bảng tin dựng sẵn cho từng người (cache)
    static final List<Post> celebrityPosts = new ArrayList<>();
    static int fanoutWrites = 0, naiveWrites = 0, nextId = 1;

    static void publish(int at, String author, String text) {
        Post post = new Post(nextId++, author, text, at);
        Followers f = followers.get(author);
        naiveWrites += f.count();
        if (f.count() >= CELEBRITY) {
            celebrityPosts.add(post); // fan-out on read: người đọc tự kéo về
            System.out.println("t" + at + " " + author + " đăng \\"" + text + "\\" → " + f.count() + " follower ≥ ngưỡng: KHÔNG fan-out, lưu riêng");
            return;
        }
        for (String u : f.list()) {
            // fan-out on write: chép post-id vào bảng tin từng follower
            feeds.computeIfAbsent(u, k -> new ArrayList<>()).add(0, post);
            fanoutWrites++;
        }
        System.out.println("t" + at + " " + author + " đăng \\"" + text + "\\" → fan-out " + f.list().size()
                + " bảng tin (" + String.join(", ", f.list()) + ")");
    }

    static void readFeed(String user) {
        List<Post> pre = feeds.getOrDefault(user, List.of());
        List<Post> pulled = celebrityPosts.stream().filter(p -> following.get(user).contains(p.author())).toList();
        List<Post> merged = new ArrayList<>(pre);
        merged.addAll(pulled);
        merged.sort(Comparator.comparingInt(Post::at).reversed());
        System.out.println(user + " mở bảng tin (dựng sẵn " + pre.size() + " + kéo thêm " + pulled.size() + "):");
        for (Post p : merged) System.out.printf("   t%d %-8s %s%n", p.at(), p.author(), p.text());
    }

    public static void main(String[] args) {
        publish(1, "An", "Đi Đà Lạt cuối tuần");
        publish(2, "Sơn Tùng", "MV mới lên sóng");
        publish(3, "An", "Ảnh hồ Xuân Hương");
        readFeed("Bình");
        readFeed("Chi");
        System.out.println("số lần ghi bảng tin: hybrid " + fanoutWrites + " · fan-out toàn bộ " + naiveWrites);
    }
}

record Post(int id, String author, String text, int at) {}

record Followers(int count, List<String> list) {}`,
};
