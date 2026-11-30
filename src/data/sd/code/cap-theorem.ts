/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

// Dữ liệu cứng: mã nguồn ví dụ cap-theorem (TypeScript + Java) và output đã chạy thật.
export const capTheorem = {
  javaFile: "CapTheoremDemo.java",
  tsOutput: [
    "== Chế độ CP ==",
    "t1 HN bán 1 → OK, còn 9 (đã đồng bộ 2 node)",
    "--- mất mạng giữa HN và SG ---",
    "t2 HN bán 1 → 503 — không xác nhận được với node kia",
    "t3 SG bán 2 → 503 — không xác nhận được với node kia",
    "t4 đọc: HN=503 SG=503",
    "--- mạng phục hồi → cả hai = 9 ---",
    "== Chế độ AP ==",
    "t1 HN bán 1 → OK, còn 9 (đã đồng bộ 2 node)",
    "--- mất mạng giữa HN và SG ---",
    "t2 HN bán 1 → OK, còn 8 (chỉ ghi ở HN)",
    "t3 SG bán 2 → OK, còn 7 (chỉ ghi ở SG)",
    "t4 đọc: HN=8 SG=7",
    "--- mạng phục hồi → cả hai = 7 ---",
    "AP: đúng ra phải còn 6 → last-write-wins làm mất lượt bán ở HN",
  ],
  javaOutput: [
    "== Chế độ CP ==",
    "t1 HN bán 1 → OK, còn 9 (đã đồng bộ 2 node)",
    "--- mất mạng giữa HN và SG ---",
    "t2 HN bán 1 → 503 — không xác nhận được với node kia",
    "t3 SG bán 2 → 503 — không xác nhận được với node kia",
    "t4 đọc: HN=503 SG=503",
    "--- mạng phục hồi → cả hai = 9 ---",
    "== Chế độ AP ==",
    "t1 HN bán 1 → OK, còn 9 (đã đồng bộ 2 node)",
    "--- mất mạng giữa HN và SG ---",
    "t2 HN bán 1 → OK, còn 8 (chỉ ghi ở HN)",
    "t3 SG bán 2 → OK, còn 7 (chỉ ghi ở SG)",
    "t4 đọc: HN=8 SG=7",
    "--- mạng phục hồi → cả hai = 7 ---",
    "AP: đúng ra phải còn 6 → last-write-wins làm mất lượt bán ở HN",
  ],
  typescript: `type Mode = "CP" | "AP";

interface Node { name: string; stock: number; writtenAt: number }

/** Hai node giữ cùng dữ liệu tồn kho ở hai trung tâm dữ liệu. */
class Cluster {
  private mode: Mode;
  private nodes: Node[];
  partitioned = false;
  constructor(mode: Mode) {
    this.mode = mode;
    this.nodes = [
      { name: "HN", stock: 10, writtenAt: 0 },
      { name: "SG", stock: 10, writtenAt: 0 },
    ];
  }
  private node(name: string) {
    return this.nodes.find((n) => n.name === name)!;
  }

  sell(t: number, at: string, qty: number): string {
    const n = this.node(at);
    if (!this.partitioned) {
      const stock = n.stock - qty;
      for (const x of this.nodes) {
        x.stock = stock;
        x.writtenAt = t;
      }
      return \`OK, còn \${n.stock} (đã đồng bộ 2 node)\`;
    }
    // Mất kết nối: CP từ chối để giữ nhất quán; AP vẫn nhận để giữ sẵn sàng
    if (this.mode === "CP") return "503 — không xác nhận được với node kia";
    n.stock -= qty;
    n.writtenAt = t;
    return \`OK, còn \${n.stock} (chỉ ghi ở \${n.name})\`;
  }

  read(at: string): string {
    if (this.partitioned && this.mode === "CP") return "503";
    return String(this.node(at).stock);
  }

  heal() {
    this.partitioned = false;
    // Hợp nhất: last-write-wins — bản ghi mới nhất thắng
    const winner = this.nodes.reduce((a, b) => (b.writtenAt > a.writtenAt ? b : a));
    for (const x of this.nodes) x.stock = winner.stock;
    return winner.stock;
  }
}

for (const mode of ["CP", "AP"] as Mode[]) {
  console.log(\`== Chế độ \${mode} ==\`);
  const c = new Cluster(mode);
  console.log(\`t1 HN bán 1 → \${c.sell(1, "HN", 1)}\`);
  c.partitioned = true;
  console.log("--- mất mạng giữa HN và SG ---");
  console.log(\`t2 HN bán 1 → \${c.sell(2, "HN", 1)}\`);
  console.log(\`t3 SG bán 2 → \${c.sell(3, "SG", 2)}\`);
  console.log(\`t4 đọc: HN=\${c.read("HN")} SG=\${c.read("SG")}\`);
  const merged = c.heal();
  console.log(\`--- mạng phục hồi → cả hai = \${merged} ---\`);
}
console.log("AP: đúng ra phải còn 6 → last-write-wins làm mất lượt bán ở HN");`,
  java: `import java.util.List;

public class CapTheoremDemo {
    public static void main(String[] args) {
        for (String mode : List.of("CP", "AP")) {
            System.out.println("== Chế độ " + mode + " ==");
            Cluster c = new Cluster(mode);
            System.out.println("t1 HN bán 1 → " + c.sell(1, "HN", 1));
            c.partitioned = true;
            System.out.println("--- mất mạng giữa HN và SG ---");
            System.out.println("t2 HN bán 1 → " + c.sell(2, "HN", 1));
            System.out.println("t3 SG bán 2 → " + c.sell(3, "SG", 2));
            System.out.println("t4 đọc: HN=" + c.read("HN") + " SG=" + c.read("SG"));
            int merged = c.heal();
            System.out.println("--- mạng phục hồi → cả hai = " + merged + " ---");
        }
        System.out.println("AP: đúng ra phải còn 6 → last-write-wins làm mất lượt bán ở HN");
    }
}

class Node {
    final String name;
    int stock = 10;
    int writtenAt = 0;
    Node(String name) { this.name = name; }
}

/** Hai node giữ cùng dữ liệu tồn kho ở hai trung tâm dữ liệu. */
class Cluster {
    private final String mode;
    private final List<Node> nodes = List.of(new Node("HN"), new Node("SG"));
    boolean partitioned = false;

    Cluster(String mode) { this.mode = mode; }

    private Node node(String name) {
        return nodes.stream().filter(n -> n.name.equals(name)).findFirst().orElseThrow();
    }

    String sell(int t, String at, int qty) {
        Node n = node(at);
        if (!partitioned) {
            int stock = n.stock - qty;
            for (Node x : nodes) { x.stock = stock; x.writtenAt = t; }
            return "OK, còn " + n.stock + " (đã đồng bộ 2 node)";
        }
        // Mất kết nối: CP từ chối để giữ nhất quán; AP vẫn nhận để giữ sẵn sàng
        if (mode.equals("CP")) return "503 — không xác nhận được với node kia";
        n.stock -= qty;
        n.writtenAt = t;
        return "OK, còn " + n.stock + " (chỉ ghi ở " + n.name + ")";
    }

    String read(String at) {
        if (partitioned && mode.equals("CP")) return "503";
        return String.valueOf(node(at).stock);
    }

    int heal() {
        partitioned = false;
        // Hợp nhất: last-write-wins — bản ghi mới nhất thắng
        Node winner = nodes.get(0);
        for (Node x : nodes) if (x.writtenAt > winner.writtenAt) winner = x;
        for (Node x : nodes) x.stock = winner.stock;
        return winner.stock;
    }
}`,
};
