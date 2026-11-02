import clsx from 'clsx'
import { FieldArray, Form, Formik } from 'formik'
import moment from 'moment'
import React, { useState, useEffect } from 'react'
import ReactDatePicker from 'react-datepicker'
import { NumericFormat } from 'react-number-format'
import { useMutation, useQuery } from 'react-query'
import { useNavigate } from 'react-router-dom'
import uuid from 'react-uuid'
import moreApi from 'src/api/more.api'
import PickerAddShift from './PickerAddShift'
import Dropdown from 'react-bootstrap/Dropdown'
import { goBack } from 'src/helpers/NavigationHelpers'

function Disclosure({
  children,
  initialState = false,
  isOpen: controlledOpen,
  onToggle
}) {
  const isControlled = controlledOpen !== undefined

  const [internalOpen, setInternalOpen] = useState(initialState)

  const isOpen = isControlled ? controlledOpen : internalOpen

  useEffect(() => {
    if (!isControlled) {
      setInternalOpen(initialState)
    }
  }, [initialState, isControlled])

  const toggle = () => {
    const newValue = !isOpen

    if (!isControlled) {
      setInternalOpen(newValue)
    }

    onToggle?.(newValue)
  }

  const open = () => {
    if (!isControlled) {
      setInternalOpen(true)
    }

    onToggle?.(true)
  }

  const close = () => {
    if (!isControlled) {
      setInternalOpen(false)
    }

    onToggle?.(false)
  }

  return children({
    isOpen,
    toggle,
    open,
    close
  })
}

let getInitial = () => {
  let data = []
  for (let index = 0; index < 7; index++) {
    let obj = {}
    obj.Title = moment().clone().weekday(index).format('dddd')
    obj.index = index
    obj.TimeFrom = '06:00'
    obj.TimeTo = '18:00'
    obj.Value = 1
    obj.isOff = true
    data.push(obj)
  }
  return data
}

window.initNum = 1

let isHidden =
  window.top?.Info?.Groups &&
  window.top?.Info?.Groups.length > 0 &&
  window.top?.Info?.Groups.findIndex(
    x => x.Title.toUpperCase().indexOf('CHẤM CÔNG') > -1
  ) > -1

