/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

import { E, ev, fail, N, req, res } from "../arch/helpers";
import type { RedisLesson } from "./types";

export const coreLessons: RedisLesson[] = [
  {
    slug: "data-types",
    name: "Data Types",
    viName: "Các kiểu dữ liệu",
    group: "core",
    intent:
      "Redis không chỉ lưu chuỗi: mỗi key giữ một cấu trúc dữ liệu (String, Hash, List, Set, Sorted Set) cùng các lệnh nguyên tử chạy ngay trên server.",
    analogy:
      'Một tủ đồ nghề có ngăn riêng cho từng loại: hộp đếm, sổ hồ sơ, ống xếp hàng, túi không trùng, bảng xếp hạng. Bạn bảo thợ "cộng thêm 1" hay "lấy top 3" chứ không phải bê cả ngăn về tự làm.',
    problem:
      "Nếu cache chỉ lưu chuỗi JSON, mọi thao tác nhỏ (tăng lượt xem, thêm một phần tử, lấy top 10) đều phải đọc cả giá trị về app, sửa rồi ghi lại — tốn băng thông và dễ ghi đè lẫn nhau khi nhiều request cùng sửa.",
    solution:
      "Chọn đúng kiểu cho từng việc: **String** cho bộ đếm (`INCR`), **Hash** cho object nhiều trường (`HSET`/`HGET`), **List** cho dòng thời gian (`LPUSH`/`LRANGE`), **Set** cho tập không trùng (`SADD`), **Sorted Set** cho bảng xếp hạng (`ZINCRBY`/`ZREVRANGE`). Lệnh chạy trên server nên chỉ gửi phần thay đổi; mỗi key chỉ có một kiểu, dùng sai lệnh sẽ nhận lỗi `WRONGTYPE`.",
    participants: [
      { name: "App", role: "Gửi lệnh theo kiểu dữ liệu của key." },
      {
        name: "Redis",
        role: "Giữ keyspace trong RAM, thực thi lệnh nguyên tử trên cấu trúc dữ liệu.",
      },
      {
        name: "Cấu trúc dữ liệu",
        role: "String, Hash, List, Set, Sorted Set — mỗi loại có bộ lệnh riêng.",
      },
    ],
    whenToUse: [
      "Bộ đếm, lượt xem, số dư tạm — dùng String với INCR/INCRBY.",
      "Hồ sơ người dùng, giỏ hàng — dùng Hash để sửa từng trường.",
      "Bảng xếp hạng, hàng đợi ưu tiên — dùng Sorted Set.",
    ],
    pros: [
      "Thao tác ngay trên server, không phải đọc-sửa-ghi cả object.",
      "Mỗi lệnh là nguyên tử, không lo ghi đè lẫn nhau.",
      "Độ phức tạp rõ ràng (O(1), O(log N)) cho từng lệnh.",
    ],
    cons: [
      "Mọi thứ nằm trong RAM — dữ liệu lớn thì tốn tiền.",
      "Không có truy vấn tuỳ ý như SQL; phải thiết kế key theo cách đọc.",
      "Key quá lớn (big key) làm lệnh chậm và chặn server.",
    ],
    related: ["event-loop", "ttl-eviction", "rate-limiter"],
    diagram: {
      width: 970,
      height: 460,
      zones: [{ id: "zk", label: "Keyspace", x: 670, y: 10, w: 290, h: 440 }],
      nodes: [
        N("app", "App", "client", 20, 202, { w: 130 }),
        N("redis", "Redis", "service", 330, 202, {
          w: 170,
          focal: true,
          sub: "lệnh nguyên tử",
        }),
        N("str", "String", "store", 690, 26, {
          w: 250,
          sub: "page:home:views",
        }),
        N("hash", "Hash", "store", 690, 114, { w: 250, sub: "user:42" }),
        N("list", "List", "store", 690, 202, { w: 250, sub: "feed:42" }),
        N("set", "Set", "store", 690, 290, { w: 250, sub: "tags:bài-1" }),
        N("zset", "Sorted Set", "store", 690, 378, { w: 250, sub: "rank" }),
      ],
      edges: [
        E("e1", "app", "redis"),
        E("e2", "redis", "str", "data", { fromAt: 212, via: 570 }),
        E("e3", "redis", "hash", "data", { fromAt: 221, via: 605 }),
        E("e4", "redis", "list", "data"),
        E("e5", "redis", "set", "data", { fromAt: 239, via: 605 }),
        E("e6", "redis", "zset", "data", { fromAt: 248, via: 570 }),
      ],
    },
    flow: [
      {
        title: "String: bộ đếm nguyên tử",
        text: "`INCR page:home:views` cộng 1 ngay trên server và trả về giá trị mới. App không cần đọc số cũ rồi ghi lại.",
        hops: [
          req("e1", "INCR ×2"),
          req("e2", "+1, +1"),
          res("e1", "(integer) 2"),
        ],
        badges: { str: "views = 2" },
      },
      {
        title: "Hash: một object nhiều trường",
        text: "`HSET user:42 name An` rồi `city Huế`: sửa từng trường mà không đụng tới các trường khác. `HGET user:42 name` chỉ trả về đúng trường cần.",
        hops: [
          req("e1", "HSET user:42"),
          req("e3", "name, city"),
          res("e1", '"An"'),
        ],
        badges: { str: "views = 2", hash: "2 trường" },
      },
      {
        title: "List: mới nhất đứng đầu",
        text: "`LPUSH` chèn vào đầu danh sách, nên `LRANGE feed:42 0 1` lấy ngay 2 bài mới nhất: `[bài-3, bài-2]`.",
        hops: [
          req("e1", "LPUSH ×2"),
          req("e4", "chèn đầu"),
          res("e1", "[bài-3, bài-2]"),
        ],
        badges: { hash: "2 trường", list: "3 bài" },
      },
      {
        title: "Set: tự bỏ phần tử trùng",
        text: "`SADD tags:bài-1 redis cache redis` chỉ thêm 2 phần tử — `redis` thứ hai bị bỏ qua. Set còn có `SINTER`, `SUNION` để giao/hợp nhiều tập.",
        hops: [
          req("e1", "SADD ×3"),
          req("e5", "thêm 2"),
          res("e1", "(integer) 2"),
        ],
        badges: { list: "3 bài", set: "{redis, cache}" },
      },
      {
        title: "Sorted Set: bảng xếp hạng",
        text: "Mỗi phần tử có điểm; Redis giữ thứ tự sẵn. `ZINCRBY rank 150 an` nâng an lên 270, `ZREVRANGE rank 0 2` trả top 3: binh 300 · an 270 · chi 210.",
        hops: [
          req("e1", "ZINCRBY an 150"),
          req("e6", "an: 120 → 270"),
          res("e1", "binh, an, chi"),
        ],
        badges: { set: "{redis, cache}", zset: "top: binh, an, chi" },
      },
      {
        title: "Sai kiểu → WRONGTYPE",
        text: "`user:42` là Hash, nên `INCR user:42` bị từ chối ngay. Mỗi key chỉ mang một kiểu; đặt tên key có tiền tố (`user:`, `feed:`) giúp tránh nhầm.",
        hops: [req("e1", "INCR user:42"), fail("e1", "WRONGTYPE", true)],
        badges: { hash: "kiểu: hash" },
      },
    ],
  },
  {
    slug: "event-loop",
    name: "Event Loop & Pipelining",
    viName: "Vòng lặp sự kiện đơn luồng",
    group: "core",
    intent:
      "Redis thực thi lệnh lần lượt trên một luồng: mỗi lệnh là nguyên tử, không cần khoá — nhưng một lệnh chậm sẽ bắt mọi client khác chờ.",
    analogy:
      "Một quầy giao dịch chỉ có một nhân viên làm cực nhanh. Không ai chen ngang được khi đang phục vụ, nhưng nếu một khách đòi in sao kê cả năm thì cả hàng phía sau phải đứng chờ.",
    problem:
      "Nhiều client cùng sửa một giá trị dễ gây race condition. Server đa luồng phải dùng khoá — chậm và dễ deadlock. Ngược lại, đơn luồng thì một lệnh nặng (`KEYS *`, xoá big key) làm treo cả hệ thống, và mỗi lệnh lại tốn một lượt mạng khứ hồi.",
    solution:
      "Mọi lệnh vào một hàng đợi và chạy **từng lệnh một** trên event loop, nên mỗi lệnh là nguyên tử: `INCR` an toàn, còn `GET` rồi `SET` là hai lệnh, có thể bị chen giữa. Tránh lệnh O(N) trên tập lớn — thay `KEYS *` bằng `SCAN` để chia nhỏ. Dùng **pipeline** gửi nhiều lệnh trong một lượt mạng để không phải chờ RTT cho từng lệnh.",
    participants: [
      { name: "Client", role: "Gửi lệnh qua kết nối TCP." },
      {
        name: "Hàng đợi lệnh",
        role: "Lệnh từ mọi kết nối được xếp hàng theo thứ tự đến.",
      },
      {
        name: "Event loop",
        role: "Một luồng duy nhất chạy từng lệnh tới khi xong.",
      },
      { name: "Bộ nhớ", role: "Dữ liệu trong RAM, chỉ event loop được sửa." },
    ],
    whenToUse: [
      "Cần cập nhật nguyên tử mà không muốn quản lý khoá.",
      "Gửi hàng loạt lệnh (nạp dữ liệu, đọc nhiều key) — dùng pipeline.",
      "Duyệt keyspace lớn — dùng SCAN, HSCAN, SSCAN thay vì KEYS.",
    ],
    pros: [
      "Không có race bên trong server, không cần khoá.",
      "Code server đơn giản, độ trễ ổn định khi lệnh nhỏ.",
      "Pipeline giảm mạnh thời gian chờ mạng.",
    ],
    cons: [
      "Một lệnh chậm chặn tất cả client.",
      "Chỉ dùng một nhân CPU cho việc thực thi lệnh (I/O có thể đa luồng).",
      "Chuỗi nhiều lệnh vẫn không nguyên tử — cần MULTI hoặc Lua.",
    ],
    related: ["data-types", "transactions-lua", "cluster"],
    diagram: {
      width: 1000,
      height: 420,
      zones: [],
      nodes: [
        N("ca", "Client A", "client", 20, 40, { w: 130 }),
        N("cb", "Client B", "client", 20, 182, { w: 130 }),
        N("cc", "Client C", "client", 20, 324, { w: 130 }),
        N("q", "Hàng đợi lệnh", "queue", 270, 182, {
          w: 170,
          sub: "trong Redis",
        }),
        N("loop", "Event loop", "function", 560, 182, {
          w: 170,
          focal: true,
          sub: "1 luồng",
        }),
        N("mem", "Bộ nhớ", "store", 860, 182, { w: 120, sub: "RAM" }),
      ],
      edges: [
        E("e1", "ca", "q", "sync", { via: 205, toAt: 198 }),
        E("e2", "cb", "q"),
        E("e3", "cc", "q", "sync", { via: 205, toAt: 222 }),
        E("e4", "q", "loop"),
        E("e5", "loop", "mem", "data"),
      ],
    },
    flow: [
      {
        title: "Mọi lệnh vào một hàng",
        text: "A và B cùng muốn cộng lượt xem bằng cách `GET` rồi `SET`. Lệnh của hai client xếp vào cùng một hàng và được đọc xen kẽ: cả hai cùng thấy `views = 0`.",
        hops: [
          req("e1", "A: GET views"),
          req("e2", "B: GET views"),
          req("e4", "lần lượt"),
          res("e1", "0"),
          res("e2", "0"),
        ],
        badges: { mem: "views = 0" },
      },
      {
        title: "Hai lệnh SET ghi đè nhau",
        text: "A ghi `SET views 1`, B cũng ghi `SET views 1`. Mỗi lệnh đều nguyên tử, nhưng cặp GET + SET thì không — một lượt cộng bị mất.",
        hops: [
          req("e1", "A: SET views 1"),
          req("e2", "B: SET views 1"),
          fail("e5", "ghi đè"),
        ],
        badges: { mem: "views = 1 ✗" },
      },
      {
        title: "INCR: đọc-cộng-ghi trong một lệnh",
        text: "Gộp thành một lệnh `INCR` thì event loop chạy trọn lệnh của A rồi mới tới B. Kết quả đúng là 2, không cần khoá nào.",
        hops: [
          req("e1", "A: INCR"),
          req("e2", "B: INCR"),
          req("e5", "+1 rồi +1"),
        ],
        badges: { mem: "views = 2 ✓" },
      },
      {
        title: "Lệnh chậm chặn cả hàng",
        text: "C gửi `KEYS *` quét 1 triệu key mất 80ms. Trong lúc đó `GET b` của A dù chỉ tốn 10µs vẫn phải chờ: xong sau 80.02ms.",
        hops: [
          req("e3", "C: KEYS *"),
          req("e4", "KEYS * · 80ms"),
          fail("e1", "GET b chờ 80.02ms", true),
        ],
        badges: { loop: "bận 80ms", q: "GET b, INCR c chờ" },
      },
      {
        title: "Chia nhỏ bằng SCAN",
        text: "`SCAN` trả về từng đợt kèm con trỏ. Mỗi đợt 10ms, giữa các đợt lệnh khác được chạy: `GET b` xong sau 10.02ms thay vì 80.02ms.",
        hops: [
          req("e3", "SCAN 0 COUNT 1000"),
          res("e3", "cursor + 1 đợt"),
          req("e1", "GET b"),
          res("e1", "10.02ms"),
        ],
        badges: { loop: "SCAN #1 · 10ms" },
      },
      {
        title: "Pipeline: 100 lệnh, 1 lượt mạng",
        text: "Gửi từng lệnh thì mỗi lệnh tốn một RTT 1ms: 100 lệnh mất 101ms. Pipeline gửi cả 100 lệnh rồi đọc 100 kết quả một lần: 2ms, nhanh ~50 lần.",
        hops: [
          req("e1", "100 × SET"),
          req("e4", "100 lệnh liền"),
          res("e1", "100 × OK"),
        ],
        badges: { ca: "2ms thay vì 101ms" },
      },
    ],
  },
  {
    slug: "transactions-lua",
    name: "Transactions & Lua",
    viName: "Giao dịch và script Lua",
    group: "core",
    intent:
      "Gom nhiều lệnh thành một khối chạy liền mạch: MULTI/EXEC xếp lệnh rồi chạy một lượt, WATCH huỷ khối nếu dữ liệu đã đổi, còn script Lua kiểm tra và ghi trong cùng một lệnh nguyên tử.",
    analogy:
      'Bạn đọc thấy còn 1 vé, nhưng tới lúc trả tiền thì người khác đã mua. WATCH giống quầy vé báo "giá đã thay đổi, mời xem lại"; Lua giống nhờ chính nhân viên quầy vừa kiểm tra vừa xé vé trong một động tác.',
    problem:
      'Logic "đọc tồn kho → nếu còn thì trừ và ghi người mua" cần nhiều lệnh. Giữa lúc đọc và lúc ghi, client khác có thể chen vào khiến bán quá số vé — dù mỗi lệnh riêng lẻ đều nguyên tử.',
    solution:
      "`MULTI` mở khối, các lệnh sau đó được **xếp hàng**, `EXEC` chạy cả khối liền một mạch. `WATCH key` trước `MULTI` biến khối thành khoá lạc quan: nếu key bị sửa trước `EXEC` thì `EXEC` trả `(nil)` và client thử lại. Lưu ý: lệnh lỗi trong khối **không** rollback các lệnh khác. Khi cần rẽ nhánh theo dữ liệu, dùng **script Lua** (`EVAL`): cả script chạy nguyên tử trên server.",
    participants: [
      { name: "Client", role: "Gửi WATCH, MULTI, các lệnh, EXEC hoặc EVAL." },
      {
        name: "Redis",
        role: "Xếp hàng lệnh trong MULTI, kiểm tra key WATCH khi EXEC, chạy Lua nguyên tử.",
      },
      { name: "stock / buyers", role: "Dữ liệu được đọc và ghi." },
    ],
    whenToUse: [
      "Cần đọc rồi ghi có điều kiện (tồn kho, số dư) — WATCH hoặc Lua.",
      "Nhiều lệnh ghi phải cùng xảy ra (chuyển điểm giữa hai key).",
      "Logic rẽ nhánh theo giá trị — Lua gọn và nhanh hơn WATCH + thử lại.",
    ],
    pros: [
      "Khối lệnh không bị client khác chen giữa.",
      "WATCH không giữ khoá, không chặn ai.",
      "Lua giảm số lượt mạng, chạy nguyên tử.",
    ],
    cons: [
      "Không có rollback: lệnh lỗi ở giữa vẫn để lại các lệnh đã chạy.",
      "WATCH phải thử lại khi tranh chấp cao.",
      "Script Lua chậm cũng chặn cả server như mọi lệnh khác.",
    ],
    related: ["event-loop", "distributed-lock", "rate-limiter"],
    diagram: {
      width: 900,
      height: 380,
      zones: [],
      nodes: [
        N("an", "Client an", "client", 20, 60, { w: 140 }),
        N("binh", "Client binh", "client", 20, 264, { w: 140 }),
        N("redis", "Redis", "service", 340, 162, {
          w: 180,
          focal: true,
          sub: "MULTI · EXEC · EVAL",
        }),
        N("stock", "stock", "store", 700, 60, { w: 170, sub: "số vé còn" }),
        N("buyers", "buyers", "store", 700, 264, {
          w: 170,
          sub: "danh sách mua",
        }),
      ],
      edges: [
        E("e1", "an", "redis", "sync", { via: 305, toAt: 178 }),
        E("e2", "binh", "redis", "sync", { via: 305, toAt: 202 }),
        E("e3", "redis", "stock", "data", { fromAt: 178, via: 610 }),
        E("e4", "redis", "buyers", "data", { fromAt: 202, via: 610 }),
      ],
    },
    flow: [
      {
        title: "Cả hai cùng thấy còn 1 vé",
        text: "an và binh đọc `GET stock` gần như cùng lúc, cả hai nhận `1` và quyết định mua.",
        hops: [
          req("e1", "GET stock"),
          req("e2", "GET stock"),
          res("e1", "1"),
          res("e2", "1"),
        ],
        badges: { stock: "1" },
      },
      {
        title: "Không WATCH: bán quá số vé",
        text: 'Mỗi người gửi `MULTI · DECR stock · RPUSH buyers · EXEC`. Khối chạy liền mạch nhưng điều kiện "còn vé" đã được kiểm tra từ trước — kết quả stock = −1, hai người mua.',
        hops: [
          req("e1", "MULTI … EXEC"),
          req("e3", "DECR → 0"),
          req("e2", "MULTI … EXEC"),
          fail("e3", "DECR → −1"),
          fail("e4", "an, binh"),
        ],
        badges: { stock: "−1 ✗", buyers: "an, binh" },
      },
      {
        title: "WATCH: khoá lạc quan",
        text: "Làm lại với `WATCH stock` trước khi đọc. an `EXEC` trước: stock = 0, buyers = [an]. Redis ghi nhận stock đã đổi phiên bản.",
        hops: [
          req("e1", "WATCH … EXEC"),
          req("e3", "DECR → 0"),
          req("e4", "RPUSH an"),
          res("e1", "[0 | 1]"),
        ],
        badges: { stock: "0 · đã đổi", buyers: "an" },
      },
      {
        title: "EXEC của binh bị huỷ",
        text: "Key binh đang WATCH đã bị sửa, nên cả khối bị bỏ và `EXEC` trả `(nil)`. binh thử lại: `GET stock` → 0, hết vé.",
        hops: [req("e2", "EXEC"), fail("e2", "(nil) — huỷ", true)],
        badges: { stock: "0", buyers: "an", binh: "thử lại → hết vé" },
      },
      {
        title: "Lỗi giữa khối không rollback",
        text: '`MULTI · SET a 1 · INCR name · SET b 2 · EXEC` với `name = "An"`: lệnh giữa lỗi nhưng `a` và `b` vẫn được ghi. Redis chỉ đảm bảo không bị chen ngang, không đảm bảo all-or-nothing.',
        hops: [req("e1", "MULTI: 3 lệnh"), res("e1", "[OK | ERR | OK]")],
        badges: { redis: "a=1 · b=2 vẫn ghi" },
      },
      {
        title: "Lua: kiểm tra và trừ trong một lệnh",
        text: "Script `if GET stock > 0 then DECR; RPUSH; return 1 end return 0` chạy nguyên tử trên server. an nhận 1, binh nhận 0 — không cần WATCH, không phải thử lại.",
        hops: [
          req("e1", "EVAL buy an"),
          req("e3", "1 → 0"),
          req("e4", "an"),
          res("e1", "1"),
          req("e2", "EVAL buy binh"),
          res("e2", "0"),
        ],
        badges: { stock: "0", buyers: "an" },
      },
    ],
  },
  {
    slug: "ttl-eviction",
    name: "TTL & Eviction",
    viName: "Hạn dùng và đuổi key",
    group: "core",
    intent:
      "Key có thể tự hết hạn sau một khoảng thời gian; khi bộ nhớ chạm `maxmemory`, Redis chọn key để đuổi theo chính sách LRU hoặc LFU.",
    analogy:
      "Tủ lạnh có hạn sử dụng trên từng hộp: hộp quá hạn bị vứt khi bạn mở ra lấy, và thỉnh thoảng có người dọn tủ. Khi tủ đầy, bạn bỏ món lâu không đụng tới (LRU) hoặc món ít ai ăn (LFU).",
    problem:
      "Cache không có hạn dùng sẽ giữ dữ liệu cũ mãi và phình tới hết RAM. Kiểm tra hạn của mọi key liên tục thì tốn CPU; còn khi đầy bộ nhớ mà đuổi sai key thì tỉ lệ trúng cache tụt.",
    solution:
      "`SET key value EX 10` gắn hạn dùng. Redis xoá key hết hạn theo hai cách: **lười** — khi có lệnh đọc mới kiểm tra; **chủ động** — 10 lần/giây lấy mẫu 20 key có TTL, xoá key hết hạn, nếu hơn 25% hết hạn thì lặp lại. Khi đầy `maxmemory`, chính sách `allkeys-lru` đuổi key lâu chưa dùng, `allkeys-lfu` đuổi key ít dùng (cả hai đều xấp xỉ bằng lấy mẫu).",
    participants: [
      { name: "App", role: "Ghi key kèm TTL, đọc key." },
      {
        name: "Redis",
        role: "Kiểm tra hạn khi đọc, kích hoạt đuổi key khi chạm maxmemory.",
      },
      {
        name: "Active expire",
        role: "Vòng nền lấy mẫu key có TTL để xoá key hết hạn mà không ai đọc.",
      },
      {
        name: "Eviction",
        role: "Chọn nạn nhân theo maxmemory-policy (LRU, LFU, TTL…).",
      },
    ],
    whenToUse: [
      "Cache, session, mã OTP — mọi dữ liệu tạm nên có TTL.",
      "Dùng Redis thuần làm cache: đặt maxmemory + allkeys-lru/lfu.",
      "Có vài key rất nóng giữa nhiều key thường — LFU giữ chúng tốt hơn.",
    ],
    pros: [
      "Dọn dữ liệu cũ tự động, không cần job riêng.",
      "Xoá lười + lấy mẫu tốn rất ít CPU.",
      "Bộ nhớ có trần, không làm sập máy.",
    ],
    cons: [
      "Key hết hạn có thể vẫn chiếm RAM một lúc tới khi bị lấy mẫu.",
      "LRU/LFU chỉ xấp xỉ, đôi khi đuổi nhầm.",
      "Chính sách noeviction làm lệnh ghi lỗi khi đầy.",
    ],
    related: ["data-types", "cache-aside", "persistence"],
    diagram: {
      width: 820,
      height: 450,
      zones: [],
      nodes: [
        N("app", "App", "client", 20, 212, { w: 120 }),
        N("redis", "Redis", "service", 260, 212, {
          w: 170,
          focal: true,
          sub: "maxmemory",
        }),
        N("ks", "Keyspace", "store", 600, 212, {
          w: 190,
          sub: "dữ liệu + hạn dùng",
        }),
        N("cycle", "Active expire", "function", 600, 20, {
          w: 190,
          sub: "10 lần/giây",
        }),
        N("evict", "Eviction", "function", 600, 370, {
          w: 190,
          sub: "allkeys-lru / lfu",
        }),
      ],
      edges: [
        E("e1", "app", "redis"),
        E("e2", "redis", "ks", "data"),
        E("e3", "cycle", "ks", "control"),
        E("e4", "evict", "ks", "control"),
        E("e5", "redis", "evict", "control", {
          fromSide: "bottom",
          toSide: "left",
        }),
      ],
    },
    flow: [
      {
        title: "SET kèm hạn dùng",
        text: "`SET session:42 an EX 10` lúc t=0: Redis lưu giá trị cùng thời điểm hết hạn t=10.",
        hops: [req("e1", "SET … EX 10"), req("e2", "hạn t=10")],
        badges: { ks: "session:42 · TTL 10s" },
      },
      {
        title: "Đọc trước hạn",
        text: 'Lúc t=5, `GET` trả `"an"` và `TTL` cho biết còn 5 giây.',
        hops: [
          req("e1", "GET (t=5)"),
          req("e2", "còn hạn"),
          res("e1", '"an" · TTL 5s'),
        ],
        badges: { ks: "session:42 · TTL 5s" },
      },
      {
        title: "Xoá lười khi đọc",
        text: "Lúc t=12 key đã quá hạn. Ngay khi `GET` chạm tới, Redis xoá key và trả `(nil)`.",
        hops: [
          req("e1", "GET (t=12)"),
          fail("e2", "hết hạn → xoá"),
          res("e1", "(nil)"),
        ],
        badges: { ks: "session:42 đã xoá" },
      },
      {
        title: "Xoá chủ động theo mẫu",
        text: "40 key tạm, 30 key đã hết hạn nhưng không ai đọc. Vòng nền lấy mẫu 20 key: 15 hết hạn (75% > 25%) → quét tiếp; lần 2 cũng 75%; lần 3 lấy 10 key, 0% → dừng. Còn 10 key.",
        hops: [
          ev("e3", "mẫu 20: 75% hết hạn"),
          ev("e3", "mẫu 20: 75% hết hạn"),
          ev("e3", "mẫu 10: 0% → dừng"),
        ],
        badges: { cycle: "> 25% → lặp", ks: "40 → 10 key" },
      },
      {
        title: "Đầy bộ nhớ: LRU đuổi key nóng",
        text: "`maxmemory` = 3 key. Sau `GET a ×4`, `GET b`, `GET c` rồi `SET d`: LRU đuổi `a` vì lâu nhất chưa dùng — dù `a` là key được đọc nhiều nhất. `GET a` sau đó trượt.",
        hops: [req("e1", "SET d"), req("e5", "cần chỗ"), fail("e4", "đuổi a")],
        badges: { evict: "LRU: a cũ nhất", ks: "b, c, d" },
      },
      {
        title: "LFU giữ lại key hay dùng",
        text: "Cùng chuỗi truy cập với `allkeys-lfu`: `a` dùng 5 lần, `b` và `c` chỉ 2 lần → đuổi `b` (hoà thì chọn key cũ hơn). `GET a` vẫn trúng.",
        hops: [
          req("e1", "SET d"),
          req("e5", "cần chỗ"),
          fail("e4", "đuổi b"),
          res("e1", "GET a → hit"),
        ],
        badges: { evict: "LFU: b ít dùng", ks: "a, c, d" },
      },
    ],
  },
];
