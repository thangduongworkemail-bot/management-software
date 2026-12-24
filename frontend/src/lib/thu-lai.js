// Thử lại khi máy chủ đang khởi động hoặc tạm quá tải.
// Gói miễn phí của Render cho máy chủ ngủ sau 15 phút không dùng. Trong lúc nó thức dậy (khoảng 1 phút), tầng định
// tuyến của Render có thể trả 404/429/502/503/504 mà yêu cầu chưa hề tới ứng dụng.
// Phân biệt: mọi lỗi do ứng dụng trả đều là JSON có `thong_bao` (main.py); lỗi không có `thong_bao` là của Render.
// Lỗi mất mạng (status 0) KHÔNG thử lại ở đây: màn bán hàng cần biết ngay để chuyển sang bán ngoại tuyến.

export const MA_THU_LAI = new Set([404, 429, 502, 503, 504])
// Với các mã này, lỗi không phải của ứng dụng nghĩa là yêu cầu chưa tới ứng dụng: gửi lại an toàn với mọi phương thức
// (kể cả đăng nhập, lập đơn). 502/504 thì ứng dụng có thể đã xử lý xong, nên chỉ gửi lại yêu cầu lặp an toàn.
const CHUA_TOI_UNG_DUNG = new Set([404, 429, 503])
export const TONG_THOI_GIAN_CHO_MS = 120_000
const BAC_CHO_MS = [2000, 3000, 5000, 8000, 10_000]
const CHO_TOI_DA_MS = 15_000

/** `tuUngDung`: thân lỗi có `thong_bao`, tức ứng dụng đã tự trả lời (404 thật, khóa đăng nhập 429…): không thử lại. */
export function nenThuLai(method, status, headers = {}, tuUngDung = false) {
  if (tuUngDung || !MA_THU_LAI.has(status)) return false
  if (CHUA_TOI_UNG_DUNG.has(status)) return true
  const coKhoaChongTrung = Object.keys(headers).some(k => k.toLowerCase() === 'idempotency-key')
  return method.toUpperCase() === 'GET' || coKhoaChongTrung
}

/** Số mili giây chờ trước lần thử lại thứ `lan` (bắt đầu từ 0). `retryAfter` là header Retry-After (giây hoặc ngày giờ). */
export function thoiGianCho(lan, retryAfter, bayGio = Date.now()) {
  if (retryAfter != null && retryAfter !== '') {
    const giay = Number(retryAfter)
    const ms = Number.isFinite(giay) ? giay * 1000 : Date.parse(retryAfter) - bayGio
    if (Number.isFinite(ms) && ms >= 0) return Math.min(ms, CHO_TOI_DA_MS)
  }
  return BAC_CHO_MS[Math.min(lan, BAC_CHO_MS.length - 1)]
}

/** Thời gian chờ trước khi nối lại WebSocket lần thứ `lan` (bắt đầu từ 0): 3 s, 6 s, 12 s… tối đa 30 s. */
export function choNoiLai(lan) {
  return Math.min(3000 * 2 ** lan, 30_000)
}
