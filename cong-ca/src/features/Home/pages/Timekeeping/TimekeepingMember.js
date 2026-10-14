import React, {
  useEffect,
  useState,
  useMemo,
  forwardRef,
  useRef,
  useImperativeHandle
} from 'react'
import Navbar from '../../components/Navbar'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import DatePicker from 'react-datepicker'
import worksheetApi from 'src/api/worksheet.api'
import clsx from 'clsx'
import { useMutation, useQuery } from 'react-query'
import { CheckInOutHelpers } from 'src/helpers/CheckInOutHelpers'
import Table, { AutoResizer } from 'react-base-table'
import { PriceHelper } from 'src/helpers/PriceHelper'
import Text from 'react-texty'
import 'react-texty/styles.css'

import moment from 'moment'
import 'moment/locale/vi'
import { OverlayTrigger, Tooltip } from 'react-bootstrap'
import { NumericFormat } from 'react-number-format'
import { useSelector } from 'react-redux'
import { Field, Form, Formik } from 'formik'
import useWindowSize from 'src/hooks/useWindowSize'
import PickerTimekeeping from '../../components/Picker/PickerTimekeeping'
import PickerSalary from '../../components/Picker/PickerSalary'
import ExcelHepers from 'src/helpers/ExcelHepers'
import { goBack } from 'src/helpers/NavigationHelpers'

moment.locale('vi')

function getScrollbarWidth() {
  // Creating invisible container
  const outer = document.createElement('div')
  outer.style.visibility = 'hidden'
  outer.style.overflow = 'scroll' // forcing scrollbar to appear
  outer.style.msOverflowStyle = 'scrollbar' // needed for WinJS apps
  document.body.appendChild(outer)

  // Creating inner element and placing it in the container
  const inner = document.createElement('div')
  outer.appendChild(inner)

  // Calculating difference between container's full width and the child width
  const scrollbarWidth = outer.offsetWidth - inner.offsetWidth

  // Removing temporary elements from the DOM
  outer.parentNode.removeChild(outer)

  return scrollbarWidth
}

