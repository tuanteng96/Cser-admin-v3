import React from 'react'
import { fireEvent, render, waitFor } from '@testing-library/react'
import moment from 'moment'
import DateTime from './DateTime'
import bookingApi from 'src/api/booking.api'

jest.mock('src/api/booking.api', () => ({
  __esModule: true,
  default: { getConfigName: jest.fn() }
}))
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: key => key })
}))
jest.mock('react-datepicker', () => ({
  __esModule: true,
  default: () => <input aria-label="date" />
}))

test.each([15, 30])(
  'shows unique early slots at %i minute intervals and books the selected date',
  async timeNext => {
    jest.useFakeTimers()
    jest.setSystemTime(new Date(2026, 10, 10, 12))
    window.GlobalConfig = {
      APP: { Booking: { TimeNext: timeNext } }
    }
    bookingApi.getConfigName.mockResolvedValue({ data: { data: [] } })
    const setFieldValue = jest.fn()
    const { container, getByText } = render(
      <DateTime
        formikProps={{
          values: { StockID: 1, BookDate: '' },
          touched: {},
          errors: {},
          setFieldValue,
          setErrors: jest.fn()
        }}
        BookSet={{ value: '', set: jest.fn() }}
        ListStocks={[
          {
            ID: 1,
            KeySEO: '{T2;08:00;02:00;30}{T3;08:00;02:00;30}{T4;08:00;02:00;30}'
          }
        ]}
      />
    )

    try {
      await waitFor(() => expect(getByText(/booking.NGAY_MAI/)).toBeTruthy())
      fireEvent.click(getByText(/booking.NGAY_MAI/))
      const pane = container.querySelector('.tab-pane.active')
      expect(pane.querySelectorAll('.slider-container')).toHaveLength(1)
      expect(pane.textContent).not.toContain('00:00 – 02:00')
      const slots = Array.from(
        pane.querySelectorAll(
          '.slide:not(.prev-cloned):not(.next-cloned) .time'
        )
      )
      expect(slots).toHaveLength((120 + 960) / timeNext + 1)
      expect(slots[0].textContent).toMatch(/^00:00 /)
      expect(slots[120 / timeNext].textContent).toMatch(/^02:00 /)
      expect(slots[120 / timeNext + 1].textContent).toMatch(/^08:00 /)
      expect(slots[slots.length - 1].textContent).toMatch(
        timeNext === 15 ? /^23:45 / : /^23:30 /
      )
      const midnight = slots[0]
      expect(midnight.classList.contains('disabled')).toBe(false)
      expect(slots.some(slot => slot.textContent.startsWith('02:30 '))).toBe(
        false
      )
      setFieldValue.mockClear()
      fireEvent.click(midnight)
      const booking = setFieldValue.mock.calls.find(
        ([field]) => field === 'BookDate'
      )
      expect(moment(booking[1]).format('YYYY-MM-DD HH:mm')).toBe(
        '2026-11-11 00:00'
      )
      jest.setSystemTime(new Date(2026, 10, 10, 23, 20))
      fireEvent.click(getByText(/booking.HOM_NAY/))
      await waitFor(() => {
        const visibleSlots = Array.from(
          container.querySelectorAll('.tab-pane.active .slide-visible .time')
        )
        expect(visibleSlots.length).toBeGreaterThan(0)
        const times = visibleSlots.map(slot => slot.textContent.slice(0, 5))
        expect(times).toEqual([...times].sort())
        expect(visibleSlots[visibleSlots.length - 1].textContent).toMatch(
          timeNext === 15 ? /^23:45 / : /^23:30 /
        )
      })
    } finally {
      jest.useRealTimers()
      delete window.GlobalConfig
      delete window.IframeTabs
    }
  }
)
