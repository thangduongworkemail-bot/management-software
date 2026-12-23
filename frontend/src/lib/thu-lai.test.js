import { describe, expect, it } from 'vitest'
import { choNoiLai, nenThuLai, thoiGianCho } from './thu-lai'

describe('nenThuLai — chỉ thử lại yêu cầu an toàn khi máy chủ đang thức dậy', () => {
  it.each([429, 502, 503, 504])('GET nhận %i thì thử lại', (ma) => expect(nenThuLai('GET', ma)).toBe(true))
  it.each([400, 401, 403, 404, 409, 422, 500])('GET nhận %i thì không', (ma) => expect(nenThuLai('GET', ma)).toBe(false))
  it('mất mạng (status 0) không thử lại, để màn bán hàng chuyển ngoại tuyến ngay', () => {
    expect(nenThuLai('GET', 0)).toBe(false)
  })
  it('POST thường không thử lại vì có thể ghi hai lần', () => {
    expect(nenThuLai('POST', 503)).toBe(false)
    expect(nenThuLai('POST', 429, { 'Content-Type': 'application/json' })).toBe(false)
  })
  it('POST có Idempotency-Key thì thử lại được', () => {
    expect(nenThuLai('POST', 503, { 'Idempotency-Key': 'abc' })).toBe(true)
    expect(nenThuLai('post', 429, { 'idempotency-key': 'abc' })).toBe(true)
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
