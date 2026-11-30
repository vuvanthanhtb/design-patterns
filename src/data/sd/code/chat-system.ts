/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

// Dữ liệu cứng: mã nguồn ví dụ chat-system (TypeScript + Java) và output đã chạy thật.
export const chatSystem = {
  javaFile: "ChatSystemDemo.java",
  tsOutput: [
    "Alice kết nối ws-1 (đã đọc tới seq 0) → đồng bộ 0 tin",
    "Bob kết nối ws-2 (đã đọc tới seq 0) → đồng bộ 0 tin",
    "Alice → ws-1 → lưu #1 → pub/sub → ws-2",
    "   ws-2 ⇢ Bob: [#1] Alice: Chào Bob!",
    "Bob → ws-2 → lưu #2 → pub/sub → ws-1",
    "   ws-1 ⇢ Alice: [#2] Bob: Hi Alice",
    "Bob mất kết nối ws-2",
    "Alice → ws-1 → lưu #3 → Bob offline: push notification (chưa đọc 1)",
    "Alice → ws-1 → lưu #4 → Bob offline: push notification (chưa đọc 2)",
    "Bob kết nối ws-1 (đã đọc tới seq 1) → đồng bộ 2 tin",
    "   ws-1 ⇢ Bob: [#3] Alice: Tối nay đi ăn không?",
    "   ws-1 ⇢ Bob: [#4] Alice: 7h ở quán cũ nhé",
  ],
  javaOutput: [
    "Alice kết nối ws-1 (đã đọc tới seq 0) → đồng bộ 0 tin",
    "Bob kết nối ws-2 (đã đọc tới seq 0) → đồng bộ 0 tin",
    "Alice → ws-1 → lưu #1 → pub/sub → ws-2",
    "   ws-2 ⇢ Bob: [#1] Alice: Chào Bob!",
    "Bob → ws-2 → lưu #2 → pub/sub → ws-1",
    "   ws-1 ⇢ Alice: [#2] Bob: Hi Alice",
    "Bob mất kết nối ws-2",
    "Alice → ws-1 → lưu #3 → Bob offline: push notification (chưa đọc 1)",
    "Alice → ws-1 → lưu #4 → Bob offline: push notification (chưa đọc 2)",
    "Bob kết nối ws-1 (đã đọc tới seq 1) → đồng bộ 2 tin",
    "   ws-1 ⇢ Bob: [#3] Alice: Tối nay đi ăn không?",
    "   ws-1 ⇢ Bob: [#4] Alice: 7h ở quán cũ nhé",
  ],
  typescript: `interface Message { seq: number; from: string; to: string; text: string }

/** Kho tin nhắn: mỗi hội thoại có số thứ tự tăng dần để đồng bộ khi kết nối lại. */
const store: Message[] = [];
/** Registry: người dùng đang giữ WebSocket ở server nào (thực tế: Redis). */
const sessions = new Map<string, string>();
const unread = new Map<string, number>();
const lastSeen = new Map<string, number>();

function connect(user: string, server: string) {
  sessions.set(user, server);
  const missed = store.filter((m) => m.to === user && m.seq > (lastSeen.get(user) ?? 0));
  console.log(\`\${user} kết nối \${server} (đã đọc tới seq \${lastSeen.get(user) ?? 0}) → đồng bộ \${missed.length} tin\`);
  for (const m of missed) deliver(m, server);
  unread.set(user, 0);
}

function disconnect(user: string) {
  console.log(\`\${user} mất kết nối \${sessions.get(user)}\`);
  sessions.delete(user);
}

function deliver(m: Message, server: string) {
  lastSeen.set(m.to, m.seq);
  console.log(\`   \${server} ⇢ \${m.to}: [#\${m.seq}] \${m.from}: \${m.text}\`);
}

function send(from: string, to: string, text: string) {
  const m: Message = { seq: store.length + 1, from, to, text };
  store.push(m); // 1) lưu trước — không mất tin dù người nhận offline
  const origin = sessions.get(from);
  const target = sessions.get(to);
  if (target) {
    // 2) publish lên kênh của server đang giữ kết nối người nhận
    console.log(\`\${from} → \${origin} → lưu #\${m.seq} → pub/sub → \${target}\`);
    deliver(m, target);
  } else {
    unread.set(to, (unread.get(to) ?? 0) + 1);
    console.log(\`\${from} → \${origin} → lưu #\${m.seq} → \${to} offline: push notification (chưa đọc \${unread.get(to)})\`);
  }
}

connect("Alice", "ws-1");
connect("Bob", "ws-2");
send("Alice", "Bob", "Chào Bob!");
send("Bob", "Alice", "Hi Alice");
disconnect("Bob");
send("Alice", "Bob", "Tối nay đi ăn không?");
send("Alice", "Bob", "7h ở quán cũ nhé");
connect("Bob", "ws-1");`,
  java: `import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

public class ChatSystemDemo {
    /** Kho tin nhắn: mỗi hội thoại có số thứ tự tăng dần để đồng bộ khi kết nối lại. */
    static final List<Message> store = new ArrayList<>();
    /** Registry: người dùng đang giữ WebSocket ở server nào (thực tế: Redis). */
    static final Map<String, String> sessions = new HashMap<>();
    static final Map<String, Integer> unread = new HashMap<>();
    static final Map<String, Integer> lastSeen = new HashMap<>();

    static void connect(String user, String server) {
        sessions.put(user, server);
        int seen = lastSeen.getOrDefault(user, 0);
        List<Message> missed = store.stream().filter(m -> m.to().equals(user) && m.seq() > seen).toList();
        System.out.println(user + " kết nối " + server + " (đã đọc tới seq " + seen + ") → đồng bộ " + missed.size() + " tin");
        for (Message m : missed) deliver(m, server);
        unread.put(user, 0);
    }

    static void disconnect(String user) {
        System.out.println(user + " mất kết nối " + sessions.get(user));
        sessions.remove(user);
    }

    static void deliver(Message m, String server) {
        lastSeen.put(m.to(), m.seq());
        System.out.println("   " + server + " ⇢ " + m.to() + ": [#" + m.seq() + "] " + m.from() + ": " + m.text());
    }

    static void send(String from, String to, String text) {
        Message m = new Message(store.size() + 1, from, to, text);
        store.add(m); // 1) lưu trước — không mất tin dù người nhận offline
        String origin = sessions.get(from);
        String target = sessions.get(to);
        if (target != null) {
            // 2) publish lên kênh của server đang giữ kết nối người nhận
            System.out.println(from + " → " + origin + " → lưu #" + m.seq() + " → pub/sub → " + target);
            deliver(m, target);
        } else {
            unread.merge(to, 1, Integer::sum);
            System.out.println(from + " → " + origin + " → lưu #" + m.seq() + " → " + to
                    + " offline: push notification (chưa đọc " + unread.get(to) + ")");
        }
    }

    public static void main(String[] args) {
        connect("Alice", "ws-1");
        connect("Bob", "ws-2");
        send("Alice", "Bob", "Chào Bob!");
        send("Bob", "Alice", "Hi Alice");
        disconnect("Bob");
        send("Alice", "Bob", "Tối nay đi ăn không?");
        send("Alice", "Bob", "7h ở quán cũ nhé");
        connect("Bob", "ws-1");
    }
}

record Message(int seq, String from, String to, String text) {}`,
};
