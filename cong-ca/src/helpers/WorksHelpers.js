import moment from 'moment'
import { ref, push, get, remove, child } from 'firebase/database'
import { CheckInOutHelpers } from './CheckInOutHelpers'
import { PriceHelper } from './PriceHelper'

const WorksHelpers = {
  diffTimeIgnoreDate: (t1, t2) => {
    const format = 'HH:mm'

    const m1 = moment(t1, format)
    const m2 = moment(t2, format)

    return m1.diff(m2, 'minutes')
  },
  getConfirmOutInDivide: ({ WorkTrack, WorkTimeSetting }) => {
    let { CheckIn, CheckOut, Info } = WorkTrack
    let Intervals = [
      {
        From: '00:00:00',
        To: '08:45:59'
      },
      {
        From: '08:46:00',
        To: '11:29:59'
      },
      {
        From: '11:30:00',
        To: '13:59:59'
      },
      {
        From: '14:00:00',
        To: '16:29:59'
      },
      {
        From: '16:30:00',
        To: '18:59:59'
      },
      {
        From: '19:00:00',
        To: '23:59:59'
      }
    ]
    let initialValues = {
      ...Info
    }

    let MinutesPrice = 333

    if (WorkTimeSetting?.SalaryHours) {
      MinutesPrice = Number(WorkTimeSetting?.SalaryHours) / 60
    }

    //Xử lý CheckIn
    let indexIn = Intervals.findIndex(
      x =>
        moment(moment(CheckIn).format('HH:mm:ss'), 'HH:mm:ss').isSameOrAfter(
          moment(x.From, 'HH:mm:ss')
        ) &&
        moment(moment(CheckIn).format('HH:mm:ss'), 'HH:mm:ss').isSameOrBefore(
          moment(x.To, 'HH:mm:ss')
        )
    )

    if (indexIn > -1) {
      if (indexIn === 0) {
        initialValues.CountWork = 1
        initialValues.TimekeepingTypeValue = 0
        initialValues.Type = ''
        initialValues.TimekeepingType = ''
      }
      if (indexIn === 1) {
        initialValues.CountWork = 1
        if (Info?.Type?.value === 'CA_NHAN') {
          initialValues.TimekeepingType = {
            value: 'DI_MUON',
            label: 'Đi muộn'
          }
          let duration = moment(Intervals[indexIn].From, 'HH:mm:ss').diff(
            moment(moment(CheckIn).format('HH:mm:ss'), 'HH:mm:ss'),
            'minute'
          )
          initialValues.TimekeepingTypeValue = Math.abs(duration) * MinutesPrice
        }
        if (Info?.Type?.value === 'CONG_TY') {
          initialValues.TimekeepingType = {
            value: 'DI_MUON',
            label: 'Đi muộn'
          }
          initialValues.TimekeepingTypeValue = 0
        }
      }
      if (indexIn === 2) {
        if (Info?.Type?.value === 'CA_NHAN') {
          initialValues.CountWork = 0.5
          initialValues.TimekeepingType = {
            value: 'DI_SOM',
            label: 'Đi sớm'
          }
          let duration = moment(Intervals[indexIn].To, 'HH:mm:ss').diff(
            moment(moment(CheckIn).format('HH:mm:ss'), 'HH:mm:ss'),
            'minute'
          )
          initialValues.TimekeepingTypeValue = Math.abs(duration) * MinutesPrice
        }
        if (Info?.Type?.value === 'CONG_TY') {
          initialValues.CountWork = 1
          initialValues.TimekeepingType = {
            value: 'DI_MUON',
            label: 'Đi muộn'
          }
          initialValues.TimekeepingTypeValue = 0
        }
      }
      if (indexIn === 3) {
        if (Info?.Type?.value === 'CA_NHAN') {
          initialValues.CountWork = 0.5
          initialValues.TimekeepingType = {
            value: 'DI_MUON',
            label: 'Đi muộn'
          }
          let duration = moment(Intervals[indexIn].From, 'HH:mm:ss').diff(
            moment(moment(CheckIn).format('HH:mm:ss'), 'HH:mm:ss'),
            'minute'
          )
          initialValues.TimekeepingTypeValue = Math.abs(duration) * MinutesPrice
        }
        if (Info?.Type?.value === 'CONG_TY') {
          initialValues.CountWork = 1
          initialValues.TimekeepingType = {
            value: 'DI_MUON',
            label: 'Đi muộn'
          }
          initialValues.TimekeepingTypeValue = 0
        }
      }
      if (indexIn === 4) {
        if (Info?.Type?.value === 'CA_NHAN') {
          initialValues.CountWork = 0
          initialValues.TimekeepingType = {
            value: 'DI_SOM',
            label: 'Đi sớm'
          }
          let duration = moment(Intervals[indexIn].To, 'HH:mm:ss').diff(
            moment(moment(CheckIn).format('HH:mm:ss'), 'HH:mm:ss'),
            'minute'
          )
          initialValues.TimekeepingTypeValue = Math.abs(duration) * MinutesPrice
        }
        if (Info?.Type?.value === 'CONG_TY') {
          initialValues.CountWork = 1
          initialValues.TimekeepingType = {
            value: 'DI_MUON',
            label: 'Đi muộn'
          }
          initialValues.TimekeepingTypeValue = 0
        }
      }

      if (indexIn === 5) {
        if (Info?.Type?.value === 'CA_NHAN') {
          initialValues.CountWork = 0
          initialValues.TimekeepingType = ''
          initialValues.TimekeepingTypeValue = 0
        }
        if (Info?.Type?.value === 'CONG_TY') {
          initialValues.CountWork = 1
          initialValues.TimekeepingType = {
            value: 'DI_MUON',
            label: 'Đi muộn'
          }
          initialValues.TimekeepingTypeValue = 0
        }
      }
    }
    if (initialValues.CountWork != null) {
      initialValues.WorkToday = {
        ...initialValues.WorkToday,
        Value: initialValues.CountWork
      }
    }

    //Xử lý CheckOut
    if (CheckOut) {
      initialValues.CheckOut = { ...initialValues.CheckOut }

      let indexOut = Intervals.findIndex(
        x =>
          moment(moment(CheckOut).format('HH:mm:ss'), 'HH:mm:ss').isSameOrAfter(
            moment(x.From, 'HH:mm:ss')
          ) &&
          moment(
            moment(CheckOut).format('HH:mm:ss'),
            'HH:mm:ss'
          ).isSameOrBefore(moment(x.To, 'HH:mm:ss'))
      )

      if (indexOut === 0) {
        initialValues.CountWork = 0
        initialValues.CheckOut.TimekeepingTypeValue = 0
        initialValues.CheckOut.Type = ''
        initialValues.CheckOut.TimekeepingType = ''
      }
      if (indexOut === 1) {
        if (Info.CheckOut?.Type?.value === 'CA_NHAN') {
          initialValues.CountWork = 0
          initialValues.CheckOut.TimekeepingType = {
            label: 'VE_MUON',
            value: 'Về muộn'
          }
          let duration = moment(Intervals[indexOut].From, 'HH:mm:ss').diff(
            moment(moment(CheckOut).format('HH:mm:ss'), 'HH:mm:ss'),
            'minute'
          )
          initialValues.CheckOut.TimekeepingTypeValue =
            Math.abs(duration) * MinutesPrice
        }
        if (Info.CheckOut?.Type?.value === 'CONG_TY') {
          initialValues.CheckOut.TimekeepingType = {
            value: 'VE_SOM',
            label: 'Về sớm'
          }
          initialValues.CheckOut.TimekeepingTypeValue = 0
        }
      }
      if (indexOut === 2) {
        if (Info.CheckOut?.Type?.value === 'CA_NHAN') {
          initialValues.CountWork = initialValues.CountWork - 0.5
          initialValues.CheckOut.TimekeepingType = {
            value: 'VE_SOM',
            label: 'Về sớm'
          }
          let duration = moment(Intervals[indexOut].To, 'HH:mm:ss').diff(
            moment(moment(CheckOut).format('HH:mm:ss'), 'HH:mm:ss'),
            'minute'
          )
          initialValues.CheckOut.TimekeepingTypeValue =
            Math.abs(duration) * MinutesPrice
        }
        if (Info.CheckOut?.Type?.value === 'CONG_TY') {
          initialValues.CheckOut.TimekeepingType = {
            value: 'VE_SOM',
            label: 'Về sớm'
          }
          initialValues.CheckOut.TimekeepingTypeValue = 0
        }
      }
      if (indexOut === 3) {
        if (Info.CheckOut?.Type?.value === 'CA_NHAN') {
          initialValues.CountWork = initialValues.CountWork - 0.5
          initialValues.CheckOut.TimekeepingType = {
            value: 'VE_MUON',
            label: 'Về muộn'
          }
          let duration = moment(Intervals[indexOut].From, 'HH:mm:ss').diff(
            moment(moment(CheckOut).format('HH:mm:ss'), 'HH:mm:ss'),
            'minute'
          )
          initialValues.CheckOut.TimekeepingTypeValue =
            Math.abs(duration) * MinutesPrice
        }
        if (Info.CheckOut?.Type?.value === 'CONG_TY') {
          initialValues.CheckOut.TimekeepingType = {
            value: 'VE_SOM',
            label: 'Về sớm'
          }
          initialValues.CheckOut.TimekeepingTypeValue = 0
        }
      }
      if (indexOut === 4) {
        if (Info.CheckOut?.Type?.value === 'CA_NHAN') {
          initialValues.CheckOut.TimekeepingType = {
            value: 'VE_SOM',
            label: 'Về sớm'
          }
          let duration = moment(Intervals[indexOut].To, 'HH:mm:ss').diff(
            moment(moment(CheckOut).format('HH:mm:ss'), 'HH:mm:ss'),
            'minute'
          )
          initialValues.CheckOut.TimekeepingTypeValue =
            Math.abs(duration) * MinutesPrice
        }
        if (Info.CheckOut?.Type?.value === 'CONG_TY') {
          initialValues.CheckOut.TimekeepingType = {
            value: 'VE_SOM',
            label: 'Về sớm'
          }
          initialValues.CheckOut.TimekeepingTypeValue = 0
        }
      }

      if (indexOut === 5) {
        if (Info.CheckOut?.Type?.value === 'CA_NHAN') {
          initialValues.CheckOut.TimekeepingType = {
            value: 'VE_MUON',
            label: 'Về muộn'
          }
          initialValues.CheckOut.TimekeepingTypeValue = 0
        }
        if (Info.CheckOut?.Type?.value === 'CONG_TY') {
          initialValues.CheckOut.TimekeepingType = {
            value: 'VE_MUON',
            label: 'Về muộn'
          }
          let isSameOrAfter = moment(
            moment(CheckIn).format('HH:mm:ss'),
            'HH:mm:ss'
          ).isSameOrAfter(moment(Intervals[indexOut].From, 'HH:mm:ss'))

          if (!isSameOrAfter) {
            let durationInNew = moment(
              Intervals[indexOut].From,
              'HH:mm:ss'
            ).diff(
              moment(moment(CheckOut).format('HH:mm:ss'), 'HH:mm:ss'),
              'minute'
            )
            initialValues.CheckOut.TimekeepingTypeValue =
              Math.abs(durationInNew) * MinutesPrice
          } else {
            let durationInNew = moment(
              moment(CheckIn).format('HH:mm:ss'),
              'HH:mm:ss'
            ).diff(
              moment(moment(CheckOut).format('HH:mm:ss'), 'HH:mm:ss'),
              'minute'
            )

            initialValues.CheckOut.TimekeepingTypeValue =
              Math.abs(durationInNew) * MinutesPrice
          }
        }
      }

      if (initialValues.CountWork != null) {
        initialValues.CheckOut.WorkToday = {
          ...initialValues.CheckOut.WorkToday,
          Value: initialValues.CountWork
        }
      }
    }

    return initialValues
  },
  getWorkTimeRange: ({ CrDate, TimeFrom, TimeTo, CheckOutTimeCheckIn }) => {
    const current = moment(CrDate)

    const toMinutes = time => {
      if (!time) return 0

      const [hour, minute] = time.split(':').map(Number)

      return hour * 60 + minute
    }

    const setTime = (date, time) => {
      if (!date || !time) return null

      const [hour, minute] = time.split(':').map(Number)

      return date.clone().set({
        hour,
        minute,
        second: 0,
        millisecond: 0
      })
    }

    if (!CheckOutTimeCheckIn) {
      console.log('Không có CheckOutTimeCheckIn')

      return {
        current,
        windowStart: null,
        windowEnd: null,
        start: null,
        end: null
      }
    }

    const [windowFrom, windowTo] = CheckOutTimeCheckIn.split(/[;,]/).map(x =>
      x.trim()
    )

    if (!windowFrom || !windowTo) {
      console.log('CheckOutTimeCheckIn sai format:', CheckOutTimeCheckIn)

      return {
        current,
        windowStart: null,
        windowEnd: null,
        start: null,
        end: null
      }
    }

    const currentMinutes = current.hour() * 60 + current.minute()

    const windowFromMinutes = toMinutes(windowFrom)
    const windowToMinutes = toMinutes(windowTo)

    let windowStart = null
    let windowEnd = null

    if (currentMinutes < windowToMinutes) {
      windowStart = setTime(current.clone().subtract(1, 'day'), windowFrom)

      windowEnd = setTime(current, windowTo)
    } else {
      windowStart = setTime(current, windowFrom)

      windowEnd = setTime(current.clone().add(1, 'day'), windowTo)
    }

    const makeShiftTime = time => {
      if (!time) return null

      const timeMinutes = toMinutes(time)

      if (timeMinutes >= windowFromMinutes) {
        return setTime(windowStart, time)
      }

      return setTime(windowEnd, time)
    }

    const start = makeShiftTime(TimeFrom)
    let end = makeShiftTime(TimeTo)

    if (start && end && end.isSameOrBefore(start)) {
      end = end.clone().add(1, 'day')
    }

    return {
      current,

      // Mốc ngày công theo checkout_time_checkin
      windowStart,
      windowEnd,

      // Giờ ca thực tế nếu cần sử dụng
      start,
      end,

      windowFrom,
      windowTo
    }
  },
  getSign: shiftKey => {
    switch (shiftKey) {
      case 'DI_MUON':
      case 'VE_SOM':
        return -1

      case 'DI_SOM':
      case 'VE_MUON':
        return 1

      default:
        return 1
    }
  },
  getConfirmOutInByWindow: ({
    workTimeSetting,
    WorkShiftsSetting,
    WorkTimeToday,
    rowData,
    Case,
    CheckOutTimeCheckIn
  }) => {
    let { WorkTrack } = rowData
    let { CheckIn, CheckOut, Info } = WorkTrack
    let { Type, ShiftWork } = Info

    const currentWorkDay = ShiftWork.Value

    let rowValues = {
      ...rowData,
      WorkTrack: {
        ...(rowData.WorkTrack || {}),
        Info: {
          ...(rowData?.WorkTrack?.Info || {}),
          WorkToday: {
            ...(rowData?.WorkTrack?.Info?.WorkToday || {}),
            Value: currentWorkDay
          },
          CheckOut: {
            ...(rowData?.WorkTrack?.Info?.CheckOut || {}),
            WorkToday: {
              ...(rowData?.WorkTrack?.Info?.CheckOut?.WorkToday || {}),
              Value: currentWorkDay
            }
          },
          CountWork: currentWorkDay
        }
      }
    }

    if (ShiftWork?.hiddenTime || ShiftWork?.Type === 'CTV') {
      if (!CheckIn || !CheckOut) {
        // window.top.toastr.error(
        //   'Vui lòng nhập giờ vào và giờ ra của nhân viên.',
        //   '',
        //   {
        //     timeOut: 1500
        //   }
        // )

        return rowValues
      }

      const duration = moment(CheckOut).diff(moment(CheckIn), 'minutes')

      rowValues.WorkTrack.Info.CountWork = 0

      rowValues.WorkTrack.Info.CheckOut.TimekeepingType = {
        value: 'VE_MUON',
        label: 'Về muộn'
      }

      let TimekeepingTypeValue = PriceHelper.roundNumber(
        (workTimeSetting?.SalaryHours || 0) * (Math.max(0, duration) / 60)
      )

      if (window.top?.GlobalConfig?.Admin?.Nola_chinhsachluongchitiet) {
        TimekeepingTypeValue = (TimekeepingTypeValue / 1.5) * 2
      }

      rowValues.WorkTrack.Info.CheckOut.TimekeepingTypeValue =
        TimekeepingTypeValue

      rowValues.WorkTrack.Info.CheckOut.Type = {
        label: 'Việc công ty',
        value: 'CONG_TY'
      }

      if (rowValues.WorkTrack.Info?.CheckOut?.WorkToday?.Value) {
        rowValues.WorkTrack.Info.CheckOut.WorkToday.Value = 0
      }

      rowValues.WorkTrack.Info.TimekeepingType = ''
      rowValues.WorkTrack.Info.TimekeepingTypeValue = ''
      rowValues.WorkTrack.Info.Type = ''
      rowValues.WorkTrack.Info.WorkToday.Value = 0

      return rowValues
    }

    let errors = []

    if (!WorkTimeToday) {
      errors.push('Chưa cài đặt ca làm việc')
      return rowValues
    }

    if (WorkTimeToday?.isOff) {
      return rowValues
    }

    if (!WorkTimeToday.TimeFrom || !WorkTimeToday.TimeTo) {
      errors.push('Chưa cài đặt thời gian ca làm')
      return rowValues
    }

    /**
     * =========================
     * CHECK IN
     * =========================
     */
    if (CheckIn) {
      const workTimeRange = WorksHelpers.getWorkTimeRange({
        CrDate: CheckIn,
        TimeFrom: WorkTimeToday.TimeFrom,
        TimeTo: WorkTimeToday.TimeTo,
        CheckOutTimeCheckIn
      })

      const duration = workTimeRange.start.diff(
        workTimeRange.current,
        'minutes'
      )

      const shiftKey = duration > 0 ? 'DI_SOM' : 'DI_MUON'

      const WorkShiftDuration = WorkShiftsSetting?.[shiftKey]

      if (!Array.isArray(WorkShiftDuration)) {
        errors.push(`Thiếu cấu hình ${shiftKey}`)
      } else {
        const indexShift = WorkShiftDuration.findIndex(
          x =>
            Math.abs(duration) >= Number(x.FromMinute) &&
            Math.abs(duration) <= Number(x.ToMinute)
        )

        if (indexShift === -1) {
          rowValues.WorkTrack.Info.TimekeepingType = ''
          rowValues.WorkTrack.Info.TimekeepingTypeValue = ''
          rowValues.WorkTrack.Info.Type = ''

          errors.push('Không tìm thấy khoảng thời gian vào (IN).')
        } else {
          const currentShift = WorkShiftDuration[indexShift]
          const currentValue = Number(currentShift.Value)

          const shiftKeyOption = CheckInOutHelpers.getTimekeepingType({
            [shiftKey]: {
              Value: null
            }
          })?.Option

          rowValues.WorkTrack.Info.TimekeepingType = shiftKeyOption

          if (currentValue < 0) {
            if (currentValue === -60 && workTimeSetting?.SalaryHours) {
              rowValues.WorkTrack.Info.TimekeepingTypeValue =
                Math.round(
                  Math.abs(duration) *
                    ((workTimeSetting?.SalaryHours || 0) / 60)
                ) * WorksHelpers.getSign(shiftKey)

              rowValues.WorkTrack.Info.WorkToday.Value = currentWorkDay
              rowValues.WorkTrack.Info.CountWork = currentWorkDay
            } else if (currentValue > -10) {
              rowValues.WorkTrack.Info.WorkToday.Value =
                duration > 0
                  ? Number((currentWorkDay - currentValue).toFixed(1))
                  : Number((currentWorkDay + currentValue).toFixed(1))

              rowValues.WorkTrack.Info.CountWork =
                rowValues.WorkTrack.Info.WorkToday.Value

              rowValues.WorkTrack.Info.TimekeepingTypeValue = 0
            } else {
              rowValues.WorkTrack.Info.TimekeepingTypeValue =
                Math.round(Math.abs(duration * currentValue)) *
                WorksHelpers.getSign(shiftKey)

              rowValues.WorkTrack.Info.WorkToday.Value = currentWorkDay
              rowValues.WorkTrack.Info.CountWork = currentWorkDay
            }

            if (
              (shiftKeyOption?.value === 'DI_SOM' &&
                Type?.value === 'CA_NHAN') ||
              (shiftKeyOption?.value === 'DI_MUON' && Type?.value === 'CONG_TY')
            ) {
              rowValues.WorkTrack.Info.TimekeepingTypeValue = 0
              rowValues.WorkTrack.Info.CountWork = currentWorkDay
              rowValues.WorkTrack.Info.CheckOut.WorkToday.Value = currentWorkDay
            }
          } else {
            rowValues.WorkTrack.Info.TimekeepingTypeValue =
              Math.round(
                currentValue > 100
                  ? currentValue
                  : Math.abs(currentValue * (workTimeSetting?.SalaryHours || 0))
              ) * WorksHelpers.getSign(shiftKey)

            if (
              (shiftKeyOption?.value === 'DI_SOM' &&
                Type?.value === 'CA_NHAN') ||
              (shiftKeyOption?.value === 'DI_MUON' && Type?.value === 'CONG_TY')
            ) {
              rowValues.WorkTrack.Info.TimekeepingTypeValue = 0
              rowValues.WorkTrack.Info.CountWork = 1
              rowValues.WorkTrack.Info.CheckOut.WorkToday.Value = 1
            }
          }
        }
      }
    }

    /**
     * =========================
     * CHECK OUT
     * =========================
     */
    if (CheckOut) {
      const workTimeRange = WorksHelpers.getWorkTimeRange({
        CrDate: CheckOut,
        TimeFrom: WorkTimeToday.TimeFrom,
        TimeTo: WorkTimeToday.TimeTo,
        CheckOutTimeCheckIn
      })

      const duration = workTimeRange.end.diff(workTimeRange.current, 'minutes')

      const shiftKey = duration > 0 ? 'VE_SOM' : 'VE_MUON'

      const WorkShiftDuration = WorkShiftsSetting?.[shiftKey]

      if (!Array.isArray(WorkShiftDuration)) {
        errors.push(`Thiếu cấu hình ${shiftKey}`)
      } else {
        const indexShift = WorkShiftDuration.findIndex(
          x =>
            Math.abs(duration) >= Number(x.FromMinute) &&
            Math.abs(duration) <= Number(x.ToMinute)
        )

        const currentWorkDayOut = rowValues?.WorkTrack?.Info?.CountWork

        if (indexShift === -1) {
          rowValues.WorkTrack.Info.CheckOut.TimekeepingType = ''
          rowValues.WorkTrack.Info.CheckOut.TimekeepingTypeValue = ''
          rowValues.WorkTrack.Info.CheckOut.Type = ''

          if (rowValues.WorkTrack.Info.CheckOut?.WorkToday) {
            rowValues.WorkTrack.Info.CheckOut.WorkToday.Value =
              currentWorkDayOut
          }

          errors.push('Không tìm thấy khoảng thời gian ra (OUT).')
        } else {
          const currentShift = WorkShiftDuration[indexShift]
          const currentValue = Number(currentShift.Value)

          const shiftKeyOption = CheckInOutHelpers.getTimekeepingType({
            [shiftKey]: {
              Value: null
            }
          })?.Option

          rowValues.WorkTrack.Info.CheckOut.TimekeepingType = shiftKeyOption

          if (currentValue < 0) {
            if (currentValue === -60 && workTimeSetting?.SalaryHours) {
              rowValues.WorkTrack.Info.CheckOut.TimekeepingTypeValue =
                Math.round(
                  Math.abs(duration) *
                    ((workTimeSetting?.SalaryHours || 0) / 60)
                ) * WorksHelpers.getSign(shiftKey)
            } else if (currentValue > -10) {
              rowValues.WorkTrack.Info.CheckOut.WorkToday.Value =
                duration > 0
                  ? Number(
                      (currentWorkDayOut - Math.abs(currentValue)).toFixed(1)
                    )
                  : Number(
                      (currentWorkDayOut + Math.abs(currentValue)).toFixed(1)
                    )

              rowValues.WorkTrack.Info.CountWork =
                rowValues.WorkTrack.Info.CheckOut.WorkToday.Value
            } else {
              rowValues.WorkTrack.Info.CheckOut.TimekeepingTypeValue =
                Math.round(Math.abs(duration * currentValue)) *
                WorksHelpers.getSign(shiftKey)
            }

            if (
              (shiftKeyOption?.value === 'VE_SOM' &&
                Info?.CheckOut?.Type?.value === 'CONG_TY') ||
              (shiftKeyOption?.value === 'VE_MUON' &&
                Info?.CheckOut?.Type?.value === 'CA_NHAN')
            ) {
              rowValues.WorkTrack.Info.CheckOut.TimekeepingTypeValue = 0
              rowValues.WorkTrack.Info.CountWork = currentWorkDayOut
              rowValues.WorkTrack.Info.CheckOut.WorkToday.Value =
                currentWorkDayOut
            }
          } else {
            rowValues.WorkTrack.Info.CheckOut.TimekeepingTypeValue =
              currentValue > 100
                ? currentValue
                : Math.round(
                    Math.abs(currentValue * (workTimeSetting?.SalaryHours || 0))
                  ) * WorksHelpers.getSign(shiftKey)

            if (
              (shiftKeyOption?.value === 'VE_SOM' &&
                Info?.CheckOut?.Type?.value === 'CONG_TY') ||
              (shiftKeyOption?.value === 'VE_MUON' &&
                Info?.CheckOut?.Type?.value === 'CA_NHAN')
            ) {
              rowValues.WorkTrack.Info.CheckOut.TimekeepingTypeValue = 0
              rowValues.WorkTrack.Info.CountWork = currentWorkDayOut
              rowValues.WorkTrack.Info.CheckOut.WorkToday.Value =
                currentWorkDayOut
            }
          }
        }
      }
    } else {
      if (rowValues?.WorkTrack?.Info?.CheckOut?.WorkToday?.Value) {
        rowValues.WorkTrack.Info.CheckOut.WorkToday.Value =
          rowValues?.WorkTrack?.Info?.CountWork
      }
    }

    return rowValues
  },
  getConfirmOutIn: ({
    workTimeSetting,
    WorkShiftsSetting,
    WorkTimeToday,
    rowData,
    Case,
    CheckOutTimeCheckIn
  }) => {
    if (CheckOutTimeCheckIn) {
      return WorksHelpers.getConfirmOutInByWindow({
        workTimeSetting,
        WorkShiftsSetting,
        WorkTimeToday,
        rowData,
        Case,
        CheckOutTimeCheckIn
      })
    }
    let { WorkTrack } = rowData
    let { CheckIn, CheckOut, Info } = WorkTrack
    let { Type, ShiftWork } = Info
    let currentWorkDay = ShiftWork.Value // Tổng công 1 ngày theo cài đặt

    let rowValues = {
      ...rowData,
      WorkTrack: {
        ...(rowData.WorkTrack || {}),
        Info: {
          ...(rowData?.WorkTrack?.Info || {}),
          WorkToday: {
            ...(rowData?.WorkTrack?.Info?.WorkToday || {}),
            Value: currentWorkDay
          },
          CheckOut: {
            ...(rowData?.WorkTrack?.Info?.CheckOut || {}),
            WorkToday: {
              ...(rowData?.WorkTrack?.Info?.CheckOut?.WorkToday || {}),
              Value: currentWorkDay
            }
          }
        }
      }
    }

    if (ShiftWork?.hiddenTime || ShiftWork?.Type === 'CTV') {
      if (!CheckIn || !CheckOut) {
        // window.top.toastr.error(
        //   'Vui lòng nhập giờ vào và giờ ra của nhân viên.',
        //   '',
        //   {
        //     timeOut: 1500
        //   }
        // )
        return rowValues
      }

      const duration = moment(CheckOut).diff(moment(CheckIn), 'minutes')

      rowValues.WorkTrack.Info.CountWork = 0

      //Out
      rowValues.WorkTrack.Info.CheckOut.TimekeepingType = {
        value: 'VE_MUON',
        label: 'Về muộn'
      }
      rowValues.WorkTrack.Info.CheckOut.TimekeepingTypeValue =
        PriceHelper.roundNumber(
          (workTimeSetting?.SalaryHours || 0) * (Math.max(0, duration) / 60)
        )
      rowValues.WorkTrack.Info.CheckOut['Type'] = {
        label: 'Việc công ty',
        value: 'CONG_TY'
      }
      if (rowValues.WorkTrack.Info?.CheckOut?.WorkToday.Value) {
        rowValues.WorkTrack.Info.CheckOut.WorkToday.Value = 0
      }

      //In
      rowValues.WorkTrack.Info.TimekeepingType = ''
      rowValues.WorkTrack.Info.TimekeepingTypeValue = ''
      rowValues.WorkTrack.Info.Type = ''
      rowValues.WorkTrack.Info.WorkToday.Value = 0
    } else {
      let errors = []
      if (!WorkTimeToday) {
        errors.push('Chưa cài đặt ca làm việc')
      }
      if (!WorkTimeToday?.isOff) {
        if (!WorkTimeToday.TimeFrom || !WorkTimeToday.TimeTo) {
          errors.push('Chưa cài đặt thời gian ca làm')
        } else {
          if (CheckIn) {
            const duration = WorksHelpers.diffTimeIgnoreDate(
              WorkTimeToday.TimeFrom,
              moment(CheckIn, 'YYYY-MM-DD HH:mm').format('HH:mm')
            )

            const shiftKey = duration > 0 ? 'DI_SOM' : 'DI_MUON'
            const WorkShiftDuration = WorkShiftsSetting?.[shiftKey]

            if (!Array.isArray(WorkShiftDuration)) {
              errors.push(`Thiếu cấu hình ${shiftKey}`)
            }

            const indexShift = WorkShiftDuration.findIndex(
              x =>
                Math.abs(duration) >= Number(x.FromMinute) &&
                Math.abs(duration) <= Number(x.ToMinute)
            )

            if (indexShift === -1) {
              if (rowValues?.WorkTrack?.Info?.TimekeepingType) {
                rowValues.WorkTrack.Info.TimekeepingType = ''
              }
              if (rowValues?.WorkTrack?.Info?.TimekeepingTypeValue) {
                rowValues.WorkTrack.Info.TimekeepingTypeValue = ''
              }
              if (rowValues?.WorkTrack?.Info?.Type) {
                rowValues.WorkTrack.Info.Type = ''
              }
              errors.push('Không tìm thấy khoảng thời gian vào (IN).')
            } else {
              const currentShift = WorkShiftDuration[indexShift]
              const currentValue = Number(currentShift.Value)

              let shiftKeyOption = CheckInOutHelpers.getTimekeepingType({
                [shiftKey]: {
                  Value: null
                }
              })?.Option
              rowValues.WorkTrack.Info['TimekeepingType'] = shiftKeyOption

              if (currentValue < 0) {
                if (currentValue === -60 && workTimeSetting?.SalaryHours) {
                  rowValues.WorkTrack.Info['TimekeepingTypeValue'] =
                    Math.round(
                      Math.abs(duration) *
                        ((workTimeSetting?.SalaryHours || 0) / 60)
                    ) * WorksHelpers.getSign(shiftKey)
                  rowValues.WorkTrack.Info.WorkToday.Value = currentWorkDay
                  rowValues.WorkTrack.Info.CountWork = currentWorkDay
                } else if (currentValue > -10) {
                  rowValues.WorkTrack.Info.WorkToday.Value =
                    duration > 0
                      ? Number((currentWorkDay - currentValue).toFixed(1))
                      : Number((currentWorkDay + currentValue).toFixed(1))
                  rowValues.WorkTrack.Info.CountWork =
                    duration > 0
                      ? Number((currentWorkDay - currentValue).toFixed(1))
                      : Number((currentWorkDay + currentValue).toFixed(1))

                  rowValues.WorkTrack.Info['TimekeepingTypeValue'] = 0
                } else {
                  rowValues.WorkTrack.Info['TimekeepingTypeValue'] =
                    Math.round(Math.abs(duration * currentValue)) *
                    WorksHelpers.getSign(shiftKey)
                  rowValues.WorkTrack.Info.WorkToday.Value = currentWorkDay
                  rowValues.WorkTrack.Info.CountWork = currentWorkDay
                }

                if (
                  (shiftKeyOption.value === 'DI_SOM' &&
                    Type?.value === 'CA_NHAN') ||
                  (shiftKeyOption.value === 'DI_MUON' &&
                    Type?.value === 'CONG_TY')
                ) {
                  rowValues.WorkTrack.Info['TimekeepingTypeValue'] = 0
                  rowValues.WorkTrack.Info.CountWork = currentWorkDay
                  rowValues.WorkTrack.Info.CheckOut.WorkToday.Value =
                    currentWorkDay
                }
              } else {
                rowValues.WorkTrack.Info['TimekeepingTypeValue'] =
                  Math.round(
                    currentValue > 100
                      ? currentValue
                      : Math.round(
                          Math.abs(
                            currentValue * (workTimeSetting?.SalaryHours || 0)
                          )
                        )
                  ) * WorksHelpers.getSign(shiftKey)
                if (
                  (shiftKeyOption.value === 'DI_SOM' &&
                    Type?.value === 'CA_NHAN') ||
                  (shiftKeyOption.value === 'DI_MUON' &&
                    Type?.value === 'CONG_TY')
                ) {
                  rowValues.WorkTrack.Info['TimekeepingTypeValue'] = 0
                  rowValues.WorkTrack.Info.CountWork = 1
                  rowValues.WorkTrack.Info.CheckOut.WorkToday.Value = 1
                }
              }
            }
          }
          if (CheckOut) {
            const duration = WorksHelpers.diffTimeIgnoreDate(
              WorkTimeToday.TimeTo,
              moment(CheckOut, 'YYYY-MM-DD HH:mm').format('HH:mm')
            )

            const shiftKey = duration > 0 ? 'VE_SOM' : 'VE_MUON'
            const WorkShiftDuration = WorkShiftsSetting?.[shiftKey]

            if (!Array.isArray(WorkShiftDuration)) {
              errors.push(`Thiếu cấu hình ${shiftKey}`)
            }

            const indexShift = WorkShiftDuration.findIndex(
              x =>
                Math.abs(duration) >= Number(x.FromMinute) &&
                Math.abs(duration) <= Number(x.ToMinute)
            )

            const currentWorkDayOut = rowValues?.WorkTrack?.Info?.CountWork

            if (indexShift === -1) {
              if (rowValues?.WorkTrack?.Info?.CheckOut?.TimekeepingType) {
                rowValues.WorkTrack.Info.CheckOut.TimekeepingType = ''
              }
              if (rowValues?.WorkTrack?.Info?.CheckOut?.TimekeepingTypeValue) {
                rowValues.WorkTrack.Info.CheckOut.TimekeepingTypeValue = ''
              }
              if (rowValues?.WorkTrack?.Info?.CheckOut?.Type) {
                rowValues.WorkTrack.Info.CheckOut.Type = ''
              }
              if (rowValues?.WorkTrack?.Info?.CheckOut?.WorkToday?.Value) {
                rowValues.WorkTrack.Info.CheckOut.WorkToday.Value =
                  currentWorkDayOut
              }
              errors.push('Không tìm thấy khoảng thời gian ra (OUT).')
            } else {
              const currentShift = WorkShiftDuration[indexShift]
              const currentValue = Number(currentShift.Value)

              let shiftKeyOption = CheckInOutHelpers.getTimekeepingType({
                [shiftKey]: {
                  Value: null
                }
              })?.Option
              rowValues.WorkTrack.Info.CheckOut['TimekeepingType'] =
                shiftKeyOption

              if (currentValue < 0) {
                if (currentValue === -60 && workTimeSetting?.SalaryHours) {
                  rowValues.WorkTrack.Info.CheckOut['TimekeepingTypeValue'] =
                    Math.round(
                      Math.abs(duration) *
                        ((workTimeSetting?.SalaryHours || 0) / 60)
                    ) * WorksHelpers.getSign(shiftKey)
                } else if (currentValue > -10) {
                  rowValues.WorkTrack.Info.CheckOut.WorkToday.Value =
                    duration > 0
                      ? Number(
                          (currentWorkDayOut - Math.abs(currentValue)).toFixed(
                            1
                          )
                        )
                      : Number(
                          (currentWorkDayOut + Math.abs(currentValue)).toFixed(
                            1
                          )
                        )
                  rowValues.WorkTrack.Info.CountWork =
                    duration > 0
                      ? Number(
                          (currentWorkDayOut - Math.abs(currentValue)).toFixed(
                            1
                          )
                        )
                      : Number(
                          (currentWorkDayOut + Math.abs(currentValue)).toFixed(
                            1
                          )
                        )
                } else {
                  rowValues.WorkTrack.Info.CheckOut['TimekeepingTypeValue'] =
                    Math.round(Math.abs(duration * currentValue)) *
                    WorksHelpers.getSign(shiftKey)
                }

                if (
                  (shiftKeyOption.value === 'VE_SOM' &&
                    Info?.CheckOut?.Type?.value === 'CONG_TY') ||
                  (shiftKeyOption.value === 'VE_MUON' &&
                    Info?.CheckOut?.Type?.value === 'CA_NHAN')
                ) {
                  rowValues.WorkTrack.Info.CheckOut['TimekeepingTypeValue'] = 0
                  rowValues.WorkTrack.Info.CountWork = currentWorkDayOut
                  rowValues.WorkTrack.Info.CheckOut.WorkToday.Value =
                    currentWorkDayOut
                }
              } else {
                rowValues.WorkTrack.Info.CheckOut['TimekeepingTypeValue'] =
                  currentValue > 100
                    ? currentValue
                    : Math.round(
                        Math.abs(
                          currentValue * (workTimeSetting?.SalaryHours || 0)
                        )
                      ) * WorksHelpers.getSign(shiftKey)

                if (
                  (shiftKeyOption.value === 'VE_SOM' &&
                    Info?.CheckOut?.Type?.value === 'CONG_TY') ||
                  (shiftKeyOption.value === 'VE_MUON' &&
                    Info?.CheckOut?.Type?.value === 'CA_NHAN')
                ) {
                  rowValues.WorkTrack.Info.CheckOut['TimekeepingTypeValue'] = 0
                  rowValues.WorkTrack.Info.CountWork = currentWorkDayOut
                  rowValues.WorkTrack.Info.CheckOut.WorkToday.Value =
                    currentWorkDayOut
                }
              }
            }
          } else {
            if (rowValues?.WorkTrack?.Info?.CheckOut?.WorkToday?.Value) {
              rowValues.WorkTrack.Info.CheckOut.WorkToday.Value =
                rowValues?.WorkTrack?.Info?.CountWork
            }
          }
        }
      }
    }

    return rowValues
  },
  addAdminRecord: async ({ database, data }) => {
    if (!database) {
      console.log('Thiếu dữ liệu để push.')
      return
    }

    const adminRef = ref(database, 'appcc/')

    // Format ngày hiện tại
    const today = moment().format('DD/MM/YYYY')

    try {
      // Push dữ liệu mới
      await push(adminRef, {
        CreateDate: moment().format('HH:mm DD/MM/YYYY'),
        data
      })

      //console.log('Thêm mới thành công.')

      // Lấy toàn bộ danh sách hiện tại
      const snapshot = await get(adminRef)

      if (snapshot.exists()) {
        const data = snapshot.val()

        // Duyệt từng item
        for (let key in data) {
          const item = data[key]
          const itemDate = item?.CreateDate?.split(' ')[1] // lấy phần DD/MM/YYYY

          // Nếu khác ngày hiện tại thì xoá
          if (itemDate && itemDate !== today) {
            await remove(child(adminRef, key))
            //console.log('Đã xoá record cũ:', key, itemDate)
          }
        }
      }
    } catch (err) {
      console.error('Lỗi khi push dữ liệu:', err)
    }
  }
}

export default WorksHelpers
