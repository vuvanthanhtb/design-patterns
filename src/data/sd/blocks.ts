/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

import { E, ev, fail, N, req, res } from "../arch/helpers";
import type { SdLesson } from "./types";

export const blockLessons: SdLesson[] = [
  {
    slug: "load-balancer",
    name: "Load Balancer",
    viName: "Cân bằng tải",
    group: "blocks",
    intent:
      "Đặt một bộ phân phối trước nhóm máy chủ giống nhau để chia đều request, loại máy hỏng ra khỏi vòng và mở rộng bằng cách thêm máy.",
    analogy:
      "Nhân viên xếp hàng ở siêu thị: khách không tự chọn quầy mà được chỉ tới quầy đang trống. Quầy nào hỏng máy tính tiền thì tạm đóng, khách được đưa sang quầy khác.",
    problem:
      "Một máy chủ duy nhất vừa là điểm nghẽn (CPU, kết nối) vừa là điểm chết: máy sập là cả trang sập. Nâng cấp máy to hơn (scale up) thì đắt và có giới hạn.",
    solution:
      "Chạy nhiều bản `app` **stateless** giống hệt nhau phía sau `load balancer`. LB chọn máy theo thuật toán (`round-robin`, `least connections`, băm IP…), gọi `/health` định kỳ để bỏ qua máy hỏng. Muốn chịu tải gấp đôi thì thêm máy (scale out).",
    participants: [
      {
        name: "Load balancer",
        role: "Điểm vào duy nhất; chọn máy, kiểm tra sức khoẻ, có thể kết thúc TLS.",
      },
      {
        name: "app-1…app-n",
        role: "Máy chủ ứng dụng stateless — phiên đăng nhập lưu ở Redis/DB, không lưu trong RAM.",
      },
      { name: "Database", role: "Trạng thái dùng chung của mọi máy." },
    ],
    whenToUse: [
      "Một máy không còn đủ sức, hoặc cần chịu được việc một máy chết.",
      "Triển khai không gián đoạn (rolling deploy): rút từng máy ra khỏi vòng để cập nhật.",
    ],
    pros: [
      "Mở rộng ngang gần như tuyến tính.",
      "Chịu lỗi: máy hỏng tự bị loại.",
      "Cho phép deploy từng máy, không downtime.",
    ],
    cons: [
      "Bản thân LB có thể thành điểm chết — cần chạy cặp active/passive.",
      "Ứng dụng phải stateless (hoặc dùng sticky session).",
      "Thêm một chặng mạng.",
    ],
    related: ["caching", "rate-limiter", "replication"],
    diagram: {
      width: 880,
      height: 420,
      zones: [
        {
          id: "zp",
          label: "Nhóm máy chủ stateless",
          x: 500,
          y: 20,
          w: 190,
          h: 370,
        },
      ],
      nodes: [
        N("client", "Clients", "client", 20, 182, { w: 140 }),
        N("lb", "Load balancer", "gateway", 220, 182, {
          w: 170,
          focal: true,
          sub: "round-robin",
        }),
        N("a1", "app-1", "service", 520, 52),
        N("a2", "app-2", "service", 520, 182),
        N("a3", "app-3", "service", 520, 312),
        N("db", "Database", "db", 740, 182, { w: 130 }),
      ],
      edges: [
        E("e1", "client", "lb"),
        E("e2", "lb", "a1", "sync", { via: 455 }),
        E("e3", "lb", "a2"),
        E("e4", "lb", "a3", "sync", { via: 455 }),
        E("e5", "a1", "db", "data", { via: 705 }),
        E("e6", "a2", "db", "data"),
        E("e7", "a3", "db", "data", { via: 705 }),
      ],
    },
    flow: [
      {
        title: "Request đầu tiên",
        text: "Client chỉ biết địa chỉ của load balancer; LB chọn app-1 và trả kết quả về.",
        hops: [
          req("e1", "GET /home #1"),
          req("e2", "#1 → app-1"),
          res("e1", "200 (app-1)"),
        ],
      },
      {
        title: "Round-robin",
        text: "Các request kế tiếp lần lượt đi tới app-2, app-3 rồi quay lại app-1 — mỗi máy nhận một phần ba.",
        hops: [req("e3", "#2 → app-2"), req("e4", "#3 → app-3")],
        badges: { lb: "kế tiếp: app-1" },
      },
      {
        title: "Health check phát hiện máy hỏng",
        text: "LB gọi `/health` mỗi vài giây. app-2 không trả lời nên bị đánh dấu DOWN.",
        hops: [req("e3", "GET /health"), fail("e3", "timeout", true)],
        down: ["a2"],
        badges: { lb: "2/3 khoẻ" },
      },
      {
        title: "Bỏ qua máy hỏng",
        text: "Round-robin nhảy qua app-2: #4 tới app-1, #5 tới app-3. Người dùng không thấy lỗi.",
        hops: [req("e2", "#4 → app-1"), req("e4", "#5 → app-3")],
        down: ["a2"],
        badges: { lb: "2/3 khoẻ" },
      },
      {
        title: "Máy hồi phục quay lại vòng",
        text: "Health check thành công trở lại, app-2 nhận request ngay lượt tiếp theo.",
        hops: [
          req("e3", "GET /health"),
          res("e3", "200 OK"),
          req("e3", "#7 → app-2"),
        ],
        badges: { lb: "3/3 khoẻ" },
      },
      {
        title: "Least connections",
        text: "Khi thời gian xử lý chênh nhau, đếm request đang chạy tốt hơn chia đều: app-1 kẹt một request 5 giây nên các request sau đi sang máy rảnh.",
        hops: [
          req("e1", "#4, #5, #6"),
          req("e3", "→ app-2 (rảnh)"),
          req("e6", "SELECT"),
        ],
        badges: { a1: "bận 5s", a2: "0 → 1", lb: "least-conn" },
      },
    ],
  },
  {
    slug: "caching",
    name: "Caching",
    viName: "Bộ nhớ đệm",
    group: "blocks",
    intent:
      "Giữ bản sao dữ liệu hay đọc trong bộ nhớ nhanh (Redis) để giảm tải và độ trễ cho cơ sở dữ liệu.",
    analogy:
      "Ghi số điện thoại hay gọi lên giấy dán cạnh bàn thay vì lần nào cũng mở danh bạ. Giấy có hạn nên số lâu không gọi bị gạch đi; số đổi thì phải xoá dòng cũ.",
    problem:
      "Trang hồ sơ được đọc hàng nghìn lần mỗi giây nhưng hiếm khi đổi. Mỗi lượt đọc đều chạm DB: truy vấn 20ms, DB quá tải dù dữ liệu y hệt nhau.",
    solution:
      "**Cache-aside**: ứng dụng đọc cache trước; trượt (`MISS`) thì đọc DB rồi ghi vào cache với `TTL`. Khi ghi, cập nhật DB rồi **xoá** khoá trong cache. Cache đầy thì loại khoá lâu không dùng nhất (`LRU`).",
    participants: [
      {
        name: "App server",
        role: "Điều phối: đọc cache → DB → ghi cache; xoá cache khi dữ liệu đổi.",
      },
      {
        name: "Redis",
        role: "Bộ nhớ key-value, đọc ~1ms; có TTL và chính sách loại bỏ.",
      },
      { name: "Database", role: "Nguồn sự thật (source of truth)." },
    ],
    whenToUse: [
      "Tỉ lệ đọc/ghi cao và chấp nhận dữ liệu cũ trong vài giây.",
      "Kết quả tính toán đắt (truy vấn tổng hợp, render trang).",
    ],
    pros: [
      "Giảm độ trễ từ hàng chục ms xuống ~1ms.",
      "Giảm tải DB nhiều lần.",
      "Đơn giản với cache-aside.",
    ],
    cons: [
      "Vô hiệu hoá cache (invalidation) dễ sai → dữ liệu cũ.",
      "Cache lạnh sau khi khởi động lại; dễ bị dồn request (thundering herd).",
      "Thêm một hệ thống để vận hành.",
    ],
    related: ["cdn", "replication", "url-shortener"],
    diagram: {
      width: 760,
      height: 380,
      zones: [],
      nodes: [
        N("client", "Client", "client", 20, 162, { w: 140 }),
        N("app", "App server", "service", 290, 162, {
          w: 160,
          focal: true,
          sub: "cache-aside",
        }),
        N("cache", "Redis", "cache", 570, 42, { w: 160, sub: "LRU · TTL 60s" }),
        N("db", "Database", "db", 570, 282, { w: 160, sub: "nguồn sự thật" }),
      ],
      edges: [
        E("e1", "client", "app"),
        E("e2", "app", "cache", "data"),
        E("e3", "app", "db", "data"),
      ],
    },
    flow: [
      {
        title: "Cache trống → MISS",
        text: "Lần đầu đọc `user:1`, Redis chưa có khoá này.",
        hops: [
          req("e1", "GET user:1"),
          req("e2", "GET user:1"),
          res("e2", "nil (MISS)"),
        ],
      },
      {
        title: "Đọc DB rồi ghi vào cache",
        text: "App đọc DB, lưu kết quả vào Redis kèm TTL 60 giây, rồi trả cho client.",
        hops: [
          req("e3", "SELECT id=1"),
          res("e3", "An"),
          req("e2", "SET user:1 EX 60"),
          res("e1", "An · 20ms"),
        ],
        badges: { cache: "1/2" },
      },
      {
        title: "Lần sau: HIT",
        text: "Lượt đọc tiếp theo lấy thẳng từ Redis, không chạm DB.",
        hops: [
          req("e1", "GET user:1"),
          req("e2", "GET user:1"),
          res("e2", "An (HIT)"),
          res("e1", "An · 1ms"),
        ],
        badges: { cache: "HIT" },
      },
      {
        title: "Cache đầy → loại theo LRU",
        text: "Cache chỉ chứa 2 khoá. Thêm `user:3` thì khoá lâu không dùng nhất (`user:2`) bị loại.",
        hops: [req("e3", "SELECT id=3"), req("e2", "SET user:3")],
        badges: { cache: "loại user:2" },
      },
      {
        title: "Ghi: cập nhật DB, xoá cache",
        text: "Không sửa trực tiếp trong cache; xoá khoá để lượt đọc sau lấy bản mới từ DB.",
        hops: [
          req("e1", "PUT user:3"),
          req("e3", "UPDATE"),
          req("e2", "DEL user:3"),
        ],
        badges: { cache: "user:3 ✕" },
      },
      {
        title: "Hết TTL",
        text: "70 giây sau, khoá đã hết hạn nên lại MISS. TTL là lưới an toàn khi quên xoá cache.",
        hops: [
          req("e2", "GET user:3"),
          res("e2", "nil (hết TTL)"),
          req("e3", "SELECT id=3"),
        ],
        badges: { cache: "t=70s" },
      },
    ],
  },
  {
    slug: "cdn",
    name: "CDN",
    viName: "Mạng phân phối nội dung",
    group: "blocks",
    intent:
      "Lưu bản sao nội dung tĩnh ở các máy chủ biên (POP) gần người dùng để giảm độ trễ và giảm tải cho máy chủ gốc.",
    analogy:
      "Nhà sách mở chi nhánh ở mỗi thành phố: sách bán chạy có sẵn ở chi nhánh gần nhà, chỉ sách hiếm mới phải đặt từ kho tổng.",
    problem:
      "Máy chủ đặt ở Mỹ; người dùng Việt Nam tải ảnh mất ~200ms mỗi lượt chỉ vì khoảng cách vật lý. Lượng tải ảnh lớn làm máy gốc quá tải.",
    solution:
      "Người dùng được DNS dẫn tới `POP` gần nhất. POP trả bản trong cache (`HIT`); chưa có thì kéo một lần từ `origin` rồi giữ theo `TTL`. Khi deploy bản mới, **purge** cache ở mọi POP hoặc đổi tên file theo phiên bản.",
    participants: [
      {
        name: "POP (edge)",
        role: "Máy chủ biên đặt ở nhiều nơi; cache nội dung theo TTL.",
      },
      { name: "Origin", role: "Máy chủ gốc giữ phiên bản đúng." },
      {
        name: "Object storage",
        role: "Nơi lưu file tĩnh (ảnh, JS, video).",
      },
    ],
    whenToUse: [
      "Nội dung tĩnh (ảnh, CSS/JS, video) phục vụ người dùng ở nhiều vùng.",
      "Muốn chặn bớt lưu lượng và tấn công trước khi tới origin.",
    ],
    pros: [
      "Độ trễ thấp theo địa lý.",
      "Giảm mạnh tải và băng thông ở origin.",
      "Chịu được đột biến lưu lượng.",
    ],
    cons: [
      "Vô hiệu hoá cache tốn thời gian lan truyền.",
      "Khó dùng cho nội dung cá nhân hoá.",
      "Chi phí và cấu hình thêm (header Cache-Control).",
    ],
    related: ["caching", "load-balancer"],
    diagram: {
      width: 880,
      height: 420,
      zones: [
        {
          id: "ze",
          label: "Edge — gần người dùng",
          x: 275,
          y: 84,
          w: 200,
          h: 300,
        },
        { id: "zo", label: "Origin", x: 545, y: 150, w: 330, h: 120 },
      ],
      nodes: [
        N("hn", "Hà Nội", "client", 20, 52, { w: 150 }),
        N("sg", "Sài Gòn", "client", 20, 182, { w: 150 }),
        N("ny", "New York", "client", 20, 312, { w: 150 }),
        N("popA", "POP Singapore", "cache", 290, 112, { w: 170 }),
        N("popB", "POP Virginia", "cache", 290, 312, { w: 170 }),
        N("origin", "Origin server", "service", 560, 182, {
          w: 150,
          focal: true,
        }),
        N("store", "Storage", "store", 750, 182, { w: 120 }),
      ],
      edges: [
        E("e1", "hn", "popA", "sync", { toAt: 128 }),
        E("e2", "sg", "popA", "sync", { toAt: 152 }),
        E("e3", "ny", "popB"),
        E("e4", "popA", "origin", "sync", { toAt: 198 }),
        E("e5", "popB", "origin", "sync", { toAt: 222 }),
        E("e6", "origin", "store", "data"),
      ],
    },
    flow: [
      {
        title: "Lần đầu: MISS",
        text: "POP Singapore chưa có `/logo.png`, kéo từ origin rồi giữ lại. Lượt này vẫn chậm: 10ms + 180ms.",
        hops: [
          req("e1", "GET /logo.png"),
          req("e4", "MISS → kéo về"),
          req("e6", "đọc file"),
          res("e1", "v1 · 190ms"),
        ],
        badges: { popA: "cache v1" },
      },
      {
        title: "Người dùng gần đó: HIT",
        text: "Người ở Sài Gòn dùng cùng POP nên nhận ngay bản trong cache.",
        hops: [req("e2", "GET /logo.png"), res("e2", "HIT · 12ms")],
        badges: { popA: "HIT" },
      },
      {
        title: "Mỗi POP có cache riêng",
        text: "Người ở New York đi tới POP Virginia — POP này chưa có nên tự kéo từ origin (gần nên chỉ 28ms).",
        hops: [
          req("e3", "GET /logo.png"),
          req("e5", "MISS"),
          res("e3", "v1 · 28ms"),
        ],
        badges: { popB: "cache v1" },
      },
      {
        title: "Deploy bản mới → purge",
        text: "Origin có `v2`; lệnh purge xoá bản cũ ở mọi POP. Cách khác: đổi tên file `logo.v2.png` để khỏi purge.",
        hops: [
          { ...ev("e4", "PURGE"), reverse: true },
          { ...ev("e5", "PURGE"), reverse: true },
        ],
        badges: { origin: "v2", popA: "trống", popB: "trống" },
      },
      {
        title: "Hết TTL thì kéo lại",
        text: "Bản trong POP sống 300 giây. Tổng kết: origin chỉ nhận 4/7 request, độ trễ trung bình 90ms thay vì 179ms.",
        hops: [
          req("e1", "GET (t=400s)"),
          req("e4", "hết hạn → kéo lại"),
          res("e1", "v2"),
        ],
        badges: { popA: "TTL 300s" },
      },
    ],
  },
  {
    slug: "rate-limiter",
    name: "Rate Limiter",
    viName: "Giới hạn tần suất",
    group: "blocks",
    intent:
      "Giới hạn số request mỗi client được gửi trong một khoảng thời gian để bảo vệ hệ thống khỏi lạm dụng và quá tải.",
    analogy:
      "Máy bán vé phát mỗi người tối đa 3 phiếu, cứ mỗi giây được thêm 1 phiếu. Hết phiếu thì phải đợi — người khác vẫn có phiếu riêng của mình.",
    problem:
      "Một client lỗi (hoặc kẻ tấn công) gửi hàng nghìn request mỗi giây, chiếm hết tài nguyên khiến người dùng khác bị chậm hoặc lỗi.",
    solution:
      "**Token bucket**: mỗi client có một xô chứa tối đa `capacity` token, được nạp đều theo thời gian. Mỗi request lấy một token; xô rỗng thì trả `429 Too Many Requests` kèm `Retry-After`. Khi có nhiều máy, bộ đếm đặt chung trong Redis.",
    participants: [
      {
        name: "Rate limiter",
        role: "Đứng trước API (thường trong API Gateway); quyết định cho qua hay trả 429.",
      },
      {
        name: "Redis",
        role: "Lưu số token của từng client, cập nhật nguyên tử (Lua script).",
      },
      { name: "API server", role: "Chỉ nhận request đã được cho qua." },
    ],
    whenToUse: [
      "API công khai, đăng nhập, gửi OTP — nơi dễ bị lạm dụng.",
      "Bảo vệ dịch vụ phía sau có năng lực hữu hạn.",
    ],
    pros: [
      "Cho phép bùng nổ ngắn (burst) nhưng giữ tốc độ trung bình.",
      "Công bằng giữa các client.",
      "Rẻ: O(1) bộ nhớ mỗi client.",
    ],
    cons: [
      "Bộ đếm phân tán thêm một lượt gọi Redis.",
      "Chọn ngưỡng sai sẽ chặn nhầm người dùng thật.",
      "Client cần xử lý 429 và thử lại.",
    ],
    related: ["load-balancer", "message-queue"],
    diagram: {
      width: 700,
      height: 400,
      zones: [],
      nodes: [
        N("an", "Client An", "client", 20, 82, { w: 140 }),
        N("binh", "Client Bình", "client", 20, 252, { w: 140 }),
        N("limiter", "Rate limiter", "gateway", 220, 162, {
          w: 170,
          focal: true,
          sub: "token bucket",
        }),
        N("redis", "Redis", "cache", 230, 312, {
          w: 150,
          sub: "bucket / client",
        }),
        N("api", "API server", "service", 500, 162),
      ],
      edges: [
        E("e1", "an", "limiter", "sync", { toAt: 178 }),
        E("e4", "binh", "limiter", "sync", { toAt: 206 }),
        E("e2", "limiter", "api"),
        E("e3", "limiter", "redis", "data"),
      ],
    },
    flow: [
      {
        title: "Còn token → cho qua",
        text: "Xô của An đầy 3 token. Request lấy 1 token rồi được chuyển tới API.",
        hops: [
          req("e1", "GET /api"),
          req("e3", "lấy 1 token"),
          req("e2", "chuyển tiếp"),
          res("e1", "200 OK"),
        ],
        badges: { limiter: "An: 2/3" },
      },
      {
        title: "Burst: dùng hết token",
        text: "An gửi liên tiếp 2 request nữa trong 200ms — vẫn được qua vì xô còn token.",
        hops: [req("e1", "#2, #3"), req("e2", "#2, #3")],
        badges: { limiter: "An: 0/3" },
      },
      {
        title: "Hết token → 429",
        text: "Request thứ 4 bị chặn ngay ở limiter, API không bị chạm tới. Header `Retry-After` cho biết khi nào thử lại.",
        hops: [req("e1", "#4"), fail("e1", "429 · thử lại sau 700ms", true)],
        badges: { limiter: "An: 0/3" },
      },
      {
        title: "Mỗi client một xô",
        text: "Bình không bị ảnh hưởng bởi An: xô của Bình vẫn đầy.",
        hops: [
          req("e4", "GET /api"),
          req("e2", "chuyển tiếp"),
          res("e4", "200 (còn 2)"),
        ],
        badges: { limiter: "An 0 · Bình 2" },
      },
      {
        title: "Token được nạp lại",
        text: "Cứ 1 giây thêm 1 token. Tới t=1500ms An có lại 1 token. Khi chạy nhiều limiter, phép trừ token chạy nguyên tử trong Redis.",
        hops: [
          req("e1", "t=1500ms"),
          req("e3", "nạp +1, lấy 1"),
          res("e3", "còn 0"),
          req("e2", "cho qua"),
        ],
        badges: { redis: "an: 0", limiter: "nạp 1/s" },
      },
    ],
  },
];
