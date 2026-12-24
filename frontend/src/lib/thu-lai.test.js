import { describe, expect, it } from 'vitest'
import { choNoiLai, nenThuLai, thoiGianCho } from './thu-lai'

describe('nenThuLai — chỉ thử lại khi lỗi do Render trả lúc máy chủ đang thức dậy', () => {
  it.each([404, 429, 502, 503, 504])('GET nhận %i không phải của ứng dụng thì thử lại', (ma) => {
    expect(nenThuLai('GET', ma)).toBe(true)
  })
  it.each([400, 401, 403, 405, 409, 422, 500])('GET nhận %i thì không', (ma) => expect(nenThuLai('GET', ma)).toBe(false))
  it('lỗi do ứng dụng trả (có thong_bao) thì không thử lại: 404 thật, khóa đăng nhập 429', () => {
    expect(nenThuLai('GET', 404, {}, true)).toBe(false)
    expect(nenThuLai('POST', 429, {}, true)).toBe(false)
    expect(nenThuLai('GET', 503, {}, true)).toBe(false)
  })
  it('mất mạng (status 0) không thử lại, để màn bán hàng chuyển ngoại tuyến ngay', () => {
    expect(nenThuLai('GET', 0)).toBe(false)
  })
  it('đăng nhập (POST) nhận 404/429/503 của Render thì thử lại: yêu cầu chưa tới ứng dụng', () => {
    for (const ma of [404, 429, 503]) expect(nenThuLai('POST', ma, { 'Content-Type': 'application/json' })).toBe(true)
  })
  it('POST nhận 502/504 không thử lại vì ứng dụng có thể đã ghi; có Idempotency-Key thì được', () => {
    expect(nenThuLai('POST', 502)).toBe(false)
    expect(nenThuLai('POST', 504)).toBe(false)
    expect(nenThuLai('POST', 502, { 'Idempotency-Key': 'abc' })).toBe(true)
    expect(nenThuLai('post', 504, { 'idempotency-key': 'abc' })).toBe(true)
  })
})

describe('thoiGianCho', () => {
  it('giãn dần rồi giữ ở 10 giây', () => {
    expect([0, 1, 2, 3, 4, 5, 9].map(l => thoiGianCho(l))).toEqual([2000, 3000, 5000, 8000, 10_000, 10_000, 10_000])
  })
  it('theo Retry-After dạng giây, tối đa 15 giây', () => {
    expect(thoiGianCho(0, '4')).toBe(4000)
    expect(thoiGianCho(0, '120')).toBe(15_000)
  })
  it('theo Retry-After dạng ngày giờ', () => {
    const bayGio = Date.parse('2026-12-23T10:00:00Z')
    expect(thoiGianCho(0, 'Wed, 23 Dec 2026 10:00:06 GMT', bayGio)).toBe(6000)
  })
  it('Retry-After hỏng thì dùng bậc mặc định', () => {
    expect(thoiGianCho(2, 'abc')).toBe(5000)
  })
})

describe('choNoiLai — WebSocket không gọi dồn dập khi máy chủ ngủ', () => {
  it('3 s, 6 s, 12 s… tối đa 60 s', () => {
    expect([0, 1, 2, 3, 4, 5, 10].map(choNoiLai)).toEqual([3000, 6000, 12_000, 24_000, 30_000, 30_000, 30_000])
  })
})
