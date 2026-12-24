import { choNoiLai } from './lib/thu-lai'
import { urlRealtime } from './nen-tang'
import { bao, trangThai } from './store'

const THONG_DIEP = {
  YEU_CAU_DUYET: d => [`${d.nguoi_yeu_cau} xin bán đơn #${d.ma} dưới giá sàn`, 'canh-bao'],
  KET_QUA_DUYET: d => [d.dong_y ? `Chủ đã DUYỆT giá đơn #${d.ma}` : `Chủ TỪ CHỐI giá đơn #${d.ma}`, d.dong_y ? 'thanh-cong' : 'loi'],
  DON_DA_THANH_TOAN: d => [`Đơn #${d.ma} đã thu đủ tiền`, 'thanh-cong'],
  LECH_TIEN: d => [d.thong_bao, 'canh-bao'],
  GIAO_DICH_CHUA_KHOP: d => [d.thong_bao, 'canh-bao'],
  HDDT_LOI: d => [`Hóa đơn điện tử lỗi: ${d.ly_do}`, 'loi'],
  XUNG_DOT_TON: d => [`Đơn #${d.ma} vượt tồn khả dụng — cần xử lý`, 'canh-bao'],
  MAY_NHAN_TIEN_MAT_KET_NOI: d => [`Máy nhận tiền "${d.ten}" mất kết nối`, 'canh-bao'],
  TON_DUOI_NGUONG: d => [`${d.danh_sach.length} mặt hàng sắp hết: ${d.danh_sach.slice(0, 3).map(h => h.ten).join(', ')}`, 'canh-bao'],
}

let ws = null
let hen = null
let lanThu = 0            // số lần nối lại liên tiếp chưa thành công -> giãn thời gian chờ
let daTungKetNoi = false  // đã từng nối được: lần nối lại sau đó phải báo các trang tải lại dữ liệu

export function ketNoiRealtime() {
  clearTimeout(hen)
  if (!trangThai.token || (ws && ws.readyState <= 1)) return
  // Tab đang ẩn: không nối lại (tránh gọi dồn dập lên máy chủ đang ngủ), chờ tab hiện lại.
  if (typeof document !== 'undefined' && document.hidden) return
  const s = new WebSocket(urlRealtime(trangThai.token))
  ws = s
  const ping = setInterval(() => s.readyState === 1 && s.send('ping'), 25_000)
  s.onopen = () => {
    lanThu = 0
    if (daTungKetNoi || trangThai.canTaiLai) {
      // Rớt kết nối một lúc (máy chủ ngủ, mất mạng), hoặc trang vừa báo lỗi vì máy chủ chưa dậy: tải lại dữ liệu.
      trangThai.canTaiLai = false
      trangThai.suKienCuoi = { loai: 'KET_NOI_LAI' }
      trangThai.suKien++
    }
    daTungKetNoi = true
  }
  s.onmessage = (e) => {
    const sk = JSON.parse(e.data)
    trangThai.suKienCuoi = sk
    trangThai.suKien++
    const tao = THONG_DIEP[sk.loai]
    if (tao) bao(...tao(sk.du_lieu), 8)
  }
  s.onclose = () => {
    clearInterval(ping)
    if (ws === s) ws = null
    if (trangThai.token) hen = setTimeout(ketNoiRealtime, choNoiLai(lanThu++))
  }
}

export function ngatRealtime() {
  clearTimeout(hen)
  const s = ws
  ws = null
  lanThu = 0
  daTungKetNoi = false
  s?.close()
}

function noiLaiNgay() {
  lanThu = 0
  ketNoiRealtime()
}
if (typeof window !== 'undefined') {
  document.addEventListener('visibilitychange', () => { if (!document.hidden) noiLaiNgay() })
  window.addEventListener('online', noiLaiNgay)
}
