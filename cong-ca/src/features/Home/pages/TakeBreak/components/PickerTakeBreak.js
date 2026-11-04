import clsx from 'clsx'
import { Form, Formik } from 'formik'
import React, { useCallback, useEffect, useState } from 'react'
import { Button, Modal } from 'react-bootstrap'
import SelectStaffs from 'src/components/Selects/SelectStaffs'
import DatePicker from 'react-datepicker'
import { useMutation, useQueryClient } from 'react-query'
import worksheetApi from 'src/api/worksheet.api'
import moment from 'moment'
import { useSelector } from 'react-redux'
import Select from 'react-select'
import * as yup from 'yup'

let Options = [
  {
    label: 'Chờ duyệt',
    value: 'CHO_DUYET'
  },
  {
    label: 'Đã duyệt',
    value: 'DA_DUYET'
  },
  {
    label: 'Từ chối',
    value: 'TU_CHOI'
  }
]

let OptionsType = [
  {
    label: 'Nghỉ thường',
    value: 0
  },
  {
    label: 'Nghỉ thường (Có phép)',
    value: 2
  },
  {
    label: 'Nghỉ phép',
    value: 1
  }
]

const CreateSchema = yup
  .object({
    UserID: yup.object().nullable().required('Vui lòng chọn nhân viên.')
  })
  .required()

const getContractLeaveStats = contractMonth => {
  if (!contractMonth) {
    return {
      total: 0,
      used: 0,
      remaining: 0
    }
  }

  const start = moment(contractMonth, ['MM/YYYY', 'M.YYYY'], true)

  if (!start.isValid()) {
    return {
      total: 0,
      used: 0,
      remaining: 0
    }
  }

  const year = start.year()
  const startMonth = start.month() + 1

  const now = moment()

  // Tổng số ngày nghỉ từ tháng ký đến hết năm
  const total = 12 - startMonth + 1

  let used = 0

  // Chỉ tính đã nghỉ nếu đang cùng năm hợp đồng
  if (now.year() === year) {
    const currentMonth = now.month() + 1

    if (currentMonth >= startMonth) {
      used = currentMonth - startMonth + 1
    }
  } else if (now.year() > year) {
    used = total
  }

  return {
    total,
    used,
    remaining: Math.max(total - used, 0)
  }
}

const getTotalLeaveDays = (list = []) => {
  return list.reduce((total, item) => {
    if (!item.From || !item.To) return total

    const from = moment(item.From).startOf('day')
    const to = moment(item.To).startOf('day')

    return total + to.diff(from, 'days') + 1
  }, 0)
}

