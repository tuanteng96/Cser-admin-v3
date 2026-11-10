import moment from 'moment'

const dayNames = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']

export const getBookingTimeBlocks = ({
  date,
  text = '',
  initialTime,
  timeNext,
  scheduledMinutes = 0
}) => {
  const day = moment(date).startOf('day')
  const common = text.match(/\[([^\]]*)\]/)?.[1].split(';')
  const schedules = Array.from(text.matchAll(/\{([^}]+)\}/g), x =>
    x[1].split(';')
  )

  return [-1, 0].flatMap(offset => {
    const sessionDay = day.clone().add(offset, 'days')
    const schedule = schedules.find(x => x[0] === dayNames[sessionDay.day()])
    const open = schedule?.[1] || common?.[0] || initialTime.TimeOpen
    const close = schedule?.[2] || common?.[1] || initialTime.TimeClose
    const step = Number(timeNext)
    const start = moment(
      `${sessionDay.format('YYYY-MM-DD')} ${open}`,
      'YYYY-MM-DD HH:mm:ss'
    )
    const end = moment(
      `${sessionDay.format('YYYY-MM-DD')} ${close}`,
      'YYYY-MM-DD HH:mm:ss'
    )

    if (
      !start.isValid() ||
      !end.isValid() ||
      !Number.isFinite(step) ||
      step <= 0
    )
      return []
    if (end.isBefore(start)) end.add(1, 'day')
    end.subtract(scheduledMinutes, 'minutes')

    const times = []
    for (
      const slot = start.clone();
      slot.isSameOrBefore(end);
      slot.add(step, 'minutes')
    ) {
      // Giữ nguyên nhịp chia ca, nhưng mỗi tab chỉ chứa giờ đúng ngày đó.
      if (slot.isSame(day, 'day')) times.push(slot.toDate())
    }
    return times.length ? [times] : []
  })
}
