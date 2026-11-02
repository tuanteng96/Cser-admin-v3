import { describe, expect, test, vi } from 'vitest'
import WorksHelpers from '../src/helpers/WorksHelpers'

vi.mock('firebase/database', () => ({}))

describe.each([null, { From: '00:00', To: '23:59' }])(
  'CTV với checkout_time_checkin=%j',
  CheckOutTimeCheckIn => {
    describe.each([{ hiddenTime: true }, { Type: 'CTV' }])(
      'nhận diện bằng %j',
      shift => {
        test.each([
          ['2026-10-14 08:00', '2026-10-14 12:00', 240000],
          ['2026-10-14 22:00', '2026-10-15 02:00', 240000],
          ['2026-10-14 22:30', '2026-10-15 02:15', 225000],
          ['2026-10-14 22:00', '2026-10-14 22:00', 0],
          ['2026-10-15 02:00', '2026-10-14 22:00', 0]
        ])('%s → %s: %i đồng', (CheckIn, CheckOut, expected) => {
          const result = WorksHelpers.getConfirmOutIn({
            workTimeSetting: { SalaryHours: 60000 },
            CheckOutTimeCheckIn,
            rowData: {
              WorkTrack: {
                CheckIn,
                CheckOut,
                Info: { ShiftWork: { ...shift, Value: 1 } }
              }
            }
          })

          expect(result.WorkTrack.Info.CheckOut.TimekeepingTypeValue).toBe(
            expected
          )
          expect(result.WorkTrack.Info.CountWork).toBe(0)
        })
      }
    )
  }
)

test('so sánh giờ ca vẫn bỏ qua ngày', () => {
  expect(WorksHelpers.diffTimeIgnoreDate('08:00', '08:15')).toBe(-15)
})
