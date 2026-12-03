/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

// Dữ liệu cứng: mã nguồn ví dụ locks-deadlock (TypeScript + Java) và output đã chạy thật.
export const locksDeadlock = {
  javaFile: "LocksDeadlockDemo.java",
  tsOutput: [
    "Khoá theo thứ tự thao tác:",
    "  T1 khoá A ✓",
    "  T2 khoá B ✓",
    "  T1 chờ B (T2 đang giữ)",
    "  T2 chờ A (T1 đang giữ)",
    "  DEADLOCK: T2 → T1 → T2 · huỷ T2, nhả B",
    "  T1 khoá B ✓ (hết chờ)",
    "  T1 COMMIT, nhả A, B",
    "  → 2 lần chờ, 1 giao dịch bị huỷ",
    "Khoá theo id tăng dần:",
    "  T1 khoá A ✓",
    "  T2 chờ A (T1 đang giữ)",
    "  T1 khoá B ✓",
    "  T1 COMMIT, nhả A, B",
    "  T2 khoá A ✓ (hết chờ)",
    "  T2 khoá B ✓",
    "  T2 COMMIT, nhả A, B",
    "  → 1 lần chờ, 0 giao dịch bị huỷ",
  ],
  javaOutput: [
    "Khoá theo thứ tự thao tác:",
    "  T1 khoá A ✓",
    "  T2 khoá B ✓",
    "  T1 chờ B (T2 đang giữ)",
    "  T2 chờ A (T1 đang giữ)",
    "  DEADLOCK: T2 → T1 → T2 · huỷ T2, nhả B",
    "  T1 khoá B ✓ (hết chờ)",
    "  T1 COMMIT, nhả A, B",
    "  → 2 lần chờ, 1 giao dịch bị huỷ",
    "Khoá theo id tăng dần:",
    "  T1 khoá A ✓",
    "  T2 chờ A (T1 đang giữ)",
    "  T1 khoá B ✓",
    "  T1 COMMIT, nhả A, B",
    "  T2 khoá A ✓ (hết chờ)",
    "  T2 khoá B ✓",
    "  T2 COMMIT, nhả A, B",
    "  → 1 lần chờ, 0 giao dịch bị huỷ",
  ],
  typescript: `/** Khoá dòng độc quyền + phát hiện deadlock bằng đồ thị chờ (wait-for graph). */
function simulate(title: string, plans: Record<string, string[]>) {
  console.log(title);
  const owner = new Map<string, string>(); // dòng → giao dịch đang giữ khoá
  const waiting = new Map<string, string>(); // giao dịch → dòng đang chờ
  const pc: Record<string, number> = {};
  const state: Record<string, "run" | "done" | "aborted"> = {};
  for (const t of Object.keys(plans)) {
    pc[t] = 0;
    state[t] = "run";
  }
  const release = (t: string) => {
    const held = [...owner].filter(([, o]) => o === t).map(([k]) => k);
    for (const k of held) owner.delete(k);
    return held.join(", ");
  };

  /** Đi theo cạnh "t chờ dòng k, k do u giữ" — quay lại điểm xuất phát nghĩa là có chu trình. */
  function findCycle(start: string) {
    const path = [start];
    let t = start;
    while (waiting.has(t)) {
      const u = owner.get(waiting.get(t)!)!;
      if (u === start) return path;
      if (path.includes(u)) return null;
      path.push(u);
      t = u;
    }
    return null;
  }

  let waits = 0;
  let aborts = 0;
  while (Object.values(state).some((s) => s === "run")) {
    for (const t of Object.keys(plans)) {
      if (state[t] !== "run") continue;
      const op = plans[t][pc[t]];
      if (op === "COMMIT") {
        console.log(\`  \${t} COMMIT, nhả \${release(t)}\`);
        state[t] = "done";
        continue;
      }
      const holder = owner.get(op);
      if (holder === undefined || holder === t) {
        owner.set(op, t);
        console.log(\`  \${t} khoá \${op} ✓\${waiting.has(t) ? " (hết chờ)" : ""}\`);
        waiting.delete(t);
        pc[t]++;
        continue;
      }
      if (waiting.get(t) === op) continue; // vẫn đang chờ
      waiting.set(t, op);
      waits++;
      console.log(\`  \${t} chờ \${op} (\${holder} đang giữ)\`);
      const cycle = findCycle(t);
      if (cycle) {
        const victim = [...cycle].sort().at(-1)!; // huỷ giao dịch trẻ nhất
        console.log(
          \`  DEADLOCK: \${[...cycle, cycle[0]].join(" → ")} · huỷ \${victim}, nhả \${release(victim)}\`,
        );
        waiting.delete(victim);
        state[victim] = "aborted";
        aborts++;
      }
    }
  }
  console.log(\`  → \${waits} lần chờ, \${aborts} giao dịch bị huỷ\`);
}

// T1 chuyển tiền A → B, T2 chuyển B → A: mỗi bên khoá tài khoản nguồn trước
simulate("Khoá theo thứ tự thao tác:", {
  T1: ["A", "B", "COMMIT"],
  T2: ["B", "A", "COMMIT"],
});
// Sửa: mọi giao dịch khoá theo cùng một thứ tự (id tăng dần)
simulate("Khoá theo id tăng dần:", {
  T1: ["A", "B", "COMMIT"],
  T2: ["A", "B", "COMMIT"],
});`,
  java: `import java.util.*;

public class LocksDeadlockDemo {
    /** Khoá dòng độc quyền + phát hiện deadlock bằng đồ thị chờ (wait-for graph). */
    static final Map<String, String> owner = new LinkedHashMap<>(); // dòng → giao dịch đang giữ khoá
    static final Map<String, String> waiting = new HashMap<>(); // giao dịch → dòng đang chờ

    static String release(String t) {
        List<String> held = owner.entrySet().stream().filter(e -> e.getValue().equals(t)).map(Map.Entry::getKey).toList();
        held.forEach(owner::remove);
        return String.join(", ", held);
    }

    /** Đi theo cạnh "t chờ dòng k, k do u giữ" — quay lại điểm xuất phát nghĩa là có chu trình. */
    static List<String> findCycle(String start) {
        List<String> path = new ArrayList<>(List.of(start));
        String t = start;
        while (waiting.containsKey(t)) {
            String u = owner.get(waiting.get(t));
            if (u.equals(start)) return path;
            if (path.contains(u)) return null;
            path.add(u);
            t = u;
        }
        return null;
    }

    static void simulate(String title, Map<String, List<String>> plans) {
        System.out.println(title);
        owner.clear();
        waiting.clear();
        Map<String, Integer> pc = new HashMap<>();
        Map<String, String> state = new HashMap<>();
        for (String t : plans.keySet()) { pc.put(t, 0); state.put(t, "run"); }
        int waits = 0, aborts = 0;
        while (state.containsValue("run")) {
            for (String t : plans.keySet()) {
                if (!state.get(t).equals("run")) continue;
                String op = plans.get(t).get(pc.get(t));
                if (op.equals("COMMIT")) {
                    System.out.println("  " + t + " COMMIT, nhả " + release(t));
                    state.put(t, "done");
                    continue;
                }
                String holder = owner.get(op);
                if (holder == null || holder.equals(t)) {
                    owner.put(op, t);
                    System.out.println("  " + t + " khoá " + op + " ✓" + (waiting.containsKey(t) ? " (hết chờ)" : ""));
                    waiting.remove(t);
                    pc.merge(t, 1, Integer::sum);
                    continue;
                }
                if (op.equals(waiting.get(t))) continue; // vẫn đang chờ
                waiting.put(t, op);
                waits++;
                System.out.println("  " + t + " chờ " + op + " (" + holder + " đang giữ)");
                List<String> cycle = findCycle(t);
                if (cycle != null) {
                    String victim = Collections.max(cycle); // huỷ giao dịch trẻ nhất
                    List<String> loop = new ArrayList<>(cycle);
                    loop.add(cycle.get(0));
                    System.out.println("  DEADLOCK: " + String.join(" → ", loop) + " · huỷ " + victim + ", nhả " + release(victim));
                    waiting.remove(victim);
                    state.put(victim, "aborted");
                    aborts++;
                }
            }
        }
        System.out.println("  → " + waits + " lần chờ, " + aborts + " giao dịch bị huỷ");
    }

    public static void main(String[] args) {
        // T1 chuyển tiền A → B, T2 chuyển B → A: mỗi bên khoá tài khoản nguồn trước
        Map<String, List<String>> p1 = new LinkedHashMap<>();
        p1.put("T1", List.of("A", "B", "COMMIT"));
        p1.put("T2", List.of("B", "A", "COMMIT"));
        simulate("Khoá theo thứ tự thao tác:", p1);
        // Sửa: mọi giao dịch khoá theo cùng một thứ tự (id tăng dần)
        Map<String, List<String>> p2 = new LinkedHashMap<>();
        p2.put("T1", List.of("A", "B", "COMMIT"));
        p2.put("T2", List.of("A", "B", "COMMIT"));
        simulate("Khoá theo id tăng dần:", p2);
    }
}`,
};
