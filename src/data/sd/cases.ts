/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

import { E, ev, fail, N, req, res } from "../arch/helpers";
import type { SdLesson } from "./types";

export const caseLessons: SdLesson[] = [
  {
    slug: "url-shortener",
    name: "URL Shortener",
    viName: "Rút gọn URL",
    group: "cases",
    intent:
      "Thiết kế dịch vụ đổi URL dài thành mã ngắn và chuyển hướng hàng tỉ lượt mỗi ngày với độ trễ thấp.",
    analogy:
      "Tủ gửi đồ: đưa túi (URL dài), nhận lại thẻ số ngắn. Ai cầm thẻ đến quầy là lấy đúng túi; túi hay được lấy thì để sẵn ở kệ gần quầy.",
    problem:
      "Cần sinh mã ngắn, không trùng, khó đoán; lượng đọc (chuyển hướng) gấp ~100 lần lượng ghi; mã phải dùng được nhiều năm với hàng chục tỉ link.",
    solution:
      "Lấy một **ID duy nhất** (bộ đếm / Snowflake) rồi đổi sang **base62**: 6 ký tự cho 62⁶ ≈ 56,8 tỉ mã, không cần kiểm tra trùng. Lưu `code → url` trong DB key-value; chuyển hướng đọc qua **cache**. Trả `301` (trình duyệt nhớ) hoặc `302` (đếm được mọi lượt click).",
    participants: [
      {
        name: "Shortener API",
        role: "Tạo mã (POST) và chuyển hướng (GET /:code).",
      },
      { name: "ID generator", role: "Cấp ID không trùng cho mỗi link mới." },
      { name: "Redis cache", role: "Giữ các mã hay được truy cập." },
      { name: "URL DB", role: "Bảng code → URL, lượt click." },
    ],
    whenToUse: [
      "Bài phỏng vấn kinh điển: luyện ước lượng, chọn khoá, cache cho hệ đọc nhiều.",
      "Bất kỳ hệ nào cần ánh xạ mã ngắn → tài nguyên (mã mời, mã giảm giá).",
    ],
    pros: [
      "Base62 từ ID: không trùng, không cần thử lại.",
      "Đọc nhanh nhờ cache, dễ mở rộng ngang.",
      "Dữ liệu đơn giản, dễ shard theo code.",
    ],
    cons: [
      "ID tuần tự dễ đoán — cần xáo trộn nếu yêu cầu bảo mật.",
      "301 bị trình duyệt cache nên mất thống kê.",
      "Phải chống spam / link độc hại.",
    ],
    related: ["unique-id", "caching", "sharding"],
    diagram: {
      width: 760,
      height: 400,
      zones: [],
      nodes: [
        N("client", "Client", "client", 20, 172, { w: 140 }),
        N("api", "Shortener API", "service", 290, 172, { w: 170, focal: true }),
        N("idgen", "ID generator", "function", 570, 42, {
          w: 180,
          sub: "Snowflake / dải ID",
        }),
        N("cache", "Redis cache", "cache", 570, 172, {
          w: 180,
          sub: "code → URL",
        }),
        N("db", "URL DB", "db", 570, 302, { w: 180, sub: "code, url, clicks" }),
      ],
      edges: [
        E("e1", "client", "api"),
        E("e2", "api", "idgen", "sync", { via: 515 }),
        E("e3", "api", "cache", "data"),
        E("e4", "api", "db", "data", { via: 515 }),
      ],
    },
    flow: [
      {
        title: "Tạo link ngắn",
        text: "Lấy ID mới 1000000000, đổi sang base62 được `15FTGg`, lưu vào DB.",
        hops: [
          req("e1", "POST url dài"),
          req("e2", "next id"),
          res("e2", "1000000000"),
          req("e4", "INSERT 15FTGg"),
          res("e1", "201 /15FTGg"),
        ],
        badges: { api: "base62 → 15FTGg" },
      },
      {
        title: "Chống tạo trùng",
        text: "Cùng URL gửi lại: tra chỉ mục theo URL và trả mã cũ thay vì tốn thêm ID.",
        hops: [
          req("e1", "POST cùng url"),
          req("e4", "tìm theo url"),
          res("e4", "đã có 15FTGg"),
          res("e1", "200 /15FTGg"),
        ],
      },
      {
        title: "Chuyển hướng: cache MISS",
        text: "Lượt click đầu tiên: cache chưa có, đọc DB rồi lưu vào cache.",
        hops: [
          req("e1", "GET /15FTGg"),
          req("e3", "GET 15FTGg"),
          res("e3", "nil"),
          req("e4", "SELECT"),
          res("e1", "301 Location: …"),
        ],
        badges: { cache: "+15FTGg" },
      },
      {
        title: "Chuyển hướng: cache HIT",
        text: "Các lượt sau chỉ chạm Redis. Link phổ biến gần như không bao giờ chạm DB.",
        hops: [
          req("e1", "GET /15FTGg"),
          req("e3", "GET 15FTGg"),
          res("e3", "url"),
          res("e1", "301 · <5ms"),
        ],
        badges: { cache: "HIT" },
      },
      {
        title: "Mã không tồn tại",
        text: "Cache và DB đều không có → `404`. (Có thể dùng Bloom filter để chặn mã rác trước khi chạm DB.)",
        hops: [
          req("e1", "GET /zzzzzz"),
          req("e3", "MISS"),
          req("e4", "SELECT"),
          fail("e1", "404", true),
        ],
      },
    ],
  },
  {
    slug: "unique-id",
    name: "Unique ID Generator",
    viName: "Sinh ID phân tán",
    group: "cases",
    intent:
      "Sinh ID 64 bit không trùng trên nhiều máy mà không cần phối hợp, đồng thời tăng dần theo thời gian.",
    analogy:
      "Số vé xếp hàng ghép từ: giờ phút lấy số + số quầy + số thứ tự trong phút đó. Hai quầy phát cùng lúc vẫn không trùng vì số quầy khác nhau.",
    problem:
      "Cột `AUTO_INCREMENT` của một DB không dùng được khi dữ liệu đã shard ra nhiều máy. UUID 128 bit thì dài, không sắp theo thời gian nên làm phân mảnh chỉ mục B-tree.",
    solution:
      "**Snowflake**: ghép `41 bit thời gian (ms)` + `10 bit mã máy` + `12 bit số thứ tự trong ms`. Mỗi máy tự sinh tới 4096 ID/ms, không hỏi ai. ID tăng theo thời gian nên chèn vào chỉ mục luôn ở cuối. Đồng hồ chạy lùi thì phải từ chối.",
    participants: [
      {
        name: "Snowflake (thư viện)",
        role: "Chạy trong từng service, giữ lastMs và seq.",
      },
      {
        name: "Mã máy",
        role: "Cấp duy nhất cho mỗi tiến trình (cấu hình / ZooKeeper).",
      },
      {
        name: "Orders DB",
        role: "Dùng ID làm khoá chính, có thể shard theo ID.",
      },
    ],
    whenToUse: [
      "Khoá chính cho hệ đã shard hoặc nhiều vùng.",
      "Cần ID sắp được theo thời gian (bảng tin, log, tin nhắn).",
    ],
    pros: [
      "Không có điểm phối hợp trung tâm.",
      "64 bit, vừa kiểu BIGINT; sắp theo thời gian.",
      "Rất nhanh (hàng triệu ID/giây/máy).",
    ],
    cons: [
      "Phụ thuộc đồng hồ — NTP lùi giờ gây lỗi.",
      "Phải quản lý mã máy không trùng.",
      "Lộ thời điểm tạo và lưu lượng xấp xỉ.",
    ],
    related: ["url-shortener", "sharding"],
    diagram: {
      width: 880,
      height: 400,
      zones: [
        { id: "z1", label: "Máy 1", x: 245, y: 30, w: 430, h: 110 },
        { id: "z2", label: "Máy 2", x: 245, y: 270, w: 430, h: 110 },
      ],
      nodes: [
        N("lb", "Load balancer", "gateway", 20, 172, { w: 160 }),
        N("s1", "order-svc", "service", 260, 62, { sub: "worker = 1" }),
        N("s2", "order-svc", "service", 260, 302, { sub: "worker = 2" }),
        N("g1", "Snowflake", "function", 500, 62, {
          focal: true,
          sub: "41 · 10 · 12 bit",
        }),
        N("g2", "Snowflake", "function", 500, 302, { sub: "41 · 10 · 12 bit" }),
        N("db", "Orders DB", "db", 720, 172, { w: 140, sub: "khoá = ID" }),
      ],
      edges: [
        E("e1", "lb", "s1", "sync", { via: 215 }),
        E("e2", "lb", "s2", "sync", { via: 215 }),
        E("e3", "s1", "g1"),
        E("e4", "s2", "g2"),
        E("e5", "s1", "db", "data", {
          fromSide: "bottom",
          toSide: "left",
          toAt: 188,
        }),
        E("e6", "s2", "db", "data", {
          fromSide: "top",
          toSide: "left",
          toAt: 212,
        }),
      ],
    },
    flow: [
      {
        title: "Sinh ID tại chỗ",
        text: "order-svc gọi thư viện Snowflake ngay trong tiến trình: không có lượt mạng nào để lấy ID.",
        hops: [
          req("e1", "POST /orders"),
          req("e3", "next()"),
          res("e3", "…604096"),
          req("e5", "INSERT id"),
        ],
        badges: { g1: "T · máy 1 · seq 0" },
      },
      {
        title: "Cùng mili-giây: tăng seq",
        text: "Request thứ hai trong cùng ms nhận seq = 1. Mỗi máy sinh được tới 4096 ID trong một ms.",
        hops: [req("e3", "next()"), res("e3", "…604097")],
        badges: { g1: "T · máy 1 · seq 1" },
      },
      {
        title: "Máy khác, cùng lúc — không trùng",
        text: "Máy 2 sinh ID ở đúng ms đó; 10 bit mã máy khác nhau nên ID khác nhau mà không cần hỏi máy 1.",
        hops: [
          req("e2", "POST /orders"),
          req("e4", "next()"),
          res("e4", "…608192"),
          req("e6", "INSERT id"),
        ],
        badges: { g2: "T · máy 2 · seq 0" },
      },
      {
        title: "ID tăng theo thời gian",
        text: "Sang ms mới, seq quay về 0. Thời gian nằm ở các bit cao nên sắp theo ID cũng là sắp theo thời gian.",
        hops: [req("e3", "next()"), res("e3", "…798400")],
        badges: { g1: "T+1 · seq 0", db: "chèn cuối index" },
      },
      {
        title: "Đồng hồ chạy lùi",
        text: "NTP chỉnh giờ lùi 2ms: sinh tiếp có thể trùng ID cũ, nên thư viện từ chối cho tới khi đồng hồ vượt lastMs.",
        hops: [req("e3", "next()"), fail("e3", "lùi 2ms — từ chối", true)],
        badges: { g1: "NTP lùi giờ" },
      },
    ],
  },
  {
    slug: "news-feed",
    name: "News Feed",
    viName: "Bảng tin",
    group: "cases",
    intent:
      "Thiết kế bảng tin mạng xã hội: đăng bài nhanh, mở bảng tin tức thì, kể cả khi có tài khoản hàng triệu người theo dõi.",
    analogy:
      "Bưu tá phát báo tận nhà cho từng người đặt (fan-out khi ghi). Riêng tờ báo quá nhiều người đặt thì để ở sạp đầu ngõ, ai cần tự ra lấy (fan-out khi đọc).",
    problem:
      "Tính bảng tin lúc mở app (gom bài của mọi người mình theo dõi rồi sắp xếp) quá chậm. Dựng sẵn bảng tin cho mọi follower thì một bài của người nổi tiếng tốn 1 triệu lượt ghi.",
    solution:
      "**Hybrid fan-out**: bài của người thường được chép `post-id` vào bảng tin dựng sẵn của từng follower (`fan-out on write`, qua hàng đợi). Người vượt ngưỡng follower thì không fan-out; lúc đọc, `feed service` gộp bảng tin dựng sẵn với bài mới của những người nổi tiếng mình theo dõi (`fan-out on read`).",
    participants: [
      { name: "Post service", role: "Lưu bài, phát sự kiện PostCreated." },
      {
        name: "Fan-out worker",
        role: "Chép post-id vào bảng tin của follower.",
      },
      {
        name: "Feed cache",
        role: "Danh sách post-id mới nhất cho từng người (Redis list).",
      },
      {
        name: "Feed service",
        role: "Đọc cache, gộp bài người nổi tiếng, sắp theo thời gian.",
      },
    ],
    whenToUse: [
      "Bảng tin, dòng hoạt động, thông báo theo người theo dõi.",
      "Lượng đọc lớn hơn nhiều lượng đăng.",
    ],
    pros: [
      "Mở bảng tin O(1) từ cache.",
      "Hybrid tránh bùng nổ ghi với tài khoản lớn.",
      "Fan-out qua hàng đợi nên đăng bài vẫn nhanh.",
    ],
    cons: [
      "Bảng tin nhất quán cuối cùng (trễ vài giây).",
      "Tốn bộ nhớ cho bảng tin dựng sẵn.",
      "Logic gộp và xếp hạng phức tạp hơn.",
    ],
    related: ["message-queue", "caching", "unique-id"],
    diagram: {
      width: 880,
      height: 400,
      zones: [],
      nodes: [
        N("author", "Người đăng", "client", 20, 42, { w: 130 }),
        N("reader", "Người đọc", "client", 20, 302, { w: 130 }),
        N("post", "Post service", "service", 280, 42, { w: 140 }),
        N("feed", "Feed service", "service", 280, 302, { w: 140 }),
        N("posts", "Posts DB", "db", 500, 172, { w: 150 }),
        N("queue", "Fan-out queue", "queue", 500, 42, { w: 150 }),
        N("worker", "Fan-out worker", "function", 710, 42, { w: 160 }),
        N("cache", "Feed cache", "cache", 710, 302, {
          w: 160,
          focal: true,
          sub: "post-id / người",
        }),
      ],
      edges: [
        E("e1", "author", "post"),
        E("e2", "post", "queue", "async"),
        E("e3", "queue", "worker", "async"),
        E("e4", "worker", "cache", "data"),
        E("e5", "reader", "feed"),
        E("e6", "feed", "cache", "data"),
        E("e7", "post", "posts", "data", {
          fromSide: "bottom",
          toSide: "left",
          fromAt: 330,
          toAt: 188,
        }),
        E("e8", "feed", "posts", "data", {
          fromSide: "top",
          toSide: "left",
          fromAt: 370,
          toAt: 212,
        }),
      ],
    },
    flow: [
      {
        title: "Đăng bài",
        text: "An đăng bài: lưu vào Posts DB, phát sự kiện vào hàng đợi rồi trả lời ngay.",
        hops: [
          req("e1", "An đăng bài"),
          req("e7", "INSERT post"),
          ev("e2", "PostCreated"),
        ],
      },
      {
        title: "Fan-out khi ghi",
        text: "Worker chép post-id vào bảng tin dựng sẵn của 2 follower là Bình và Chi.",
        hops: [ev("e3", "post #1"), req("e4", "LPUSH Bình, Chi")],
        badges: { cache: "Bình +1 · Chi +1" },
      },
      {
        title: "Mở bảng tin: O(1)",
        text: "Bình mở app: chỉ cần đọc danh sách post-id dựng sẵn, không phải gom bài từ mọi người.",
        hops: [
          req("e5", "GET /feed"),
          req("e6", "LRANGE Bình 0 20"),
          res("e5", "2 bài"),
        ],
        badges: { cache: "HIT" },
      },
      {
        title: "Người nổi tiếng: không fan-out",
        text: "Sơn Tùng có 1.000.000 follower: fan-out sẽ tốn 1 triệu lượt ghi cho một bài, nên bài chỉ được lưu vào Posts DB.",
        hops: [req("e1", "Sơn Tùng đăng"), req("e7", "INSERT post")],
        badges: { post: "≥ 10.000 follower" },
      },
      {
        title: "Hybrid: gộp lúc đọc",
        text: "Feed service lấy bảng tin dựng sẵn, kéo thêm bài mới của người nổi tiếng mà Bình theo dõi, rồi sắp theo thời gian. Tổng cộng 4 lượt ghi thay vì 1.000.004.",
        hops: [
          req("e5", "GET /feed"),
          req("e6", "bảng tin dựng sẵn"),
          req("e8", "bài người nổi tiếng"),
          res("e5", "3 bài, mới nhất trước"),
        ],
        badges: { feed: "4 ghi thay vì 1.000.004" },
      },
    ],
  },
  {
    slug: "chat-system",
    name: "Chat System",
    viName: "Hệ thống chat",
    group: "cases",
    intent:
      "Thiết kế ứng dụng nhắn tin thời gian thực: giao tin tức thì qua kết nối giữ sẵn, không mất tin khi người nhận offline.",
    analogy:
      "Tổng đài bưu điện: mỗi người nối máy với một tổng đài gần nhà; các tổng đài chuyển tin cho nhau. Người nhận đi vắng thì tin để trong hộp thư, về nhà mở ra đọc theo thứ tự.",
    problem:
      "HTTP hỏi liên tục (polling) tốn tài nguyên và trễ. Người gửi và người nhận giữ kết nối ở hai máy chủ khác nhau. Người nhận mất mạng thì tin không được mất và phải đúng thứ tự.",
    solution:
      "Client giữ **WebSocket** với một `ws server`. Tin gửi đi được **lưu trước** vào message store với số thứ tự (`seq`) theo hội thoại, rồi `publish` qua **pub/sub** tới server đang giữ kết nối người nhận (tra trong registry). Người nhận offline thì gửi push notification; khi kết nối lại, client gửi `lastSeq` để đồng bộ tin bị lỡ.",
    participants: [
      {
        name: "WebSocket server",
        role: "Giữ kết nối lâu dài với client; stateful.",
      },
      {
        name: "Redis pub/sub · registry",
        role: "Biết ai đang ở server nào; chuyển tin giữa các server.",
      },
      {
        name: "Message store",
        role: "Lưu bền tin nhắn theo seq trong hội thoại.",
      },
      { name: "Push service", role: "APNs / FCM cho người dùng offline." },
    ],
    whenToUse: [
      "Chat, thông báo thời gian thực, cộng tác trực tuyến.",
      "Bất kỳ hệ nào cần đẩy dữ liệu từ server xuống client.",
    ],
    pros: [
      "Độ trễ thấp, không polling.",
      "Không mất tin nhờ lưu trước rồi mới giao.",
      "Đồng bộ đa thiết bị bằng lastSeq.",
    ],
    cons: [
      "Kết nối stateful: khó cân bằng tải và deploy.",
      "Cần registry và pub/sub giữa các server.",
      "Nhóm chat lớn gây fan-out lớn.",
    ],
    related: ["message-queue", "news-feed", "load-balancer"],
    diagram: {
      width: 880,
      height: 400,
      zones: [],
      nodes: [
        N("alice", "Alice", "client", 20, 62, { w: 120 }),
        N("bob", "Bob", "client", 20, 292, { w: 120 }),
        N("ws1", "ws-1", "proxy", 270, 62, { w: 150, sub: "WebSocket server" }),
        N("ws2", "ws-2", "proxy", 270, 292, {
          w: 150,
          sub: "WebSocket server",
        }),
        N("pubsub", "Redis", "queue", 500, 172, {
          w: 170,
          focal: true,
          sub: "pub/sub · registry",
        }),
        N("store", "Message store", "db", 730, 62, {
          w: 140,
          sub: "seq / hội thoại",
        }),
        N("push", "Push service", "external", 730, 292, {
          w: 140,
          sub: "APNs / FCM",
        }),
      ],
      edges: [
        E("e1", "alice", "ws1", "sync", { fromAt: 82, toAt: 82 }),
        E("e7", "bob", "ws1", "sync", { fromAt: 306, toAt: 106 }),
        E("e2", "bob", "ws2", "sync", { fromAt: 330, toAt: 330 }),
        E("e5", "ws1", "store", "data", { fromAt: 82, toAt: 82 }),
        E("e3", "ws1", "pubsub", "async", { fromAt: 106, toAt: 188 }),
        E("e4", "pubsub", "ws2", "async", {
          fromSide: "left",
          toSide: "right",
          fromAt: 212,
          toAt: 306,
        }),
        E("e6", "pubsub", "push", "async", {
          fromSide: "bottom",
          toSide: "left",
        }),
      ],
    },
    flow: [
      {
        title: "Kết nối WebSocket",
        text: "Alice giữ kết nối với ws-1, Bob với ws-2. Registry ghi lại ai đang ở server nào.",
        hops: [req("e1", "WS connect"), req("e2", "WS connect")],
        badges: { pubsub: "Alice@ws-1 · Bob@ws-2" },
      },
      {
        title: "Gửi tin: lưu trước",
        text: "Tin được lưu vào message store với seq #1 trước tiên — giao thất bại cũng không mất tin.",
        hops: [
          req("e1", "Chào Bob!"),
          req("e5", "INSERT #1"),
          ev("e3", "publish → Bob"),
        ],
      },
      {
        title: "Đẩy tới server của người nhận",
        text: "Pub/sub chuyển tin tới ws-2 — server đang giữ kết nối của Bob — và ws-2 đẩy xuống Bob ngay.",
        hops: [ev("e4", "#1 → ws-2"), res("e2", "[#1] Chào Bob")],
      },
      {
        title: "Người nhận offline",
        text: "Bob mất mạng. Tin #3, #4 vẫn được lưu; registry thấy Bob không online nên gửi push notification.",
        hops: [
          req("e1", "#3, #4"),
          req("e5", "INSERT #3, #4"),
          ev("e3", "publish → Bob"),
          ev("e6", "push: 2 tin mới"),
        ],
        down: ["bob"],
        badges: { push: "Bob: 2 chưa đọc" },
      },
      {
        title: "Kết nối lại & đồng bộ",
        text: "Bob mở app, lần này nối vào ws-1 (khác server cũ) và gửi `lastSeq = 1`; server trả các tin có seq lớn hơn, đúng thứ tự.",
        hops: [
          req("e7", "connect lastSeq=1"),
          req("e5", "SELECT seq > 1"),
          res("e5", "#3, #4"),
          res("e7", "2 tin bị lỡ"),
        ],
        badges: { pubsub: "Bob@ws-1" },
      },
    ],
  },
];