const RenderFooter = forwardRef(({ data, SalaryConfigMons, refetch }, ref) => {
  let { id } = useParams()
  const [initialValues, setInitialValues] = useState({
    LUONG: 0,
    CONG_CA: 0,
    ID: 0
  })
  const [Locked, setLocked] = useState(false)

  const refElm = useRef()
  useImperativeHandle(ref, () => ({
    getRef() {
      return refElm
    }
  }))

  useEffect(() => {
    if (data && data.length > 0) {
      let TotalPrice = getTotalPrice()
      let TotalCountWork = getTotalCountWork()
      let TotalTimeToHour = getTotalTimeToHour()
      let TotalAllowance = getTotalAllowance()
      if (
        data &&
        data[0].WorkTrack?.Info?.ForDate &&
        data[0].WorkTrack?.Info?.LUONG &&
        data[0].WorkTrack?.Info?.LUONG !== ''
      ) {
        setInitialValues(prevState => ({
          ...prevState,
          ID: data[0].WorkTrack?.ID || 0,
          CreateDate:
            data[0].WorkTrack?.Info?.ForDate ||
            moment(data[0].Date).format('YYYY-MM-DD'),
          CONG_CA: TotalCountWork,
          THUONG_PHAT: TotalPrice,
          LUONG: data[0].WorkTrack?.Info?.LUONG
        }))
      } else if (SalaryConfigMons?.Values?.LUONG) {
        let { Values, DayCount } = SalaryConfigMons
        let SalaryDay = 0
        if (Values?.NGAY_CONG) {
          SalaryDay = Values?.LUONG / Values?.NGAY_CONG
        } else {
          SalaryDay = Values?.LUONG / (DayCount - Values?.NGAY_NGHI)
        }

        setInitialValues(prevState => ({
          ...prevState,
          ...data[0].WorkTrack?.Info,
          LUONG: Math.floor(
            TotalCountWork * SalaryDay +
              TotalPrice +
              TotalTimeToHour +
              TotalAllowance
          ),
          CONG_CA: TotalCountWork,
          THUONG_PHAT: TotalPrice,
          ID: data[0].WorkTrack?.ID || 0,
          CreateDate: moment(data[0].Date).format('YYYY-MM-DD')
        }))
      } else {
        setInitialValues(prevState => ({
          ...prevState,
          LUONG: 0 + TotalPrice + TotalAllowance,
          CONG_CA: TotalCountWork,
          THUONG_PHAT: TotalPrice,
          ID: data[0].WorkTrack?.ID || 0,
          CreateDate: moment(data[0].Date).format('YYYY-MM-DD')
        }))
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [SalaryConfigMons, data])

  useEffect(() => {
    if (
      data &&
      data.length > 0 &&
      data[0].WorkTrack?.Info?.ForDate &&
      data[0].WorkTrack?.Info?.LUONG
    ) {
      setLocked(true)
    } else {
      setLocked(false)
    }
  }, [data])

  const getTotalPrice = () => {
    if (!data || data.length === 0) return 0

    return data.reduce(
      (n, { WorkTrack }) =>
        n +
        (WorkTrack.Info.TimekeepingTypeValue || 0) +
        (WorkTrack.Info.CheckOut.TimekeepingTypeValue || 0),
      0
    )
  }

  const getTotalCountWork = () => {
    if (!data || data.length === 0) return 0
    return (
      Math.round(
        data
          .filter(x => !x?.WorkTrack?.Info?.WorkToday?.hiddenTime)
          .reduce(
            (n, { WorkTrack }) => n + Number(WorkTrack?.Info?.CountWork || 0),
            0
          ) * 100
      ) / 100
    )
  }

  const getTotalCountWorkTime = () => {
    if (!data || data.length === 0) return 0
    return (
      Math.round(
        data.reduce(
          (n, { WorkTrack }) => n + Number(WorkTrack?.Info?.CountWorkTime || 0),
          0
        ) * 100
      ) / 100
    )
  }

  const getTotalAllowance = () => {
    if (!Array.isArray(data) || data.length === 0) return 0

    const config = window.top?.GlobalConfig?.Admin
    const fullThreshold = config?.phu_cap_ngay_cong ?? 0.1
    const halfThreshold = config?.phu_cap_ngay_cong2
    const allowance = SalaryConfigMons?.Values?.TRO_CAP_NGAY ?? 0

    return data.reduce((total, item) => {
      const countWork = item?.WorkTrack?.Info?.CountWork ?? 0

      // Hưởng 100%
      if (countWork >= fullThreshold) {
        return total + allowance
      }

      // Hưởng 50% (nếu có cấu hình ngưỡng phụ)
      if (
        halfThreshold != null &&
        countWork >= halfThreshold &&
        countWork < fullThreshold
      ) {
        return total + allowance / 2
      }

      return total
    }, 0)

    // if (!data || data.length === 0) return 0
    // let newData = data.filter(
    //   x =>
    //     x.WorkTrack.Info?.CountWork >=
    //     (window.top?.GlobalConfig?.Admin?.phu_cap_ngay_cong || 0.1)
    // )
    // return newData.length * (SalaryConfigMons?.Values?.TRO_CAP_NGAY || 0)
  }

  const getTotalTimeToHour = () => {
    if (!data || data.length === 0) return 0
    let newData = data.filter(
      x =>
        (x?.WorkTrack?.Info?.WorkToday?.hiddenTime ||
          x?.WorkTrack?.Info?.WorkToday?.Type === 'CTV') &&
        x?.WorkTrack?.CheckIn &&
        x?.WorkTrack?.CheckOut
    )
    let total = 0
    for (let i of newData) {
      const duration = moment(i.WorkTrack.CheckOut).diff(
        moment(i.WorkTrack.CheckIn),
        'minutes'
      )
      total += PriceHelper.roundNumber(
        (i?.WorkTrack?.Info?.WorkToday?.SalaryHours || 0) *
          (Math.max(0, duration) / 60)
      )
    }
    return total
  }

  const updateTimeKeepMutation = useMutation({
    mutationFn: body => worksheetApi.checkinWorkSheet(body)
  })

  const unLockTimeKeepMutation = useMutation({
    mutationFn: body => worksheetApi.checkinWorkSheet(body)
  })

  const onSubmit = values => {
    let { WorkTrack } = data[0]

    let newInfo = WorkTrack?.Info ? { ...WorkTrack?.Info } : {}
    if (newInfo.TimekeepingType) {
      newInfo[newInfo.TimekeepingType.value] = {
        Value: newInfo?.TimekeepingTypeValue
          ? Math.abs(newInfo?.TimekeepingTypeValue)
          : ''
      }
      delete newInfo.TimekeepingType
    }
    if (newInfo.TimekeepingTypeValue) delete newInfo.TimekeepingTypeValue
    if (newInfo.CheckOut.TimekeepingType) {
      newInfo.CheckOut[newInfo.CheckOut.TimekeepingType.value] = {
        Value: newInfo.CheckOut?.TimekeepingTypeValue
          ? Math.abs(newInfo.CheckOut?.TimekeepingTypeValue)
          : ''
      }
      delete newInfo.CheckOut.TimekeepingType
    }
    if (newInfo.CheckOut.TimekeepingTypeValue)
      delete newInfo.CheckOut.TimekeepingTypeValue
    if (newInfo?.Type) {
      newInfo.Type = newInfo?.Type?.value
        ? newInfo?.Type?.value
        : newInfo?.Type || ''
    }
    if (newInfo?.CheckOut?.Type) {
      newInfo.CheckOut.Type = newInfo?.CheckOut?.Type?.value
        ? newInfo?.CheckOut?.Type?.value
        : newInfo?.CheckOut?.Type || ''
    }

    let newValues = {
      edit: [
        {
          ID: values.ID,
          CreateDate: values.CreateDate,
          UserID: id,
          CheckIn: WorkTrack.CheckIn
            ? moment(WorkTrack.CheckIn).format('YYYY-MM-DD HH:mm:ss')
            : '',
          CheckOut: WorkTrack.CheckOut
            ? moment(WorkTrack.CheckOut).format('YYYY-MM-DD HH:mm:ss')
            : '',
          Info: {
            ...newInfo,
            ForDate: values.CreateDate,
            CONG_CA: values.CONG_CA,
            LUONG: values.LUONG,
            THUONG_PHAT: values.THUONG_PHAT
          }
        }
      ]
    }

    updateTimeKeepMutation.mutate(newValues, {
      onSuccess: () => {
        refetch().then(
          () =>
            window.top.toastr &&
            window.top.toastr.success('Chốt lương thành công !', {
              timeOut: 1500
            })
        )
      },
      onError: error => console.log(error)
    })
  }

  const unLockSubmit = values => {
    let { WorkTrack } = data[0]

    let newInfo = WorkTrack?.Info ? { ...WorkTrack?.Info } : {}
    if (newInfo.TimekeepingType) {
      newInfo[newInfo.TimekeepingType.value] = {
        Value: newInfo?.TimekeepingTypeValue
          ? Math.abs(newInfo?.TimekeepingTypeValue)
          : ''
      }
      delete newInfo.TimekeepingType
    }
    if (newInfo.TimekeepingTypeValue) delete newInfo.TimekeepingTypeValue
    if (newInfo.CheckOut.TimekeepingType) {
      newInfo.CheckOut[newInfo.CheckOut.TimekeepingType.value] = {
        Value: newInfo.CheckOut?.TimekeepingTypeValue
          ? Math.abs(newInfo.CheckOut?.TimekeepingTypeValue)
          : ''
      }
      delete newInfo.CheckOut.TimekeepingType
    }
    if (newInfo.CheckOut.TimekeepingTypeValue)
      delete newInfo.CheckOut.TimekeepingTypeValue
    if (newInfo?.Type) {
      newInfo.Type = newInfo?.Type?.value
        ? newInfo?.Type?.value
        : newInfo?.Type || ''
    }
    if (newInfo?.CheckOut?.Type) {
      newInfo.CheckOut.Type = newInfo?.CheckOut?.Type?.value
        ? newInfo?.CheckOut?.Type?.value
        : newInfo?.CheckOut?.Type || ''
    }
    delete newInfo.LUONG
    let newValues = {
      edit: [
        {
          ID: values.ID,
          CreateDate: values.CreateDate,
          UserID: id,
          CheckIn: WorkTrack.CheckIn
            ? moment(WorkTrack.CheckIn).format('YYYY-MM-DD HH:mm:ss')
            : '',
          CheckOut: WorkTrack.CheckOut
            ? moment(WorkTrack.CheckOut).format('YYYY-MM-DD HH:mm:ss')
            : '',
          Info: {
            ...newInfo,
            ForDate: values.CreateDate,
            CONG_CA: values.CONG_CA,
            THUONG_PHAT: values.THUONG_PHAT
          }
        }
      ]
    }

    unLockTimeKeepMutation.mutate(newValues, {
      onSuccess: () => {
        refetch().then(
          () =>
            window.top.toastr &&
            window.top.toastr.success('Hủy chốt lương thành công !', {
              timeOut: 1500
            })
        )
      },
      onError: error => console.log(error)
    })
  }

  const getNoticeHolidays = () => {
    if (!data || data.length === 0) return <></>
    let newData = data.filter(x => {
      let date1 = moment(new Date()).format('DD-MM-YYYY')
      let date2 = moment(x.Date, 'YYYY-MM-DD').format('DD-MM-YYYY')
      return (
        moment(date1, 'DD-MM-YYYY').diff(moment(date2, 'DD-MM-YYYY'), 'day') >=
        0
      )
    })
    let dataDayOff = newData.filter(x => !x.WorkTrack.CheckIn)
    let dataT7 = newData.filter(
      x =>
        !x.WorkTrack.CheckIn &&
        moment(x.Date, 'YYYY-MM-DD').format('ddd') === 'T7'
    )
    let dataCN = newData.filter(
      x =>
        !x.WorkTrack.CheckIn &&
        moment(x.Date, 'YYYY-MM-DD').format('ddd') === 'CN'
    )
    return `Số ngày nghỉ: ${dataDayOff.length} ngày (${dataT7.length} Thứ 7 & ${dataCN.length} CN)`
  }

  return (
    <div className="flex flex-col h-100">
      <div
        className="flex overflow-auto no-scrollbar h-[45px]"
        id="el-footer"
        ref={refElm}
      >
        <div className="md:w-[300px] md:min-w-[300px] w-[120px] min-w-[120px] sticky top-0 left-0" />
        <div
          className={
            window.top?.GlobalConfig?.Admin?.checkout_time_checkin
              ? 'w-[200px] min-w-[200px]'
              : 'w-[180px] min-w-[180px]'
          }
        />
        <div className="w-[200px] min-w-[200px]" />
        <div
          className={clsx(
            'w-[250px] min-w-[250px] border-l border-t-0 border-r-0 border-b-0 border-[#eee] border-solid flex items-center px-3 font-semibold text-lg',
            getTotalPrice() < 0 ? 'text-danger' : 'text-success'
          )}
        >
          {PriceHelper.formatVND(getTotalPrice())}
        </div>
        <div className="w-[220px] min-w-[220px] border-l border-t-0 border-r-0 border-b-0 border-[#eee] border-solid" />
        <div className="w-[320px] min-w-[320px]" />
        <div className="w-[150px] min-w-[150px] border-l border-t-0 border-r-0 border-b-0 border-[#eee] border-solid flex justify-center items-center font-semibold text-lg">
          {getTotalCountWork()}
        </div>
        <div className="w-[200px] min-w-[200px] border-l border-t-0 border-r-0 border-b-0 border-[#eee] border-solid flex justify-center items-center font-semibold text-lg">
          {getTotalCountWorkTime()}
        </div>
        <div className="w-[150px] min-w-[150px] border-l border-t-0 border-r-0 border-b-0 border-[#eee] border-solid flex items-center font-semibold text-lg px-3">
          {PriceHelper.formatVND(getTotalAllowance())}
        </div>
        <div className="w-[300px] min-w-[300px] border-l border-t-0 border-r-0 border-b-0 border-[#eee] border-solid" />
        <div
          style={{
            width: getScrollbarWidth() + 'px',
            minWidth: getScrollbarWidth() + 'px'
          }}
        ></div>
      </div>
      <Formik
        initialValues={initialValues}
        onSubmit={onSubmit}
        enableReinitialize={true}
      >
        {formikProps => {
          // errors, touched, handleChange, handleBlur
          const { values } = formikProps
          return (
            <Form
              className="flex items-center justify-between px-3 border-top grow"
              autoComplete="off"
            >
              <div className="font-medium text-[14px]">
                {getNoticeHolidays()}
                {window?.top?.GlobalConfig?.Admin?.chi_tiet_cong && (
                  <span className="pl-2">
                    [
                    <PickerTimekeeping data={data}>
                      {({ open }) => (
                        <span
                          className="cursor-pointer text-primary"
                          onClick={open}
                        >
                          Xem chi tiết
                        </span>
                      )}
                    </PickerTimekeeping>
                    ]
                  </span>
                )}
              </div>
              <div className="flex items-center justify-between">
                <div className="font-medium text-base mr-3.5">
                  {Locked ? 'Đã chốt lương' : 'Lương dự kiến'}
                </div>
                {window?.top?.GlobalConfig?.Admin?.chi_tiet_cong && (
                  <PickerSalary
                    SalaryConfigMons={SalaryConfigMons}
                    data={{
                      CountWork: getTotalCountWork(),
                      TotalPrice: getTotalPrice()
                    }}
                  >
                    {({ open }) => (
                      <div
                        className="mr-3 cursor-pointer text-warning"
                        onClick={() => open()}
                      >
                        <i className="fa-solid fa-circle-info text-[16px]"></i>
                      </div>
                    )}
                  </PickerSalary>
                )}

                <div className="mr-3.5">
                  <Field name="LUONG">
                    {({ field, form, meta }) => (
                      <NumericFormat
                        allowLeadingZeros
                        thousandSeparator={true}
                        allowNegative={true}
                        className="form-control form-control-solid !font-bold !text-lg"
                        type="text"
                        placeholder="Nhập lương dự kiến"
                        onValueChange={({ floatValue }) => {
                          form.setFieldValue(`LUONG`, floatValue)
                        }}
                        autoComplete="off"
                        value={field.value}
                      />
                    )}
                  </Field>
                </div>
                {!isHidden && (
                  <>
                    <button
                      type="submit"
                      disabled={updateTimeKeepMutation.isLoading}
                      className={clsx(
                        'btn btn-primary min-w-[102px]',
                        updateTimeKeepMutation.isLoading &&
                          'spinner spinner-white spinner-right'
                      )}
                    >
                      {Locked ? 'Cập nhập' : 'Chốt lương'}
                    </button>
                    {Locked && (
                      <button
                        type="button"
                        disabled={unLockTimeKeepMutation.isLoading}
                        className={clsx(
                          'btn btn-danger min-w-[102px] ml-2',
                          unLockTimeKeepMutation.isLoading &&
                            'spinner spinner-white spinner-right'
                        )}
                        onClick={() => {
                          unLockSubmit(values)
                        }}
                      >
                        Hủy chốt lương
                      </button>
                    )}
                  </>
                )}
              </div>
            </Form>
          )
        }}
      </Formik>
    </div>
  )
})

let isHidden =
  window.top?.Info?.Groups &&
  window.top?.Info?.Groups.length > 0 &&
  window.top?.Info?.Groups.findIndex(
    x => x.Title.toUpperCase().indexOf('CHẤM CÔNG') > -1
  ) > -1

function TimekeepingMember(props) {
  const navigate = useNavigate()
  let { id } = useParams()

  const [isExport, setIsExport] = useState(false)

  const { CrStockID } = useSelector(({ auth }) => ({
    CrStockID: auth?.Info?.CrStockID
  }))

  const [filters, setFilters] = useState({
    From: '',
    To: '',
    StockID: '',
    key: '',
    UserID: Number(id)
  })

  const [CrDate, setCrDate] = useState(new Date())

  const childCompRef = useRef()

  const { width } = useWindowSize()

  const [searchParams] = useSearchParams()

  let CrDateQuery = searchParams.get('CrDate')

  let StockID = searchParams.get('StockID')

  useEffect(() => {
    if (CrDateQuery) {
      setCrDate(moment(CrDateQuery, 'DD/MM/YYYY').toDate())
    }
  }, [CrDateQuery])

  useEffect(() => {
    setFilters(prevState => ({
      ...prevState,
      From: CrDate ? moment(CrDate).startOf('month').format('DD/MM/YYYY') : '',
      To: CrDate ? moment(CrDate).endOf('month').format('DD/MM/YYYY') : ''
    }))
  }, [CrDate])

  const getCountWorkTime = ({ CheckIn, CheckOut }) => {
    if (!CheckIn || !CheckOut) return 0

    let duration = moment(CheckOut).diff(moment(CheckIn), 'minutes')
    if (duration < 0) return 0
    return duration
  }

  const { isLoading, isFetching, data, refetch } = useQuery({
    queryKey: ['ListWorkSheetUserId', filters],
    queryFn: async () => {
      const newObj = {
        ...filters,
        From: filters.From,
        To: filters.To,
        StockID: StockID || CrStockID
      }

      const { data } = await worksheetApi.getAllWorkSheet(newObj)

      let list = data?.list || []
      let base = { ...list[0], Dates: [...list[0].Dates] }

      // duyệt các item khác
      for (let i = 1; i < list.length; i++) {
        list[i].Dates.forEach(d => {
          if (d.WorkTrack) {
            // thêm một item mới vào base thay vì gộp
            base.Dates.push({ ...d, Date: d.Date, WorkTrack: d.WorkTrack })
          }
        })
      }

      base.Dates.sort((a, b) => new Date(a.Date) - new Date(b.Date))

      return (
        base &&
        [base].map(item => ({
          ...item,
          Dates: item.Dates
            ? item.Dates.map(date => ({
                ...date,
                WorkTrack: date?.WorkTrack
                  ? {
                      ...date?.WorkTrack,
                      Info: date?.WorkTrack?.Info
                        ? {
                            ...date?.WorkTrack?.Info,
                            TimekeepingType:
                              CheckInOutHelpers.getTimekeepingOption(
                                date?.WorkTrack?.Info
                              ).Option,
                            TimekeepingTypeValue:
                              CheckInOutHelpers.getTimekeepingOption(
                                date?.WorkTrack?.Info
                              ).Value,
                            Type: date?.WorkTrack?.Info?.Type
                              ? {
                                  label:
                                    date?.WorkTrack?.Info?.Type === 'CA_NHAN'
                                      ? 'Việc cá nhân'
                                      : 'Việc công ty',
                                  value: date?.WorkTrack?.Info?.Type
                                }
                              : '',
                            Desc: date?.WorkTrack?.Info?.Desc || '',
                            CountWork: date?.WorkTrack?.Info?.CheckOut
                              ?.WorkToday
                              ? date?.WorkTrack?.Info?.CheckOut?.WorkToday
                                  ?.Value
                              : date?.WorkTrack?.Info?.WorkToday?.Value || 0,
                            CountWorkTime: getCountWorkTime({
                              CheckIn: date?.WorkTrack?.CheckIn,
                              CheckOut: date?.WorkTrack?.CheckOut
                            }),
                            Note: date?.WorkTrack?.Info?.Note || '',
                            CheckOut: {
                              TimekeepingType:
                                CheckInOutHelpers.getTimekeepingOption(
                                  date?.WorkTrack?.Info?.CheckOut
                                ).Option,
                              TimekeepingTypeValue:
                                CheckInOutHelpers.getTimekeepingOption(
                                  date?.WorkTrack?.Info?.CheckOut
                                ).Value,
                              Type: date?.WorkTrack?.Info?.CheckOut?.Type
                                ? {
                                    label:
                                      date?.WorkTrack?.Info?.CheckOut?.Type ===
                                      'CA_NHAN'
                                        ? 'Việc cá nhân'
                                        : 'Việc công ty',
                                    value: date?.WorkTrack?.Info?.CheckOut?.Type
                                  }
                                : '',
                              Desc: date?.WorkTrack?.Info?.CheckOut?.Desc || ''
                            }
                          }
                        : {
                            TimekeepingType: '',
                            TimekeepingTypeValue: '',
                            Type: '',
                            Desc: '',
                            CountWork: '',
                            Note: '',
                            CheckOut: {
                              TimekeepingType: '',
                              TimekeepingTypeValue: '',
                              Type: '',
                              Desc: ''
                            }
                          }
                    }
                  : {
                      CheckIn: '',
                      CheckOut: '',
                      Info: {
                        TimekeepingType: '',
                        TimekeepingTypeValue: '',
                        Type: '',
                        Desc: '',
                        CountWork: '',
                        Note: '',
                        CheckOut: {
                          TimekeepingType: '',
                          TimekeepingTypeValue: '',
                          Type: '',
                          Desc: ''
                        }
                      }
                    }
              }))
            : []
        }))[0]
      )
    },
    enabled: Boolean(CrStockID && filters.From && filters.To),
    keepPreviousData: true
  })

  const columns = useMemo(
    () => [
      {
        width: width > 767 ? 300 : 120,
        title: 'Ngày',
        key: 'Date',
        sortable: false,
        frozen: 'left',
        cellRenderer: ({ rowData }) => (
          <div className="flex flex-col justify-center w-full h-full font-medium">
            {moment(rowData.Date).format('DD-MM-YYYY')}
            <div>
              {rowData.WorkTrack?.Info?.WorkToday?.Title && (
                <div className="text-[12px] text-muted">
                  {rowData.WorkTrack?.Info?.WorkToday?.Title} (
                  {rowData.WorkTrack?.Info?.WorkToday?.TimeFrom ? (
                    <>
                      {rowData.WorkTrack?.Info?.WorkToday?.TimeFrom} -{' '}
                      {rowData.WorkTrack?.Info?.WorkToday?.TimeTo}
                    </>
                  ) : (
                    <>Theo giờ</>
                  )}
                  )
                </div>
              )}
              {rowData?.WorkTrack?.StockID &&
              rowData?.WorkTrack?.StockID !== data.StockID ? (
                <div className="text-danger text-[12px]">
                  Khác điểm:{' '}
                  {rowData.WorkTrack?.StockID === 778
                    ? 'Cơ sở tổng ( Công ty )'
                    : rowData.WorkTrack?.StockTitle ||
                      rowData.WorkTrack?.Stock?.label ||
                      'Không xác định'}
                </div>
              ) : (
                ''
              )}
            </div>
          </div>
        )
      },
      {
        width: window.top?.GlobalConfig?.Admin?.checkout_time_checkin
          ? 200
          : 180,
        title: 'Vào / Ra',
        key: 'CheckIn/CheckOut',
        sortable: false,
        className: () => 'relative',
        cellRenderer: ({ rowData }) =>
          !rowData.WorkTrack.CheckIn && !rowData.WorkTrack.CheckOut ? (
            <></>
          ) : (
            <div className="grid w-full h-full grid-flow-col grid-rows-2">
              <div className="absolute w-full h-[1px] bg-[#eee] left-0 top-2/4"></div>
              <div className="flex items-center justify-between !text-success">
                <span className="font-medium">
                  {rowData.WorkTrack.CheckIn
                    ? moment(rowData.WorkTrack.CheckIn).format(
                        window.top?.GlobalConfig?.Admin?.checkout_time_checkin
                          ? 'HH:mm:ss DD/MM/YYYY'
                          : 'HH:mm:ss'
                      )
                    : '--:--:--'}
                </span>
                {/* <ArrowLeftOnRectangleIcon className="w-6 ml-1.5" /> */}
              </div>
              <div className="flex items-center justify-between !text-danger">
                <span className="font-medium">
                  {rowData.WorkTrack.CheckOut
                    ? moment(rowData.WorkTrack.CheckOut).format(
                        window.top?.GlobalConfig?.Admin?.checkout_time_checkin
                          ? 'HH:mm:ss DD/MM/YYYY'
                          : 'HH:mm:ss'
                      )
                    : '--:--:--'}
                </span>
                {/* <ArrowRightOnRectangleIcon className="w-6 ml-1.5" /> */}
              </div>
            </div>
          )
      },
      {
        width: 200,
        title: 'Loại',
        key: 'TimeKeepingType',
        sortable: false,
        className: () => 'relative',
        cellRenderer: ({ rowData }) =>
          !rowData.WorkTrack.Info.TimekeepingType &&
          !rowData.WorkTrack.Info.CheckOut.TimekeepingType ? (
            <></>
          ) : (
            <div className="grid w-full h-full grid-flow-col grid-rows-2">
              <div className="absolute w-full h-[1px] bg-[#eee] left-0 top-2/4"></div>
              <div className="flex items-center justify-between !text-success">
                {rowData.WorkTrack.Info?.WorkToday?.hiddenTime ? (
                  <>Theo giờ</>
                ) : (
                  <>
                    {rowData.WorkTrack.Info.TimekeepingType &&
                      rowData.WorkTrack.Info.TimekeepingType.label}
                  </>
                )}
              </div>
              <div className="flex items-center justify-between !text-danger">
                {rowData.WorkTrack.Info.CheckOut.TimekeepingType &&
                  rowData.WorkTrack.Info.CheckOut.TimekeepingType.label}
              </div>
            </div>
          )
      },
      {
        width: 250,
        title: 'Tiền thưởng / phạt',
        key: 'TimekeepingTypeValue',
        sortable: false,
        className: () => 'relative',
        cellRenderer: ({ rowData }) => (
          <div className="grid w-full h-full grid-flow-col grid-rows-2">
            <div className="absolute w-full h-[1px] bg-[#eee] left-0 top-2/4"></div>
            <div className="flex items-center justify-between !text-success">
              {PriceHelper.formatVND(
                rowData.WorkTrack.Info.TimekeepingTypeValue
              )}
            </div>
            <div className="flex items-center justify-between !text-danger">
              {PriceHelper.formatVND(
                rowData.WorkTrack.Info.CheckOut.TimekeepingTypeValue
              )}
            </div>
          </div>
        )
      },
      {
        width: 220,
        title: 'Lý do',
        key: 'Type',
        sortable: false,
        className: () => 'relative',
        cellRenderer: ({ rowData }) => (
          <div className="grid w-full h-full grid-flow-col grid-rows-2">
            <div className="absolute w-full h-[1px] bg-[#eee] left-0 top-2/4"></div>
            <div className="flex items-center justify-between !text-success">
              {rowData.WorkTrack.Info.Type && rowData.WorkTrack.Info.Type.label}
            </div>
            <div className="flex items-center justify-between !text-danger">
              {rowData.WorkTrack.Info.CheckOut.Type &&
                rowData.WorkTrack.Info.CheckOut.Type.label}
            </div>
          </div>
        )
      },
      {
        width: 320,
        title: 'Mô tả lý do',
        key: 'Desc',
        sortable: false,
        className: () => 'relative',
        cellRenderer: ({ rowData }) => (
          <div className="grid w-full h-full grid-flow-col grid-rows-2">
            <div className="absolute w-full h-[1px] bg-[#eee] left-0 top-2/4"></div>

            <div className="flex items-center justify-between !text-success truncate w-full">
              <Text tooltipMaxWidth={280}>{rowData.WorkTrack.Info.Desc}</Text>
            </div>

            <div className="flex items-center justify-between !text-danger truncate w-full">
              <Text tooltipMaxWidth={280}>
                {rowData.WorkTrack.Info.CheckOut.Desc}
              </Text>
            </div>
          </div>
        )
      },
      {
        width: 150,
        title: 'Số công',
        key: 'CountWork',
        sortable: false,
        headerClassName: () => 'justify-center',
        className: () => 'justify-center font-semibold',
        cellRenderer: ({ rowData }) =>
          rowData?.WorkTrack?.Info?.WorkToday?.hiddenTime
            ? 0
            : rowData.WorkTrack.Info.CountWork
      },
      {
        width: 200,
        title: 'Số phút làm',
        key: 'CountWorkTime',
        sortable: false,
        headerClassName: () => 'justify-center',
        className: () => 'justify-center font-semibold',
        cellRenderer: ({ rowData }) => rowData.WorkTrack.Info.CountWorkTime
      },
      {
        width: 150,
        title: 'Phụ cấp ngày',
        key: 'Allowance',
        sortable: false,
        //headerClassName: () => 'justify-center',
        className: () => 'font-semibold',
        cellRenderer: ({ rowData }) => {
          if (
            window.top?.GlobalConfig?.Admin?.phu_cap_ngay_cong2 &&
            window.top?.GlobalConfig?.Admin?.phu_cap_ngay_cong
          ) {
            if (
              rowData.WorkTrack.Info?.CountWork >=
                window.top?.GlobalConfig?.Admin?.phu_cap_ngay_cong2 &&
              rowData.WorkTrack.Info?.CountWork <
                window.top?.GlobalConfig?.Admin?.phu_cap_ngay_cong
            ) {
              return PriceHelper.formatVND(
                data?.SalaryConfigMons[0].Values?.TRO_CAP_NGAY / 2
              )
            }
          }
          return rowData.WorkTrack.Info?.CountWork >=
            (window.top?.GlobalConfig?.Admin?.phu_cap_ngay_cong || 0.1)
            ? PriceHelper.formatVND(
                data?.SalaryConfigMons[0].Values?.TRO_CAP_NGAY
              )
            : ''
        }
      },
      {
        width: 300,
        title: 'Ghi chú',
        key: 'Note',
        sortable: false,
        cellRenderer: ({ rowData }) => (
          <div className="w-full line-clamp-3">
            <OverlayTrigger
              overlay={
                <Tooltip id="tooltip">{rowData.WorkTrack.Info.Note}</Tooltip>
              }
            >
              <div>{rowData.WorkTrack.Info.Note}</div>
            </OverlayTrigger>
          </div>
        )
      }
    ],
    [width, data]
  )

  const rowClassName = ({ rowData }) => {
    return (
      (rowData?.WorkTrack?.Info?.WorkToday?.isOff && '!bg-[#fff5f8]') ||
      (rowData?.WorkTrack?.Info?.WarningWifi && '!bg-[#FFF4DE]')
    )
  }

  const onExport = () => {
    if (!data) return
    setIsExport(true)

    window?.top?.loading &&
      window?.top?.loading('Đang thực hiện ...', () => {
        ExcelHepers.dataToExcel(
          data?.FullName.replace(/\./g, '_') +
            ', T' +
            moment(filters.From).format('MM-YYYY'),
          (sheet, workbook) => {
            workbook.suspendPaint()
            workbook.suspendEvent()
            let Head = [
              'Ngày',
              'VÀO / RA',
              'CƠ SỞ',
              'LOẠI',
              'TIỀN THƯỞNG / PHẠT',
              'LÝ DO',
              'MÔ TẢ LÝ DO',
              'SỐ CÔNG',
              'SỐ PHÚT LÀM',
              'PHỤ CẤP NGÀY',
              'GHI CHÚ'
            ]

            let Response = [Head]
            let Rows = []

            let indexStart = 2
            if (data?.Dates) {
              for (let obj of data?.Dates) {
                indexStart += 1

                let TRO_CAP_NGAY =
                  Number(obj?.WorkTrack?.Info?.CountWork) >
                  (window.top?.GlobalConfig?.Admin?.phu_cap_ngay_cong || 0.1)
                    ? data?.SalaryConfigMons[0]?.Values?.TRO_CAP_NGAY
                    : ''

                if (
                  window.top?.GlobalConfig?.Admin?.phu_cap_ngay_cong2 &&
                  window.top?.GlobalConfig?.Admin?.phu_cap_ngay_cong
                ) {
                  if (
                    obj.WorkTrack.Info?.CountWork >=
                      window.top?.GlobalConfig?.Admin?.phu_cap_ngay_cong2 &&
                    obj.WorkTrack.Info?.CountWork <
                      window.top?.GlobalConfig?.Admin?.phu_cap_ngay_cong
                  ) {
                    TRO_CAP_NGAY =
                      data?.SalaryConfigMons[0].Values?.TRO_CAP_NGAY / 2
                  }
                }

                if (indexStart % 2 !== 0) {
                  const rowObj = {
                    row: indexStart,
                    rowCount: 2
                  }
                  Rows.push(rowObj)

                  let CountWork = obj?.WorkTrack?.Info?.WorkToday?.hiddenTime
                    ? 0
                    : obj?.WorkTrack?.Info?.CountWork || 0

                  Response.push([
                    moment(obj.Date).format('DD-MM-YYYY'),
                    obj?.WorkTrack?.CheckIn
                      ? moment(obj?.WorkTrack?.CheckIn).format('HH:mm:ss')
                      : '',
                    obj?.WorkTrack?.StockID
                      ? obj?.WorkTrack?.StockID !== data?.StockID
                        ? 'Khác điểm ' +
                          (obj?.WorkTrack?.StockID === 778
                            ? 'Cơ sở tổng ( Công ty )'
                            : obj?.WorkTrack?.StockTitle ||
                              obj?.WorkTrack?.Stock?.label ||
                              'Không xác định')
                        : 'Đúng điểm'
                      : '',
                    obj?.WorkTrack?.Info?.WorkToday?.hiddenTime
                      ? 'Theo giờ'
                      : obj?.WorkTrack?.Info?.TimekeepingType?.label || '',
                    obj?.WorkTrack?.Info?.TimekeepingTypeValue || 0,
                    obj?.WorkTrack?.Info?.Type?.label || '',
                    obj?.WorkTrack?.Info?.Desc || '',
                    Number(CountWork),
                    obj?.WorkTrack?.Info?.CountWorkTime || '',
                    TRO_CAP_NGAY,
                    obj?.WorkTrack?.Info?.Note || ''
                  ])
                }
                indexStart += 1

                Response.push([
                  moment(obj.Date).format('DD-MM-YYYY'),
                  obj?.WorkTrack?.CheckOut
                    ? moment(obj?.WorkTrack?.CheckOut).format('HH:mm:ss')
                    : '',
                  obj?.WorkTrack?.StockID
                    ? obj?.WorkTrack?.StockID !== data?.StockID
                      ? 'Khác điểm ' +
                        (obj?.WorkTrack?.StockID === 778
                          ? 'Cơ sở tổng ( Công ty )'
                          : obj?.WorkTrack?.StockTitle ||
                            obj?.WorkTrack?.Stock?.label ||
                            'Không xác định')
                      : 'Đúng điểm'
                    : '',
                  obj?.WorkTrack?.Info?.CheckOut?.TimekeepingType?.label || '',
                  obj?.WorkTrack?.Info?.CheckOut?.TimekeepingTypeValue || 0,
                  obj?.WorkTrack?.Info?.CheckOut?.Type?.label || '',
                  obj?.WorkTrack?.Info?.CheckOut?.Desc || '',
                  0,
                  obj?.WorkTrack?.Info?.CountWorkTime || '',
                  TRO_CAP_NGAY,
                  obj?.WorkTrack?.Info?.Note || ''
                ])
              }
            }

            let getTotalPrice = () => {
              if (!data) return 0

              return data.Dates.reduce(
                (n, { WorkTrack }) =>
                  n +
                  (WorkTrack.Info.TimekeepingTypeValue || 0) +
                  (WorkTrack.Info.CheckOut.TimekeepingTypeValue || 0),
                0
              )
            }

            let getTotalCountWork = () => {
              if (!data) return 0
              return (
                Math.round(
                  data.Dates.filter(
                    x => !x?.WorkTrack?.Info?.WorkToday?.hiddenTime
                  ).reduce(
                    (n, { WorkTrack }) =>
                      n + Number(WorkTrack?.Info?.CountWork || 0),
                    0
                  ) * 100
                ) / 100
              )
            }

            let getTotalCountWorkTime = () => {
              if (!data) return 0
              return (
                Math.round(
                  data.Dates.reduce(
                    (n, { WorkTrack }) =>
                      n + Number(WorkTrack?.Info?.CountWorkTime || 0),
                    0
                  ) * 100
                ) / 100
              )
            }

            let getTotalAllowance = () => {
              if (!data) return 0

              const config = window.top?.GlobalConfig?.Admin
              const phuCapNgayCong = config?.phu_cap_ngay_cong ?? 0.1
              const phuCapNgayCong2 = config?.phu_cap_ngay_cong2

              const troCapNgay =
                data?.SalaryConfigMons?.[0]?.Values?.TRO_CAP_NGAY ?? 0

              return (data?.Dates ?? []).reduce((total, item) => {
                const countWork = item?.WorkTrack?.Info?.CountWork ?? 0

                // Đủ ngưỡng chính: nhận 100%
                if (countWork >= phuCapNgayCong) {
                  return total + troCapNgay
                }

                // Có ngưỡng phụ và nằm trong khoảng: nhận 50%
                if (
                  phuCapNgayCong2 != null &&
                  countWork >= phuCapNgayCong2 &&
                  countWork < phuCapNgayCong
                ) {
                  return total + troCapNgay / 2
                }

                return total
              }, 0)

              // let newData = data.Dates.filter(
              //   x =>
              //     x.WorkTrack.Info?.CountWork >=
              //     (window.top?.GlobalConfig?.Admin?.phu_cap_ngay_cong || 0.1)
              // )
              // return (
              //   newData.length *
              //   (data?.SalaryConfigMons[0]?.Values?.TRO_CAP_NGAY || 0)
              // )
            }

            Response.push([
              'Tổng',
              '',
              '',
              '',
              getTotalPrice(),
              '',
              '',
              getTotalCountWork(),
              getTotalCountWorkTime(),
              getTotalAllowance(),
              ''
            ])

            let TotalRow = Response.length
            let TotalColumn = Head.length

            sheet.setArray(2, 0, Response)

            //title
            workbook
              .getActiveSheet()
              .getCell(0, 0)
              .value(
                data?.FullName + ', T' + moment(filters.Month).format('MM-YYYY')
              )
            workbook.getActiveSheet().getCell(0, 0).font('18pt Arial')

            workbook
              .getActiveSheet()
              .getRange(2, 0, 1, TotalColumn)
              .font('12pt Arial')
            workbook
              .getActiveSheet()
              .getRange(2, 0, 1, TotalColumn)
              .backColor('#E7E9EB')
            //border
            var border = new window.GC.Spread.Sheets.LineBorder()
            border.color = '#000'
            border.style = window.GC.Spread.Sheets.LineStyle.thin
            workbook
              .getActiveSheet()
              .getRange(2, 0, TotalRow, TotalColumn)
              .borderLeft(border)
            workbook
              .getActiveSheet()
              .getRange(2, 0, TotalRow, TotalColumn)
              .borderRight(border)
            workbook
              .getActiveSheet()
              .getRange(2, 0, TotalRow, TotalColumn)
              .borderBottom(border)
            workbook
              .getActiveSheet()
              .getRange(2, 0, TotalRow, TotalColumn)
              .borderTop(border)
            //filter
            var cellrange = new window.GC.Spread.Sheets.Range(
              3,
              0,
              1,
              TotalColumn
            )
            var hideRowFilter =
              new window.GC.Spread.Sheets.Filter.HideRowFilter(cellrange)
            workbook.getActiveSheet().rowFilter(hideRowFilter)

            //format number
            workbook
              .getActiveSheet()
              .getCell(2, 0)
              .hAlign(window.GC.Spread.Sheets.HorizontalAlign.center)

            //auto fit width and height
            workbook.getActiveSheet().autoFitRow(TotalRow + 2)
            workbook.getActiveSheet().autoFitRow(0)

            for (let i = 1; i < TotalColumn; i++) {
              workbook.getActiveSheet().autoFitColumn(i)
            }

            workbook
              .getActiveSheet()
              .setColumnWidth(
                0,
                150.0,
                window.GC.Spread.Sheets.SheetArea.viewport
              )
            workbook
              .getActiveSheet()
              .setColumnWidth(
                1,
                150.0,
                window.GC.Spread.Sheets.SheetArea.viewport
              )
            workbook
              .getActiveSheet()
              .setColumnWidth(
                2,
                250.0,
                window.GC.Spread.Sheets.SheetArea.viewport
              )
            workbook
              .getActiveSheet()
              .setColumnWidth(
                3,
                150.0,
                window.GC.Spread.Sheets.SheetArea.viewport
              )
            workbook
              .getActiveSheet()
              .setColumnWidth(
                5,
                150.0,
                window.GC.Spread.Sheets.SheetArea.viewport
              )

            for (let i = 0; i <= TotalRow; i++) {
              workbook.getActiveSheet().setFormatter(i + 3, 4, '#,#')
              workbook.getActiveSheet().setFormatter(i + 3, 8, '#,#')
            }

            for (const x of Rows) {
              for (let i of [0, 2, 7, 8, 9, 10]) {
                //i là vị trí cột
                workbook
                  .getActiveSheet()
                  .addSpan(
                    x.row,
                    i,
                    x.rowCount,
                    1,
                    window.GC.Spread.Sheets.SheetArea.viewport
                  )
                workbook
                  .getActiveSheet()
                  .getCell(x.row, i)
                  .vAlign(window.GC.Spread.Sheets.VerticalAlign.center)
              }
            }

            window.top?.toastr?.remove()

            //Finish
            workbook.resumePaint()
            workbook.resumeEvent()

            setIsExport(false)
          }
        )
      })
  }

  return (
    <div className="!overflow-x-hidden card h-100 timekeeping">
      <div className="card-header d-block p-20px min-h-125px min-h-md-auto">
        <div className="w-full d-flex justify-content-between flex-column flex-md-row">
          <h3 className="text-uppercase">
            <div className="d-flex align-items-baseline">
              <div
                className="cursor-pointer d-flex"
                onClick={() => goBack(navigate)}
              >
                <div className="w-20px">
                  <i className="ml-0 fa-regular fa-chevron-left vertical-align-middle text-muted"></i>
                </div>
                {isLoading ? 'Đang tải ...' : data?.FullName}
              </div>
              {!isLoading && (
                <span className="text-muted text-capitalize fw-500 font-size-sm pl-5px">
                  {data?.StockTitle || 'Cơ sở tổng ( Công ty )'}
                </span>
              )}
            </div>
          </h3>
          <div className="d-flex align-items-center justify-content-center mt-5px mt-md-0">
            <div className="position-relative">
              <DatePicker
                locale="vi"
                className="form-control form-control-solid fw-500"
                dateFormat={'MM/yyyy'}
                showMonthYearPicker
                selected={CrDate}
                onChange={date => setCrDate(date)}
              />
              <i className="top-0 right-0 pointer-events-none fa-regular fa-calendar-range position-absolute w-25px h-100 d-flex align-items-center font-size-md text-muted"></i>
            </div>
            <div className="ml-15px">
              <button
                type="button"
                className="h-[42px] bg-primary px-4 text-white border-0 rounded hover:opacity-90 transition-all"
                onClick={onExport}
                disabled={isExport}
              >
                Xuất Excel
              </button>
            </div>
            <div className="h-40px w-1px border-right mx-15px"></div>
            <Navbar />
          </div>
        </div>
      </div>
      <div className="p-0 card-body">
        <AutoResizer>
          {({ width, height }) => (
            <Table
              className="BaseTable--has-hover"
              fixed
              rowKey="Date"
              width={width}
              height={height}
              columns={columns}
              data={data?.Dates || []}
              rowHeight={100}
              ignoreFunctionInColumnCompare={false}
              disabled={isLoading}
              onEndReachedThreshold={300}
              rowClassName={rowClassName}
              // emptyRenderer={() =>
              //   !isLoading && (
              //     <div
              //       className="h-full d-flex justify-content-center align-items-center"
              //       style={{ fontSize: '15px' }}
              //     >
              //       Không có dữ liệu
              //     </div>
              //   )
              // }
              overlayRenderer={() =>
                isLoading || isFetching ? (
                  <div className="top-0 flex justify-center overlay-layer bg-dark-o-10 h-100 zindex-1001 overlay-block">
                    <div className="spinner spinner-primary"></div>
                  </div>
                ) : null
              }
              onScroll={({ scrollLeft }) => {
                const el = childCompRef.current.getRef()

                if (el?.current) {
                  el.current.scrollLeft = scrollLeft
                }
              }}
              footerHeight={110}
              footerRenderer={
                <RenderFooter
                  data={data?.Dates || []}
                  SalaryConfigMons={
                    data?.SalaryConfigMons ? data?.SalaryConfigMons[0] : null
                  }
                  refetch={refetch}
                  ref={childCompRef}
                />
              }
            />
          )}
        </AutoResizer>
      </div>
    </div>
  )
}

export default TimekeepingMember
