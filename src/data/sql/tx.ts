/**
 * Copyright (c) 2026 vuvanthanhtb
 * SPDX-License-Identifier: MIT
 */

import { comp, E, ev, fail, N, req, res } from "../arch/helpers";
import type { SqlLesson } from "./types";

export const txLessons: SqlLesson[] = [
  {
    slug: "wal-recovery",
    name: "WAL & Crash Recovery",
    viName: "Nhật ký ghi trước & khôi phục",
    group: "tx",
    intent:
      "Mọi thay đổi được ghi vào nhật ký nối đuôi (WAL) trước khi sửa dữ liệu; commit chỉ cần fsync nhật ký. Khi máy sập, CSDL phát lại nhật ký để giữ giao dịch đã commit và xoá dấu vết giao dịch dở dang.",
    analogy:
      "Thủ quỹ ghi sổ nhật ký từng khoản trước khi đụng vào két. Mất điện giữa chừng, sáng hôm sau mở sổ: khoản nào đã ký xác nhận thì làm lại cho đủ, khoản chưa ký thì hoàn về như cũ.",
    problem:
      "Ghi thẳng các trang dữ liệu xuống đĩa khi commit thì chậm (nhiều lần ghi ngẫu nhiên). Nhưng để trang trong RAM thì máy sập sẽ mất giao dịch đã báo thành công, hoặc đĩa chứa nửa giao dịch — ví dụ tiền đã trừ ở A mà chưa cộng ở B.",
    solution:
      "**Write-Ahead Logging**: trước khi sửa trang trong buffer pool, ghi bản ghi `(LSN, tx, trang, giá trị cũ → mới)` vào WAL. `COMMIT` = fsync WAL tới bản ghi commit — một lần ghi tuần tự, nhanh. Trang dữ liệu được xả xuống đĩa sau, lúc nào cũng được (kể cả trang của giao dịch chưa commit), miễn WAL của nó đã xuống trước. Khi khởi động lại (kiểu ARIES): **phân tích** giao dịch nào đã commit; **redo** mọi bản ghi mà trang trên đĩa chưa có (LSN bản ghi > pageLSN); **undo** giao dịch chưa commit theo chiều ngược, ghi bản bù (CLR). Checkpoint định kỳ giới hạn đoạn WAL phải đọc lại.",
    participants: [
      { name: "CSDL", role: "Nhận lệnh, ghi WAL rồi sửa trang trong RAM." },
      { name: "Buffer pool", role: "Trang dữ liệu trong RAM, có thể bẩn." },
      { name: "WAL", role: "Nhật ký nối đuôi, fsync khi commit." },
      { name: "File dữ liệu", role: "Trang trên đĩa, được xả trễ." },
    ],
    whenToUse: [
      "Hiểu cấu hình synchronous_commit / innodb_flush_log_at_trx_commit.",
      "Thiết kế replication, sao lưu theo thời điểm (PITR) — đều dựa trên WAL.",
      "Ước lượng thời gian khởi động lại và tần suất checkpoint.",
    ],
    pros: [
      "Commit chỉ cần một lần ghi tuần tự.",
      "Đảm bảo Atomicity và Durability kể cả khi mất điện.",
      "WAL dùng lại cho replication và khôi phục theo thời điểm.",
    ],
    cons: [
      "Mọi thay đổi ghi hai lần (WAL + trang dữ liệu).",
      "Checkpoint thưa → khôi phục lâu; dày → nhiều I/O.",
      "Tắt fsync để nhanh hơn là đổi lấy rủi ro mất dữ liệu.",
    ],
    related: ["mvcc", "isolation-levels", "locks-deadlock"],
    diagram: {
      width: 1020,
      height: 410,
      zones: [],
      nodes: [
        N("app", "Ứng dụng", "client", 20, 172, { w: 120 }),
        N("db", "CSDL", "service", 250, 172, {
          w: 150,
          focal: true,
          sub: "T1, T2",
        }),
        N("buf", "Buffer pool", "cache", 520, 50, {
          w: 170,
          sub: "trang trong RAM",
        }),
        N("wal", "WAL", "store", 520, 310, {
          w: 170,
          sub: "nối đuôi · fsync",
        }),
        N("data", "File dữ liệu", "db", 840, 172, {
          w: 160,
          sub: "A B C D",
        }),
      ],
      edges: [
        E("e1", "app", "db"),
        E("e2", "db", "buf", "data", { fromSide: "top" }),
        E("e3", "db", "wal", "data", { fromSide: "bottom" }),
        E("e4", "buf", "data", "data", { via: 765, toAt: 188 }),
        E("e5", "wal", "data", "control", { via: 765, toAt: 212 }),
      ],
    },
    flow: [
      {
        title: "Ghi nhật ký trước, sửa trang sau",
        text: "T1 chuyển 100 từ A sang B. Lệnh `UPDATE A` được ghi vào WAL (LSN 2: A 500→400) **trước**, rồi mới sửa trang A trong buffer pool. Trang này giờ “bẩn”: khác với bản trên đĩa.",
        hops: [
          req("e1", "T1: A 500→400"),
          req("e3", "LSN 2"),
          req("e2", "sửa trang A"),
        ],
        badges: { buf: "A=400 (bẩn)", data: "A=500" },
      },
      {
        title: "Hai giao dịch xen kẽ",
        text: "T2 bắt đầu chuyển 50 từ C sang D: LSN 4 ghi C 200→150. T1 tiếp tục: LSN 5 ghi B 300→400. Mọi thay đổi đều vào WAL theo đúng thứ tự xảy ra.",
        hops: [
          req("e1", "T2: C · T1: B"),
          req("e3", "LSN 4, 5"),
          req("e2", "sửa C, B"),
        ],
        badges: { buf: "A, B, C bẩn" },
      },
      {
        title: "COMMIT = fsync WAL",
        text: "T1 commit: CSDL chỉ cần fsync WAL tới LSN 6 (bản ghi COMMIT) rồi trả OK. Trang A, B chưa hề được ghi xuống file dữ liệu — vẫn an toàn vì WAL đã bền.",
        hops: [
          req("e1", "COMMIT T1"),
          ev("e3", "fsync tới LSN 6"),
          res("e1", "OK"),
        ],
        badges: { wal: "bền tới LSN 6", data: "chưa đổi" },
      },
      {
        title: "Buffer pool xả trang bất kỳ lúc nào",
        text: "T2 ghi tiếp LSN 7 (D 0→50). Để lấy chỗ trống, buffer pool xả trang B và C xuống đĩa — C đang chứa thay đổi **chưa commit** của T2. Được phép, miễn WAL tương ứng đã xuống trước.",
        hops: [req("e3", "LSN 7: D"), ev("e4", "xả trang B, C")],
        badges: { data: "B=400 C=150" },
      },
      {
        title: "Sập: đĩa ở trạng thái nửa vời",
        text: "Mất điện. File dữ liệu: A=500 (chưa có thay đổi của T1), B=400, C=150 (có thay đổi của T2 chưa commit), D=0. Tổng 1050 thay vì 1000 — sai cả hai chiều.",
        hops: [fail("e1", "mất kết nối", true)],
        down: ["db", "buf"],
        badges: { data: "tổng 1050 ✗" },
      },
      {
        title: "Khôi phục: phân tích + redo",
        text: "Đọc WAL: T1 có COMMIT, T2 thì không. **Redo** lặp lại lịch sử: áp bản ghi nào mới hơn trang trên đĩa — LSN 2 (A) và 7 (D); bỏ qua LSN 4, 5 vì trang C, B đã có.",
        hops: [ev("e5", "redo LSN 2, 7")],
        badges: { wal: "T1 ✓ · T2 dở", data: "A=400 D=50" },
      },
      {
        title: "Undo giao dịch dở dang",
        text: "Đi ngược WAL, trả lại giá trị cũ cho T2: D 50→0, C 150→200, ghi bản bù CLR (LSN 8, 9) rồi ABORT. Kết quả A=400, B=400, C=200, D=0 — tổng 1000, T1 còn nguyên, T2 như chưa từng chạy.",
        hops: [comp("e5", "undo T2 · CLR 8, 9")],
        badges: { data: "tổng 1000 ✓" },
      },
    ],
  },
  {
    slug: "isolation-levels",
    name: "Isolation Levels",
    viName: "Các mức cô lập",
    group: "tx",
    intent:
      "Mức cô lập quyết định giao dịch nhìn thấy gì từ giao dịch khác đang chạy song song; mức càng cao càng ít hiện tượng bất thường nhưng càng dễ bị huỷ hoặc phải chờ.",
    analogy:
      "Hai người cùng sửa một bảng tính chung. Thấp nhất: thấy cả chữ người kia đang gõ dở. Cao hơn: chỉ thấy những gì họ đã lưu. Cao nhất: như thể hai người làm lần lượt, ai đụng nhau thì một người phải làm lại.",
    problem:
      "Chạy giao dịch thật sự lần lượt thì quá chậm; chạy song song tự do thì sinh lỗi khó tái hiện: đọc dữ liệu chưa commit, đọc hai lần ra hai kết quả, bán vượt tồn kho, hai bác sĩ cùng xin nghỉ làm ca trực trống người.",
    solution:
      "Chuẩn SQL định nghĩa 4 mức theo hiện tượng được phép xảy ra. **READ UNCOMMITTED**: thấy cả thay đổi chưa commit (dirty read). **READ COMMITTED** (mặc định PostgreSQL): mỗi câu lệnh thấy dữ liệu đã commit tại thời điểm chạy — đọc lại có thể khác. **REPEATABLE READ**: cả giao dịch dùng một snapshot; PostgreSQL còn chặn phantom và báo lỗi khi hai bên cùng sửa một dòng (lost update). **SERIALIZABLE**: kết quả như chạy lần lượt; PostgreSQL dùng SSI để phát hiện write skew và huỷ một bên. Ứng dụng dùng mức cao phải **thử lại** khi nhận lỗi `could not serialize`.",
    participants: [
      { name: "T1, T2", role: "Hai giao dịch chạy song song." },
      { name: "CSDL", role: "Áp quy tắc nhìn thấy theo mức cô lập." },
      {
        name: "Dòng dữ liệu",
        role: "Nhiều phiên bản: đã commit và chưa commit.",
      },
    ],
    whenToUse: [
      "READ COMMITTED: mặc định cho phần lớn ứng dụng web.",
      "REPEATABLE READ: báo cáo cần số liệu nhất quán trong cả giao dịch.",
      "SERIALIZABLE: nghiệp vụ có bất biến trải trên nhiều dòng (ca trực, hạn mức).",
    ],
    pros: [
      "Chọn được điểm cân bằng giữa đúng đắn và hiệu năng.",
      "Mức cao loại bỏ cả lớp lỗi đồng thời khó tìm.",
      "Không phải tự viết khoá trong ứng dụng.",
    ],
    cons: [
      "Mức thấp để lọt lỗi khó tái hiện.",
      "Mức cao phát sinh lỗi serialization — phải có vòng thử lại.",
      "Hành vi cùng tên mức khác nhau giữa các CSDL.",
    ],
    related: ["mvcc", "locks-deadlock", "wal-recovery"],
    diagram: {
      width: 960,
      height: 400,
      zones: [],
      nodes: [
        N("t1", "T1", "client", 20, 50, { w: 140, sub: "giao dịch 1" }),
        N("t2", "T2", "client", 20, 290, { w: 140, sub: "giao dịch 2" }),
        N("db", "CSDL", "service", 410, 172, {
          w: 170,
          focal: true,
          sub: "mức cô lập",
        }),
        N("row", "Dòng dữ liệu", "store", 760, 172, {
          w: 170,
          sub: "các phiên bản",
        }),
      ],
      edges: [
        E("e1", "t1", "db", "sync", { via: 330, toAt: 188 }),
        E("e2", "t2", "db", "sync", { via: 330, toAt: 212 }),
        E("e3", "db", "row", "data"),
      ],
    },
    flow: [
      {
        title: "Dirty read (READ UNCOMMITTED)",
        text: "T2 sửa số dư 100 → 0 nhưng chưa commit. Ở READ UNCOMMITTED, T1 đọc ngay được số 0 — một giá trị có thể không bao giờ tồn tại.",
        hops: [
          req("e2", "UPDATE acc = 0"),
          req("e1", "SELECT acc"),
          res("e1", "0 (chưa commit)"),
        ],
        badges: { db: "READ UNCOMMITTED", row: "0 · chưa commit" },
      },
      {
        title: "T2 rollback: T1 đã dùng số ảo",
        text: "T2 huỷ, số dư trở lại 100. Nhưng T1 đã ra quyết định dựa trên số 0. Từ READ COMMITTED trở lên, T1 chỉ thấy bản đã commit nên không gặp lỗi này.",
        hops: [fail("e2", "ROLLBACK")],
        badges: { row: "100", t1: "đã dùng 0 ✗" },
      },
      {
        title: "Non-repeatable read (READ COMMITTED)",
        text: "T1 đọc được 100. T2 sửa thành 0 và commit. T1 đọc lại trong **cùng giao dịch** được 0 — mỗi câu lệnh chụp một ảnh mới. Phantom cũng vậy: `COUNT(*)` lần hai thấy thêm dòng T2 vừa chèn.",
        hops: [
          res("e1", "lần 1: 100"),
          req("e2", "UPDATE 0 · COMMIT"),
          res("e1", "lần 2: 0"),
        ],
        badges: { db: "READ COMMITTED" },
      },
      {
        title: "REPEATABLE READ: một snapshot cho cả giao dịch",
        text: "Cùng kịch bản, nhưng T1 giữ snapshot chụp ở câu lệnh đầu tiên: lần 2 vẫn đọc 100, `COUNT(*)` vẫn ra 2. Không còn non-repeatable read hay phantom (trong PostgreSQL).",
        hops: [req("e2", "UPDATE 0 · COMMIT"), res("e1", "lần 2: vẫn 100")],
        badges: { db: "REPEATABLE READ" },
      },
      {
        title: "Lost update: chặn bằng lỗi",
        text: "Kho còn 10. T1 và T2 cùng đọc 10, cùng định ghi 9. T1 commit trước. Ở READ COMMITTED, T2 ghi đè 9 — bán 2 mà kho chỉ giảm 1. Ở REPEATABLE READ, T2 nhận lỗi `could not serialize access` và phải thử lại.",
        hops: [
          req("e1", "stock = 9 · COMMIT"),
          fail("e2", "could not serialize"),
        ],
        badges: { row: "stock = 9", t2: "thử lại" },
      },
      {
        title: "Write skew lọt qua REPEATABLE READ",
        text: "Luật: luôn phải có ít nhất 1 bác sĩ trực. Alice (T1) và Bob (T2) cùng thấy 2 người đang trực nên cùng xin nghỉ. Hai bên sửa **hai dòng khác nhau** nên REPEATABLE READ không phát hiện: ca trực còn 0 người.",
        hops: [
          req("e1", "alice nghỉ"),
          req("e2", "bob nghỉ"),
          req("e3", "2 dòng khác nhau"),
        ],
        badges: { db: "REPEATABLE READ", row: "0 người trực ✗" },
      },
      {
        title: "SERIALIZABLE phát hiện vòng phụ thuộc",
        text: "Ở SERIALIZABLE, PostgreSQL (SSI) thấy T1 đọc dòng T2 ghi và T2 đọc dòng T1 ghi — không có thứ tự tuần tự nào cho ra kết quả này. T1 commit được, T2 bị huỷ; khi thử lại T2 thấy chỉ còn 1 người trực nên không xin nghỉ nữa.",
        hops: [req("e1", "COMMIT ✓"), fail("e2", "huỷ T2 (SSI)")],
        badges: { db: "SERIALIZABLE", row: "bob vẫn trực ✓" },
      },
    ],
  },
  {
    slug: "mvcc",
    name: "MVCC",
    viName: "Kiểm soát đồng thời đa phiên bản",
    group: "tx",
    intent:
      "UPDATE không ghi đè mà tạo phiên bản mới của dòng; mỗi giao dịch đọc phiên bản hợp với snapshot của mình, nên người đọc không chặn người ghi và ngược lại.",
    analogy:
      "Tài liệu có lịch sử phiên bản: người đang đọc bản hôm qua vẫn đọc tiếp yên ổn trong khi người khác lưu bản mới. Bản cũ chỉ được xoá khi chắc chắn không còn ai đang mở.",
    problem:
      "Nếu đọc phải khoá dòng, một báo cáo chạy 10 phút sẽ chặn mọi lệnh ghi vào các dòng nó đọc; nếu ghi khoá dòng, người đọc phải chờ. Hệ thống nhiều đọc nhiều ghi bị nghẽn vì khoá.",
    solution:
      "Mỗi phiên bản (tuple) mang `xmin` — giao dịch tạo ra nó — và `xmax` — giao dịch xoá/thay nó. `UPDATE` = đặt xmax lên bản cũ + chèn bản mới với xmin = giao dịch hiện tại. Snapshot ghi lại giao dịch nào đã commit lúc chụp; một phiên bản **thấy được** nếu xmin đã commit trong snapshot và xmax thì chưa. Phiên bản không còn snapshot nào cần là “dead tuple”; **VACUUM** dọn chúng — nhưng chỉ dọn được những gì cũ hơn giao dịch đang mở lâu nhất.",
    participants: [
      {
        name: "Người ghi",
        role: "UPDATE tạo phiên bản mới, đánh dấu xmax bản cũ.",
      },
      { name: "Người đọc", role: "Đọc theo snapshot, không lấy khoá." },
      { name: "Heap", role: "Chứa mọi phiên bản của dòng." },
      { name: "VACUUM", role: "Dọn phiên bản chết, giải phóng chỗ." },
    ],
    whenToUse: [
      "Hiểu vì sao đọc không chặn ghi trong PostgreSQL, MySQL InnoDB, Oracle.",
      "Chẩn đoán bảng phình to (bloat) và autovacuum chạy không kịp.",
      "Tìm giao dịch mở quá lâu (idle in transaction) đang chặn VACUUM.",
    ],
    pros: [
      "Đọc và ghi không chặn nhau.",
      "Snapshot nhất quán cho báo cáo dài mà không khoá bảng.",
      "Rollback rẻ: bản mới chỉ đơn giản là vô hình.",
    ],
    cons: [
      "Bảng cập nhật nhiều phình to vì phiên bản chết.",
      "Cần VACUUM (hoặc purge) chạy đều đặn.",
      "Giao dịch mở lâu giữ lại mọi phiên bản cũ.",
    ],
    related: ["isolation-levels", "wal-recovery", "locks-deadlock"],
    diagram: {
      width: 1040,
      height: 400,
      zones: [],
      nodes: [
        N("w", "Người ghi", "client", 20, 50, { w: 140, sub: "T100, T102…" }),
        N("r", "T101", "client", 20, 290, { w: 140, sub: "báo cáo chạy lâu" }),
        N("heap", "Heap", "store", 400, 172, {
          w: 200,
          focal: true,
          sub: "các phiên bản dòng",
        }),
        N("vac", "VACUUM", "function", 860, 50, {
          w: 150,
          sub: "dọn bản chết",
        }),
        N("r2", "T104", "client", 860, 290, { w: 150, sub: "người đọc mới" }),
      ],
      edges: [
        E("e1", "w", "heap", "sync", { via: 320, toAt: 188 }),
        E("e2", "r", "heap", "sync", { via: 320, toAt: 212 }),
        E("e3", "vac", "heap", "control", { via: 700, toAt: 188 }),
        E("e4", "r2", "heap", "sync", { via: 700, toAt: 212 }),
      ],
    },
    flow: [
      {
        title: "Mỗi phiên bản có xmin, xmax",
        text: "T100 chèn tài khoản số dư 500 và commit. Phiên bản v1 mang `xmin=100` (ai tạo ra) và `xmax` trống (chưa bị thay).",
        hops: [req("e1", "T100: INSERT 500")],
        badges: { heap: "v1 xmin=100" },
      },
      {
        title: "Báo cáo chụp snapshot",
        text: "T101 bắt đầu một báo cáo dài (REPEATABLE READ). Snapshot ghi nhận: mọi giao dịch < 102 đã commit đều thấy được. T101 đọc được 500.",
        hops: [req("e2", "BEGIN · SELECT"), res("e2", "500")],
        badges: { r: "snapshot < 102" },
      },
      {
        title: "UPDATE tạo phiên bản mới",
        text: "T102 đổi số dư thành 400. Không ghi đè: đặt `xmax=102` lên v1 và chèn v2 với `xmin=102`. T102 không cần chờ T101, dù T101 vừa đọc chính dòng này.",
        hops: [req("e1", "T102: UPDATE 400")],
        badges: { heap: "v1 xmax=102 · v2" },
      },
      {
        title: "Mỗi người thấy bản của mình",
        text: "Trước khi T102 commit: T101 thấy 500 (v1), T102 thấy 400 (bản của chính nó), một giao dịch mới cũng thấy 500. Không ai phải chờ khoá.",
        hops: [res("e2", "500 (v1)"), res("e1", "T102: 400 (v2)")],
        badges: { heap: "v1 · v2 chưa commit" },
      },
      {
        title: "Commit: người mới thấy bản mới",
        text: "T102 commit. T104 bắt đầu sau đó nên snapshot của nó có 102 → thấy 400. T101 vẫn giữ snapshot cũ và tiếp tục thấy 500 cho tới hết báo cáo.",
        hops: [
          req("e4", "SELECT"),
          res("e4", "400 (v2)"),
          res("e2", "vẫn 500"),
        ],
        badges: { r2: "snapshot có 102" },
      },
      {
        title: "Phiên bản chết tích tụ",
        text: "Thêm 1000 lần UPDATE nữa (mỗi lần một giao dịch). Bảng giờ có **1002 phiên bản**: 1 sống, 1001 chết. Dữ liệu chỉ một dòng nhưng chiếm chỗ như nghìn dòng — đó là bloat.",
        hops: [req("e1", "1000 × UPDATE")],
        badges: { heap: "1 sống · 1001 chết" },
      },
      {
        title: "Giao dịch mở lâu chặn VACUUM",
        text: "VACUUM chỉ dọn phiên bản mà mọi giao dịch đang chạy chắc chắn không cần. T101 vẫn mở (horizon = 101), mà mọi bản chết đều có xmax ≥ 102 → **dọn được 0**.",
        hops: [fail("e3", "dọn 0 (T101 mở)")],
        badges: { r: "vẫn mở", heap: "1001 chết" },
      },
      {
        title: "T101 xong: dọn sạch",
        text: "T101 commit, horizon nhảy lên 1105. VACUUM dọn 1001 phiên bản chết, còn đúng 1 phiên bản sống (số dư 1400); chỗ trống được tái dùng cho lần ghi sau.",
        hops: [ev("e3", "dọn 1001 bản")],
        ghost: ["r"],
        badges: { heap: "1 phiên bản ✓" },
      },
    ],
  },
  {
    slug: "locks-deadlock",
    name: "Locks & Deadlock",
    viName: "Khoá & bế tắc",
    group: "tx",
    intent:
      "Hai giao dịch cùng sửa một dòng thì người sau phải chờ khoá; khi hai bên chờ nhau thành vòng tròn (deadlock), CSDL phát hiện và huỷ một bên.",
    analogy:
      "Hai xe vào ngã tư hẹp từ hai phía, mỗi xe chiếm một nửa và chờ xe kia lùi. Không ai lùi thì kẹt mãi — cảnh sát (bộ phát hiện) phải bắt một xe quay đầu.",
    problem:
      "Chuyển tiền A → B và B → A chạy cùng lúc: T1 khoá A rồi cần B, T2 khoá B rồi cần A. Cả hai chờ vô hạn; nếu không xử lý, kết nối treo, hàng đợi dồn ứ.",
    solution:
      "`UPDATE` lấy **khoá dòng độc quyền** giữ tới khi commit/rollback; giao dịch khác muốn sửa dòng đó phải chờ. CSDL duy trì **đồ thị chờ** (T chờ dòng do U giữ → cạnh T → U); khi chờ quá `deadlock_timeout` nó tìm chu trình và huỷ một giao dịch (lỗi `deadlock detected`), giải phóng khoá cho bên kia. Phòng tránh: **khoá theo cùng một thứ tự** (vd id tăng dần), giữ giao dịch ngắn, dùng `SELECT … FOR UPDATE` lấy hết khoá cần ngay từ đầu, và luôn có vòng thử lại.",
    participants: [
      { name: "T1, T2", role: "Hai giao dịch chuyển tiền ngược chiều." },
      { name: "Dòng A, Dòng B", role: "Mỗi dòng có một khoá độc quyền." },
      {
        name: "Bộ phát hiện deadlock",
        role: "Tìm chu trình trong đồ thị chờ, chọn giao dịch để huỷ.",
      },
    ],
    whenToUse: [
      "Giao dịch sửa nhiều dòng/nhiều bảng trong cùng một lần.",
      "Log có lỗi `deadlock detected` hoặc truy vấn chờ khoá lâu.",
      "Thiết kế nghiệp vụ chuyển khoản, đặt chỗ, trừ kho.",
    ],
    pros: [
      "Khoá dòng đảm bảo hai bên không ghi đè nhau.",
      "CSDL tự phát hiện deadlock, không treo vĩnh viễn.",
      "Khoá theo thứ tự cố định loại bỏ hẳn deadlock.",
    ],
    cons: [
      "Chờ khoá làm tăng độ trễ khi tranh chấp cao.",
      "Giao dịch bị huỷ phải thử lại từ đầu.",
      "Giao dịch dài giữ khoá lâu, chặn người khác.",
    ],
    related: ["isolation-levels", "mvcc", "wal-recovery"],
    diagram: {
      width: 1020,
      height: 470,
      zones: [],
      nodes: [
        N("t1", "T1", "client", 20, 40, { w: 140, h: 72, sub: "chuyển A → B" }),
        N("t2", "T2", "client", 20, 300, {
          w: 140,
          h: 72,
          sub: "chuyển B → A",
        }),
        N("a", "Dòng A", "store", 470, 40, { w: 140, h: 72 }),
        N("b", "Dòng B", "store", 470, 300, { w: 140, h: 72 }),
        N("det", "Phát hiện deadlock", "function", 800, 178, {
          w: 190,
          focal: true,
          sub: "đồ thị chờ",
        }),
      ],
      edges: [
        E("e1", "t1", "a", "sync", { fromAt: 58, toAt: 58 }),
        E("e2", "t2", "b", "sync", { fromAt: 312, toAt: 312 }),
        E("e3", "t1", "b", "sync", { fromAt: 94, toAt: 336, via: 250 }),
        E("e4", "t2", "a", "sync", { fromAt: 360, toAt: 94, via: 380 }),
        E("e5", "a", "det", "control", { via: 720, toAt: 194 }),
        E("e6", "b", "det", "control", { via: 720, toAt: 218 }),
        E("e7", "det", "t2", "control", {
          fromSide: "bottom",
          toSide: "bottom",
          points: [
            [895, 440],
            [90, 440],
          ],
        }),
      ],
    },
    flow: [
      {
        title: "Mỗi bên khoá tài khoản nguồn",
        text: "T1 `UPDATE A` → giữ khoá A. Cùng lúc T2 `UPDATE B` → giữ khoá B. Chưa có gì sai.",
        hops: [req("e1", "khoá A ✓"), req("e2", "khoá B ✓")],
        badges: { a: "T1 giữ", b: "T2 giữ" },
      },
      {
        title: "T1 chờ B",
        text: "T1 cần cộng tiền vào B nhưng B đang do T2 giữ. T1 đứng chờ. Đồ thị chờ có cạnh T1 → T2.",
        hops: [ev("e3", "chờ B")],
        badges: { a: "T1 giữ", b: "T2 giữ", t1: "đang chờ" },
      },
      {
        title: "T2 chờ A: vòng tròn",
        text: "T2 cần A, mà A do T1 giữ: thêm cạnh T2 → T1. Đồ thị có chu trình **T2 → T1 → T2** — không bên nào có thể tiến lên được nữa.",
        hops: [ev("e4", "chờ A"), ev("e5", "A: T1 giữ"), ev("e6", "B: T2 giữ")],
        badges: { det: "chu trình!", t2: "đang chờ" },
      },
      {
        title: "Huỷ một bên",
        text: "Bộ phát hiện chọn T2 (giao dịch trẻ hơn) làm nạn nhân: rollback, nhả khoá B, ứng dụng nhận lỗi `deadlock detected`. T1 lập tức lấy được B.",
        hops: [fail("e7", "deadlock detected"), req("e3", "khoá B ✓")],
        down: ["t2"],
        badges: { b: "T1 giữ", det: "huỷ T2" },
      },
      {
        title: "T1 xong, T2 thử lại",
        text: "T1 commit, nhả A và B. Ứng dụng của T2 bắt lỗi và chạy lại giao dịch từ đầu. Kết quả cuối vẫn đúng, nhưng tốn 2 lần chờ và 1 lần huỷ.",
        hops: [res("e1", "COMMIT · nhả A"), req("e2", "T2 thử lại")],
        badges: { a: "trống", b: "T2 giữ" },
      },
      {
        title: "Sửa tận gốc: khoá theo thứ tự id",
        text: "Quy ước mọi giao dịch khoá dòng có id nhỏ trước: cả T1 và T2 đều khoá A trước B. T1 lấy A; T2 xếp hàng chờ A — chỉ chờ, không có vòng tròn.",
        hops: [req("e1", "T1 khoá A ✓"), ev("e4", "T2 chờ A")],
        badges: { a: "T1 giữ", det: "không vòng" },
      },
      {
        title: "Lần lượt, không ai bị huỷ",
        text: "T1 khoá B, commit, nhả cả hai. T2 lấy A rồi B và commit. Tổng cộng 1 lần chờ, **0 giao dịch bị huỷ**.",
        hops: [req("e4", "T2 khoá A ✓"), req("e2", "T2 khoá B ✓")],
        badges: { a: "T2 giữ", b: "T2 giữ" },
      },
    ],
  },
];
