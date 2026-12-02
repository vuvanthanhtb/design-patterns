/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

import { E, ev, fail, N, req, res } from "../arch/helpers";
import type { RedisLesson } from "./types";

export const patternLessons: RedisLesson[] = [
  {
    slug: "cache-aside",
    name: "Cache-Aside",
    viName: "Đệm dữ liệu cạnh database",
    group: "patterns",
    intent:
      "App đọc Redis trước; trượt thì đọc database rồi ghi kết quả vào Redis kèm TTL. Khi ghi, cập nhật database rồi xoá key trong cache.",
    analogy:
      "Bạn để sẵn tờ giá trên quầy. Khách hỏi thì nhìn tờ giá; không có thì chạy vào kho tra rồi ghi tờ mới. Khi đổi giá, sửa sổ kho rồi xé tờ cũ đi — lần sau tự viết lại.",
    problem:
      "Database chậm (~50ms) và đắt khi bị đọc liên tục cùng một dữ liệu nóng. Thêm cache lại sinh vấn đề mới: dữ liệu cũ sau khi ghi, hàng loạt request cùng ập vào DB khi key nóng hết hạn (stampede), và nhiều key hết hạn cùng lúc.",
    solution:
      "**Đọc**: `GET` → trượt thì `SELECT` → `SET key value EX 60`. **Ghi**: `UPDATE` DB rồi `DEL key` (xoá thay vì sửa cache để tránh hai lần ghi chạy đua). **Chống stampede**: request trượt đầu tiên giành khoá `SET lock NX EX 5` rồi mới đọc DB, các request khác chờ ngắn và đọc lại cache. **Chống hết hạn đồng loạt**: cộng TTL một khoảng ngẫu nhiên (jitter).",
    participants: [
      {
        name: "App",
        role: "Chứa logic cache-aside: đọc cache, nạp DB, xoá khi ghi.",
      },
      {
        name: "Redis",
        role: "Giữ bản sao nóng kèm TTL; giữ khoá chống stampede.",
      },
      { name: "Database", role: "Nguồn sự thật, chậm hơn nhiều." },
    ],
    whenToUse: [
      "Đọc nhiều, ghi ít; chấp nhận dữ liệu cũ trong khoảng TTL.",
      "Dữ liệu tốn công tính (trang sản phẩm, hồ sơ, kết quả tổng hợp).",
      "Muốn cache sập thì app vẫn chạy (chỉ chậm hơn).",
    ],
    pros: [
      "Chỉ cache dữ liệu thực sự được đọc.",
      "Cache sập không làm mất dữ liệu.",
      "Đơn giản, áp dụng được với mọi database.",
    ],
    cons: [
      "Lần đọc đầu sau mỗi lần xoá/hết hạn luôn chậm.",
      "Vẫn có cửa sổ nhỏ đọc dữ liệu cũ giữa UPDATE và DEL.",
      "Phải tự xử lý stampede, hết hạn đồng loạt, key không tồn tại.",
    ],
    related: ["ttl-eviction", "distributed-lock", "data-types"],
    diagram: {
      width: 810,
      height: 420,
      zones: [],
      nodes: [
        N("user", "Người dùng", "client", 20, 182, { w: 130 }),
        N("app", "App server", "service", 300, 182, {
          w: 160,
          focal: true,
          sub: "cache-aside",
        }),
        N("redis", "Redis", "cache", 610, 60, { w: 170, sub: "SET … EX 60" }),
        N("db", "Database", "db", 610, 304, { w: 170, sub: "~50ms" }),
      ],
      edges: [
        E("e1", "user", "app"),
        E("e2", "app", "redis", "sync", { fromAt: 198, via: 535 }),
        E("e3", "app", "db", "sync", { fromAt: 222, via: 535 }),
      ],
    },
    flow: [
      {
        title: "Đọc: thử cache trước",
        text: "Người dùng xem sản phẩm 7. App hỏi `GET sp:7` — cache còn trống nên trượt.",
        hops: [
          req("e1", "GET /sp/7"),
          req("e2", "GET sp:7"),
          fail("e2", "miss", true),
        ],
      },
      {
        title: "Trượt → đọc DB, ghi lại cache",
        text: "App đọc DB (~50ms) được 120000, ghi `SET sp:7 120000 EX 60` rồi trả kết quả.",
        hops: [
          req("e3", "SELECT"),
          res("e3", "120000"),
          req("e2", "SET sp:7 EX 60"),
          res("e1", "120000"),
        ],
        badges: { redis: "sp:7 · TTL 60s" },
      },
      {
        title: "Lần sau trúng cache",
        text: "Request tiếp theo đọc thẳng từ Redis (~1ms); database không bị hỏi.",
        hops: [
          req("e1", "GET /sp/7"),
          req("e2", "GET sp:7"),
          res("e2", "hit ~1ms"),
          res("e1", "120000"),
        ],
        badges: { redis: "sp:7 · TTL 60s", db: "không bị hỏi" },
      },
      {
        title: "Ghi: cập nhật DB rồi xoá cache",
        text: "Đổi giá thành 99000. Nếu quên xoá cache, người dùng vẫn thấy 120000 tới khi hết TTL. Đúng cách: `UPDATE` DB rồi `DEL sp:7`; lần đọc sau tự nạp 99000.",
        hops: [req("e3", "UPDATE 99000"), req("e2", "DEL sp:7")],
        badges: { redis: "sp:7 đã xoá", db: "99000" },
      },
      {
        title: "Stampede: 50 request cùng trượt",
        text: "Key nóng vừa hết hạn, 50 request ập tới cùng lúc. Không có bảo vệ thì cả 50 cùng đọc DB.",
        hops: [
          req("e2", "50 × GET"),
          fail("e2", "50 × miss", true),
          fail("e3", "50 × SELECT"),
        ],
        badges: { db: "50 truy vấn ✗", redis: "sp:7 hết hạn" },
      },
      {
        title: "Khoá NX: chỉ một request đọc DB",
        text: "Request trượt đầu tiên giành `SET lock:sp:7 1 NX EX 5`, đọc DB và nạp lại cache. 49 request còn lại không giành được khoá, chờ ngắn rồi đọc lại: đều trúng cache.",
        hops: [
          req("e2", "SET lock NX"),
          req("e3", "1 × SELECT"),
          req("e2", "SET sp:7"),
          res("e1", "49 × hit"),
        ],
        badges: { db: "1 truy vấn", redis: "lock:sp:7 · sp:7" },
      },
      {
        title: "TTL ngẫu nhiên tránh hết hạn đồng loạt",
        text: "1000 key nạp cùng lúc với `EX 3600` sẽ cùng hết hạn trong 1 phút. Cộng ±360 giây theo hash của key: rải ra 13 phút, phút đông nhất chỉ 95 key.",
        hops: [ev("e2", "EX 3600 ± 360")],
        badges: { redis: "13 phút · đỉnh 95 key" },
      },
    ],
  },
  {
    slug: "distributed-lock",
    name: "Distributed Lock",
    viName: "Khoá phân tán",
    group: "patterns",
    intent:
      "Nhiều tiến trình dùng chung một key Redis làm khoá: `SET key token NX PX ttl` để giành, script Lua so token để nhả, và fencing token để kho dữ liệu chặn người giữ khoá đã hết hạn.",
    analogy:
      "Chìa khoá phòng họp kèm thẻ ghi tên và giờ trả. Hết giờ thì lễ tân phát chìa cho người khác. Người cũ quay lại không được tự ý thu chìa của người mới, và phòng chỉ nhận người có số thẻ mới nhất.",
    problem:
      "Nhiều instance cùng xử lý một đơn hàng (cron chạy trùng, retry) gây trùng lặp. Khoá không có hạn thì kẹt mãi khi tiến trình chết; khoá có hạn thì tiến trình bị treo (GC pause) có thể vẫn tưởng mình giữ khoá sau khi khoá đã chuyển cho người khác.",
    solution:
      "Giành khoá: `SET lock:order-7 <token ngẫu nhiên> NX PX 3000` — chỉ thành công khi chưa ai giữ, tự hết hạn nếu người giữ chết. Nhả khoá: script Lua **so token rồi mới DEL**, để không xoá nhầm khoá của người khác. Với tác vụ quan trọng, mỗi lần cấp khoá kèm **fencing token** tăng dần (`INCR`); kho dữ liệu từ chối mọi lệnh ghi mang token nhỏ hơn token lớn nhất đã thấy.",
    participants: [
      { name: "Client A, B", role: "Giành khoá, làm việc, nhả khoá." },
      {
        name: "Redis",
        role: "Giữ key khoá kèm token và TTL; cấp fencing token.",
      },
      { name: "Kho dữ liệu", role: "Kiểm tra fencing token trước khi ghi." },
    ],
    whenToUse: [
      "Tránh làm trùng việc tốn kém (gửi email, chạy job) — hiệu quả là chính.",
      "Cần đúng tuyệt đối (trừ tiền) — bắt buộc thêm fencing token hoặc ràng buộc ở DB.",
      "Khoá ngắn hạn giữa các instance của cùng một dịch vụ.",
    ],
    pros: [
      "Đơn giản, nhanh, chỉ cần một lệnh SET.",
      "Tự giải phóng khi người giữ chết.",
      "Token + Lua ngăn xoá nhầm khoá.",
    ],
    cons: [
      "TTL và GC pause khiến hai bên có thể cùng tưởng mình giữ khoá.",
      "Một node Redis sập/failover có thể làm mất khoá.",
      "Phải chọn TTL đủ dài cho việc cần làm, hoặc gia hạn định kỳ.",
    ],
    related: ["transactions-lua", "cache-aside", "sentinel"],
    diagram: {
      width: 860,
      height: 400,
      zones: [],
      nodes: [
        N("a", "Client A", "client", 20, 40, { w: 140 }),
        N("b", "Client B", "client", 20, 300, { w: 140 }),
        N("redis", "Redis", "service", 330, 170, {
          w: 180,
          focal: true,
          sub: "lock:order-7",
        }),
        N("store", "Kho dữ liệu", "db", 650, 170, {
          w: 170,
          sub: "fencing token",
        }),
      ],
      edges: [
        E("e1", "a", "redis", "sync", { fromAt: 80, via: 245, toAt: 186 }),
        E("e2", "b", "redis", "sync", { fromAt: 316, via: 245, toAt: 210 }),
        E("e3", "a", "store", "sync", {
          fromAt: 56,
          toSide: "top",
          toAt: 735,
        }),
        E("e4", "b", "store", "sync", {
          fromAt: 340,
          toSide: "bottom",
          toAt: 735,
        }),
      ],
    },
    flow: [
      {
        title: "A giành khoá",
        text: "t=0: A gửi `SET lock:order-7 tokA NX PX 3000`. Chưa ai giữ nên nhận `OK`; khoá tự hết hạn sau 3 giây.",
        hops: [req("e1", "SET … tokA NX PX 3000"), res("e1", "OK")],
        badges: { redis: "tokA · 3s" },
      },
      {
        title: "B phải chờ",
        text: "t=100: B thử cùng lệnh, nhận `(nil)` vì A đang giữ.",
        hops: [req("e2", "SET … tokB NX"), fail("e2", "(nil)", true)],
        badges: { redis: "tokA" },
      },
      {
        title: "A treo, khoá hết hạn, B giành được",
        text: "t=200: A bị GC pause 4 giây. Khoá hết hạn lúc t=3000; t=3100 B giành được khoá với tokB. A không hề biết.",
        hops: [req("e2", "SET … tokB NX"), res("e2", "OK")],
        down: ["a"],
        badges: { a: "GC pause 4s", redis: "tokB · 3s" },
      },
      {
        title: "DEL thường: xoá nhầm khoá của B",
        text: "t=4200: A tỉnh dậy, làm xong việc và gửi `DEL lock:order-7` — xoá mất khoá của B. t=4300 C giành được khoá: B và C cùng tưởng mình đang giữ.",
        hops: [fail("e1", "DEL lock:order-7")],
        badges: { redis: "khoá của B bị xoá ✗", b: "vẫn tưởng giữ khoá" },
      },
      {
        title: "Nhả an toàn bằng Lua",
        text: "Làm lại với script `if GET == ARGV[1] then DEL end`: token tokA không khớp tokB nên trả 0, khoá của B còn nguyên và C nhận `(nil)`.",
        hops: [req("e1", "EVAL so tokA"), res("e1", "0 — không phải của A")],
        badges: { redis: "tokB còn nguyên" },
      },
      {
        title: "Fencing token chặn lệnh ghi cũ",
        text: "Mỗi lần cấp khoá kèm `INCR fence:order-7`: A nhận 33, B nhận 34. B ghi với 34 → chấp nhận. A ghi muộn với 33 → kho từ chối vì đã thấy 34.",
        hops: [req("e4", "ghi · token 34"), fail("e3", "ghi · token 33")],
        badges: { store: "chặn token 33" },
      },
    ],
  },
  {
    slug: "rate-limiter",
    name: "Rate Limiter",
    viName: "Giới hạn tần suất",
    group: "patterns",
    intent:
      "Đếm request của mỗi người dùng trong Redis để chặn khi vượt hạn mức: cửa sổ cố định bằng INCR + EXPIRE, hoặc cửa sổ trượt chính xác bằng Sorted Set.",
    analogy:
      'Quầy phát số chỉ cho mỗi người 5 lượt mỗi giờ. Đếm theo giờ đồng hồ thì ai đứng sát 8:59 và 9:00 được tới 10 lượt liền; đếm theo "60 phút vừa qua" thì không lách được.',
    problem:
      "API bị một người dùng (hoặc bot) gọi dồn dập làm chậm cho tất cả. Bộ đếm trong RAM của từng instance không dùng chung được khi chạy nhiều instance sau load balancer.",
    solution:
      "**Cửa sổ cố định**: `INCR rl:u1:<phút>` (lần đầu thì `EXPIRE 60`), vượt 5 thì trả 429 — rẻ, một số đếm mỗi cửa sổ, nhưng cho lọt gấp đôi ở biên cửa sổ. **Cửa sổ trượt (log)**: Sorted Set lưu mốc thời gian mỗi request; mỗi lần gọi `ZREMRANGEBYSCORE` bỏ mốc cũ hơn 60s, `ZCARD` đếm, còn chỗ thì `ZADD` — chính xác nhưng tốn bộ nhớ theo số request. Gói các bước trong **script Lua** để nguyên tử.",
    participants: [
      { name: "Người dùng", role: "Gửi request." },
      {
        name: "API Gateway",
        role: "Hỏi Redis trước khi chuyển tiếp; trả 429 khi vượt hạn mức.",
      },
      {
        name: "Redis",
        role: "Giữ bộ đếm/Sorted Set dùng chung cho mọi instance.",
      },
      { name: "Dịch vụ API", role: "Chỉ nhận request đã qua kiểm tra." },
    ],
    whenToUse: [
      "Chống lạm dụng API, brute-force đăng nhập, spam.",
      "Chia hạn mức theo người dùng, API key, IP.",
      "Nhiều instance cần chung một bộ đếm.",
    ],
    pros: [
      "Dùng chung cho mọi instance, nhanh (~1ms).",
      "Cửa sổ cố định cực rẻ; cửa sổ trượt chính xác.",
      "TTL tự dọn bộ đếm cũ.",
    ],
    cons: [
      "Cửa sổ cố định cho lọt gấp đôi ở biên.",
      "Sorted Set tốn bộ nhớ theo số request.",
      "Thêm một lượt gọi Redis cho mỗi request; Redis chậm thì API chậm.",
    ],
    related: ["data-types", "transactions-lua", "ttl-eviction"],
    diagram: {
      width: 780,
      height: 420,
      zones: [],
      nodes: [
        N("user", "Người dùng u1", "client", 20, 182, { w: 140 }),
        N("gw", "API Gateway", "gateway", 260, 182, {
          w: 170,
          focal: true,
          sub: "5 req / 60s",
        }),
        N("redis", "Redis", "cache", 580, 60, { w: 170, sub: "INCR / ZSET" }),
        N("api", "Dịch vụ API", "service", 580, 304, { w: 170 }),
      ],
      edges: [
        E("e1", "user", "gw"),
        E("e2", "gw", "redis", "sync", { fromAt: 198, via: 505 }),
        E("e3", "gw", "api", "sync", { fromAt: 222, via: 505 }),
      ],
    },
    flow: [
      {
        title: "Mỗi request hỏi Redis trước",
        text: "t=55: Gateway gửi `INCR rl:u1:0` (cửa sổ phút 0) và nhận 1 ≤ 5, chuyển tiếp request.",
        hops: [
          req("e1", "t=55"),
          req("e2", "INCR rl:u1:0"),
          res("e2", "1 ≤ 5"),
          req("e3", "chuyển tiếp"),
        ],
        badges: { redis: "rl:u1:0 = 1" },
      },
      {
        title: "Đủ 5 lần trong cửa sổ",
        text: "t=56‥59 thêm 4 request; bộ đếm lên 5, vẫn trong hạn mức.",
        hops: [
          req("e1", "t=56‥59"),
          req("e2", "INCR ×4"),
          res("e2", "5"),
          req("e3", "4 request"),
        ],
        badges: { redis: "rl:u1:0 = 5" },
      },
      {
        title: "Lỗ hổng ở biên cửa sổ",
        text: "t=60‥64 đã sang phút 1: khoá mới `rl:u1:1` bắt đầu lại từ 1. Cửa sổ cố định cho qua thêm 5 — tổng 10 request trong 10 giây, gấp đôi hạn mức.",
        hops: [
          req("e1", "t=60‥64"),
          req("e2", "INCR rl:u1:1"),
          res("e2", "1‥5"),
          fail("e3", "thêm 5 request"),
        ],
        badges: { gw: "10 request / 10s ✗" },
      },
      {
        title: "Cửa sổ trượt bằng Sorted Set",
        text: "Thay bằng Sorted Set chứa mốc thời gian: tại t=60, `ZREMRANGEBYSCORE` bỏ mốc ≤ 0, `ZCARD` còn 5 → trả 429. Cả t=60‥64 đều bị chặn.",
        hops: [
          req("e1", "t=60‥64"),
          req("e2", "ZREMRANGE · ZCARD"),
          res("e2", "5 trong 60s"),
          fail("e1", "429", true),
        ],
        badges: { redis: "ZSET: 55‥59" },
      },
      {
        title: "Mốc cũ trôi ra khỏi cửa sổ",
        text: "t=116: bỏ các mốc ≤ 56, còn 57, 58, 59 (3 < 5) → `ZADD 116` và cho qua. Cửa sổ cố định thì vẫn chặn vì `rl:u1:1` đã là 6.",
        hops: [
          req("e1", "t=116"),
          req("e2", "ZREMRANGE ≤ 56"),
          res("e2", "3 < 5 → ZADD"),
          req("e3", "cho qua"),
        ],
        badges: { redis: "ZSET: 57, 58, 59, 116" },
      },
    ],
  },
  {
    slug: "streams",
    name: "Pub/Sub & Streams",
    viName: "Phát tin và hàng đợi bền vững",
    group: "patterns",
    intent:
      "Pub/Sub phát tin tới ai đang nghe ngay lúc đó rồi quên; Stream lưu tin vào log có ID, chia việc cho consumer group và theo dõi tin chưa được xác nhận để giao lại.",
    analogy:
      "Pub/Sub là loa phát thanh: ai không có mặt thì lỡ. Stream là bảng giao việc có số thứ tự: mỗi việc được giao cho một người, làm xong thì ký nhận; ai ốm thì trưởng nhóm chuyển việc dở cho người khác.",
    problem:
      "Cần chuyển sự kiện giữa các dịch vụ. Pub/Sub nhanh nhưng subscriber khởi động lại là mất tin. Dùng List làm hàng đợi thì không đọc lại được, không có nhóm tiêu thụ và không biết tin nào đã xử lý xong.",
    solution:
      "**Pub/Sub**: `PUBLISH` trả về số subscriber đang nhận — không lưu, phù hợp thông báo tức thời. **Stream**: `XADD` nối tin vào log với ID tăng dần. `XREADGROUP` chia tin cho các consumer trong group; tin đã giao nằm trong **PEL** (pending entries list) tới khi `XACK`. Consumer sập thì `XAUTOCLAIM` chuyển tin chờ quá lâu cho consumer khác. Group mới có thể đọc lại từ đầu.",
    participants: [
      { name: "Order service", role: "PUBLISH hoặc XADD sự kiện đơn hàng." },
      {
        name: "Kênh Pub/Sub",
        role: "Phát tới subscriber đang kết nối, không lưu.",
      },
      { name: "Stream orders", role: "Log bền vững; giữ PEL cho từng group." },
      {
        name: "Consumer group",
        role: "Chia tin cho c1, c2; mỗi tin chỉ một consumer xử lý.",
      },
    ],
    whenToUse: [
      "Thông báo realtime, invalidate cache — Pub/Sub.",
      "Hàng đợi công việc cần at-least-once, chia tải — Stream + group.",
      "Event log nhẹ khi chưa cần Kafka.",
    ],
    pros: [
      "Pub/Sub cực nhanh, đơn giản.",
      "Stream có ack, giao lại, nhiều group độc lập, đọc lại lịch sử.",
      "Không cần thêm hạ tầng ngoài Redis.",
    ],
    cons: [
      "Pub/Sub mất tin khi subscriber offline.",
      "Stream nằm trong RAM — phải giới hạn bằng MAXLEN.",
      "At-least-once: consumer phải xử lý idempotent.",
    ],
    related: ["cache-aside", "replication", "event-loop"],
    diagram: {
      width: 790,
      height: 400,
      zones: [
        { id: "zg", label: "Group billing", x: 555, y: 16, w: 220, h: 232 },
      ],
      nodes: [
        N("prod", "Order service", "client", 20, 130, { w: 150 }),
        N("pubsub", "Kênh Pub/Sub", "queue", 280, 40, {
          w: 170,
          sub: "không lưu",
        }),
        N("stream", "Stream orders", "queue", 280, 220, {
          w: 170,
          focal: true,
          sub: "log bền vững",
        }),
        N("c1", "Consumer c1", "service", 575, 40, { w: 180 }),
        N("c2", "Consumer c2", "service", 575, 170, { w: 180 }),
        N("ana", "Group analytics", "service", 575, 310, { w: 180 }),
      ],
      edges: [
        E("e1", "prod", "pubsub", "async", { fromAt: 146, via: 225 }),
        E("e2", "prod", "stream", "async", { fromAt: 170, via: 225 }),
        E("e3", "pubsub", "c1", "async"),
        E("e4", "stream", "c1", "data", { fromAt: 236, via: 510, toAt: 82 }),
        E("e5", "stream", "c2", "data", { fromAt: 248, via: 530 }),
        E("e6", "stream", "ana", "data", { fromAt: 260, via: 510 }),
      ],
    },
    flow: [
      {
        title: "Pub/Sub: ai nghe lúc đó mới nhận",
        text: "`PUBLISH orders o1` trả 1 — chỉ c1 đang nghe. analytics đang khởi động lại nên mất o1 vĩnh viễn; khi quay lại nó chỉ nhận o2.",
        hops: [ev("e1", "PUBLISH o1"), ev("e3", "o1")],
        badges: { pubsub: "không lưu lại", ana: "offline → mất o1" },
      },
      {
        title: "Stream: XADD ghi vào log",
        text: "Chuyển sang Stream: `XADD orders * …` bốn lần, mỗi tin có ID tăng dần 1-0 … 4-0 và được giữ lại.",
        hops: [req("e2", "XADD o1‥o4")],
        badges: { stream: "1-0 … 4-0" },
      },
      {
        title: "Consumer group chia việc",
        text: "c1 và c2 gọi `XREADGROUP GROUP billing … COUNT 2 >`: c1 nhận 1-0, 2-0; c2 nhận 3-0, 4-0. Cả 4 tin vào PEL chờ xác nhận.",
        hops: [ev("e4", "1-0, 2-0"), ev("e5", "3-0, 4-0")],
        badges: { stream: "PEL: 4 tin" },
      },
      {
        title: "c1 xử lý xong → XACK",
        text: "c1 gửi `XACK orders billing 1-0 2-0` → 2. PEL còn 3-0, 4-0 thuộc c2.",
        hops: [res("e4", "XACK 1-0 2-0")],
        badges: { stream: "PEL: 3-0@c2, 4-0@c2" },
      },
      {
        title: "c2 sập trước khi ack",
        text: "c2 chết lúc t=300. Tin 3-0, 4-0 không mất: vẫn nằm trong PEL, idle tăng dần.",
        hops: [fail("e5", "không XACK", true)],
        down: ["c2"],
        badges: { stream: "PEL: 3-0, 4-0 · idle 60s" },
      },
      {
        title: "XAUTOCLAIM giao lại cho c1",
        text: "t=60000: c1 gọi `XAUTOCLAIM … min-idle 30000`, nhận 3-0, 4-0 (lần giao thứ 2), xử lý rồi `XACK`. PEL trống.",
        hops: [ev("e4", "3-0, 4-0 (lần 2)"), res("e4", "XACK")],
        down: ["c2"],
        badges: { stream: "PEL trống" },
      },
      {
        title: "Group mới đọc lại lịch sử",
        text: "Tạo group `analytics` từ ID 0: nó đọc đủ 1-0 … 4-0 dù các tin đã được billing xử lý — điều Pub/Sub không làm được.",
        hops: [ev("e6", "1-0 … 4-0")],
        badges: { ana: "đọc từ 0" },
      },
    ],
  },
];
