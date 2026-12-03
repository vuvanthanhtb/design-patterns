/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

// Dữ liệu cứng: mã nguồn ví dụ n-plus-one (TypeScript + Java) và output đã chạy thật.
export const nPlusOne = {
  javaFile: "NPlusOneDemo.java",
  tsOutput: [
    "Hiển thị 50 bài kèm tên tác giả:",
    "  Lazy (N+1)     51 truy vấn ·   53.0 ms · 50 dòng",
    "  Batch IN        2 truy vấn ·    3.2 ms · 50 dòng",
    "  JOIN            1 truy vấn ·    2.0 ms · 50 dòng",
    "Hiển thị 1000 bài kèm tên tác giả:",
    "  Lazy (N+1)   1001 truy vấn · 1041.0 ms · 1000 dòng",
    "  Batch IN        2 truy vấn ·   22.2 ms · 1000 dòng",
    "  JOIN            1 truy vấn ·   21.0 ms · 1000 dòng",
  ],
  javaOutput: [
    "Hiển thị 50 bài kèm tên tác giả:",
    "  Lazy (N+1)     51 truy vấn ·   53.0 ms · 50 dòng",
    "  Batch IN        2 truy vấn ·    3.2 ms · 50 dòng",
    "  JOIN            1 truy vấn ·    2.0 ms · 50 dòng",
    "Hiển thị 1000 bài kèm tên tác giả:",
    "  Lazy (N+1)   1001 truy vấn · 1041.0 ms · 1000 dòng",
    "  Batch IN        2 truy vấn ·   22.2 ms · 1000 dòng",
    "  JOIN            1 truy vấn ·   21.0 ms · 1000 dòng",
  ],
  typescript: `/** N+1: lấy N bài viết kèm tác giả. Mỗi truy vấn tốn 1 round-trip (1ms) + 20µs cho mỗi dòng trả về. */
const RTT_US = 1000;
const ROW_US = 20;
type Post = { id: number; authorId: number; title: string };
type Author = { id: number; name: string };

class Db {
  queries = 0;
  us = 0;
  posts: Post[];
  authors: Author[];
  constructor(posts: Post[], authors: Author[]) {
    this.posts = posts;
    this.authors = authors;
  }
  private run<T>(rows: T[]): T[] {
    this.queries++;
    this.us += RTT_US + rows.length * ROW_US;
    return rows;
  }
  /** SELECT * FROM posts LIMIT n */
  selectPosts(n: number) {
    return this.run(this.posts.slice(0, n));
  }
  /** SELECT * FROM authors WHERE id = ? */
  authorById(id: number) {
    return this.run(this.authors.filter((a) => a.id === id));
  }
  /** SELECT * FROM authors WHERE id IN (…) */
  authorsIn(ids: number[]) {
    return this.run(this.authors.filter((a) => ids.includes(a.id)));
  }
  /** SELECT p.*, a.name FROM posts p JOIN authors a ON a.id = p.author_id LIMIT n */
  postsJoinAuthors(n: number) {
    return this.run(
      this.posts
        .slice(0, n)
        .map((p) => ({
          ...p,
          author: this.authors.find((a) => a.id === p.authorId)!.name,
        })),
    );
  }
}

function makeDb() {
  const authors: Author[] = [];
  for (let i = 1; i <= 10; i++) authors.push({ id: i, name: \`Tác giả \${i}\` });
  const posts: Post[] = [];
  for (let i = 1; i <= 1000; i++)
    posts.push({ id: i, authorId: (i % 10) + 1, title: \`Bài \${i}\` });
  return new Db(posts, authors);
}

const strategies: [string, (db: Db, n: number) => number][] = [
  [
    "Lazy (N+1)",
    (db, n) => {
      const posts = db.selectPosts(n);
      return posts.map((p) => db.authorById(p.authorId)[0].name).length; // ORM tự truy vấn khi chạm p.author
    },
  ],
  [
    "Batch IN",
    (db, n) => {
      const posts = db.selectPosts(n);
      const ids = [...new Set(posts.map((p) => p.authorId))];
      const byId = new Map(db.authorsIn(ids).map((a) => [a.id, a.name]));
      return posts.map((p) => byId.get(p.authorId)).length;
    },
  ],
  ["JOIN", (db, n) => db.postsJoinAuthors(n).length],
];

for (const n of [50, 1000]) {
  console.log(\`Hiển thị \${n} bài kèm tên tác giả:\`);
  for (const [name, f] of strategies) {
    const db = makeDb();
    const rows = f(db, n);
    console.log(
      \`  \${name.padEnd(11)} \${String(db.queries).padStart(5)} truy vấn · \${(db.us / 1000).toFixed(1).padStart(6)} ms · \${rows} dòng\`,
    );
  }
}`,
  java: `import java.util.*;
import java.util.function.BiFunction;

public class NPlusOneDemo {
    /** N+1: lấy N bài viết kèm tác giả. Mỗi truy vấn tốn 1 round-trip (1ms) + 20µs cho mỗi dòng trả về. */
    static final int RTT_US = 1000;
    static final int ROW_US = 20;
    record Post(int id, int authorId, String title) {}
    record Author(int id, String name) {}
    record PostWithAuthor(int id, String title, String author) {}

    static final class Db {
        int queries = 0;
        long us = 0;
        final List<Post> posts;
        final List<Author> authors;
        Db(List<Post> posts, List<Author> authors) { this.posts = posts; this.authors = authors; }
        private <T> List<T> run(List<T> rows) {
            queries++;
            us += RTT_US + (long) rows.size() * ROW_US;
            return rows;
        }
        /** SELECT * FROM posts LIMIT n */
        List<Post> selectPosts(int n) { return run(posts.subList(0, n)); }
        /** SELECT * FROM authors WHERE id = ? */
        List<Author> authorById(int id) { return run(authors.stream().filter(a -> a.id() == id).toList()); }
        /** SELECT * FROM authors WHERE id IN (…) */
        List<Author> authorsIn(Collection<Integer> ids) { return run(authors.stream().filter(a -> ids.contains(a.id())).toList()); }
        /** SELECT p.*, a.name FROM posts p JOIN authors a ON a.id = p.author_id LIMIT n */
        List<PostWithAuthor> postsJoinAuthors(int n) {
            return run(posts.subList(0, n).stream().map(p -> new PostWithAuthor(p.id(), p.title(),
                authors.stream().filter(a -> a.id() == p.authorId()).findFirst().orElseThrow().name())).toList());
        }
    }

    static Db makeDb() {
        List<Author> authors = new ArrayList<>();
        for (int i = 1; i <= 10; i++) authors.add(new Author(i, "Tác giả " + i));
        List<Post> posts = new ArrayList<>();
        for (int i = 1; i <= 1000; i++) posts.add(new Post(i, i % 10 + 1, "Bài " + i));
        return new Db(posts, authors);
    }

    public static void main(String[] args) {
        Map<String, BiFunction<Db, Integer, Integer>> strategies = new LinkedHashMap<>();
        strategies.put("Lazy (N+1)", (db, n) -> {
            List<Post> posts = db.selectPosts(n);
            return posts.stream().map(p -> db.authorById(p.authorId()).get(0).name()).toList().size(); // ORM tự truy vấn khi chạm p.author
        });
        strategies.put("Batch IN", (db, n) -> {
            List<Post> posts = db.selectPosts(n);
            Set<Integer> ids = new LinkedHashSet<>(posts.stream().map(Post::authorId).toList());
            Map<Integer, String> byId = new HashMap<>();
            for (Author a : db.authorsIn(ids)) byId.put(a.id(), a.name());
            return posts.stream().map(p -> byId.get(p.authorId())).toList().size();
        });
        strategies.put("JOIN", (db, n) -> db.postsJoinAuthors(n).size());

        for (int n : new int[] {50, 1000}) {
            System.out.println("Hiển thị " + n + " bài kèm tên tác giả:");
            strategies.forEach((name, f) -> {
                Db db = makeDb();
                int rows = f.apply(db, n);
                System.out.println("  " + String.format("%-11s", name) + " " + String.format("%5d", db.queries) + " truy vấn · "
                    + String.format(Locale.ROOT, "%6.1f", db.us / 1000.0) + " ms · " + rows + " dòng");
            });
        }
    }
}`,
};