function PickerTakeBreak({ children, item, StockID }) {
  const isDateOnly =
    window?.top?.GlobalConfig?.Admin?.Nola_chinhsachluongchitiet === true
  const { TimeOpen, TimeClose } = useSelector(({ auth }) => ({
    TimeClose: auth?.GlobalConfig?.APP?.Working?.TimeClose || '23:45:00',
    TimeOpen: auth?.GlobalConfig?.APP?.Working?.TimeOpen || '00:00:00'
  }))
  const queryClient = useQueryClient()
  const [visible, setVisible] = useState(false)
  const [initialValues, setInitialValues] = useState({
    ID: 0,
    From: moment()
      .set({
        hour: moment(TimeOpen, 'HH:mm:ss').get('hour'),
        minute: moment(TimeOpen, 'HH:mm:ss').get('minute'),
        second: moment(TimeOpen, 'HH:mm:ss').get('second')
      })
      .toDate(),
    To: moment()
      .set({
        hour: moment(TimeClose, 'HH:mm:ss').get('hour'),
        minute: moment(TimeClose, 'HH:mm:ss').get('minute'),
        second: moment(TimeClose, 'HH:mm:ss').get('second')
      })
      .toDate(),
    UserID: '',
    Desc: '',
    Status: 'CHO_DUYET',
    Type: OptionsType[0].value
  })
  const [Sum, setSum] = useState({
    total: 0,
    used: 0,
    remaining: 0
  })

  const getValueByName = ({ Items, Name, Key = 'Value' }) => {
    if (!Items || Items.length === 0 || !Name) return 0
    let index = Items.findIndex(x => x.Name === Name)
    return index > -1 ? Items[index][Key] : 0
  }

  const { mutate: mutateWorkOffDone, isLoading: isWorkOffDoneLoading } =
    useMutation({
      mutationFn: body => worksheetApi.getWorkOffDone(body)
    })

  const fetchWorkOffDone = useCallback(
    (selectedUserID, fromDate) => {
      if (!selectedUserID) return

      mutateWorkOffDone(
        {
          UserID: selectedUserID,
          Mon: moment(fromDate || new Date()).format('MM/YYYY'),
          StockID: ''
        },
        {
          onSuccess: result => {
            if (result?.data) {
              let UserSalaryConfig = result?.data?.UserSalaryConfig || []
              let lst = result?.data?.lst || []

              let sum = {
                total: 0,
                used: 0,
                remaining: 0
              }

              let ConfigUserID = UserSalaryConfig?.find(
                x => x?.User?.ID === Number(selectedUserID)
              )

              if (ConfigUserID) {
                let NGAY_KY_HOP_DONG = getValueByName({
                  Items: ConfigUserID?.Settings,
                  Name: 'NGAY_KY_HOP_DONG'
                })
                sum.total = getContractLeaveStats(NGAY_KY_HOP_DONG)?.total || 0

                lst = lst.filter(x => x.Type === 1)

                sum.used = getTotalLeaveDays(lst)

                sum.remaining = Math.max(sum.total - sum.used, 0)

                setSum(sum)
              }
            }
          },
          onError: error => {
            console.error('UserSalary24@workoffdone', error)
          }
        }
      )
    },
    [mutateWorkOffDone]
  )

  useEffect(() => {
    if (visible) {
      if (item) {
        setInitialValues(prevState => ({
          ...prevState,
          ...item,
          ID: item.ID,
          From: item.From,
          To: item.To,
          UserID: {
            label: item?.User?.FullName,
            value: item?.UserID
          },
          Desc: item.Desc,
          Status: item?.Status || 'CHO_DUYET',
          Type: item?.Type || 0
        }))
      } else {
        let DateStart = null
        let DateEnd = null

        if (window.top?.GlobalConfig?.Admin?.checkout_time) {
          let checkout_time = window.top?.GlobalConfig?.Admin?.checkout_time
          DateStart = moment()
            .set({
              hours: checkout_time.split(';')[1].split(':')[0],
              minute: checkout_time.split(';')[1].split(':')[1]
            })
            .toDate()
          DateEnd = moment()
            .add(1, 'days')
            .set({
              hours: checkout_time.split(';')[1].split(':')[0],
              minute: checkout_time.split(';')[1].split(':')[1]
            })
            .toDate()
        }
        setInitialValues(prevState => ({
          ...prevState,
          From: DateStart || prevState.From,
          To: DateEnd || prevState.To
        }))
      }
    }
  }, [visible, item])

  useEffect(() => {
    if (!visible || !initialValues?.UserID?.value || !isDateOnly) return

    fetchWorkOffDone(initialValues.UserID.value, initialValues.From)
  }, [
    visible,
    initialValues?.UserID?.value,
    initialValues?.From,
    isDateOnly,
    fetchWorkOffDone
  ])

  const onHide = () => setVisible(false)

  const updateMutation = useMutation({
    mutationFn: async body => {
      let rs = await worksheetApi.deleteWorkOff(body)
      await queryClient.invalidateQueries({ queryKey: ['ListWorkOff'] })
      return rs
    }
  })

  const onSubmit = values => {
    const from = values.From && moment(values.From)
    const to = values.To && moment(values.To)
    if (isDateOnly) {
      if (from) from.startOf('day')
      if (to) to.startOf('day').set({ hour: 23, minute: 59 })
    }
    let newValues = {
      ID: values.ID || 0,
      From: from && from.format('YYYY-MM-DD HH:mm:ss'),
      To: to && to.format('YYYY-MM-DD HH:mm:ss'),
      UserID: values.UserID ? values.UserID?.value : '',
      Desc: values?.Desc || '',
      CreateDate: values.CreateDate
        ? moment(values.CreateDate, 'YYYY-MM-DD HH:mm').format(
            'YYYY-MM-DD HH:mm'
          )
        : moment().format('YYYY-MM-DD HH:mm'),
      Status: values.Status,
      Type: values?.Type || 0
    }
    updateMutation.mutate(
      {
        edit: [newValues]
      },
      {
        onSettled: () => {
          onHide()
          window.top.toastr &&
            window.top.toastr.success(
              values.ID ? 'Cập nhập thành công.' : 'Thêm mới thành công',
              {
                timeOut: 1500
              }
            )
        }
      }
    )
  }

  return (
    <>
      {children({
        open: () => setVisible(true),
        close: onHide
      })}
      <Modal
        show={visible}
        onHide={onHide}
        dialogClassName="modal-content-right max-w-400px"
        scrollable={true}
        enforceFocus={false}
      >
        <Formik
          initialValues={initialValues}
          onSubmit={onSubmit}
          enableReinitialize={true}
          validationSchema={CreateSchema}
        >
          {formikProps => {
            // errors, touched, handleChange, handleBlur
            const {
              values,
              touched,
              errors,
              setFieldValue,
              handleChange,
              handleBlur
            } = formikProps

            return (
              <Form className="d-flex flex-column h-100" autoComplete="off">
                <Modal.Header closeButton>
                  <Modal.Title className="font-title text-uppercase">
                    {!values.ID ? (
                      'Tạo lịch nghỉ'
                    ) : (
                      <div className="d-flex align-items-baseline">
                        Lịch nghỉ
                        <div className="text-capitalize font-size-sm font-base fw-600 pl-5px">
                          {values?.UserID?.label}
                        </div>
                      </div>
                    )}
                  </Modal.Title>
                </Modal.Header>
                <Modal.Body>
                  <div className="form-group mb-15px">
                    <label className="font-label text-muted mb-5px">
                      Nhân viên
                    </label>
                    <SelectStaffs
                      className={clsx(
                        'select-control',
                        errors.UserID &&
                          touched.UserID &&
                          'is-invalid solid-invalid'
                      )}
                      menuPosition="fixed"
                      name="UserID"
                      onChange={otp => {
                        setFieldValue('UserID', otp, false)
                        if (otp?.value && isDateOnly) {
                          fetchWorkOffDone(otp.value, values.From)
                        }
                      }}
                      value={values.UserID}
                      isClearable={true}
                      adv={true}
                    />

                    {isDateOnly && values.UserID && (
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-[13px] font-medium">
                        {isWorkOffDoneLoading ? (
                          'Đang tải dữ liệu ...'
                        ) : (
                          <>
                            <span className="inline-flex items-center bg-gray-100 text-gray-600 px-2 py-0.5 rounded">
                              Tổng:&nbsp;
                              <strong className="font-medium text-gray-800">
                                {Sum.total}
                              </strong>
                            </span>
                            <span className="inline-flex items-center bg-rose-50 text-rose-600 px-2 py-0.5 rounded">
                              Đã dùng:&nbsp;
                              <strong className="font-medium">
                                {Sum.used}
                              </strong>
                            </span>
                            <span className="inline-flex items-center bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded">
                              Còn lại:&nbsp;
                              <strong className="font-medium">
                                {Sum.remaining}
                              </strong>
                            </span>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                  <div className="form-group mb-15px">
                    <label className="font-label text-muted mb-5px">
                      Thời gian bắt đầu
                    </label>
                    <DatePicker
                      name="From"
                      selected={values.From ? new Date(values.From) : ''}
                      onChange={date => setFieldValue('From', date)}
                      onBlur={handleBlur}
                      className={clsx(
                        'form-control',
                        errors.From &&
                          touched.From &&
                          'is-invalid solid-invalid'
                      )}
                      shouldCloseOnSelect={isDateOnly}
                      dateFormat={
                        isDateOnly ? 'dd/MM/yyyy' : 'dd/MM/yyyy HH:mm'
                      }
                      placeholderText={
                        isDateOnly ? 'Chọn ngày' : 'Chọn thời gian'
                      }
                      timeInputLabel="Thời gian"
                      showTimeSelect={!isDateOnly}
                      timeFormat="HH:mm"
                      timeIntervals={15}
                      autoComplete="off"
                      //filterTime={filterPassedTime}
                    />
                  </div>
                  <div className="form-group mb-15px">
                    <label className="font-label text-muted mb-5px">
                      Thời gian kết thúc
                    </label>
                    <DatePicker
                      name="To"
                      selected={values.To ? new Date(values.To) : ''}
                      onChange={date => setFieldValue('To', date)}
                      onBlur={handleBlur}
                      className={clsx(
                        'form-control',
                        errors.To && touched.To && 'is-invalid solid-invalid'
                      )}
                      shouldCloseOnSelect={isDateOnly}
                      dateFormat={
                        isDateOnly ? 'dd/MM/yyyy' : 'dd/MM/yyyy HH:mm'
                      }
                      placeholderText={
                        isDateOnly ? 'Chọn ngày' : 'Chọn thời gian'
                      }
                      timeInputLabel="Thời gian"
                      showTimeSelect={!isDateOnly}
                      timeFormat="HH:mm"
                      timeIntervals={5}
                      autoComplete="off"
                      //filterTime={filterPassedTime}
                    />
                  </div>
                  <div className="form-group mb-15px">
                    <label className="font-label text-muted mb-5px">
                      Loại nghỉ
                    </label>
                    <Select
                      placeholder="Chọn loại"
                      classNamePrefix="select"
                      noOptionsMessage={({ inputValue }) => 'Không có dữ liệu'}
                      options={OptionsType}
                      className={clsx(
                        'select-control',
                        errors.Type &&
                          touched.Type &&
                          'is-invalid solid-invalid'
                      )}
                      menuPosition="fixed"
                      name="Type"
                      onChange={otp => {
                        setFieldValue(
                          'Type',
                          otp?.value !== '' ? otp?.value : '',
                          false
                        )
                      }}
                      value={OptionsType.filter(x => x.value === values.Type)}
                    />
                  </div>
                  <div className="form-group mb-15px">
                    <label className="font-label text-muted mb-5px">
                      Trạng thái
                    </label>
                    <Select
                      placeholder="Chọn trạng thái"
                      classNamePrefix="select"
                      noOptionsMessage={({ inputValue }) => 'Không có dữ liệu'}
                      options={Options}
                      className={clsx(
                        'select-control',
                        errors.Status &&
                          touched.Status &&
                          'is-invalid solid-invalid'
                      )}
                      menuPosition="fixed"
                      name="Status"
                      onChange={otp => {
                        setFieldValue('Status', otp?.value || '', false)
                      }}
                      value={Options.filter(x => x.value === values.Status)}
                    />
                  </div>
                  <div className="mb-0 form-group">
                    <label className="font-label text-muted mb-5px">
                      Lý do
                    </label>
                    <textarea
                      className="form-control"
                      placeholder="Nhập lý do"
                      rows={4}
                      name="Desc"
                      onChange={handleChange}
                      onBlur={handleBlur}
                      value={values.Desc}
                    ></textarea>
                  </div>
                </Modal.Body>
                <Modal.Footer className="justify-content-between">
                  <Button type="button" variant="secondary" onClick={onHide}>
                    Đóng
                  </Button>
                  <Button
                    type="submit"
                    className={clsx(
                      'ml-8px',
                      updateMutation.isLoading &&
                        'spinner spinner-white spinner-right'
                    )}
                    disabled={updateMutation.isLoading}
                  >
                    {!values?.ID ? 'Thêm mới' : 'Cập nhập'}
                  </Button>
                </Modal.Footer>
              </Form>
            )
          }}
        </Formik>
      </Modal>
    </>
  )
}

export default PickerTakeBreak
