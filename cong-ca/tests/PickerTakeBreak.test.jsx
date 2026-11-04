import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, expect, test, vi } from 'vitest'
import PickerTakeBreak from '../src/features/Home/pages/TakeBreak/components/PickerTakeBreak'

const mocks = vi.hoisted(() => ({ mutate: vi.fn(), pickers: [] }))

vi.mock('react-redux', () => ({ useSelector: () => ({}) }))
vi.mock('react-query', () => ({
  useQueryClient: () => ({}),
  useMutation: () => ({ mutate: mocks.mutate })
}))
vi.mock('src/components/Selects/SelectStaffs', () => ({ default: () => null }))
vi.mock('react-select', () => ({ default: () => null }))
vi.mock('react-datepicker', () => ({
  default: props => {
    mocks.pickers.push(props)
    return null
  }
}))
vi.mock('react-bootstrap', () => {
  const Container = ({ children }) => <div>{children}</div>
  return {
    Button: Container,
    Modal: Object.assign(Container, {
      Header: Container,
      Title: Container,
      Body: Container,
      Footer: Container
    })
  }
})
vi.mock('formik', () => ({
  Form: ({ children }) => <form>{children}</form>,
  Formik: ({ onSubmit, children }) => {
    const values = {
      ID: 42,
      From: '2026-11-03 08:15:32',
      To: '2026-11-05 17:30:45'
    }
    onSubmit(values)
    return children({ values, errors: {}, touched: {} })
  }
}))

afterEach(() => {
  delete window.GlobalConfig
  mocks.mutate.mockClear()
  mocks.pickers.length = 0
})

test.each(['GlobalConfig', 'disabled'])(
  'date selection and saved hours with %s configuration',
  config => {
    const admin = { Nola_chinhsachluongchitiet: config !== 'disabled' }
    window.GlobalConfig = { Admin: admin }

    renderToStaticMarkup(<PickerTakeBreak>{() => null}</PickerTakeBreak>)

    const dateOnly = config !== 'disabled'
    expect(mocks.pickers).toHaveLength(2)
    mocks.pickers.forEach(picker => {
      expect(picker.showTimeSelect).toBe(!dateOnly)
      expect(picker.dateFormat).toBe(
        dateOnly ? 'dd/MM/yyyy' : 'dd/MM/yyyy HH:mm'
      )
    })
    expect(mocks.mutate.mock.calls[0][0].edit[0]).toMatchObject({
      ID: 42,
      From: `2026-11-03 ${dateOnly ? '00:00:00' : '08:15:32'}`,
      To: `2026-11-05 ${dateOnly ? '23:59:00' : '17:30:45'}`
    })
  }
)
