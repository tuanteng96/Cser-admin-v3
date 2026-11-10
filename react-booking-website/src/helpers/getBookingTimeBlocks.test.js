import moment from 'moment'
import { getBookingTimeBlocks } from './getBookingTimeBlocks'

const getBlocks = (text, date = '2026-11-10', options = {}) =>
  getBookingTimeBlocks({
    date,
    text,
    initialTime: { TimeOpen: '06:00', TimeClose: '18:00' },
    timeNext: 30,
    ...options
  }).map(block => block.map(time => moment(time).format('YYYY-MM-DD HH:mm')))

test('splits overnight hours into same-day blocks with the configured interval', () => {
  const text = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']
    .map(day => `{${day};08:00;02:00;30}`)
    .join('')
  const blocks = getBlocks(text)
  expect(
    blocks.map(block => [block[0], block[block.length - 1], block.length])
  ).toEqual([
    ['2026-11-10 00:00', '2026-11-10 02:00', 5],
    ['2026-11-10 08:00', '2026-11-10 23:30', 32]
  ])
  expect(blocks.flat().some(time => time.endsWith('02:30'))).toBe(false)
  expect(getBlocks(text, '2026-11-11')[0][0]).toBe('2026-11-11 00:00')
})

test('uses the previous weekday for carry-over and the chosen weekday for opening', () => {
  expect(
    getBlocks('{CN;22:00;01:00;30}{T2;09:00;17:00;60}', '2026-11-09').map(
      block => [block[0], block[block.length - 1], block.length]
    )
  ).toEqual([
    ['2026-11-09 00:00', '2026-11-09 01:00', 3],
    ['2026-11-09 09:00', '2026-11-09 17:00', 17]
  ])
})

test('keeps daytime hours and subtracts the booking buffer from the actual closing time', () => {
  expect(getBlocks('[08:00;18:00]')[0]).toHaveLength(21)
  const blocks = getBlocks('[08:00;02:00]', '2026-11-10', {
    scheduledMinutes: 60
  })
  expect(blocks[0][blocks[0].length - 1]).toBe('2026-11-10 01:00')
  expect(blocks[1][blocks[1].length - 1]).toBe('2026-11-10 23:30')
})

test('ends midnight sessions on the following date and rejects invalid intervals', () => {
  const blocks = getBlocks('[08:00;00:00]')
  expect(blocks[0]).toEqual(['2026-11-10 00:00'])
  expect(blocks[1][blocks[1].length - 1]).toBe('2026-11-10 23:30')
  expect(getBlocks('[08:00;18:00]', '2026-11-10', { timeNext: -1 })).toEqual([])
})