function ShiftWorks(props) {
  const navigate = useNavigate()

  const [indexActive, setIndexActive] = useState(0)

  const [initialValues, setInitialValues] = useState({
    CONG_CA: []
  })

  const { isLoading, refetch } = useQuery({
    queryKey: ['calamviecconfig'],
    queryFn: async () => {
      const { data } = await moreApi.getNameConfig('calamviecconfig')
      return data?.data || []
    },
    onSettled: data => {
      if (data && data.length > 0) {
        let result = data[0].Value ? JSON.parse(data[0].Value) : []

        setInitialValues({
          initNum: window.initNum,
          CONG_CA: result
            ? result.map(x => {
                if (x.flexible) {
                  return {
                    ...x,
                    Options:
                      x.Options && x.Options.length > 0
                        ? [...x.Options].map(o => {
                            let obj = { ...o }

                            if (
                              x.Name &&
                              x.Name.toUpperCase().includes('ROSTER')
                            ) {
                              obj['Color'] = obj?.Color || '#000'
                              obj['Hours'] = obj?.Hours || ''
                              obj['Symbol'] = obj?.Symbol || ''
                            }
                            return obj
                          })
                        : [
                            {
                              Title: '',
                              TimeFrom: '06:00',
                              TimeTo: '18:00',
                              Value: 1
                            }
                          ]
                  }
                }
                return x
              })
            : []
        })
        window.initNum += 1
      }
    }
  })

  const saveConfigMutation = useMutation({
    mutationFn: body => moreApi.saveConfigName(body)
  })

  const onSubmit = values => {
    saveConfigMutation.mutate(
      {
        name: 'calamviecconfig',
        data: values.CONG_CA.map(x => {
          let obj = { ...x }
          delete obj.isNew
          if (obj.flexible) {
            return {
              ...obj,
              Options: x.Options.filter(o => o.Title)
            }
          }
          return obj
        }).filter(x =>
          x.flexible ? x.Options && x.Options.length > 0 : !x.flexible
        )
      },
      {
        onSuccess: data => {
          refetch().then(() => {
            window.top.toastr &&
              window.top.toastr.success('Cập nhập thành công !', {
                timeOut: 1500
              })
          })
        },
        onError: error => console.log(error)
      }
    )
  }

  const getTotalTime = day => {
    if (day.isOff) return 'Nghỉ'
    var a = moment(day.TimeFrom, 'HH:mm')
    var b = moment(day.TimeTo, 'HH:mm')
    var duration = moment.duration(b.diff(a))
    var hours = duration.asHours()
    return Math.round(hours) + 'h'
  }

  return (
    <Formik
      initialValues={initialValues}
      onSubmit={onSubmit}
      enableReinitialize
    >
      {formikProps => {
        // errors, touched, handleChange, handleBlur
        const { values, setFieldValue, handleBlur } = formikProps
        return (
          <Form className="h-100 card" autoComplete="off">
            <div className="card-header d-block p-20px !min-h-[75px] !md-min-h-[125px]">
              <div className="d-flex justify-content-between">
                <h3 className="text-uppercase">
                  <div className="d-flex align-items-baseline">
                    <div
                      className="cursor-pointer d-flex"
                      onClick={() => goBack(navigate)}
                    >
                      <div className="w-20px">
                        <i className="ml-0 fa-regular fa-chevron-left vertical-align-middle text-muted"></i>
                      </div>
                      Ca làm việc
                    </div>
                  </div>
                </h3>
                {!isHidden && (
                  <button
                    type="submit"
                    className="btn fw-500 btn-primary"
                    disabled={saveConfigMutation.isLoading}
                  >
                    {saveConfigMutation.isLoading && (
                      <svg
                        aria-hidden="true"
                        role="status"
                        className="inline w-5 h-5 mr-3 text-white animate-spin"
                        viewBox="0 0 100 101"
                        fill="none"
                        xmlns="http://www.w3.org/2000/svg"
                      >
                        <path
                          d="M100 50.5908C100 78.2051 77.6142 100.591 50 100.591C22.3858 100.591 0 78.2051 0 50.5908C0 22.9766 22.3858 0.59082 50 0.59082C77.6142 0.59082 100 22.9766 100 50.5908ZM9.08144 50.5908C9.08144 73.1895 27.4013 91.5094 50 91.5094C72.5987 91.5094 90.9186 73.1895 90.9186 50.5908C90.9186 27.9921 72.5987 9.67226 50 9.67226C27.4013 9.67226 9.08144 27.9921 9.08144 50.5908Z"
                          fill="#E5E7EB"
                        />
                        <path
                          d="M93.9676 39.0409C96.393 38.4038 97.8624 35.9116 97.0079 33.5539C95.2932 28.8227 92.871 24.3692 89.8167 20.348C85.8452 15.1192 80.8826 10.7238 75.2124 7.41289C69.5422 4.10194 63.2754 1.94025 56.7698 1.05124C51.7666 0.367541 46.6976 0.446843 41.7345 1.27873C39.2613 1.69328 37.813 4.19778 38.4501 6.62326C39.0873 9.04874 41.5694 10.4717 44.0505 10.1071C47.8511 9.54855 51.7191 9.52689 55.5402 10.0491C60.8642 10.7766 65.9928 12.5457 70.6331 15.2552C75.2735 17.9648 79.3347 21.5619 82.5849 25.841C84.9175 28.9121 86.7997 32.2913 88.1811 35.8758C89.083 38.2158 91.5421 39.6781 93.9676 39.0409Z"
                          fill="currentColor"
                        />
                      </svg>
                    )}
                    Lưu thay đổi
                  </button>
                )}
              </div>
            </div>
            <div className="relative overflow-auto card-body p-20px">
              {!isLoading && (
                <div className="max-w-[1000px] mx-auto">
                  {values.CONG_CA && values.CONG_CA.length > 1 && (
                    <FieldArray
                      name="CONG_CA"
                      render={arrayHelpers => (
                        <div className="flex gap-2.5 mb-[30px]">
                          {values.CONG_CA.map((item, index) => (
                            <div
                              className={clsx(
                                'cursor-pointer rounded h-12 px-[20px] flex items-center justify-center font-medium hover:!bg-primary-light  hover:!text-primary  hover:!border-[#E1F0FF]  hover:!border  hover:!border-solid',
                                indexActive === index
                                  ? '!bg-primary-light !text-primary !border-[#E1F0FF] !border !border-solid'
                                  : 'border text-gray-600'
                              )}
                              onClick={() => setIndexActive(index)}
                              key={index}
                            >
                              <div>{item.Name}</div>
                              {/* {!isHidden && (
                                  <div
                                    className="flex items-center justify-center rounded-full w-35px h-35px hover:bg-danger hover:text-white transiton"
                                    onClick={e => {
                                      e.stopPropagation()
                                      setIndexActive(0)
                                      arrayHelpers.remove(index)
                                    }}
                                  >
                                    <svg
                                      className="w-6"
                                      fill="currentColor"
                                      xmlns="http://www.w3.org/2000/svg"
                                      viewBox="0 0 24 24"
                                    >
                                      <path
                                        fillRule="evenodd"
                                        d="M8.159 2.659A2.25 2.25 0 0 1 9.75 2h4.5a2.25 2.25 0 0 1 2.25 2.25V5h3.75a.75.75 0 0 1 0 1.5h-.75V20a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 20V6.5h-.75a.75.75 0 0 1 0-1.5H7.5v-.75c0-.597.237-1.169.659-1.591ZM6 6.5V20h12V6.5H6ZM15 5H9v-.75a.75.75 0 0 1 .75-.75h4.5a.75.75 0 0 1 .75.75V5ZM9.75 9.5a.75.75 0 0 1 .75.75v6a.75.75 0 0 1-1.5 0v-6a.75.75 0 0 1 .75-.75Zm3.75.75a.75.75 0 0 1 1.5 0v6a.75.75 0 0 1-1.5 0v-6Z"
                                        clipRule="evenodd"
                                      />
                                    </svg>
                                  </div>
                                )} */}
                            </div>
                          ))}
                        </div>
                      )}
                    />
                  )}

                  <div className="">
                    <FieldArray
                      name="CONG_CA"
                      render={arrayHelpers => (
                        <div>
                          {values.CONG_CA &&
                            values.CONG_CA.length > 0 &&
                            values.CONG_CA.map((item, index) => (
                              <div
                                className={clsx(
                                  indexActive !== index && 'hidden'
                                )}
                                key={index}
                              >
                                {/* <PickerAddShift
                                  Title={item.Name}
                                  onSubmit={({ Title }, { onHide }) => {
                                    setFieldValue(
                                      `CONG_CA[${index}].Name`,
                                      Title
                                    )
                                    onHide()
                                  }}
                                >
                                  {({ open }) => (
                                    <div
                                      className="mb-8 text-3xl font-bold cursor-pointer"
                                      onClick={open}
                                    >
                                      {item.Name}
                                    </div>
                                  )}
                                </PickerAddShift> */}
                                <div className="flex items-end justify-between mb-7">
                                  <div>
                                    <div className="text-3xl font-bold cursor-pointer">
                                      {item.Name}
                                    </div>
                                    {item?.flexible && (
                                      <div className="mt-1 font-light text-gray-500">
                                        Ca linh hoạt là một giải pháp giúp chủ
                                        spa không cần tạo cổ định lịch làm việc
                                        của nhân viên. <br /> Mỗi khi chấm công
                                        nhân viên sẽ tự chọn khung giờ làm để
                                        chấm công.
                                      </div>
                                    )}
                                  </div>
                                  <div>
                                    <Dropdown>
                                      <Dropdown.Toggle
                                        id="dropdown-basic"
                                        className="!h-11 !text-gray-900"
                                      >
                                        Chỉnh sửa
                                      </Dropdown.Toggle>

                                      <Dropdown.Menu>
                                        <PickerAddShift
                                          Title={item.Name}
                                          onSubmit={({ Title }, { onHide }) => {
                                            setFieldValue(
                                              `CONG_CA[${index}].Name`,
                                              Title
                                            )
                                            onHide()
                                          }}
                                        >
                                          {({ open }) => (
                                            <Dropdown.Item
                                              onClick={open}
                                              className="cursor-pointer"
                                            >
                                              Chỉnh sửa
                                            </Dropdown.Item>
                                          )}
                                        </PickerAddShift>
                                        <Dropdown.Item
                                          onClick={() => {
                                            setIndexActive(0)
                                            arrayHelpers.remove(index)
                                          }}
                                          className="text-danger"
                                        >
                                          Xoá
                                        </Dropdown.Item>
                                      </Dropdown.Menu>
                                    </Dropdown>
                                  </div>
                                </div>

                                <div className="border rounded-lg">
                                  {values.CONG_CA[index].flexible ? (
                                    <FieldArray
                                      name={`CONG_CA[${index}].Options`}
                                      render={OptionHelpers => (
                                        <>
                                          <div className="px-[20px] py-[30px]">
                                            {values.CONG_CA[index].Options.map(
                                              (option, i) => {
                                                if (
                                                  item.Name &&
                                                  item.Name.toUpperCase().includes(
                                                    'ROSTER'
                                                  )
                                                ) {
                                                  return (
                                                    <Disclosure
                                                      initialState={false}
                                                      key={i}
                                                    >
                                                      {({
                                                        isOpen,
                                                        toggle,
                                                        close,
                                                        open
                                                      }) => (
                                                        <div className="d-flex mb-4 last:!mb-0 flex-wrap gap-2.5">
                                                          <div
                                                            className="w-[42px] flex items-center justify-center text-success cursor-pointer"
                                                            onClick={() =>
                                                              OptionHelpers.insert(
                                                                i + 1,
                                                                {
                                                                  Title: '',
                                                                  TimeFrom:
                                                                    '06:00',
                                                                  TimeTo:
                                                                    '18:00',
                                                                  Value: 1,
                                                                  Color: '#000',
                                                                  Hours: '',
                                                                  Symbol: ''
                                                                }
                                                              )
                                                            }
                                                          >
                                                            <i className="far fa-plus text-[17px]"></i>
                                                          </div>
                                                          <div className="flex-1">
                                                            <div className="flex items-center gap-2.5">
                                                              <div className="flex-1">
                                                                <input
                                                                  className="form-control"
                                                                  type="text"
                                                                  placeholder="Nhập tên"
                                                                  name="Title"
                                                                  value={
                                                                    option.Title
                                                                  }
                                                                  onChange={event => {
                                                                    if (
                                                                      event
                                                                        .target
                                                                        .value &&
                                                                      i ===
                                                                        values
                                                                          .CONG_CA[
                                                                          index
                                                                        ]
                                                                          .Options
                                                                          .length -
                                                                          1
                                                                    ) {
                                                                      OptionHelpers.push(
                                                                        {
                                                                          Title:
                                                                            '',
                                                                          TimeFrom:
                                                                            '06:00',
                                                                          TimeTo:
                                                                            '18:00',
                                                                          Value: 1
                                                                        }
                                                                      )
                                                                    }
                                                                    setFieldValue(
                                                                      `CONG_CA[${index}].Options[${i}].Title`,
                                                                      event
                                                                        .target
                                                                        .value
                                                                    )
                                                                  }}
                                                                  onBlur={
                                                                    handleBlur
                                                                  }
                                                                />
                                                              </div>

                                                              <div className="position-relative w-[95px]">
                                                                <ReactDatePicker
                                                                  className="form-control"
                                                                  selected={
                                                                    option.TimeFrom
                                                                      ? moment(
                                                                          option.TimeFrom,
                                                                          'HH:mm'
                                                                        ).toDate()
                                                                      : null
                                                                  }
                                                                  onChange={val =>
                                                                    setFieldValue(
                                                                      `CONG_CA[${index}].Options[${i}].TimeFrom`,
                                                                      val
                                                                        ? moment(
                                                                            val
                                                                          ).format(
                                                                            'HH:mm'
                                                                          )
                                                                        : ''
                                                                    )
                                                                  }
                                                                  timeCaption="Thời gian"
                                                                  showTimeSelect
                                                                  timeFormat="HH:mm"
                                                                  timeIntervals={
                                                                    5
                                                                  }
                                                                  showTimeSelectOnly
                                                                  dateFormat="HH:mm"
                                                                />
                                                                <div className="top-0 right-0 pointer-events-none position-absolute h-100 w-40px d-flex justify-content-center">
                                                                  <svg
                                                                    xmlns="http://www.w3.org/2000/svg"
                                                                    fill="none"
                                                                    viewBox="0 0 24 24"
                                                                    strokeWidth="1.5"
                                                                    stroke="currentColor"
                                                                    aria-hidden="true"
                                                                    className="w-18px"
                                                                  >
                                                                    <path
                                                                      strokeLinecap="round"
                                                                      strokeLinejoin="round"
                                                                      d="M19.5 8.25l-7.5 7.5-7.5-7.5"
                                                                    />
                                                                  </svg>
                                                                </div>
                                                              </div>
                                                              <div className="text-center w-[30px]">
                                                                -
                                                              </div>
                                                              <div className="position-relative w-[95px]">
                                                                <ReactDatePicker
                                                                  className="form-control"
                                                                  selected={
                                                                    option.TimeTo
                                                                      ? moment(
                                                                          option.TimeTo,
                                                                          'HH:mm'
                                                                        ).toDate()
                                                                      : null
                                                                  }
                                                                  onChange={val =>
                                                                    setFieldValue(
                                                                      `CONG_CA[${index}].Options[${i}].TimeTo`,
                                                                      val
                                                                        ? moment(
                                                                            val
                                                                          ).format(
                                                                            'HH:mm'
                                                                          )
                                                                        : ''
                                                                    )
                                                                  }
                                                                  timeCaption="Thời gian"
                                                                  showTimeSelect
                                                                  timeFormat="HH:mm"
                                                                  timeIntervals={
                                                                    5
                                                                  }
                                                                  showTimeSelectOnly
                                                                  dateFormat="HH:mm"
                                                                />
                                                                <div className="top-0 right-0 pointer-events-none position-absolute h-100 w-40px d-flex justify-content-center">
                                                                  <svg
                                                                    xmlns="http://www.w3.org/2000/svg"
                                                                    fill="none"
                                                                    viewBox="0 0 24 24"
                                                                    strokeWidth="1.5"
                                                                    stroke="currentColor"
                                                                    aria-hidden="true"
                                                                    className="w-18px"
                                                                  >
                                                                    <path
                                                                      strokeLinecap="round"
                                                                      strokeLinejoin="round"
                                                                      d="M19.5 8.25l-7.5 7.5-7.5-7.5"
                                                                    />
                                                                  </svg>
                                                                </div>
                                                              </div>
                                                              <div className="position-relative w-[150px]">
                                                                <div className="input-group">
                                                                  <div className="input-group-prepend">
                                                                    <span
                                                                      className="input-group-text"
                                                                      style={{
                                                                        height:
                                                                          '100%',
                                                                        borderTopRightRadius: 0,
                                                                        borderBottomRightRadius: 0,
                                                                        fontSize: 13,
                                                                        border:
                                                                          '1px solid #e4e6ef',
                                                                        color:
                                                                          '#3F4254'
                                                                      }}
                                                                    >
                                                                      Số công
                                                                    </span>
                                                                  </div>
                                                                  <NumericFormat
                                                                    allowNegative
                                                                    className="text-center form-control"
                                                                    placeholder="Số công"
                                                                    name={`CONG_CA[${index}].Options[${i}].Value`}
                                                                    value={
                                                                      option.Value
                                                                    }
                                                                    onValueChange={({
                                                                      value,
                                                                      floatValue
                                                                    }) => {
                                                                      setFieldValue(
                                                                        `CONG_CA[${index}].Options[${i}].Value`,
                                                                        floatValue
                                                                      )
                                                                    }}
                                                                    allowLeadingZeros={
                                                                      true
                                                                    }
                                                                  />
                                                                </div>
                                                              </div>
                                                            </div>
                                                            {isOpen && (
                                                              <div className="grid grid-cols-3 gap-2.5 mt-2">
                                                                <div className="position-relative">
                                                                  <div className="input-group">
                                                                    <div className="input-group-prepend">
                                                                      <span
                                                                        className="input-group-text"
                                                                        style={{
                                                                          height:
                                                                            '100%',
                                                                          borderTopRightRadius: 0,
                                                                          borderBottomRightRadius: 0,
                                                                          fontSize: 13,
                                                                          border:
                                                                            '1px solid #e4e6ef',
                                                                          color:
                                                                            '#3F4254'
                                                                        }}
                                                                      >
                                                                        Số tiếng
                                                                      </span>
                                                                    </div>
                                                                    <NumericFormat
                                                                      allowNegative
                                                                      className="text-center form-control"
                                                                      placeholder="Nhập số tiếng"
                                                                      name={`CONG_CA[${index}].Options[${i}].Hours`}
                                                                      value={
                                                                        option.Hours
                                                                      }
                                                                      onValueChange={({
                                                                        value,
                                                                        floatValue
                                                                      }) => {
                                                                        setFieldValue(
                                                                          `CONG_CA[${index}].Options[${i}].Hours`,
                                                                          typeof floatValue ===
                                                                            'undefined'
                                                                            ? value
                                                                            : floatValue
                                                                        )
                                                                      }}
                                                                      allowLeadingZeros={
                                                                        true
                                                                      }
                                                                    />
                                                                  </div>
                                                                </div>
                                                                <div className="position-relative">
                                                                  <div className="input-group">
                                                                    <div className="input-group-prepend">
                                                                      <span
                                                                        className="input-group-text"
                                                                        style={{
                                                                          height:
                                                                            '100%',
                                                                          borderTopRightRadius: 0,
                                                                          borderBottomRightRadius: 0,
                                                                          fontSize: 13,
                                                                          border:
                                                                            '1px solid #e4e6ef',
                                                                          color:
                                                                            '#3F4254'
                                                                        }}
                                                                      >
                                                                        Ký hiệu
                                                                      </span>
                                                                    </div>
                                                                    <input
                                                                      className="form-control"
                                                                      type="text"
                                                                      placeholder="Ký hiệu"
                                                                      name={`CONG_CA[${index}].Options[${i}].Symbol`}
                                                                      value={
                                                                        option.Symbol
                                                                      }
                                                                      onChange={event => {
                                                                        setFieldValue(
                                                                          `CONG_CA[${index}].Options[${i}].Symbol`,
                                                                          event
                                                                            .target
                                                                            .value
                                                                        )
                                                                      }}
                                                                      onBlur={
                                                                        handleBlur
                                                                      }
                                                                    />
                                                                  </div>
                                                                </div>
                                                                <div className="position-relative">
                                                                  <div className="input-group">
                                                                    <div className="input-group-prepend">
                                                                      <span
                                                                        className="input-group-text"
                                                                        style={{
                                                                          height:
                                                                            '100%',
                                                                          borderTopRightRadius: 0,
                                                                          borderBottomRightRadius: 0,
                                                                          fontSize: 13,
                                                                          border:
                                                                            '1px solid #e4e6ef',
                                                                          color:
                                                                            '#3F4254'
                                                                        }}
                                                                      >
                                                                        Mã màu
                                                                      </span>
                                                                    </div>
                                                                    <input
                                                                      className="!rounded-r form-control"
                                                                      type="text"
                                                                      placeholder="Mã màu"
                                                                      name={`CONG_CA[${index}].Options[${i}].Color`}
                                                                      value={
                                                                        option.Color
                                                                      }
                                                                      onChange={event => {
                                                                        setFieldValue(
                                                                          `CONG_CA[${index}].Options[${i}].Color`,
                                                                          event
                                                                            .target
                                                                            .value
                                                                        )
                                                                      }}
                                                                      onBlur={
                                                                        handleBlur
                                                                      }
                                                                    />
                                                                    <div className="absolute top-0 right-0 flex items-center justify-center w-[44px] h-full bg-[#eaecef] !rounded-r">
                                                                      <input
                                                                        className="w-6 h-6 cursor-pointer"
                                                                        type="color"
                                                                        name={`CONG_CA[${index}].Options[${i}].Color`}
                                                                        value={
                                                                          option.Color
                                                                        }
                                                                        onChange={event => {
                                                                          setFieldValue(
                                                                            `CONG_CA[${index}].Options[${i}].Color`,
                                                                            event
                                                                              .target
                                                                              .value
                                                                          )
                                                                        }}
                                                                        onBlur={
                                                                          handleBlur
                                                                        }
                                                                      />
                                                                    </div>
                                                                  </div>
                                                                </div>
                                                              </div>
                                                            )}
                                                          </div>
                                                          <div className="flex items-center justify-center gap-2">
                                                            <div
                                                              onClick={toggle}
                                                              className="w-[42px] h-[42px] rounded flex items-center justify-center text-gray-500 hover:bg-gray-50 cursor-pointer"
                                                              style={{
                                                                border:
                                                                  '1px solid #e4e6ef'
                                                              }}
                                                            >
                                                              <svg
                                                                xmlns="http://www.w3.org/2000/svg"
                                                                fill="none"
                                                                viewBox="0 0 24 24"
                                                                strokeWidth="1.5"
                                                                stroke="currentColor"
                                                                className="w-6"
                                                              >
                                                                <path
                                                                  strokeLinecap="round"
                                                                  strokeLinejoin="round"
                                                                  d="M12 6.75a.75.75 0 1 1 0-1.5.75.75 0 0 1 0 1.5ZM12 12.75a.75.75 0 1 1 0-1.5.75.75 0 0 1 0 1.5ZM12 18.75a.75.75 0 1 1 0-1.5.75.75 0 0 1 0 1.5Z"
                                                                />
                                                              </svg>
                                                            </div>
                                                            <button
                                                              disabled={
                                                                values.CONG_CA[
                                                                  index
                                                                ].Options
                                                                  .length <=
                                                                  1 || isHidden
                                                              }
                                                              type="button"
                                                              className={clsx(
                                                                'rounded-full border-0 bg-transparent w-[42px] h-[42px] hover:!bg-[#f1f1f1] transition',
                                                                values.CONG_CA[
                                                                  index
                                                                ].Options
                                                                  .length <=
                                                                  1 &&
                                                                  'opacity-30'
                                                              )}
                                                              onClick={() =>
                                                                values.CONG_CA[
                                                                  index
                                                                ].Options
                                                                  .length > 1 &&
                                                                OptionHelpers.remove(
                                                                  i
                                                                )
                                                              }
                                                            >
                                                              <svg
                                                                className="w-24px"
                                                                fill="currentColor"
                                                                xmlns="http://www.w3.org/2000/svg"
                                                                viewBox="0 0 24 24"
                                                              >
                                                                <path
                                                                  fillRule="evenodd"
                                                                  d="M8.159 2.659A2.25 2.25 0 0 1 9.75 2h4.5a2.25 2.25 0 0 1 2.25 2.25V5h3.75a.75.75 0 0 1 0 1.5h-.75V20a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 20V6.5h-.75a.75.75 0 0 1 0-1.5H7.5v-.75c0-.597.237-1.169.659-1.591ZM6 6.5V20h12V6.5H6ZM15 5H9v-.75a.75.75 0 0 1 .75-.75h4.5a.75.75 0 0 1 .75.75V5ZM9.75 9.5a.75.75 0 0 1 .75.75v6a.75.75 0 0 1-1.5 0v-6a.75.75 0 0 1 .75-.75Zm3.75.75a.75.75 0 0 1 1.5 0v6a.75.75 0 0 1-1.5 0v-6Z"
                                                                  clipRule="evenodd"
                                                                />
                                                              </svg>
                                                            </button>
                                                          </div>
                                                        </div>
                                                      )}
                                                    </Disclosure>
                                                  )
                                                }
                                                return (
                                                  <div
                                                    className="d-flex mb-4 last:!mb-0 flex-wrap"
                                                    key={i}
                                                  >
                                                    <div className="flex flex-1 order-2">
                                                      <div
                                                        className="w-[42px] flex items-center justify-center mr-2 text-success cursor-pointer"
                                                        onClick={() =>
                                                          OptionHelpers.insert(
                                                            i + 1,
                                                            {
                                                              Title: '',
                                                              TimeFrom: '06:00',
                                                              TimeTo: '18:00',
                                                              Value: 1
                                                            }
                                                          )
                                                        }
                                                      >
                                                        <svg
                                                          xmlns="http://www.w3.org/2000/svg"
                                                          fill="none"
                                                          viewBox="0 0 24 24"
                                                          strokeWidth="1.5"
                                                          stroke="currentColor"
                                                          className="w-6"
                                                        >
                                                          <path
                                                            strokeLinecap="round"
                                                            strokeLinejoin="round"
                                                            d="M12 9v6m3-3H9m12 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"
                                                          />
                                                        </svg>
                                                        {/* <i className="far fa-plus text-[17px]"></i> */}
                                                      </div>
                                                      <input
                                                        className="form-control"
                                                        type="text"
                                                        placeholder="Nhập tên"
                                                        name="Title"
                                                        value={option.Title}
                                                        onChange={event => {
                                                          if (
                                                            event.target
                                                              .value &&
                                                            i ===
                                                              values.CONG_CA[
                                                                index
                                                              ].Options.length -
                                                                1
                                                          ) {
                                                            OptionHelpers.push({
                                                              Title: '',
                                                              TimeFrom: '06:00',
                                                              TimeTo: '18:00',
                                                              Value: 1
                                                            })
                                                          }
                                                          setFieldValue(
                                                            `CONG_CA[${index}].Options[${i}].Title`,
                                                            event.target.value
                                                          )
                                                        }}
                                                        onBlur={handleBlur}
                                                      />
                                                    </div>
                                                    <div className="d-flex align-items-center mt-2.5 lg:mt-0 md:pl-[39px] lg:px-[15px] w-full lg:w-[450px] order-last lg:!order-3">
                                                      <>
                                                        <div className="position-relative">
                                                          <ReactDatePicker
                                                            className="form-control"
                                                            selected={
                                                              option.TimeFrom
                                                                ? moment(
                                                                    option.TimeFrom,
                                                                    'HH:mm'
                                                                  ).toDate()
                                                                : null
                                                            }
                                                            onChange={val =>
                                                              setFieldValue(
                                                                `CONG_CA[${index}].Options[${i}].TimeFrom`,
                                                                val
                                                                  ? moment(
                                                                      val
                                                                    ).format(
                                                                      'HH:mm'
                                                                    )
                                                                  : ''
                                                              )
                                                            }
                                                            timeCaption="Thời gian"
                                                            showTimeSelect
                                                            timeFormat="HH:mm"
                                                            timeIntervals={5}
                                                            showTimeSelectOnly
                                                            dateFormat="HH:mm"
                                                          />
                                                          <div className="top-0 right-0 pointer-events-none position-absolute h-100 w-40px d-flex justify-content-center">
                                                            <svg
                                                              xmlns="http://www.w3.org/2000/svg"
                                                              fill="none"
                                                              viewBox="0 0 24 24"
                                                              strokeWidth="1.5"
                                                              stroke="currentColor"
                                                              aria-hidden="true"
                                                              className="w-18px"
                                                            >
                                                              <path
                                                                strokeLinecap="round"
                                                                strokeLinejoin="round"
                                                                d="M19.5 8.25l-7.5 7.5-7.5-7.5"
                                                              />
                                                            </svg>
                                                          </div>
                                                        </div>
                                                        <div className="text-center w-40px">
                                                          -
                                                        </div>
                                                        <div className="position-relative">
                                                          <ReactDatePicker
                                                            className="form-control"
                                                            selected={
                                                              option.TimeTo
                                                                ? moment(
                                                                    option.TimeTo,
                                                                    'HH:mm'
                                                                  ).toDate()
                                                                : null
                                                            }
                                                            onChange={val =>
                                                              setFieldValue(
                                                                `CONG_CA[${index}].Options[${i}].TimeTo`,
                                                                val
                                                                  ? moment(
                                                                      val
                                                                    ).format(
                                                                      'HH:mm'
                                                                    )
                                                                  : ''
                                                              )
                                                            }
                                                            timeCaption="Thời gian"
                                                            showTimeSelect
                                                            timeFormat="HH:mm"
                                                            timeIntervals={5}
                                                            showTimeSelectOnly
                                                            dateFormat="HH:mm"
                                                          />
                                                          <div className="top-0 right-0 pointer-events-none position-absolute h-100 w-40px d-flex justify-content-center">
                                                            <svg
                                                              xmlns="http://www.w3.org/2000/svg"
                                                              fill="none"
                                                              viewBox="0 0 24 24"
                                                              strokeWidth="1.5"
                                                              stroke="currentColor"
                                                              aria-hidden="true"
                                                              className="w-18px"
                                                            >
                                                              <path
                                                                strokeLinecap="round"
                                                                strokeLinejoin="round"
                                                                d="M19.5 8.25l-7.5 7.5-7.5-7.5"
                                                              />
                                                            </svg>
                                                          </div>
                                                        </div>
                                                        <div className="ml-3 position-relative w-[200px]">
                                                          <div className="input-group">
                                                            <div className="input-group-prepend">
                                                              <span
                                                                className="input-group-text"
                                                                style={{
                                                                  height:
                                                                    '100%',
                                                                  borderTopRightRadius: 0,
                                                                  borderBottomRightRadius: 0,
                                                                  fontSize: 13,
                                                                  border:
                                                                    '1px solid #e4e6ef',
                                                                  color:
                                                                    '#3F4254'
                                                                }}
                                                              >
                                                                Số công
                                                              </span>
                                                            </div>
                                                            <NumericFormat
                                                              allowNegative
                                                              className="text-center form-control"
                                                              placeholder="Số công"
                                                              name={`CONG_CA[${index}].Options[${i}].Value`}
                                                              value={
                                                                option.Value
                                                              }
                                                              onValueChange={({
                                                                value,
                                                                floatValue
                                                              }) => {
                                                                setFieldValue(
                                                                  `CONG_CA[${index}].Options[${i}].Value`,
                                                                  floatValue
                                                                )
                                                              }}
                                                              allowLeadingZeros={
                                                                true
                                                              }
                                                            />
                                                          </div>
                                                        </div>
                                                      </>
                                                    </div>
                                                    <div className="order-4 w-50px d-flex justify-content-center">
                                                      <button
                                                        disabled={
                                                          values.CONG_CA[index]
                                                            .Options.length <=
                                                            1 || isHidden
                                                        }
                                                        type="button"
                                                        className={clsx(
                                                          'rounded-full border-0 bg-transparent w-[42px] hover:!bg-[#f1f1f1] transition',
                                                          values.CONG_CA[index]
                                                            .Options.length <=
                                                            1 && 'opacity-30'
                                                        )}
                                                        onClick={() =>
                                                          values.CONG_CA[index]
                                                            .Options.length >
                                                            1 &&
                                                          OptionHelpers.remove(
                                                            i
                                                          )
                                                        }
                                                      >
                                                        <svg
                                                          className="w-24px"
                                                          fill="currentColor"
                                                          xmlns="http://www.w3.org/2000/svg"
                                                          viewBox="0 0 24 24"
                                                        >
                                                          <path
                                                            fillRule="evenodd"
                                                            d="M8.159 2.659A2.25 2.25 0 0 1 9.75 2h4.5a2.25 2.25 0 0 1 2.25 2.25V5h3.75a.75.75 0 0 1 0 1.5h-.75V20a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 20V6.5h-.75a.75.75 0 0 1 0-1.5H7.5v-.75c0-.597.237-1.169.659-1.591ZM6 6.5V20h12V6.5H6ZM15 5H9v-.75a.75.75 0 0 1 .75-.75h4.5a.75.75 0 0 1 .75.75V5ZM9.75 9.5a.75.75 0 0 1 .75.75v6a.75.75 0 0 1-1.5 0v-6a.75.75 0 0 1 .75-.75Zm3.75.75a.75.75 0 0 1 1.5 0v6a.75.75 0 0 1-1.5 0v-6Z"
                                                            clipRule="evenodd"
                                                          />
                                                        </svg>
                                                      </button>
                                                    </div>
                                                  </div>
                                                )
                                              }
                                            )}
                                          </div>

                                          {!isHidden && (
                                            <div
                                              className="bg-gray-50 px-[20px] py-[16px] !rounded-b-lg flex items-center justify-center"
                                              style={{
                                                borderTop: '1px solid #ebedf3'
                                              }}
                                            >
                                              <button
                                                type="button"
                                                className="!border !border-dashed !border-[#eee] bg-white rounded-[30px] px-[20px] h-12 gap-2 text-gray-600 font-medium flex items-center hover:!border-primary hover:!text-primary transition-all"
                                                onClick={() => {
                                                  OptionHelpers.push(
                                                    item.Name &&
                                                      item.Name.toUpperCase().includes(
                                                        'ROSTER'
                                                      )
                                                      ? {
                                                          Title: '',
                                                          TimeFrom: '06:00',
                                                          TimeTo: '18:00',
                                                          Value: 1,
                                                          Color: '#000',
                                                          Hours: '',
                                                          Symbol: ''
                                                        }
                                                      : {
                                                          Title: '',
                                                          TimeFrom: '06:00',
                                                          TimeTo: '18:00',
                                                          Value: 1
                                                        }
                                                  )
                                                }}
                                                disabled={
                                                  saveConfigMutation.isLoading
                                                }
                                              >
                                                {saveConfigMutation.isLoading ? (
                                                  <svg
                                                    aria-hidden="true"
                                                    role="status"
                                                    className="inline w-5 h-5 text-white animate-spin fill-primary"
                                                    viewBox="0 0 100 101"
                                                    fill="none"
                                                    xmlns="http://www.w3.org/2000/svg"
                                                  >
                                                    <path
                                                      d="M100 50.5908C100 78.2051 77.6142 100.591 50 100.591C22.3858 100.591 0 78.2051 0 50.5908C0 22.9766 22.3858 0.59082 50 0.59082C77.6142 0.59082 100 22.9766 100 50.5908ZM9.08144 50.5908C9.08144 73.1895 27.4013 91.5094 50 91.5094C72.5987 91.5094 90.9186 73.1895 90.9186 50.5908C90.9186 27.9921 72.5987 9.67226 50 9.67226C27.4013 9.67226 9.08144 27.9921 9.08144 50.5908Z"
                                                      fill="#E5E7EB"
                                                    />
                                                    <path
                                                      d="M93.9676 39.0409C96.393 38.4038 97.8624 35.9116 97.0079 33.5539C95.2932 28.8227 92.871 24.3692 89.8167 20.348C85.8452 15.1192 80.8826 10.7238 75.2124 7.41289C69.5422 4.10194 63.2754 1.94025 56.7698 1.05124C51.7666 0.367541 46.6976 0.446843 41.7345 1.27873C39.2613 1.69328 37.813 4.19778 38.4501 6.62326C39.0873 9.04874 41.5694 10.4717 44.0505 10.1071C47.8511 9.54855 51.7191 9.52689 55.5402 10.0491C60.8642 10.7766 65.9928 12.5457 70.6331 15.2552C75.2735 17.9648 79.3347 21.5619 82.5849 25.841C84.9175 28.9121 86.7997 32.2913 88.1811 35.8758C89.083 38.2158 91.5421 39.6781 93.9676 39.0409Z"
                                                      fill="currentColor"
                                                    />
                                                  </svg>
                                                ) : (
                                                  <svg
                                                    xmlns="http://www.w3.org/2000/svg"
                                                    fill="none"
                                                    viewBox="0 0 24 24"
                                                    strokeWidth="1.5"
                                                    stroke="currentColor"
                                                    className="w-5"
                                                  >
                                                    <path
                                                      strokeLinecap="round"
                                                      strokeLinejoin="round"
                                                      d="M12 4.5v15m7.5-7.5h-15"
                                                    />
                                                  </svg>
                                                )}
                                                Thêm khung giờ làm
                                              </button>
                                            </div>
                                          )}
                                        </>
                                      )}
                                    />
                                  ) : (
                                    <FieldArray
                                      name={`CONG_CA[${index}].Days`}
                                      render={daysHelpers => (
                                        <div className="px-[20px] py-[30px]">
                                          {values.CONG_CA[index].Days.map(
                                            (day, i) => (
                                              <div
                                                className="d-flex mb-4 last:!mb-0 flex-wrap"
                                                key={i}
                                              >
                                                <div className="flex items-center h-[42px] order-1">
                                                  <label className="checkbox checkbox-lg">
                                                    <input
                                                      type="checkbox"
                                                      checked={!day.isOff}
                                                      name={`CONG_CA[${index}].Days[${i}.isOff]`}
                                                      onChange={() =>
                                                        setFieldValue(
                                                          `CONG_CA[${index}].Days[${i}.isOff]`,
                                                          !day.isOff
                                                        )
                                                      }
                                                      onBlur={handleBlur}
                                                    />
                                                    <span></span>
                                                  </label>
                                                </div>
                                                <div className="flex flex-col justify-between flex-1 order-2 pl-15px">
                                                  <div className="font-bold capitalize">
                                                    {day.Title}
                                                  </div>
                                                  <div className="leading-4 text-[13px] text-[#878c93]">
                                                    {getTotalTime(day)}
                                                  </div>
                                                </div>
                                                <div className="d-flex align-items-center mt-2.5 lg:mt-0 md:pl-[39px] lg:px-[15px] w-full lg:w-[450px] order-last lg:!order-3">
                                                  {day.isOff && (
                                                    <div className="text-muted">
                                                      Không có ca
                                                    </div>
                                                  )}
                                                  {!day.isOff && (
                                                    <>
                                                      <div className="position-relative">
                                                        <ReactDatePicker
                                                          className="form-control"
                                                          selected={
                                                            day.TimeFrom
                                                              ? moment(
                                                                  day.TimeFrom,
                                                                  'HH:mm'
                                                                ).toDate()
                                                              : null
                                                          }
                                                          onChange={val =>
                                                            setFieldValue(
                                                              `CONG_CA[${index}].Days[${i}].TimeFrom`,
                                                              val
                                                                ? moment(
                                                                    val
                                                                  ).format(
                                                                    'HH:mm'
                                                                  )
                                                                : ''
                                                            )
                                                          }
                                                          timeCaption="Thời gian"
                                                          showTimeSelect
                                                          timeFormat="HH:mm"
                                                          timeIntervals={5}
                                                          showTimeSelectOnly
                                                          dateFormat="HH:mm"
                                                        />
                                                        <div className="top-0 right-0 pointer-events-none position-absolute h-100 w-40px d-flex justify-content-center">
                                                          <svg
                                                            xmlns="http://www.w3.org/2000/svg"
                                                            fill="none"
                                                            viewBox="0 0 24 24"
                                                            strokeWidth="1.5"
                                                            stroke="currentColor"
                                                            aria-hidden="true"
                                                            className="w-18px"
                                                          >
                                                            <path
                                                              strokeLinecap="round"
                                                              strokeLinejoin="round"
                                                              d="M19.5 8.25l-7.5 7.5-7.5-7.5"
                                                            />
                                                          </svg>
                                                        </div>
                                                      </div>
                                                      <div className="text-center w-40px">
                                                        -
                                                      </div>
                                                      <div className="position-relative">
                                                        <ReactDatePicker
                                                          className="form-control"
                                                          selected={
                                                            day.TimeTo
                                                              ? moment(
                                                                  day.TimeTo,
                                                                  'HH:mm'
                                                                ).toDate()
                                                              : null
                                                          }
                                                          onChange={val =>
                                                            setFieldValue(
                                                              `CONG_CA[${index}].Days[${i}].TimeTo`,
                                                              val
                                                                ? moment(
                                                                    val
                                                                  ).format(
                                                                    'HH:mm'
                                                                  )
                                                                : ''
                                                            )
                                                          }
                                                          timeCaption="Thời gian"
                                                          showTimeSelect
                                                          timeFormat="HH:mm"
                                                          timeIntervals={5}
                                                          showTimeSelectOnly
                                                          dateFormat="HH:mm"
                                                        />
                                                        <div className="top-0 right-0 pointer-events-none position-absolute h-100 w-40px d-flex justify-content-center">
                                                          <svg
                                                            xmlns="http://www.w3.org/2000/svg"
                                                            fill="none"
                                                            viewBox="0 0 24 24"
                                                            strokeWidth="1.5"
                                                            stroke="currentColor"
                                                            aria-hidden="true"
                                                            className="w-18px"
                                                          >
                                                            <path
                                                              strokeLinecap="round"
                                                              strokeLinejoin="round"
                                                              d="M19.5 8.25l-7.5 7.5-7.5-7.5"
                                                            />
                                                          </svg>
                                                        </div>
                                                      </div>
                                                      <div className="ml-3 position-relative w-[200px]">
                                                        <div className="input-group">
                                                          <div className="input-group-prepend">
                                                            <span
                                                              className="input-group-text"
                                                              style={{
                                                                height: '100%',
                                                                borderTopRightRadius: 0,
                                                                borderBottomRightRadius: 0,
                                                                fontSize: 13,
                                                                border:
                                                                  '1px solid #e4e6ef',
                                                                color: '#3F4254'
                                                              }}
                                                            >
                                                              Số công
                                                            </span>
                                                          </div>
                                                          <NumericFormat
                                                            allowNegative
                                                            className="text-center form-control"
                                                            placeholder="Số công"
                                                            name={`CONG_CA[${index}].Days[${i}].Value`}
                                                            value={day.Value}
                                                            onValueChange={({
                                                              value,
                                                              floatValue
                                                            }) => {
                                                              setFieldValue(
                                                                `CONG_CA[${index}].Days[${i}].Value`,
                                                                floatValue
                                                              )
                                                            }}
                                                            allowLeadingZeros={
                                                              true
                                                            }
                                                          />
                                                        </div>
                                                      </div>
                                                    </>
                                                  )}
                                                </div>
                                                <div className="order-4 w-50px d-flex justify-content-center">
                                                  {!day.isOff && (
                                                    <button
                                                      type="button"
                                                      className="rounded-full border-0 bg-transparent w-[42px] hover:!bg-[#f1f1f1] transition"
                                                      onClick={() =>
                                                        setFieldValue(
                                                          `CONG_CA[${index}].Days[${i}.isOff]`,
                                                          !day.isOff
                                                        )
                                                      }
                                                    >
                                                      <svg
                                                        className="w-24px"
                                                        fill="currentColor"
                                                        xmlns="http://www.w3.org/2000/svg"
                                                        viewBox="0 0 24 24"
                                                      >
                                                        <path
                                                          fillRule="evenodd"
                                                          d="M8.159 2.659A2.25 2.25 0 0 1 9.75 2h4.5a2.25 2.25 0 0 1 2.25 2.25V5h3.75a.75.75 0 0 1 0 1.5h-.75V20a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 20V6.5h-.75a.75.75 0 0 1 0-1.5H7.5v-.75c0-.597.237-1.169.659-1.591ZM6 6.5V20h12V6.5H6ZM15 5H9v-.75a.75.75 0 0 1 .75-.75h4.5a.75.75 0 0 1 .75.75V5ZM9.75 9.5a.75.75 0 0 1 .75.75v6a.75.75 0 0 1-1.5 0v-6a.75.75 0 0 1 .75-.75Zm3.75.75a.75.75 0 0 1 1.5 0v6a.75.75 0 0 1-1.5 0v-6Z"
                                                          clipRule="evenodd"
                                                        />
                                                      </svg>
                                                    </button>
                                                  )}
                                                </div>
                                              </div>
                                            )
                                          )}
                                        </div>
                                      )}
                                    />
                                  )}
                                </div>
                              </div>
                            ))}
                          {(!values.CONG_CA || values.CONG_CA.length === 0) && (
                            <div>
                              Bạn chưa có nhóm ca làm việc. Vui lòng thêm mới!
                            </div>
                          )}
                        </div>
                      )}
                    />
                  </div>
                </div>
              )}

              <div
                className={clsx(
                  'overlay-layer bg-dark-o-10 absolute top-0 left-0 w-full h-full flex items-center justify-center',
                  isLoading ? 'visible' : 'invisible'
                )}
              >
                <div className="spinner spinner-primary"></div>
              </div>
            </div>
            <div className="mt-6 pb-[20px]">
              <FieldArray
                name="CONG_CA"
                render={arrayHelpers => (
                  <div className="flex items-center justify-between max-w-[1000px] mx-auto px-[20px]">
                    <PickerAddShift
                      onSubmit={(
                        { Title, flexible },
                        { resetForm, onHide }
                      ) => {
                        if (flexible) {
                          arrayHelpers.push({
                            ID: uuid(),
                            Name: Title,
                            isNew: true,
                            flexible: flexible,
                            Options: [
                              {
                                Title: '',
                                TimeFrom: '06:00',
                                TimeTo: '18:00',
                                Value: 1
                              }
                            ].map(x => {
                              let obj = { ...x }
                              if (
                                Title &&
                                Title.toUpperCase().includes('ROSTER')
                              ) {
                                obj['Color'] = obj?.Color || '#000'
                                obj['Hours'] = obj?.Hours || ''
                                obj['Symbol'] = obj?.Symbol || ''
                              }
                              return x
                            })
                          })
                        } else {
                          arrayHelpers.push({
                            ID: uuid(),
                            Name: Title,
                            Days: getInitial(),
                            isNew: true
                          })
                        }

                        setIndexActive(values?.CONG_CA?.length || 0)
                        resetForm()
                        onHide()
                      }}
                    >
                      {({ open }) => (
                        <button
                          className="flex items-center gap-1.5 font-medium bg-transparent border-0 text-primary"
                          type="button"
                          onClick={open}
                        >
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            fill="none"
                            viewBox="0 0 24 24"
                            strokeWidth="1.5"
                            stroke="currentColor"
                            className="w-[22px]"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              d="M12 4.5v15m7.5-7.5h-15"
                            />
                          </svg>
                          Thêm mới loại ca
                        </button>
                      )}
                    </PickerAddShift>

                    {!isHidden && (
                      <button
                        type="submit"
                        className="btn fw-500 btn-primary"
                        disabled={saveConfigMutation.isLoading}
                      >
                        {saveConfigMutation.isLoading && (
                          <svg
                            aria-hidden="true"
                            role="status"
                            className="inline w-5 h-5 mr-3 text-white animate-spin"
                            viewBox="0 0 100 101"
                            fill="none"
                            xmlns="http://www.w3.org/2000/svg"
                          >
                            <path
                              d="M100 50.5908C100 78.2051 77.6142 100.591 50 100.591C22.3858 100.591 0 78.2051 0 50.5908C0 22.9766 22.3858 0.59082 50 0.59082C77.6142 0.59082 100 22.9766 100 50.5908ZM9.08144 50.5908C9.08144 73.1895 27.4013 91.5094 50 91.5094C72.5987 91.5094 90.9186 73.1895 90.9186 50.5908C90.9186 27.9921 72.5987 9.67226 50 9.67226C27.4013 9.67226 9.08144 27.9921 9.08144 50.5908Z"
                              fill="#E5E7EB"
                            />
                            <path
                              d="M93.9676 39.0409C96.393 38.4038 97.8624 35.9116 97.0079 33.5539C95.2932 28.8227 92.871 24.3692 89.8167 20.348C85.8452 15.1192 80.8826 10.7238 75.2124 7.41289C69.5422 4.10194 63.2754 1.94025 56.7698 1.05124C51.7666 0.367541 46.6976 0.446843 41.7345 1.27873C39.2613 1.69328 37.813 4.19778 38.4501 6.62326C39.0873 9.04874 41.5694 10.4717 44.0505 10.1071C47.8511 9.54855 51.7191 9.52689 55.5402 10.0491C60.8642 10.7766 65.9928 12.5457 70.6331 15.2552C75.2735 17.9648 79.3347 21.5619 82.5849 25.841C84.9175 28.9121 86.7997 32.2913 88.1811 35.8758C89.083 38.2158 91.5421 39.6781 93.9676 39.0409Z"
                              fill="currentColor"
                            />
                          </svg>
                        )}
                        Lưu thay đổi
                      </button>
                    )}
                  </div>
                )}
              />
            </div>
          </Form>
        )
      }}
    </Formik>
  )
}

export default ShiftWorks
