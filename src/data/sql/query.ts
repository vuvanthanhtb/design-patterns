/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

import { E, ev, fail, N, req, res } from "../arch/helpers";
import type { SqlLesson } from "./types";

export const queryLessons: SqlLesson[] = [
  {
    slug: "b-tree-index",
    name: "B+Tree Index",
    viName: "Chỉ mục B+Tree",
    group: "query",
    intent:
      "Chỉ mục B+Tree giữ các khoá đã sắp xếp trong một cây rất thấp: tìm một dòng trong 100 000 dòng chỉ cần đọc khoảng 4 trang thay vì quét cả bảng.",
    analogy:
      "Mục lục cuối sách: muốn tìm chữ “MVCC” bạn lật mục lục theo vần (M → MV → trang 214) rồi mở đúng trang, chứ không đọc lại từ trang 1.",
    problem:
      "Bảng lưu dòng theo thứ tự chèn vào, không theo cột bạn tìm. Không có chỉ mục, `WHERE email = …` buộc CSDL đọc mọi trang của bảng (seq scan): bảng càng lớn càng chậm, dù kết quả chỉ có một dòng.",
    solution:
      "**B+Tree** là cây cân bằng mà mỗi nút là một trang đĩa (~8KB) chứa hàng trăm khoá. Nút trong chỉ chứa khoá ngăn cách để chọn nhánh; **lá** chứa khoá kèm địa chỉ dòng (TID) và được nối với nhau thành danh sách. Tìm một khoá = đi từ gốc xuống lá (độ cao 3–4 tầng). Truy vấn khoảng (`BETWEEN`, `>`, `ORDER BY`) xuống lá đầu rồi đi ngang theo con trỏ anh em. Đổi lại, mỗi `INSERT/UPDATE/DELETE` phải sửa thêm cây, và chỉ mục chiếm dung lượng.",
    participants: [
      {
        name: "Executor",
        role: "Thực thi kế hoạch: quét bảng hoặc đi theo chỉ mục.",
      },
      {
        name: "Nút gốc & nút trong",
        role: "Chứa khoá ngăn cách để chọn nhánh.",
      },
      {
        name: "Nút lá",
        role: "Chứa khoá đã sắp xếp + địa chỉ dòng; nối với lá kế bên.",
      },
      { name: "Bảng heap", role: "Các trang chứa dòng dữ liệu thật." },
    ],
    whenToUse: [
      "Cột hay xuất hiện trong WHERE, JOIN, ORDER BY với độ chọn lọc cao.",
      "Khoá chính, khoá ngoại, cột cần UNIQUE.",
      "Truy vấn khoảng thời gian, phân trang theo khoá.",
    ],
    pros: [
      "Tìm một khoá O(log n) — 3–4 lần đọc trang cho hàng triệu dòng.",
      "Hỗ trợ cả tìm bằng, tìm khoảng và trả kết quả đã sắp xếp.",
      "Cây luôn cân bằng, hiệu năng ổn định khi dữ liệu lớn dần.",
    ],
    cons: [
      "Mỗi lệnh ghi phải cập nhật thêm mọi chỉ mục của bảng.",
      "Tốn dung lượng đĩa và bộ nhớ đệm.",
      "Vô ích khi điều kiện khớp phần lớn bảng (planner sẽ chọn seq scan).",
    ],
    related: ["composite-index", "query-planner", "pagination"],
    diagram: {
      width: 1150,
      height: 400,
      zones: [],
      nodes: [
        N("app", "Ứng dụng", "client", 20, 172, { w: 120 }),
        N("exec", "Executor", "function", 260, 172, {
          w: 150,
          sub: "chạy kế hoạch",
        }),
        N("root", "Gốc", "store", 470, 40, { w: 110, sub: "1 nút" }),
        N("inner", "Nút trong", "store", 720, 40, {
          w: 140,
          sub: "10 nút",
        }),
        N("leaf", "Lá", "store", 1000, 40, {
          w: 130,
          focal: true,
          sub: "1000 lá",
        }),
        N("heap", "Bảng users", "db", 980, 300, {
          w: 170,
          sub: "1000 trang heap",
        }),
      ],
      edges: [
        E("e1", "app", "exec"),
        E("e2", "exec", "root", "sync", { fromSide: "top" }),
        E("e3", "root", "inner"),
        E("e4", "inner", "leaf"),
        E("e5", "leaf", "heap", "data", { fromAt: 1065, toAt: 1065 }),
        E("e6", "exec", "heap", "data", {
          fromSide: "bottom",
          fromAt: 760,
        }),
      ],
    },
    flow: [
      {
        title: "Không có chỉ mục: quét cả bảng",
        text: "`WHERE email = 'u73421@mail.com'` — cột email không có chỉ mục. Executor phải đọc đủ 1000 trang heap, so sánh 100 000 dòng để tìm ra đúng một dòng.",
        hops: [
          req("e1", "email = …"),
          ev("e6", "Seq Scan: 1000 trang"),
          res("e1", "1 dòng"),
        ],
        badges: { heap: "đọc 1000/1000 trang" },
      },
      {
        title: "Có chỉ mục: bắt đầu từ gốc",
        text: "`WHERE id = 73421` — id có chỉ mục B+Tree. Gốc chứa 9 khoá ngăn cách (10001, 20001, …); 73421 nằm sau 70001 nên đi xuống nhánh thứ 8 (#7).",
        hops: [req("e1", "id = 73421"), req("e2", "đọc trang gốc")],
        badges: { root: "→ nhánh #7" },
      },
      {
        title: "Xuống tới lá",
        text: "Nút trong #7 lại chọn tiếp nhánh theo khoá ngăn cách, dẫn tới lá #734. Lá chứa 100 khoá 73401…73500 kèm địa chỉ dòng.",
        hops: [req("e3", "nút trong #7"), req("e4", "lá #734")],
        badges: { inner: "#7", leaf: "73421 ✓" },
      },
      {
        title: "4 trang thay vì 1000",
        text: "Từ địa chỉ dòng trong lá, executor đọc đúng trang heap #734. Tổng cộng: gốc + nút trong + lá + 1 trang heap = **4 trang**, so với 1000 trang của seq scan.",
        hops: [ev("e5", "heap #734"), res("e1", "1 dòng · 4 trang")],
        badges: { heap: "đọc 1 trang", leaf: "lá #734" },
      },
      {
        title: "Truy vấn khoảng: đi ngang trên lá",
        text: "`WHERE id BETWEEN 50000 AND 50999`: xuống cây một lần tới lá #499, rồi đi ngang theo con trỏ anh em qua 11 lá liên tiếp. Tổng 2 trang nội bộ + 11 lá + 11 trang heap = **24 trang** cho 1000 dòng.",
        hops: [
          req("e1", "id 50000–50999"),
          req("e2", "xuống 1 lần"),
          req("e4", "tới lá #499"),
          ev("e5", "11 trang heap"),
        ],
        badges: { leaf: "#499 → #509" },
      },
      {
        title: "Cây rất thấp",
        text: "Mỗi nút chứa ~100 khoá nên mỗi tầng nhân sức chứa lên 100 lần: 3 tầng chứa 1 triệu khoá, 4 tầng chứa 100 triệu. Bảng lớn gấp 100 lần chỉ tốn thêm **một** lần đọc trang.",
        hops: [req("e2", "tầng 1"), req("e3", "tầng 2"), req("e4", "tầng 3")],
        badges: { root: "×100", inner: "×100", leaf: "1 triệu khoá" },
      },
    ],
  },
  {
    slug: "composite-index",
    name: "Composite & Covering Index",
    viName: "Chỉ mục kết hợp & covering",
    group: "query",
    intent:
      "Chỉ mục trên nhiều cột sắp xếp theo cột đầu, rồi cột thứ hai…; nó chỉ giúp được truy vấn dùng các cột theo đúng thứ tự từ trái sang (leftmost prefix).",
    analogy:
      "Danh bạ sắp theo (Họ, Tên, Tên đệm). Tìm “Nguyễn Lan” rất nhanh; tìm mọi người tên “Lan” thì danh bạ vô dụng — phải lật từng trang.",
    problem:
      "Tạo chỉ mục riêng cho từng cột thì CSDL thường chỉ dùng được một cái mỗi lần. Tạo chỉ mục nhiều cột nhưng sai thứ tự thì truy vấn vẫn quét cả bảng, hoặc quét một đoạn chỉ mục rất dài rồi mới lọc.",
    solution:
      "Chỉ mục `(country, city, age)` sắp theo country, trong cùng country theo city, rồi age. CSDL **seek** được bằng các cột liên tiếp từ trái: điều kiện bằng (`=`) cho phép đi tiếp sang cột sau, điều kiện khoảng (`>=`, `BETWEEN`) dùng được nhưng **dừng** ở đó. Thiếu cột đầu thì không seek được. Quy tắc đặt cột: **bằng trước, khoảng sau**, cột chọn lọc cao lên trước khi có thể. Nếu chỉ mục chứa đủ mọi cột truy vấn cần (**covering**, hoặc thêm bằng `INCLUDE`), CSDL trả kết quả ngay từ chỉ mục mà không đọc bảng (index-only scan).",
    participants: [
      {
        name: "Planner",
        role: "Xem điều kiện WHERE khớp tiền tố nào của chỉ mục.",
      },
      {
        name: "idx(country, city, age)",
        role: "Các bộ giá trị đã sắp xếp + địa chỉ dòng.",
      },
      { name: "Bảng users", role: "Đọc thêm khi chỉ mục không đủ cột." },
    ],
    whenToUse: [
      "Truy vấn thường lọc cùng lúc nhiều cột cố định.",
      "Lọc theo cột A rồi sắp xếp theo cột B: chỉ mục (A, B) bỏ được bước sort.",
      "Truy vấn nóng chỉ đọc vài cột — làm chỉ mục covering.",
    ],
    pros: [
      "Một chỉ mục phục vụ nhiều truy vấn có chung tiền tố.",
      "Index-only scan bỏ hẳn bước đọc bảng.",
      "Có thể thay cho sắp xếp và GROUP BY.",
    ],
    cons: [
      "Sai thứ tự cột là chỉ mục gần như vô dụng.",
      "Chỉ mục rộng tốn dung lượng, ghi chậm hơn.",
      "Điều kiện khoảng ở giữa làm các cột sau mất tác dụng seek.",
    ],
    related: ["b-tree-index", "query-planner", "pagination"],
    diagram: {
      width: 1000,
      height: 400,
      zones: [],
      nodes: [
        N("app", "Ứng dụng", "client", 20, 172, { w: 120 }),
        N("plan", "Planner", "function", 270, 172, {
          w: 150,
          sub: "chọn cách đọc",
        }),
        N("idx", "idx(country, city, age)", "store", 560, 50, {
          w: 240,
          focal: true,
          sub: "10000 mục đã sắp xếp",
        }),
        N("heap", "Bảng users", "db", 595, 300, {
          w: 170,
          sub: "10000 dòng",
        }),
      ],
      edges: [
        E("e1", "app", "plan"),
        E("e2", "plan", "idx", "sync", { fromSide: "top" }),
        E("e3", "idx", "heap", "data"),
        E("e4", "plan", "heap", "data", { fromSide: "bottom" }),
      ],
    },
    flow: [
      {
        title: "Đủ ba cột: seek thẳng tới đích",
        text: "`WHERE country='VN' AND city='HN' AND age=30` dùng cả 3 cột theo đúng thứ tự. Chỉ mục nhảy thẳng tới đoạn khớp: quét 12 mục, khớp đúng 12, đọc 12 dòng từ bảng.",
        hops: [
          req("e1", "VN · HN · 30"),
          req("e2", "seek 3 cột"),
          ev("e3", "12 lần đọc"),
          res("e1", "12 dòng"),
        ],
        badges: { idx: "quét 12 · khớp 12" },
      },
      {
        title: "Bỏ cột giữa: chỉ dùng được cột đầu",
        text: "`WHERE country='VN' AND age=30` thiếu city nên chỉ seek được theo country: quét cả 2500 mục của VN, lọc age ngay trong chỉ mục còn 58, đọc bảng 58 lần.",
        hops: [
          req("e1", "VN · age=30"),
          req("e2", "seek country"),
          ev("e3", "58 lần đọc"),
        ],
        badges: { idx: "quét 2500 · khớp 58" },
      },
      {
        title: "Thiếu cột đầu: không dùng được",
        text: "`WHERE city='HN' AND age=30` không có country. Các mục HN nằm rải rác trong mọi nhóm country, nên chỉ mục không giúp seek. Planner chọn quét cả bảng: đọc 10 000 dòng để lấy 47.",
        hops: [
          req("e1", "HN · age=30"),
          fail("e2", "thiếu cột đầu"),
          ev("e4", "Seq Scan 10000 dòng"),
        ],
        badges: { heap: "khớp 47/10000" },
      },
      {
        title: "Điều kiện khoảng dừng chuỗi seek",
        text: "`WHERE country='VN' AND city>='HN' AND age=30`: seek theo country rồi theo khoảng city (HN, HP), nhưng age phía sau không seek được nữa. Quét 1000 mục để lấy 24.",
        hops: [
          req("e1", "city >= 'HN'"),
          req("e2", "seek country, city"),
          ev("e3", "24 lần đọc"),
        ],
        badges: { idx: "quét 1000 · khớp 24" },
      },
      {
        title: "Covering: không cần đọc bảng",
        text: "`SELECT city, age WHERE country='VN' AND city='HN'` — mọi cột cần đều có trong chỉ mục. CSDL trả 500 dòng thẳng từ chỉ mục (**index-only scan**), không đọc bảng lần nào.",
        hops: [
          req("e1", "SELECT city, age"),
          req("e2", "seek 2 cột"),
          res("e1", "500 dòng"),
        ],
        badges: { idx: "index-only scan", heap: "0 lần đọc" },
      },
    ],
  },
  {
    slug: "joins",
    name: "JOIN Algorithms",
    viName: "Thuật toán JOIN",
    group: "query",
    intent:
      "Cùng một câu JOIN, CSDL có ba cách thực thi — nested loop, hash join, merge join — với chi phí chênh nhau hàng trăm lần tuỳ kích thước bảng, chỉ mục và thứ tự dữ liệu.",
    analogy:
      "Ghép 1000 hoá đơn với 100 khách: dò cả danh sách khách cho mỗi hoá đơn (nested loop); lập sổ tra theo mã khách rồi tra từng hoá đơn (hash); hoặc xếp cả hai chồng theo mã rồi lật song song (merge).",
    problem:
      "Viết `orders JOIN customers` thì dễ, nhưng nếu CSDL so mọi cặp dòng thì 1000 × 100 = 100 000 phép so sánh; với bảng triệu dòng là hàng tỉ — truy vấn treo hàng phút.",
    solution:
      "**Nested loop**: với mỗi dòng bảng ngoài, duyệt bảng trong — tốt khi bảng ngoài rất ít dòng, và cực tốt nếu bảng trong có **chỉ mục** trên khoá nối (index nested loop). **Hash join**: dựng bảng băm từ bảng nhỏ (build), quét bảng lớn tra băm (probe) — O(n + m), chỉ cho điều kiện bằng, cần RAM. **Merge join**: hai bên đã sắp theo khoá nối (hoặc sắp trước) rồi đi song song — tốt khi dữ liệu sẵn thứ tự từ chỉ mục. Planner chọn dựa trên ước lượng số dòng; xem bằng `EXPLAIN`.",
    participants: [
      { name: "orders", role: "Bảng lớn (1000 dòng) — thường là phía probe." },
      {
        name: "customers",
        role: "Bảng nhỏ (100 dòng) — thường là phía build.",
      },
      { name: "Bảng băm", role: "Dựng trong RAM từ bảng nhỏ khi hash join." },
      { name: "Toán tử JOIN", role: "Ghép dòng theo thuật toán planner chọn." },
    ],
    whenToUse: [
      "Index nested loop: bảng ngoài ít dòng, bảng trong có chỉ mục khoá nối.",
      "Hash join: nối bằng (=) hai bảng lớn, không chỉ mục phù hợp.",
      "Merge join: hai bên đã sắp xếp theo khoá nối, hoặc cần kết quả có thứ tự.",
    ],
    pros: [
      "Hash join tuyến tính theo tổng số dòng.",
      "Index nested loop gần như tức thì khi bảng ngoài nhỏ.",
      "Merge join không cần RAM cho bảng băm, xử lý tốt dữ liệu cực lớn.",
    ],
    cons: [
      "Nested loop thuần là O(n × m).",
      "Hash join tràn RAM thì phải ghi tạm ra đĩa.",
      "Merge join tốn chi phí sắp xếp nếu dữ liệu chưa có thứ tự.",
    ],
    related: ["b-tree-index", "query-planner", "n-plus-one"],
    diagram: {
      width: 1050,
      height: 450,
      zones: [],
      nodes: [
        N("orders", "orders", "db", 20, 60, { w: 170, sub: "1000 dòng" }),
        N("cust", "customers", "db", 20, 250, { w: 170, sub: "100 dòng" }),
        N("hash", "Bảng băm", "cache", 340, 360, {
          w: 160,
          sub: "build từ customers",
        }),
        N("join", "Toán tử JOIN", "function", 640, 172, {
          w: 170,
          focal: true,
          sub: "theo kế hoạch",
        }),
        N("out", "Kết quả", "client", 920, 172, { w: 130, sub: "962 dòng" }),
      ],
      edges: [
        E("e1", "orders", "join", "data", { via: 580, toAt: 188 }),
        E("e2", "cust", "join", "data", { via: 580, toAt: 212 }),
        E("e3", "cust", "hash", "data", { fromSide: "bottom" }),
        E("e4", "hash", "join", "data", { toSide: "bottom" }),
        E("e5", "join", "out"),
      ],
    },
    flow: [
      {
        title: "Nested loop: so mọi cặp",
        text: "Với mỗi order, duyệt cả 100 customers để tìm dòng khớp. 1000 × 100 = **100 000** phép so sánh cho 962 dòng kết quả (38 order trỏ tới khách không tồn tại).",
        hops: [
          req("e1", "mỗi order"),
          req("e2", "duyệt 100 dòng"),
          res("e5", "962 dòng"),
        ],
        badges: { join: "100000 phép so sánh" },
      },
      {
        title: "Index nested loop: tra chỉ mục",
        text: "Nếu customers.id có chỉ mục (khoá chính), mỗi order chỉ cần tìm nhị phân/đi cây: ~6 phép so sánh. Tổng **5845** — nhanh gấp 17 lần, vẫn giữ dạng vòng lặp.",
        hops: [
          req("e1", "mỗi order"),
          req("e2", "tra chỉ mục id"),
          res("e5", "962 dòng"),
        ],
        badges: { join: "5845 phép", cust: "có chỉ mục PK" },
      },
      {
        title: "Hash join: build bảng nhỏ",
        text: "Hash join đọc bảng nhỏ hơn (customers, 100 dòng) một lần và dựng bảng băm `id → dòng` trong RAM: 100 phép băm.",
        hops: [ev("e3", "build 100 dòng")],
        badges: { hash: "100 khoá" },
      },
      {
        title: "Hash join: probe bảng lớn",
        text: "Quét orders một lần, mỗi dòng tra bảng băm theo `customer_id` trong O(1). Tổng 100 + 1000 = **1100** phép — rẻ hơn nested loop gần 100 lần.",
        hops: [
          req("e1", "probe 1000 lần"),
          req("e4", "tra băm O(1)"),
          res("e5", "962 dòng"),
        ],
        badges: { join: "1100 phép", hash: "100 khoá" },
      },
      {
        title: "Merge join: sắp xếp rồi trộn",
        text: "Sắp hai bên theo khoá nối (8978 phép so sánh), rồi đi song song như trộn hai danh sách (1062 phép). Nếu dữ liệu đã có thứ tự từ chỉ mục thì chỉ còn phần trộn.",
        hops: [
          req("e1", "sắp theo customer_id"),
          req("e2", "sắp theo id"),
          res("e5", "962 dòng"),
        ],
        badges: { join: "sắp 8978 + trộn 1062" },
      },
      {
        title: "Planner chọn theo ước lượng",
        text: "Cả bốn cách cho cùng 962 dòng; khác nhau ở chi phí. Planner ước lượng số dòng mỗi bên rồi chọn: ít dòng + có chỉ mục → nested loop; nối bằng trên bảng lớn → hash; đã sắp sẵn → merge. Dùng `EXPLAIN` để biết nó đã chọn gì.",
        hops: [req("e1", "ước lượng 1000"), req("e2", "ước lượng 100")],
        badges: { join: "chọn Hash Join", out: "EXPLAIN" },
      },
    ],
  },
  {
    slug: "query-planner",
    name: "Query Planner & EXPLAIN",
    viName: "Bộ tối ưu truy vấn",
    group: "query",
    intent:
      "SQL chỉ nói muốn gì; planner ước lượng chi phí của nhiều cách thực thi dựa trên thống kê dữ liệu rồi chọn cách rẻ nhất — và chọn sai khi thống kê sai.",
    analogy:
      "Ứng dụng chỉ đường: bạn nói điểm đến, nó ước thời gian từng tuyến dựa trên dữ liệu giao thông. Dữ liệu cũ (đường mới cấm) thì nó vẫn tự tin chỉ bạn vào đường tắc.",
    problem:
      "Cùng một câu `WHERE status = ?` có lúc nên dùng chỉ mục (giá trị hiếm), có lúc nên quét cả bảng (giá trị chiếm 90%). Nếu chọn cố định một cách, một nửa số truy vấn sẽ rất chậm.",
    solution:
      "Planner gán chi phí cho từng thao tác (PostgreSQL: đọc trang tuần tự = 1, đọc trang ngẫu nhiên = 4, xử lý một dòng = 0.01) và ước lượng số dòng khớp nhờ **thống kê** (tần suất giá trị phổ biến, histogram) do `ANALYZE` thu thập. Seq scan đọc tuần tự mọi trang; index scan rẻ khi ít dòng nhưng mỗi dòng là một lần đọc ngẫu nhiên — vượt khoảng 0.5% bảng là đắt hơn seq scan. Xem kế hoạch bằng `EXPLAIN`, so ước lượng với thực tế bằng `EXPLAIN ANALYZE`; lệch lớn → chạy `ANALYZE`.",
    participants: [
      { name: "Parser", role: "Biến chuỗi SQL thành cây truy vấn." },
      {
        name: "Planner",
        role: "Sinh các kế hoạch, ước lượng chi phí, chọn rẻ nhất.",
      },
      {
        name: "Thống kê",
        role: "Tần suất giá trị, histogram — cập nhật bởi ANALYZE.",
      },
      { name: "Executor", role: "Chạy kế hoạch đã chọn." },
    ],
    whenToUse: [
      "Truy vấn chậm bất thường: đọc EXPLAIN ANALYZE trước khi thêm chỉ mục.",
      "Sau khi nạp/xoá hàng loạt dữ liệu: chạy ANALYZE.",
      "So sánh ước lượng (rows=) với thực tế (actual rows) để tìm thống kê sai.",
    ],
    pros: [
      "Cùng một câu SQL tự thích nghi với dữ liệu.",
      "Không phải viết tay thuật toán truy cập.",
      "EXPLAIN cho thấy rõ vì sao truy vấn chậm.",
    ],
    cons: [
      "Thống kê cũ hoặc dữ liệu lệch → kế hoạch tệ.",
      "Ước lượng sai khi điều kiện nhiều cột tương quan nhau.",
      "Kế hoạch có thể đổi bất ngờ khi dữ liệu lớn lên.",
    ],
    related: ["b-tree-index", "composite-index", "joins"],
    diagram: {
      width: 1180,
      height: 420,
      zones: [],
      nodes: [
        N("app", "Ứng dụng", "client", 20, 172, { w: 110 }),
        N("parser", "Parser", "function", 250, 172, {
          w: 120,
          sub: "SQL → cây",
        }),
        N("plan", "Planner", "function", 470, 172, {
          w: 150,
          focal: true,
          sub: "ước lượng chi phí",
        }),
        N("stats", "Thống kê", "store", 470, 350, {
          w: 150,
          sub: "ANALYZE",
        }),
        N("exec", "Executor", "service", 730, 172, { w: 140 }),
        N("idx", "Index status", "store", 990, 40, { w: 150 }),
        N("heap", "orders", "db", 990, 300, {
          w: 150,
          sub: "1M dòng · 10k trang",
        }),
      ],
      edges: [
        E("e1", "app", "parser"),
        E("e2", "parser", "plan"),
        E("e3", "plan", "stats", "control", { fromAt: 500, toAt: 500 }),
        E("e4", "plan", "exec"),
        E("e5", "exec", "idx", "sync", { fromSide: "top", fromAt: 760 }),
        E("e6", "exec", "heap", "data", { fromSide: "bottom" }),
        E("e7", "idx", "heap", "data"),
      ],
    },
    flow: [
      {
        title: "Phân tích câu lệnh",
        text: "`SELECT * FROM orders WHERE status = 'refunded'`. Parser kiểm tra cú pháp, tên bảng/cột rồi dựng cây truy vấn cho planner.",
        hops: [req("e1", "SELECT …"), req("e2", "cây truy vấn")],
      },
      {
        title: "Hỏi thống kê: bao nhiêu dòng?",
        text: "Theo thống kê, 'refunded' chiếm 0.2% → ước ~2000 dòng. Chi phí: seq scan = 10 000 trang × 1 + 1 triệu dòng × 0.01 = **20 000**; index scan = 2000 lần đọc ngẫu nhiên × ~4 = **8042**.",
        hops: [req("e3", "'refunded'?"), res("e3", "0.2% ≈ 2000")],
        badges: { plan: "Index 8042 < Seq 20000" },
      },
      {
        title: "Chạy kế hoạch rẻ nhất",
        text: "Planner chọn Index Scan. Executor đi chỉ mục rồi đọc 2000 dòng rải rác trong bảng.",
        hops: [
          req("e4", "Index Scan"),
          req("e5", "seek"),
          ev("e7", "2000 lần đọc"),
          res("e1", "2000 dòng"),
        ],
        badges: { exec: "Index Scan" },
      },
      {
        title: "Giá trị phổ biến: quét cả bảng",
        text: "Với `status = 'delivered'` (90% ≈ 900 000 dòng), index scan tốn ~3.6 triệu vì mỗi dòng là một lần nhảy trang. Đọc tuần tự 10 000 trang rẻ hơn nhiều → **Seq Scan**. Điểm hoà vốn ở khoảng 0.5% bảng.",
        hops: [
          res("e3", "90% ≈ 900000"),
          req("e4", "Seq Scan"),
          ev("e6", "10000 trang"),
        ],
        badges: { plan: "Seq 20000 < Index 3.6M" },
      },
      {
        title: "Thống kê cũ: kế hoạch thảm hoạ",
        text: "Một đợt hoàn tiền hàng loạt làm 'refunded' tăng lên 30% nhưng chưa ai chạy `ANALYZE`. Planner vẫn ước 2000 dòng, chọn Index Scan và phải nhảy trang 300 000 lần: chi phí thật 1.2 triệu, **chậm gấp 60 lần** seq scan.",
        hops: [
          res("e3", "vẫn ước 2000"),
          req("e5", "Index Scan"),
          fail("e7", "300000 lần nhảy"),
        ],
        badges: { stats: "đã cũ", exec: "chậm ×60" },
      },
      {
        title: "ANALYZE sửa ước lượng",
        text: "`ANALYZE orders` lấy mẫu lại dữ liệu. Ước lượng mới 300 000 dòng → planner đổi sang Seq Scan. `EXPLAIN ANALYZE` cho thấy `rows=` ước lượng và `actual rows` giờ đã khớp.",
        hops: [
          ev("e3", "ANALYZE"),
          res("e3", "30% ≈ 300000"),
          ev("e6", "Seq Scan"),
        ],
        badges: { stats: "refunded = 30%", plan: "Seq Scan" },
      },
    ],
  },
];
