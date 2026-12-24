import { MA_THU_LAI, nenThuLai, thoiGianCho, TONG_THOI_GIAN_CHO_MS } from './lib/thu-lai'
import { urlMayChu } from './nen-tang'
import { dangXuat, trangThai } from './store'

const MAY_CHU_BAN = { loi: 'MAY_CHU_BAN', thong_bao: 'Máy chủ đang khởi động hoặc tạm quá tải. Vui lòng thử lại sau ít phút.' }

export class LoiApi extends Error {
  constructor(status, body) {
    super(body?.thong_bao || `Lỗi ${status}`)
    this.status = status
    this.ma = body?.loi
    this.chiTiet = body?.chi_tiet
  }
  get matKetNoi() { return this.status === 0 }
}

export async function api(duongDan, { method = 'GET', body, headers = {}, tho = false } = {}) {
  const h = { ...headers }
  if (trangThai.token) h.Authorization = `Bearer ${trangThai.token}`
  let duLieu = body
  if (body !== undefined && !(body instanceof Blob)) {
    h['Content-Type'] = 'application/json'
    duLieu = JSON.stringify(body)
  }
  const url = urlMayChu(`/api${duongDan}`)
  const batDau = Date.now()
  let res
  let data
  let dangCho = false
  try {
    // Máy chủ đang thức dậy: Render trả lỗi thay cho ứng dụng; tự thử lại tối đa ~2 phút thay vì báo lỗi ngay.
    for (let lan = 0; ; lan++) {
      try {
        res = await fetch(url, { method, headers: h, body: duLieu })
      } catch {
        throw new LoiApi(0, { loi: 'MAT_KET_NOI', thong_bao: 'Không kết nối được máy chủ' })
      }
      data = undefined
      if (!MA_THU_LAI.has(res.status)) break
      data = await docThanLoi(res)
      if (!nenThuLai(method, res.status, h, Boolean(data?.thong_bao))) break
      const cho = thoiGianCho(lan, res.headers.get('Retry-After'))
      if (Date.now() - batDau + cho > TONG_THOI_GIAN_CHO_MS) break
      if (!dangCho) { dangCho = true; trangThai.choMayChu++ }
      await new Promise(xong => setTimeout(xong, cho))
    }
  } finally {
    if (dangCho) trangThai.choMayChu--
  }
  if (res.status === 401 && trangThai.token) dangXuat()
  if (!res.ok) {
    if (data === undefined) data = await docThanLoi(res)
    if (MA_THU_LAI.has(res.status) && !data?.thong_bao) { data = MAY_CHU_BAN; trangThai.canTaiLai = true }
    throw new LoiApi(res.status, data)
  }
  if (tho) return res
  return res.status === 204 ? null : res.json()
}

async function docThanLoi(res) {
  try { return await res.json() } catch { return {} /* không phải JSON, ví dụ trang lỗi của Render */ }
}

export const get = (p) => api(p)
export const post = (p, body = {}, headers) => api(p, { method: 'POST', body, headers })
export const put = (p, body = {}) => api(p, { method: 'PUT', body })
export const patch = (p, body = {}) => api(p, { method: 'PATCH', body })

/** Xin URL có chữ ký rồi PUT file thẳng lên kho lưu trữ (cục bộ hoặc S3). */
export async function taiFileLen(file, mucDich) {
  const url = await post('/files/presign', { ten_file: file.name, muc_dich: mucDich })
  const res = await fetch(urlMayChu(url.upload_url), { method: 'PUT', body: file, headers: { 'Content-Type': file.type || 'application/octet-stream' } })
  if (!res.ok) throw new LoiApi(res.status, { thong_bao: 'Tải file lên thất bại' })
  return url.file_url
}

export function uuid() {
  if (crypto.randomUUID) return crypto.randomUUID()
  const b = crypto.getRandomValues(new Uint8Array(16))
  b[6] = (b[6] & 0x0f) | 0x40
  b[8] = (b[8] & 0x3f) | 0x80
  const h = [...b].map(x => x.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}
