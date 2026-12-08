import React, { Fragment, useEffect, useMemo, useRef, useState } from 'react'
// import Navbar from '../../components/Navbar'
import { NumericFormat } from 'react-number-format'
import { NavLink, useNavigate } from 'react-router-dom'
import DatePicker from 'react-datepicker'
import Select, { components, createFilter } from 'react-select'
import { useSelector } from 'react-redux'
import worksheetApi from 'src/api/worksheet.api'
import { FastField, FieldArray, Form, Formik } from 'formik'
import clsx from 'clsx'
import 'react-base-table/styles.css'
import { useMutation, useQuery } from 'react-query'
import { Dropdown, Modal, OverlayTrigger, Tooltip } from 'react-bootstrap'
import PickerMachineCode from '../../components/Picker/PickerMachineCode'
import PickerTypeShift from '../../components/Picker/PickerTypeShift'
import Table, { AutoResizer } from 'react-base-table'
import {
  ArrowLeftOnRectangleIcon,
  ArrowRightOnRectangleIcon,
  BarsArrowDownIcon,
  BriefcaseIcon,
  MapPinIcon
} from '@heroicons/react/24/solid'
import Portal from 'react-overlays/cjs/Portal'
import { CheckInOutHelpers } from 'src/helpers/CheckInOutHelpers'
import {
  arrow,
  FloatingArrow,
  FloatingPortal,
  offset,
  useClick,
  useDismiss,
  useFloating,
  useInteractions,
  flip,
  autoUpdate
} from '@floating-ui/react'
import useWindowSize from 'src/hooks/useWindowSize'

import moment from 'moment'
import 'moment/locale/vi'
import WorksHelpers from 'src/helpers/WorksHelpers'
import PickerChangeStock from '../../components/Picker/PickerChangeStock'
import Swal from 'sweetalert2'
import { useRoles } from 'src/hooks/useRoles'
import ExcelHepers from 'src/helpers/ExcelHepers'
import PickerRatio from './components/PickerRatio'
import useFirebase from 'src/hooks/useFirebase'
import { ref, onValue, remove } from 'firebase/database'
import PickerAutoMarkOffday from './components/PickerAutoMarkOffday'
import { AsyncPaginate } from 'react-select-async-paginate'
import moreApi from 'src/api/more.api'
import PickerCheckWorkTrack from './components/PickerCheckWorkTrack'

moment.locale('vi')

const CalendarContainer = ({ children }) => {
  const el = document.getElementById('calendar-portal')

  return <Portal container={el}>{children}</Portal>
}

const safeParseJson = value => {
  if (!value) return null
  try {
    return JSON.parse(value)
  } catch (error) {
    console.error('Failed to parse work time config:', error)
    return null
  }
}

const PopoverCustom = ({ children, isHidden }) => {
  const [isOpen, setIsOpen] = useState(false)
  const arrowRef = useRef(null)
  const { x, y, refs, context } = useFloating({
    open: isOpen,
    onOpenChange: setIsOpen,
    placement: 'bottom',
    middleware: [
      offset(8),
      flip(),
      arrow({
        element: arrowRef
      })
    ],
    whileElementsMounted: autoUpdate
  })

  const click = useClick(context)
  const dismiss = useDismiss(context)

  const { getReferenceProps, getFloatingProps } = useInteractions([
    click,
    dismiss
  ])

  if (isHidden) return <></>

  return (
    <>
      <button
        type="button"
        className="border !w-8 !h-8 md:!w-11 md:!h-11 !rounded-full flex items-center justify-center after:hidden !p-0 !text-[#7e8299] relative"
        ref={refs.setReference}
        {...getReferenceProps()}
      >
        <i className="fa-regular fa-gear text-[13px] md:text-[15px]"></i>
      </button>
      {isOpen && (
        <FloatingPortal>
          <div
            className="fixed"
            style={{
              top: y ?? 0,
              left: x ?? 0,
              zIndex: 1009
            }}
            ref={refs.setFloating}
            {...getFloatingProps()}
          >
            {children({
              onClose: () => setIsOpen(false)
            })}
            <FloatingArrow
              className="fill-white"
              ref={arrowRef}
              context={context}
            />
          </div>
        </FloatingPortal>
      )}
    </>
  )
}

const SelectTooltip = ({ title, children }) => {
  const wrapperRef = useRef(null)
  const [visible, setVisible] = useState(false)
  const [position, setPosition] = useState({ top: 0, left: 0 })

  const updatePosition = () => {
    if (!wrapperRef.current) return
    const rect = wrapperRef.current.getBoundingClientRect()

    setPosition({
      top: rect.top - 8,
      left: rect.left + rect.width / 2
    })
  }

  const showTooltip = () => {
    if (!title) return
    updatePosition()
    setVisible(true)
  }

  const hideTooltip = () => setVisible(false)

  useEffect(() => {
    if (!visible) return

    const syncPosition = () => updatePosition()

    window.addEventListener('resize', syncPosition)
    window.addEventListener('scroll', syncPosition, true)

    return () => {
      window.removeEventListener('resize', syncPosition)
      window.removeEventListener('scroll', syncPosition, true)
    }
  }, [visible])

  return (
    <>
      <div
        ref={wrapperRef}
        onMouseEnter={showTooltip}
        onMouseLeave={hideTooltip}
        onFocusCapture={hideTooltip}
        onMouseDownCapture={hideTooltip}
      >
        {children}
      </div>
      {visible && (
        <FloatingPortal>
          <div
            className="fixed pointer-events-none rounded bg-[#1f2937] px-2 py-1 text-xs font-medium text-white shadow"
            style={{
              top: position.top,
              left: position.left,
              transform: 'translate(-50%, -100%)',
              zIndex: 1080
            }}
          >
            {title}
          </div>
        </FloatingPortal>
      )}
    </>
  )
}

function capitalizeVietnamese(str) {
  return str
    .toLowerCase()
    .split(' ')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
}

const listHoursWorkFn = () => {
  let listHours = [
    {
      Title: 'CTV: Theo giờ',
      label: 'CTV: Theo giờ',
      Value: `CTV-THEO-GIO`,
      value: `CTV-THEO-GIO`,
      SubTitle: `CTV: Theo giờ`,
      TimeTitle: `CTV: Theo giờ`,
      hiddenTime: true
      //CrValue: 60
    }
  ]
  // for (let i = 1; i <= 24; i++) {
  //   listHours.push({
  //     Title: `${i * 30} phút (${(i * 30) / 60} tiếng)`,
  //     label: `CTV: ${i * 30} phút (${(i * 30) / 60} tiếng)`,
  //     Value: (i * 30) / 60,
  //     value: `CTV-` + (i * 30) / 60,
  //     SubTitle: `(${(i * 30) / 60} giờ)`,
  //     TimeTitle: `${i * 30} phút`,
  //     hiddenTime: true,
  //     CrValue: (i * 30) / 60
  //   })
  // }
  return listHours
}

var listHoursWork = listHoursWorkFn()
const matchWorkTimeOption = createFilter({
  ignoreCase: true,
  ignoreAccents: true,
  stringify: ({ label, value }) => `${label} ${value}`.normalize('NFC')
})

const SelectWorkTime = ({ rowData, WorkTrack, ...props }) => {
  async function loadOptions(search, loadedOptions, { page }) {
    let AuthWorkTimeSetting = rowData?.WorkTimeSetting
      ? JSON.parse(rowData?.WorkTimeSetting)
      : null
    let { data } = await moreApi.getNameConfig('calamviecconfig,congcaconfig')
    let WorkOptionsRoster = null
    // if (window.top?.GlobalConfig?.Admin?.roster) {
    //   let { data: rsRoster } = await worksheetApi.getRoster({
    //     pi: 1,
    //     filter: {
    //       Mon: moment(CrDate).format('YYYY-MM'),
    //       Status: '',
    //       StockID: StockID
    //     }
    //   })

    //   if (rsRoster?.items && rsRoster?.items?.length > 0) {
    //     let { Data } = rsRoster?.items[0]
    //     let CrRoster = Data?.Users
    //       ? Data?.Users?.find(x => x.UserID === UserID)
    //       : null

    //     let CrRosterDate = CrRoster?.Dates
    //       ? CrRoster?.Dates?.find(
    //           x =>
    //             moment(x.Date, 'YYYY-MM-DD').format('YYYY-MM-DD') ===
    //             moment(CrDate).format('YYYY-MM-DD')
    //         )
    //       : null
    //     WorkOptionsRoster = CrRosterDate?.WorkShiftType || null
    //   }
    // }

    let rsConfigs = {
      WorkTimes:
        data.data &&
        data.data.filter(x => x.Name === 'calamviecconfig').length > 0
          ? data.data.filter(x => x.Name === 'calamviecconfig')[0].Value
          : null,
      WorkShifts:
        data.data && data.data.filter(x => x.Name === 'congcaconfig').length > 0
          ? data.data.filter(x => x.Name === 'congcaconfig')[0].Value
          : null,
      WorkOptionsRoster
    }

    let WorkTimeSetting = safeParseJson(rsConfigs.WorkTimes)
    let WorkTimeToday = null

    if (WorkTimeSetting && AuthWorkTimeSetting?.ShiftID) {
      let indexWorkTime = WorkTimeSetting.findIndex(
        x => x.ID === AuthWorkTimeSetting?.ShiftID
      )

      if (indexWorkTime > -1) {
        let { Days, flexible, Options, Title } = WorkTimeSetting[indexWorkTime]
        if (flexible) {
          WorkTimeToday = {
            Title,
            flexible,
            Options,
            SalaryHours: AuthWorkTimeSetting?.SalaryHours || 0
          }
        } else if (Days && Days.length > 0) {
          WorkTimeToday = {
            Title,
            Options: Days.map(x => ({
              ...x,
              label: x.Title,
              value: x.Value
            })),
            SalaryHours: AuthWorkTimeSetting?.SalaryHours || 0
          }
        }
      } else {
        let flexibleIndex = WorkTimeSetting.findIndex(x => x.flexible)
        if (flexibleIndex > -1) {
          let { flexible, Options, Title } = WorkTimeSetting[flexibleIndex]
          WorkTimeToday = {
            Title,
            flexible,
            Options,
            SalaryHours: AuthWorkTimeSetting?.SalaryHours || 0
          }
        }
      }
    }

    // if (
    //   window.top?.GlobalConfig?.Admin?.roster &&
    //   WorkTimeToday?.flexible &&
    //   AuthWorkTimeSetting?.ShiftName &&
    //   AuthWorkTimeSetting?.ShiftName.toUpperCase().includes('ROSTER')
    // ) {
    //   WorkTimeToday.Options = WorkOptionsRoster
    // }

    let Options = []
    const workTimeOptions = WorkTimeToday?.Options || []

    if (window.top?.GlobalConfig?.APP?.isTimekeepingHour) {
      if (workTimeOptions.length > 0) {
        Options.push({
          label: AuthWorkTimeSetting?.ShiftName,
          options: workTimeOptions.map(x => ({
            ...x,
            label:
              capitalizeVietnamese(x.Title) + ` (${x.TimeFrom} - ${x.TimeTo})`,
            value: x.Title + '-' + x.Value
          }))
        })
      }
      Options.push({
        label: 'Cộng tác viên',
        options: listHoursWork
      })
      // else {
      //   Options.push({
      //     label: 'Cộng tác viên',
      //     options: listHoursWork
      //   })
      // }
    } else {
      if (workTimeOptions.length > 0) {
        Options = [
          {
            label: AuthWorkTimeSetting?.ShiftName,
            options: workTimeOptions.map(x => ({
              ...x,
              label:
                capitalizeVietnamese(x.Title) +
                ` (${x.TimeFrom} - ${x.TimeTo})`,
              value: x.Title + '-' + x.Value
            }))
          }
        ]
      }
    }

    const query = search.trim().normalize('NFC')
    if (query) {
      Options = Options.map(group => ({
        ...group,
        options: group.options.filter(option =>
          matchWorkTimeOption(
            { label: option.label, value: option.value, data: option },
            query
          )
        )
      })).filter(group => group.options.length > 0)
    }

    return {
      options: Options,
      hasMore: false,
      additional: {
        page: 1
      }
    }
  }

  return (
    <AsyncPaginate
      debounceTimeout={600}
      noOptionsMessage={() => 'Không thấy ca làm việc.'}
      loadOptions={loadOptions}
      cacheUniqs={[rowData?.WorkTimeSetting]}
      additional={{
        page: 1
      }}
      components={{
        Control: ({ children, ...rest }) => (
          <components.Control {...rest}>
            <BriefcaseIcon className="!text-gray-300 w-5 ml-1" />
            {children}
          </components.Control>
        )
      }}
      isClearable
      menuPosition="fixed"
      className="select-control"
      classNamePrefix="select"
      placeholder="Chọn ca"
      menuPortalTarget={document.body}
      {...props}
    />
  )
}

const WorkTimeSelectWithTooltip = ({
  field,
  form,
  rowData,
  rowIndex,
  index,
  date
}) => {
  const hasValue = Boolean(field.value?.value)
  const tooltipTitle = hasValue ? field.value?.label || '' : ''

  return (
    <SelectTooltip title={tooltipTitle}>
      <SelectWorkTime
        rowData={rowData}
        WorkTrack={date?.WorkTrack}
        isDisabled={
          date?.isFinish
          //date?.isFinish || date?.WorkTrack?.Info?.ShiftWork?.isDisabled
        }
        value={hasValue ? field.value : null}
        onChange={otp =>
          form.setFieldValue(
            `list[${rowIndex}].Dates[${index}].WorkTrack.Info.ShiftWork`,
            otp
          )
        }
      />
    </SelectTooltip>
  )
}

const StockSelectWithTooltip = ({
  field,
  form,
  rowIndex,
  index,
  date,
  StocksNew
}) => {
  const hasValue = Boolean(field.value)
  const tooltipTitle = hasValue ? field.value?.label || '' : ''

  return (
    <SelectTooltip title={tooltipTitle}>
      <Select
        components={{
          Control: ({ children, ...rest }) => (
            <components.Control {...rest}>
              <MapPinIcon className="!text-gray-300 w-5 ml-1" />
              {children}
            </components.Control>
          )
        }}
        isDisabled={date?.isFinish}
        isClearable={false}
        menuPortalTarget={document.body}
        options={StocksNew}
        className="select-control"
        classNamePrefix="select"
        placeholder="Chọn cơ sở"
        menuPosition="fixed"
        value={field.value}
        onChange={otp =>
          form.setFieldValue(
            `list[${rowIndex}].Dates[${index}].WorkTrack.Stock`,
            otp
          )
        }
      />
    </SelectTooltip>
  )
}

let isHidden =
  window.top?.Info?.Groups &&
  window.top?.Info?.Groups.length > 0 &&
  window.top?.Info?.Groups.findIndex(
    x => x.Title.toUpperCase().indexOf('CHẤM CÔNG') > -1
  ) > -1

function TimekeepingHome(props) {
  const navigate = useNavigate()
  const { CrStockID, rightTree, FirebaseApp, Stocks } = useSelector(
    ({ auth }) => ({
      Stocks: auth?.Info?.Stocks || [],
      rightsSum: auth?.Info?.rightsSum?.cong_ca || {},
      CrStockID: auth?.Info?.CrStockID,
      rightTree: auth?.Info?.rightTree,
      FirebaseApp: auth?.FirebaseApp
    })
  )

  const firebase = useFirebase(FirebaseApp)

  const database = firebase.db

  const [StocksList, setStocksList] = useState([])
  const [CrDate, setCrDate] = useState(new Date())
  const [visible, setVisible] = useState(false)
  const [filters, setFilters] = useState({
    From: '',
    To: '',
    StockID: '',
    key: ''
  })
  const [isExport, setIsExport] = useState(false)
  const { width } = useWindowSize()
  const typingTimeoutRef = useRef(null)

  const [changed, setChanged] = useState(false)

  const { usrmng, cong_ca, adminTools_byStock } = useRoles({
    nameRoles: ['usrmng', 'cong_ca', 'adminTools_byStock'],
    useAuth: { RightTree: rightTree, CrStocks: { ID: CrStockID } }
  })

  useEffect(() => {
    if (cong_ca?.hasRight) {
      let newStocks = cong_ca?.StockRoles

      if (cong_ca?.IsStocks) {
        newStocks = [
          {
            label: 'Tất cả',
            value: ''
          },
          {
            label: 'Hệ thống',
            value: 778,
            ID: 778,
            Title: 'Hệ thống'
          },
          ...newStocks
        ]
      }
      if (!CrStockID) {
        setFilters(prevState => ({
          ...prevState,
          StockID: newStocks[0]
        }))
      } else {
        setFilters(prevState => ({
          ...prevState,
          StockID: newStocks.filter(o => o.ID === CrStockID)[0]
        }))
      }

      setStocksList(
        newStocks.map(x => ({
          ...x,
          label: x.value === 778 ? 'Cơ sở tổng ( Công ty )' : x.label
        }))
      )
    }

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cong_ca?.hasRight])

  useEffect(() => {
    setFilters(prevState => ({
      ...prevState,
      From: CrDate ? moment(CrDate).format('DD/MM/YYYY') : '',
      To: CrDate ? moment(CrDate).format('DD/MM/YYYY') : ''
    }))
  }, [CrDate])

  const Configs = useQuery({
    queryKey: ['ConfigsTimekeeping'],
    queryFn: async () => {
      let { data } = await moreApi.getNameConfig('calamviecconfig,congcaconfig')
      let rsConfigs = {
        WorkTimes:
          data.data &&
          data.data.filter(x => x.Name === 'calamviecconfig').length > 0
            ? data.data.filter(x => x.Name === 'calamviecconfig')[0].Value
            : null,
        WorkShifts:
          data.data &&
          data.data.filter(x => x.Name === 'congcaconfig').length > 0
            ? data.data.filter(x => x.Name === 'congcaconfig')[0].Value
            : null,
        WorkOptionsRoster: null
      }
      return {
        ...rsConfigs,
        WorkTimes: safeParseJson(rsConfigs.WorkTimes),
        WorkShifts: safeParseJson(rsConfigs.WorkShifts) || {
          DI_MUON: [],
          DI_SOM: [],
          VE_MUON: [],
          VE_SOM: []
        },
        WorkOptionsRoster: safeParseJson(rsConfigs.WorkOptionsRoster)
      }
    }
  })

  const isConfigsFetched = Configs.isFetched

  const getDayIndex = date => {
    return moment(date).isoWeekday() - 1
  }

  const getShiftWork = ({ WorkToday, WorkTimeSetting, date, item }) => {
    if (WorkToday?.hiddenTime) {
      // let Value = WorkToday.CrValue
      // if (WorkToday?.TotalTime > 0) {
      //   Value = WorkToday?.TotalTime / 60
      // }
      return {
        Title: 'CTV: Theo giờ',
        label: 'CTV: Theo giờ',
        Value: `CTV-THEO-GIO`,
        value: `CTV-THEO-GIO`,
        SubTitle: `CTV: Theo giờ`,
        TimeTitle: `CTV: Theo giờ`,
        hiddenTime: true
        // Title: `${Value * 60} phút (${Value} tiếng)`,
        // label: `CTV: ${Value * 60} phút (${Value} tiếng)`,
        // Value: Value,
        // value: `CTV-` + Value,
        // SubTitle: `(${Value} giờ)`,
        // TimeTitle: `${Value * 60} phút`,
        // hiddenTime: true,
        // CrValue: Value
      }
    }

    if (Configs?.data?.WorkTimes) {
      let index = Configs?.data?.WorkTimes.findIndex(
        x => x.ID === WorkTimeSetting?.ShiftID
      )

      if (index > -1) {
        if (Configs?.data?.WorkTimes[index].flexible) {
          if (WorkToday) {
            let i = Configs?.data?.WorkTimes[index].Options?.findIndex(
              item =>
                (item.Title === WorkToday?.Title &&
                  item.TimeTo === WorkToday?.TimeTo) ||
                (item.Title === WorkToday?.Title &&
                  item.TimeFrom === WorkToday?.TimeFrom)
            )

            if (i > -1) {
              return {
                ...Configs?.data?.WorkTimes[index]?.Options[i],
                label:
                  capitalizeVietnamese(
                    Configs?.data?.WorkTimes[index]?.Options[i]?.Title
                  ) +
                  ` (${Configs?.data?.WorkTimes[index]?.Options[i]?.TimeFrom} - ${Configs?.data?.WorkTimes[index]?.Options[i]?.TimeTo})`,
                value:
                  Configs?.data?.WorkTimes[index]?.Options[i]?.Title +
                  '-' +
                  Configs?.data?.WorkTimes[index]?.Options[i]?.Value
              }
            }
          }
        } else {
          let datIndex = WorkToday?.index || getDayIndex(date.Date)

          let i = Configs?.data?.WorkTimes[index]?.Days?.findIndex(
            item => Number(item.index) === Number(datIndex)
          )

          if (i > -1) {
            return {
              ...Configs?.data?.WorkTimes[index]?.Days[i],
              label:
                capitalizeVietnamese(
                  Configs?.data?.WorkTimes[index]?.Days[i]?.Title
                ) +
                ` (${Configs?.data?.WorkTimes[index]?.Days[i]?.TimeFrom} - ${Configs?.data?.WorkTimes[index]?.Days[i]?.TimeTo})`,
              value:
                Configs?.data?.WorkTimes[index]?.Days[i]?.Title +
                '-' +
                Configs?.data?.WorkTimes[index]?.Days[i]?.Value,
              isDisabled: true
            }
          }
        }
      } else {
        //Chưa setup công ca
        return {
          isDisabled: true
        }
      }
    }
    return null
  }

  let CrStock = Stocks?.find(x => x.ID === Number(CrStockID))
  const formikRef = useRef(null)

  const { isLoading, isFetching, refetch, ...ListWorkSheet } = useQuery({
    queryKey: ['ListWorkSheet', filters],
    queryFn: async () => {
      const newObj = {
        ...filters,
        From: filters.From,
        To: filters.To,
        StockID: filters.StockID ? filters.StockID.ID : ''
      }

      const { data } = await worksheetApi.getAllWorkSheet(newObj)

      return data?.list
        ? {
            list: data.list.map(item => {
              let WorkTimeSetting = item?.WorkTimeSetting
                ? JSON.parse(item?.WorkTimeSetting)
                : null
              return {
                ...item,
                Dates: item.Dates
                  ? item.Dates.map(date => ({
                      ...date,
                      WorkTrack: date?.WorkTrack
                        ? {
                            ...date?.WorkTrack,
                            Stock: date?.WorkTrack?.StockID
                              ? {
                                  label:
                                    date?.WorkTrack?.StockID === 778
                                      ? 'Cơ sở tổng ( Công ty )'
                                      : date?.WorkTrack?.StockTitle,
                                  value: date?.WorkTrack?.StockID
                                }
                              : null,
                            Info: date?.WorkTrack?.Info
                              ? {
                                  ...date?.WorkTrack?.Info,
                                  TimekeepingType:
                                    CheckInOutHelpers.getTimekeepingType(
                                      date?.WorkTrack?.Info
                                    ).Option,
                                  TimekeepingTypeValue:
                                    CheckInOutHelpers.getTimekeepingType(
                                      date?.WorkTrack?.Info
                                    ).Value,
                                  Type: date?.WorkTrack?.Info?.Type
                                    ? {
                                        label:
                                          date?.WorkTrack?.Info?.Type ===
                                          'CA_NHAN'
                                            ? 'Việc cá nhân'
                                            : 'Việc công ty',
                                        value: date?.WorkTrack?.Info?.Type
                                      }
                                    : '',
                                  Desc: date?.WorkTrack?.Info?.Desc || '',
                                  CountWork: date?.WorkTrack?.Info?.WorkToday
                                    ?.hiddenTime
                                    ? 0
                                    : date?.WorkTrack?.Info?.CheckOut?.WorkToday
                                    ? date?.WorkTrack?.Info?.CheckOut?.WorkToday
                                        ?.Value
                                    : date?.WorkTrack?.Info?.WorkToday?.Value ||
                                      0,
                                  Note: date?.WorkTrack?.Info?.Note || '',
                                  CheckOut: {
                                    TimekeepingType:
                                      CheckInOutHelpers.getTimekeepingType(
                                        date?.WorkTrack?.Info?.CheckOut
                                      ).Option,
                                    TimekeepingTypeValue:
                                      CheckInOutHelpers.getTimekeepingType(
                                        date?.WorkTrack?.Info?.CheckOut
                                      ).Value,
                                    Type: date?.WorkTrack?.Info?.CheckOut?.Type
                                      ? {
                                          label:
                                            date?.WorkTrack?.Info?.CheckOut
                                              ?.Type === 'CA_NHAN'
                                              ? 'Việc cá nhân'
                                              : 'Việc công ty',
                                          value:
                                            date?.WorkTrack?.Info?.CheckOut
                                              ?.Type
                                        }
                                      : '',
                                    Desc:
                                      date?.WorkTrack?.Info?.CheckOut?.Desc ||
                                      ''
                                  },
                                  WorkToday: {
                                    ...date?.WorkTrack?.Info?.WorkToday
                                  },
                                  ShiftWork: getShiftWork({
                                    WorkToday: date?.WorkTrack?.Info?.WorkToday,
                                    WorkTimeSetting,
                                    date
                                  })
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
                                  },
                                  WorkToday: {
                                    Value: ''
                                  },
                                  ShiftWork: getShiftWork({
                                    WorkToday: date?.WorkTrack?.Info?.WorkToday,
                                    WorkTimeSetting,
                                    date
                                  })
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
                              },
                              ShiftWork: getShiftWork({
                                WorkToday: null,
                                WorkTimeSetting,
                                date
                              })
                            },
                            Stock: CrStock
                              ? {
                                  ...CrStock,
                                  label: CrStock?.Title,
                                  value: CrStock?.ID
                                }
                              : null
                          },
                      isFinish:
                        (item?.End &&
                          item?.End?.Info &&
                          Boolean(item?.End?.Info?.LUONG)) ||
                        false
                    }))
                  : []
              }
            })
          }
        : { list: [] }
    },
    onSuccess: () => {
      setChanged(false)
    },
    enabled: Boolean(
      isConfigsFetched && filters.StockID && filters.From && filters.To
    ),
    keepPreviousData: true
  })

  useEffect(() => {
    if (!database) return

    const adminRef = ref(database, 'admincc/')
    let isInitial = true
    let debounceTimer = null

    const unsubscribe = onValue(adminRef, snapshot => {
      if (!snapshot.exists() || filters?.From !== moment().format('DD/MM/YYYY'))
        return

      const isInitialSnapshot = isInitial
      isInitial = false

      // Debounce: chỉ gọi refetch sau 500ms kể từ thay đổi cuối
      if (debounceTimer) clearTimeout(debounceTimer)
      debounceTimer = setTimeout(async () => {
        //console.log('Có dữ liệu mới:', snapshot.val())
        try {
          await remove(adminRef)
          //console.log('Đã xoá toàn bộ dữ liệu admincc/')
        } catch (error) {
          console.error('Không thể xoá dữ liệu admincc:', error)
          return
        }

        if (isInitialSnapshot) return

        //refetch()
        window?.top?.toastr?.warning?.('Có nhân viên chấm công mới.')
        setChanged(true)
      }, 1000)
    })

    return () => {
      unsubscribe()
      if (debounceTimer) clearTimeout(debounceTimer)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [database, filters.From])

  const resetMutation = useMutation({
    mutationFn: async body => {
      let data = await worksheetApi.resetPwd(body)
      await refetch()
      return data
    }
  })

  const onResetPwd = user => {
    if (!usrmng?.hasRight) {
      window.top.toastr.error('Bạn không có quyền reset mật khẩu.', '', {
        timeOut: 1500
      })
      return
    }
    Swal.fire({
      customClass: {
        confirmButton: '!bg-primary'
      },
      title: 'Xác nhận reset mật khẩu ?',
      html: `Mật khẩu sẽ tự động reset thành <span class="text-danger font-semibold">1234</span.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Thực hiện Reset',
      cancelButtonText: 'Đóng',
      reverseButtons: true,
      showLoaderOnConfirm: true,
      preConfirm: async () => {
        const data = await resetMutation.mutateAsync({
          reset: [
            {
              UserName: user.UserName,
              Password: '1234'
            }
          ]
        })
        return data
      },
      allowOutsideClick: () => !Swal.isLoading()
    }).then(result => {
      if (result.isConfirmed) {
        window.top.toastr.success('Reset mật khẩu thành công.', '', {
          timeOut: 800
        })
      }
    })
  }

  const columns = useMemo(
    () => [
      {
        width: width > 767 ? 300 : 120,
        title: 'Nhân viên',
        key: 'User.FullName',
        sortable: false,
        frozen: 'left',
        cellRenderer: ({ rowData }) => (
          <div className="flex items-center w-full h-full">
            <div className="flex-1">
              <NavLink
                to={`/bang-cham-cong/${rowData.UserID}?CrDate=${moment(
                  CrDate
                ).format('DD/MM/YYYY')}&StockID=${rowData.StockID}`}
                className="font-semibold text-black text-name text-decoration-none text-[12px] md:text-[15px] text-capitalize d-block pr-15px"
              >
                <div>{rowData.FullName}</div>

                {/* {rowData.Dates.map((date, i) => (
                  <Fragment key={i}>
                    {date.WorkTrack?.Info?.WorkToday?.Title && (
                      <div className="text-[12px] text-muted">
                        {date.WorkTrack?.Info?.WorkToday?.Title} (
                        {date.WorkTrack?.Info?.WorkToday?.TimeFrom ? (
                          <>
                            {date.WorkTrack?.Info?.WorkToday?.TimeFrom} -{' '}
                            {date.WorkTrack?.Info?.WorkToday?.TimeTo}
                          </>
                        ) : (
                          <>Theo giờ</>
                        )}
                        )
                      </div>
                    )}
                  </Fragment>
                ))} */}
              </NavLink>

              {rowData.Dates.map((date, i) => (
                <PickerChangeStock key={i} rowData={rowData} refetch={refetch}>
                  {({ open }) => (
                    <div onClick={() => !isHidden && open()}>
                      {(date.WorkTrack?.StockID &&
                        date.WorkTrack?.StockID !== rowData.StockID) ||
                      (date.WorkTrack?.StockID &&
                        date.WorkTrack?.Stock?.value &&
                        date.WorkTrack?.Stock?.value !== rowData.StockID) ? (
                        <div className="text-danger text-[13px] font-medium mt-1 cursor-pointer">
                          <span className="pr-2">Khác điểm :</span>

                          {date.WorkTrack?.StockID === 778
                            ? 'Cơ sở tổng ( Công ty )'
                            : date.WorkTrack?.StockTitle ||
                              date.WorkTrack?.Stock?.label ||
                              'Không xác định'}
                        </div>
                      ) : (
                        <>
                          {/* {date.WorkTrack?.CheckIn ? (
                            <div className="text-muted text-[13px] font-medium mt-1 cursor-pointer">
                              Đúng điểm
                            </div>
                          ) : (
                            ''
                          )} */}
                        </>
                      )}
                    </div>
                  )}
                </PickerChangeStock>
              ))}
            </div>
            <PopoverCustom isHidden={isHidden}>
              {({ onClose }) => (
                <div className="bg-white shadow-lg py-2.5 min-w-[250px]">
                  <div className="px-3 border-bottom pb-2.5 mb-2.5 pt-1.5">
                    <div className="mb-2 font-semibold">
                      Thông tin đăng nhập (#{rowData?.UserID})
                    </div>
                    <div>
                      <div className="font-light text-muted">Tài khoản</div>
                      <div className="font-medium">{rowData?.UserName}</div>
                    </div>
                  </div>
                  {
                    <PickerTypeShift item={rowData}>
                      {({ open }) => (
                        <div
                          className="text-[#3f4254] py-2.5 px-3 hover:bg-[#f3f6f9] cursor-pointer"
                          onClick={() => {
                            open()
                            //onClose()
                          }}
                        >
                          Loại công ca
                        </div>
                      )}
                    </PickerTypeShift>
                  }
                  {
                    <PickerMachineCode item={rowData}>
                      {({ open }) => (
                        <div
                          className="text-[#3f4254] py-2.5 px-3 hover:bg-[#f3f6f9] cursor-pointer"
                          onClick={() => {
                            open()
                            //onClose()
                          }}
                        >
                          Mã máy
                        </div>
                      )}
                    </PickerMachineCode>
                  }
                  <div
                    className={clsx(
                      'text-danger py-2.5 px-3 hover:bg-[#f3f6f9] cursor-pointer',
                      !usrmng?.hasRight && 'opacity-40'
                    )}
                    onClick={() => {
                      if (window.top?.Info?.User?.UserName !== 'admin') {
                        window?.top?.toastr?.error(
                          'Bạn không có quyền reset mật khẩu.',
                          '',
                          {
                            timeOut: 1500
                          }
                        )
                        return
                      }
                      onResetPwd(rowData)
                    }}
                  >
                    Reset mật khẩu
                  </div>
                </div>
              )}
            </PopoverCustom>
          </div>
        ),
        headerRenderer: () => {
          return (
            <div className="flex items-center justify-between w-full h-full">
              <div className="uppercase">Nhân viên</div>
              {/* <div
                onClick={() => {
                  if (!usrmng?.hasRight) {
                    window.top.toastr.error('Bạn không có quyền.', '', {
                      timeOut: 1500
                    })
                  } else {
                    window.top?.createUserIframe &&
                      window.top?.createUserIframe({
                        StockID: filters?.StockID?.ID,
                        refetch
                      })
                  }
                }}
                className={clsx(
                  'flex items-center justify-center w-12 h-full cursor-pointer text-primary',
                  !usrmng?.hasRight && 'opacity-40'
                )}
              >
                <PlusIcon className="w-6" />
              </div> */}
            </div>
          )
        }
      },
      {
        width: 300,
        title: 'Cơ sở / Loại ca',
        sortable: false,
        key: 'Stock/Type',
        cellRenderer: ({ rowData, rowIndex }) => {
          let StocksNew = StocksList.filter(x => x.value).filter(x =>
            !window.top?.GlobalConfig?.Admin?.Chamcong_Coso_tong
              ? Number(x.value) !== 778
              : true
          )
          return (
            <>
              <FieldArray
                name={`list[${rowIndex}].Dates`}
                render={() => (
                  <>
                    {rowData.Dates.map((date, index) => (
                      <div className="w-full" key={index}>
                        <div className="w-full relative mb-2 last:!mb-0">
                          <FastField
                            name={`list[${rowIndex}].Dates[${index}].WorkTrack.Stock`}
                            meta={{
                              update: date?.isFinish
                            }}
                            shouldUpdate={() => (nextProps, currentProps) =>
                              nextProps.meta?.update !==
                              currentProps.meta?.update}
                          >
                            {({ field, form, meta }) => (
                              <StockSelectWithTooltip
                                field={field}
                                form={form}
                                rowIndex={rowIndex}
                                index={index}
                                date={date}
                                StocksNew={StocksNew}
                              />
                            )}
                          </FastField>
                        </div>
                        <div className="w-full relative mb-2 last:!mb-0">
                          <FastField
                            name={`list[${rowIndex}].Dates[${index}].WorkTrack.Info.ShiftWork`}
                            meta={{
                              update: date?.isFinish
                            }}
                            shouldUpdate={() => (nextProps, currentProps) =>
                              nextProps.meta?.update !==
                              currentProps.meta?.update}
                          >
                            {({ field, form, meta }) => (
                              <WorkTimeSelectWithTooltip
                                field={field}
                                form={form}
                                rowData={rowData}
                                rowIndex={rowIndex}
                                index={index}
                                date={date}
                              />
                            )}
                          </FastField>
                        </div>
                      </div>
                    ))}
                  </>
                )}
              />
            </>
          )
        },
        hidden: window.top?.GlobalConfig?.Timekeeping?.Version === 1
      },
      {
        width: !window.top?.GlobalConfig?.Admin?.checkout_time_checkin
          ? width > 767
            ? 130
            : 140
          : 200,
        title: 'Vào / Ra',
        key: 'CheckIn/CheckOut',
        sortable: false,
        cellRenderer: ({ rowData, rowIndex }) => (
          <>
            <FieldArray
              name={`list[${rowIndex}].Dates`}
              render={() => (
                <>
                  {rowData.Dates.map((date, index) => (
                    <div className="w-full" key={index}>
                      <div className="relative mb-2 last:!mb-0">
                        <FastField
                          name={`list[${rowIndex}].Dates[${index}].WorkTrack.CheckIn`}
                          meta={{
                            update: date?.isFinish
                          }}
                          shouldUpdate={() => (nextProps, currentProps) =>
                            nextProps.meta?.update !==
                            currentProps.meta?.update}
                        >
                          {({ field, form, meta }) => (
                            <DatePicker
                              disabled={date?.isFinish}
                              selected={
                                field?.value ? new Date(field?.value) : null
                              }
                              onChange={val => {
                                if (
                                  window.top?.GlobalConfig?.Admin
                                    ?.checkout_time_checkin
                                ) {
                                  form.setFieldValue(
                                    `list[${rowIndex}].Dates[${index}].WorkTrack.CheckIn`,
                                    val || ''
                                  )
                                } else {
                                  form.setFieldValue(
                                    `list[${rowIndex}].Dates[${index}].WorkTrack.CheckIn`,
                                    val
                                      ? moment(date.Date)
                                          .set({
                                            hour: moment(val).get('hour'),
                                            minute: moment(val).get('minute'),
                                            second: moment(val).get('second')
                                          })
                                          .toDate()
                                      : ''
                                  )
                                }
                              }}
                              className="form-control w-full !font-medium text-success"
                              dateFormat={
                                window.top?.GlobalConfig?.Admin
                                  ?.checkout_time_checkin
                                  ? 'HH:mm dd/MM/yyyy'
                                  : 'HH:mm'
                              }
                              timeFormat="HH:mm"
                              showTimeSelectOnly={
                                window.top?.GlobalConfig?.Admin
                                  ?.checkout_time_checkin
                                  ? false
                                  : true
                              }
                              showTimeSelect
                              timeIntervals={5}
                              popperContainer={CalendarContainer}
                              placeholderText="--:--"
                            />
                          )}
                        </FastField>
                        <ArrowLeftOnRectangleIcon className="w-6 absolute right-2 top-2/4 -translate-y-2/4 !text-success pointer-events-none" />
                      </div>
                      <div className="relative mb-2 last:!mb-0">
                        <FastField
                          name={`list[${rowIndex}].Dates[${index}].WorkTrack.CheckOut`}
                          meta={{
                            update: date?.isFinish
                          }}
                          shouldUpdate={() => (nextProps, currentProps) =>
                            nextProps.meta?.update !==
                            currentProps.meta?.update}
                        >
                          {({ field, form, meta }) => (
                            <DatePicker
                              disabled={date?.isFinish}
                              selected={
                                field?.value ? new Date(field?.value) : null
                              }
                              onChange={val => {
                                if (
                                  window.top?.GlobalConfig?.Admin
                                    ?.checkout_time_checkin
                                ) {
                                  form.setFieldValue(
                                    `list[${rowIndex}].Dates[${index}].WorkTrack.CheckOut`,
                                    val || ''
                                  )
                                } else {
                                  form.setFieldValue(
                                    `list[${rowIndex}].Dates[${index}].WorkTrack.CheckOut`,
                                    val
                                      ? moment(date.Date)
                                          .set({
                                            hour: moment(val).get('hour'),
                                            minute: moment(val).get('minute'),
                                            second: moment(val).get('second')
                                          })
                                          .toDate()
                                      : ''
                                  )
                                }
                              }}
                              className="form-control w-full !font-medium text-danger"
                              dateFormat={
                                window.top?.GlobalConfig?.Admin
                                  ?.checkout_time_checkin
                                  ? 'HH:mm dd/MM/yyyy'
                                  : 'HH:mm'
                              }
                              timeFormat="HH:mm"
                              showTimeSelectOnly={
                                window.top?.GlobalConfig?.Admin
                                  ?.checkout_time_checkin
                                  ? false
                                  : true
                              }
                              showTimeSelect
                              timeIntervals={5}
                              popperContainer={CalendarContainer}
                              placeholderText="--:--"
                            />
                          )}
                        </FastField>
                        <ArrowRightOnRectangleIcon className="w-6 absolute right-2 top-2/4 -translate-y-2/4 !text-danger pointer-events-none" />
                      </div>
                    </div>
                  ))}
                </>
              )}
            />
          </>
        )
      },

      {
        width: width > 767 ? 220 : 220,
        title: 'Loại',
        key: 'TimeKeepingType',
        sortable: false,
        cellRenderer: ({ rowData, rowIndex }) => (
          <>
            <FieldArray
              name={`list[${rowIndex}].Dates`}
              render={() => (
                <>
                  {rowData.Dates.map((date, index) => (
                    <div className="w-full" key={index}>
                      <div className="w-full relative mb-2 last:!mb-0">
                        <FastField
                          name={`list[${rowIndex}].Dates[${index}].WorkTrack.Info.TimekeepingType`}
                          meta={{
                            update: date?.isFinish
                          }}
                          shouldUpdate={() => (nextProps, currentProps) =>
                            nextProps.meta?.update !==
                            currentProps.meta?.update}
                        >
                          {({ field, form, meta }) => {
                            let hiddenTime =
                              form?.values?.list?.[rowIndex]?.Dates?.[0]
                                ?.WorkTrack?.Info?.ShiftWork?.hiddenTime ||
                              date?.WorkTrack?.Info?.WorkToday?.hiddenTime ||
                              false
                            return (
                              <Select
                                isDisabled={date?.isFinish || hiddenTime}
                                isClearable
                                menuPortalTarget={document.body}
                                components={{
                                  Control: ({ children, ...rest }) => (
                                    <components.Control {...rest}>
                                      <ArrowLeftOnRectangleIcon className="w-5 !text-success ml-1.5" />
                                      {children}
                                    </components.Control>
                                  )
                                }}
                                options={[
                                  {
                                    value: 'DI_SOM',
                                    label: 'Đi sớm'
                                  },
                                  {
                                    value: 'DI_MUON',
                                    label: 'Đi muộn'
                                  }
                                ]}
                                className="select-control"
                                classNamePrefix="select"
                                placeholder="Loại vào"
                                menuPosition="fixed"
                                value={
                                  field.value
                                    ? {
                                        ...field.value,
                                        label: hiddenTime
                                          ? 'Theo giờ'
                                          : field.value.label
                                      }
                                    : null
                                }
                                onChange={otp =>
                                  form.setFieldValue(
                                    `list[${rowIndex}].Dates[${index}].WorkTrack.Info.TimekeepingType`,
                                    otp
                                  )
                                }
                              />
                            )
                          }}
                        </FastField>
                      </div>
                      <div className="w-full relative mb-2 last:!mb-0">
                        <FastField
                          name={`list[${rowIndex}].Dates[${index}].WorkTrack.Info.CheckOut.TimekeepingType`}
                          meta={{
                            update: date?.isFinish
                          }}
                          shouldUpdate={() => (nextProps, currentProps) =>
                            nextProps.meta?.update !==
                            currentProps.meta?.update}
                        >
                          {({ field, form, meta }) => {
                            let hiddenTime =
                              form?.values?.list?.[rowIndex]?.Dates?.[0]
                                ?.WorkTrack?.Info?.ShiftWork?.hiddenTime ||
                              date?.WorkTrack?.Info?.WorkToday?.hiddenTime ||
                              false
                            return (
                              <Select
                                isDisabled={date?.isFinish || hiddenTime}
                                isClearable
                                components={{
                                  Control: ({ children, ...rest }) => (
                                    <components.Control {...rest}>
                                      <ArrowRightOnRectangleIcon className="w-5 !text-danger ml-1.5" />
                                      {children}
                                    </components.Control>
                                  )
                                }}
                                options={[
                                  {
                                    value: 'VE_SOM',
                                    label: 'Về sớm'
                                  },
                                  {
                                    value: 'VE_MUON',
                                    label: 'Về muộn'
                                  }
                                ]}
                                menuPosition="fixed"
                                className="select-control"
                                classNamePrefix="select"
                                placeholder="Loại ra"
                                value={
                                  field.value
                                    ? {
                                        ...field.value,
                                        label: hiddenTime
                                          ? 'Theo giờ'
                                          : field.value.label
                                      }
                                    : null
                                }
                                onChange={otp =>
                                  form.setFieldValue(
                                    `list[${rowIndex}].Dates[${index}].WorkTrack.Info.CheckOut.TimekeepingType`,
                                    otp
                                  )
                                }
                                menuPortalTarget={document.body}
                              />
                            )
                          }}
                        </FastField>
                      </div>
                    </div>
                  ))}
                </>
              )}
            />
          </>
        )
      },
      {
        width: 200,
        title: 'Tiền Thưởng / Phạt',
        key: 'TimekeepingTypeValue',
        sortable: false,
        cellRenderer: ({ rowData, rowIndex }) => (
          <>
            <FieldArray
              name={`list[${rowIndex}].Dates`}
              render={() => (
                <>
                  {rowData.Dates.map((date, index) => (
                    <div className="w-full" key={index}>
                      <div className="relative mb-2 last:!mb-0">
                        <FastField
                          name={`list[${rowIndex}].Dates[${index}].WorkTrack.Info.TimekeepingTypeValue`}
                          meta={{
                            update: date?.isFinish
                          }}
                          shouldUpdate={() => (nextProps, currentProps) =>
                            nextProps.meta?.update !==
                            currentProps.meta?.update}
                        >
                          {({ field, form, meta }) => (
                            <NumericFormat
                              disabled={date?.isFinish}
                              allowLeadingZeros
                              thousandSeparator={true}
                              allowNegative={true}
                              className="form-control"
                              type="text"
                              placeholder="Nhập số tiền"
                              onValueChange={({ floatValue }) => {
                                form.setFieldValue(
                                  `list[${rowIndex}].Dates[${index}].WorkTrack.Info.TimekeepingTypeValue`,
                                  floatValue
                                )
                              }}
                              autoComplete="off"
                              value={field.value}
                            />
                          )}
                        </FastField>
                        <ArrowLeftOnRectangleIcon className="w-6 absolute right-2 top-2/4 -translate-y-2/4 !text-success pointer-events-none" />
                      </div>
                      <div className="relative mb-2 last:!mb-0">
                        <FastField
                          name={`list[${rowIndex}].Dates[${index}].WorkTrack.Info.CheckOut.TimekeepingTypeValue`}
                          meta={{
                            update: date?.isFinish
                          }}
                          shouldUpdate={() => (nextProps, currentProps) =>
                            nextProps.meta?.update !==
                            currentProps.meta?.update}
                        >
                          {({ field, form, meta }) => (
                            <NumericFormat
                              disabled={date?.isFinish}
                              allowLeadingZeros
                              thousandSeparator={true}
                              allowNegative={true}
                              className="form-control"
                              type="text"
                              placeholder="Nhập số tiền"
                              onValueChange={({ floatValue }) =>
                                form.setFieldValue(
                                  `list[${rowIndex}].Dates[${index}].WorkTrack.Info.CheckOut.TimekeepingTypeValue`,
                                  floatValue
                                )
                              }
                              autoComplete="off"
                              value={field.value}
                            />
                          )}
                        </FastField>
                        <ArrowRightOnRectangleIcon className="w-6 absolute right-2 top-2/4 -translate-y-2/4 !text-danger pointer-events-none" />
                      </div>
                    </div>
                  ))}
                </>
              )}
            />
          </>
        )
      },
      {
        width: 240,
        title: 'Lý do',
        key: 'Type',
        sortable: false,
        cellRenderer: ({ rowData, rowIndex }) => (
          <>
            <FieldArray
              name={`list[${rowIndex}].Dates`}
              render={() => (
                <>
                  {rowData.Dates.map((date, index) => (
                    <div className="w-full" key={index}>
                      <div className="w-full relative mb-2 last:!mb-0">
                        <FastField
                          name={`list[${rowIndex}].Dates[${index}].WorkTrack.Info.Type`}
                          meta={{
                            update: date?.isFinish
                          }}
                          shouldUpdate={() => (nextProps, currentProps) =>
                            nextProps.meta?.update !==
                            currentProps.meta?.update}
                        >
                          {({ field, form, meta }) => (
                            <Select
                              isDisabled={date?.isFinish}
                              isClearable
                              menuPortalTarget={document.body}
                              components={{
                                Control: ({ children, ...rest }) => (
                                  <components.Control {...rest}>
                                    <ArrowLeftOnRectangleIcon className="w-5 !text-success ml-1.5" />
                                    {children}
                                  </components.Control>
                                )
                              }}
                              options={[
                                {
                                  value: 'CA_NHAN',
                                  label: 'Việc cá nhân'
                                },
                                {
                                  value: 'CONG_TY',
                                  label: 'Việc công ty'
                                }
                              ]}
                              className="select-control"
                              classNamePrefix="select"
                              placeholder="Lý do vào"
                              menuPosition="fixed"
                              value={field.value}
                              onChange={otp =>
                                form.setFieldValue(
                                  `list[${rowIndex}].Dates[${index}].WorkTrack.Info.Type`,
                                  otp
                                )
                              }
                            />
                          )}
                        </FastField>
                      </div>
                      <div className="w-full relative mb-2 last:!mb-0">
                        <FastField
                          name={`list[${rowIndex}].Dates[${index}].WorkTrack.Info.CheckOut.Type`}
                          meta={{
                            update: date?.isFinish
                          }}
                          shouldUpdate={() => (nextProps, currentProps) =>
                            nextProps.meta?.update !==
                            currentProps.meta?.update}
                        >
                          {({ field, form, meta }) => (
                            <Select
                              isDisabled={date?.isFinish}
                              isClearable
                              components={{
                                Control: ({ children, ...rest }) => (
                                  <components.Control {...rest}>
                                    <ArrowRightOnRectangleIcon className="w-5 !text-danger ml-1.5" />
                                    {children}
                                  </components.Control>
                                )
                              }}
                              options={[
                                {
                                  value: 'CA_NHAN',
                                  label: 'Việc cá nhân'
                                },
                                {
                                  value: 'CONG_TY',
                                  label: 'Việc công ty'
                                }
                              ]}
                              menuPosition="fixed"
                              className="select-control"
                              classNamePrefix="select"
                              placeholder="Lý do ra"
                              value={field.value}
                              onChange={otp =>
                                form.setFieldValue(
                                  `list[${rowIndex}].Dates[${index}].WorkTrack.Info.CheckOut.Type`,
                                  otp,
                                  false
                                )
                              }
                              menuPortalTarget={document.body}
                            />
                          )}
                        </FastField>
                      </div>
                    </div>
                  ))}
                </>
              )}
            />
          </>
        )
      },
      {
        width: 300,
        title: 'Mô tả lý do',
        key: 'Desc',
        sortable: false,
        cellRenderer: ({ rowData, rowIndex }) => (
          <>
            <FieldArray
              name={`list[${rowIndex}].Dates`}
              render={() => (
                <>
                  {rowData.Dates.map((date, index) => (
                    <div className="w-full" key={index}>
                      <div className="relative mb-2 last:!mb-0">
                        <FastField
                          name={`list[${rowIndex}].Dates[${index}].WorkTrack.Info.Desc`}
                          meta={{
                            update: date?.isFinish
                          }}
                          shouldUpdate={() => (nextProps, currentProps) =>
                            nextProps.meta?.update !==
                            currentProps.meta?.update}
                        >
                          {({ field, form, meta }) => (
                            <input
                              disabled={date?.isFinish}
                              className="form-control"
                              placeholder="Nhập mô tả"
                              {...field}
                            />
                          )}
                        </FastField>
                        <ArrowLeftOnRectangleIcon className="w-6 absolute right-2 top-2/4 -translate-y-2/4 !text-success pointer-events-none" />
                      </div>
                      <div className="relative mb-2 last:!mb-0">
                        <FastField
                          name={`list[${rowIndex}].Dates[${index}].WorkTrack.Info.CheckOut.Desc`}
                          meta={{
                            update: date?.isFinish
                          }}
                          shouldUpdate={() => (nextProps, currentProps) =>
                            nextProps.meta?.update !==
                            currentProps.meta?.update}
                        >
                          {({ field, form, meta }) => (
                            <input
                              disabled={date?.isFinish}
                              className="form-control"
                              placeholder="Nhập mô tả"
                              {...field}
                            />
                          )}
                        </FastField>
                        <ArrowRightOnRectangleIcon className="w-6 absolute right-2 top-2/4 -translate-y-2/4 !text-danger pointer-events-none" />
                      </div>
                    </div>
                  ))}
                </>
              )}
            />
          </>
        )
      },
      {
        width: 150,
        title: 'Số công',
        key: 'CountWork',
        sortable: false,
        cellRenderer: ({ rowData, rowIndex }) => (
          <>
            <FieldArray
              name={`list[${rowIndex}].Dates`}
              render={() => (
                <>
                  {rowData.Dates.map((date, index) => (
                    <div className="relative w-full" key={index}>
                      <FastField
                        name={`list[${rowIndex}].Dates[${index}].WorkTrack.Info.CountWork`}
                        meta={{
                          update: date?.isFinish
                        }}
                        shouldUpdate={() => (nextProps, currentProps) =>
                          nextProps.meta?.update !== currentProps.meta?.update}
                      >
                        {({ field, form, meta }) => (
                          <NumericFormat
                            disabled={date?.isFinish}
                            className="text-center form-control"
                            type="text"
                            placeholder="Nhập số công"
                            onValueChange={val =>
                              form.setFieldValue(
                                `list[${rowIndex}].Dates[${index}].WorkTrack.Info.CountWork`,
                                val.floatValue ? val.floatValue : val.value,
                                false
                              )
                            }
                            autoComplete="off"
                            {...field}
                          />
                        )}
                      </FastField>
                    </div>
                  ))}
                </>
              )}
            />
          </>
        )
      },
      {
        width: 300,
        title: 'Ghi chú',
        key: 'Note',
        sortable: false,
        cellRenderer: ({ rowData, rowIndex }) => (
          <>
            <FieldArray
              name={`list[${rowIndex}].Dates`}
              render={() => (
                <>
                  {rowData.Dates.map((date, index) => (
                    <div className="relative w-full" key={index}>
                      <FastField
                        name={`list[${rowIndex}].Dates[${index}].WorkTrack.Info.Note`}
                        meta={{
                          update: date?.isFinish
                        }}
                        shouldUpdate={() => (nextProps, currentProps) =>
                          nextProps.meta?.update !== currentProps.meta?.update}
                      >
                        {({ field, form, meta }) => (
                          <textarea
                            disabled={date?.isFinish}
                            className="form-control resize-none h-[90px]"
                            placeholder="Nhập ghi chú"
                            {...field}
                          ></textarea>
                        )}
                      </FastField>
                    </div>
                  ))}
                </>
              )}
            />
          </>
        )
      },
      {
        width: 140,
        title: '',
        key: 'Auto',
        cellRenderer: ({ rowData, rowIndex }) => {
          return (
            <>
              <button
                onClick={() => onAutoSalaryRow(rowIndex)}
                className="btn btn-primary disabled:opacity-30"
                type="button"
                disabled={
                  !rowData?.Dates?.[0]?.WorkTrack?.Info?.ShiftWork?.value ||
                  !rowData.Dates?.[0]?.WorkTrack?.CheckIn ||
                  rowData.Dates[0]?.isFinish
                }
              >
                Tự động tính
              </button>
            </>
          )
        },
        hidden: window.top?.GlobalConfig?.Timekeeping?.Version === 1
      }
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [width, CrDate, usrmng, isHidden]
  )

  const calculateSalaryMember = member => {
    const workTimeSetting = member?.WorkTimeSetting
      ? JSON.parse(member?.WorkTimeSetting)
      : null

    const getCountWork = info => {
      const checkOutWorkToday = info?.CheckOut?.WorkToday
      return Object.prototype.hasOwnProperty.call(
        checkOutWorkToday || {},
        'Value'
      )
        ? checkOutWorkToday.Value
        : info?.WorkToday?.Value
    }

    const newDates = (member?.Dates || []).map(date => {
      if (date?.isFinish || !date?.WorkTrack?.CheckIn) return date

      // Các helper có thể sửa Info.CheckOut; dùng bản sao để giữ dữ liệu Formik.
      const workDate = {
        ...date,
        WorkTrack: {
          ...date.WorkTrack,
          Info: {
            ...date.WorkTrack.Info,
            CheckOut: { ...date.WorkTrack.Info.CheckOut }
          }
        }
      }

      if (window?.top?.GlobalConfig?.Timekeeping?.Version === 1) {
        const newInfo = WorksHelpers.getConfirmOutInDivide({
          WorkTrack: workDate.WorkTrack,
          WorkTimeSetting: workTimeSetting
        })
        return {
          ...workDate,
          WorkTrack: {
            ...workDate.WorkTrack,
            Info: {
              ...newInfo,
              CountWork: newInfo.CountWork ?? getCountWork(newInfo)
            }
          }
        }
      }

      if (!date?.WorkTrack?.Info?.ShiftWork) return date

      let rowData = WorksHelpers.getConfirmOutIn({
        WorkShiftsSetting: Configs?.data?.WorkShifts,
        WorkTimeToday: date?.WorkTrack?.Info?.ShiftWork,
        rowData: workDate,
        workTimeSetting,
        Case: 0,
        CheckOutTimeCheckIn:
          window?.top?.GlobalConfig?.Admin?.checkout_time_checkin || null
      })

      let newRowData = { ...rowData }

      if (rowData?.WorkTrack?.Info?.TimekeepingTypeValue) {
        if (
          rowData?.WorkTrack?.Info?.TimekeepingType?.value === 'DI_MUON' &&
          rowData?.WorkTrack?.Info?.Type?.value === 'CA_NHAN'
        ) {
          newRowData.WorkTrack.Info.TimekeepingTypeValue =
            newRowData?.WorkTrack?.Info?.TimekeepingTypeValue > 0
              ? newRowData?.WorkTrack?.Info?.TimekeepingTypeValue * -1
              : newRowData?.WorkTrack?.Info?.TimekeepingTypeValue
        }
      }

      if (rowData?.WorkTrack?.Info?.CheckOut?.TimekeepingTypeValue) {
        if (
          rowData?.WorkTrack?.Info?.CheckOut?.TimekeepingType?.value ===
            'VE_SOM' &&
          rowData?.WorkTrack?.Info?.CheckOut?.Type?.value === 'CA_NHAN'
        ) {
          newRowData.WorkTrack.Info.CheckOut.TimekeepingTypeValue =
            newRowData?.WorkTrack?.Info?.CheckOut?.TimekeepingTypeValue > 0
              ? newRowData?.WorkTrack?.Info?.CheckOut?.TimekeepingTypeValue * -1
              : newRowData?.WorkTrack?.Info?.CheckOut?.TimekeepingTypeValue
        }
      }

      return {
        ...date,
        ...newRowData,
        WorkTrack: {
          ...newRowData.WorkTrack,
          Info: {
            ...newRowData.WorkTrack.Info,
            CountWork: getCountWork(newRowData.WorkTrack.Info)
          }
        }
      }
    })

    return { ...member, Dates: newDates }
  }

  const onAutoSalaryRow = rowIndex => {
    const formik = formikRef.current
    const values = formik?.values

    if (!formik || !values?.list?.[rowIndex]) return

    const newList = [...values.list]

    newList[rowIndex] = calculateSalaryMember(values.list[rowIndex])

    formik.setValues({
      ...values,
      list: newList
    })
  }

  const saveTimeKeepMutation = useMutation({
    mutationFn: body => worksheetApi.checkinWorkSheet(body)
  })

  const onSubmit = values => {
    const newValues = {
      edit: []
    }

    for (let user of values.list || []) {
      let { UserID, Dates } = user
      let { WorkTrack, Date } = Dates[0]
      let obj = {
        UserID: UserID,
        CreateDate: moment(Date).format('YYYY-MM-DD'),
        Info: {
          ...(WorkTrack?.Info || {}),
          CheckOut: {
            ...(WorkTrack?.Info?.CheckOut || {})
          }
        },
        StockID: filters.StockID?.value
      }

      obj.CheckIn = WorkTrack.CheckIn
        ? moment(WorkTrack.CheckIn).format('YYYY-MM-DD HH:mm:ss')
        : WorkTrack.CheckIn
      obj.CheckOut = WorkTrack.CheckOut
        ? moment(WorkTrack.CheckOut).format('YYYY-MM-DD HH:mm:ss')
        : WorkTrack.CheckOut
      obj.Info.Desc = WorkTrack.Info.Desc || ''
      obj.Info.CheckOut.Desc = WorkTrack.Info.CheckOut.Desc || ''
      obj.Info.Note = WorkTrack.Info.Note || ''
      if (WorkTrack.ID) {
        obj.ID = WorkTrack.ID
      }
      if (WorkTrack.StockID) {
        obj.StockID = WorkTrack.StockID
      }
      if (WorkTrack.Stock) {
        //Update Change Stock
        obj.StockID = WorkTrack.Stock?.value
      }
      if (WorkTrack.Info.TimekeepingType) {
        if (
          WorkTrack.Info[WorkTrack.Info.TimekeepingType.value] &&
          WorkTrack.Info[WorkTrack.Info.TimekeepingType.value].Value ===
            Math.abs(WorkTrack.Info.TimekeepingTypeValue)
        ) {
          obj.Info[WorkTrack.Info.TimekeepingType.value] = {
            ...WorkTrack.Info[WorkTrack.Info.TimekeepingType.value]
          }
        } else {
          obj.Info[WorkTrack.Info.TimekeepingType.value] = {
            Value: Math.abs(WorkTrack.Info.TimekeepingTypeValue)
          }
        }

        if (WorkTrack.Info.TimekeepingType.value === 'DI_MUON') {
          typeof obj.Info['DI_SOM'] !== 'undefined' && delete obj.Info['DI_SOM']
        }
        if (WorkTrack.Info.TimekeepingType.value === 'DI_SOM') {
          typeof obj.Info['DI_MUON'] !== 'undefined' &&
            delete obj.Info['DI_MUON']
        }
      } else {
        delete obj.Info['DI_SOM']
        delete obj.Info['DI_MUON']
      }
      if (WorkTrack.Info.CheckOut.TimekeepingType) {
        if (
          WorkTrack.Info.CheckOut[
            WorkTrack.Info.CheckOut.TimekeepingType.value
          ] &&
          WorkTrack.Info.CheckOut[
            WorkTrack.Info.CheckOut.TimekeepingType.value
          ] === Math.abs(WorkTrack.Info.CheckOut.TimekeepingTypeValue)
        ) {
          obj.Info.CheckOut[WorkTrack.Info.CheckOut.TimekeepingType.value] = {
            ...WorkTrack.Info[WorkTrack.Info.CheckOut.TimekeepingType.value]
          }
        } else {
          obj.Info.CheckOut[WorkTrack.Info.CheckOut.TimekeepingType.value] = {
            Value: Math.abs(WorkTrack.Info.CheckOut.TimekeepingTypeValue)
          }
        }

        if (WorkTrack.Info.CheckOut.TimekeepingType.value === 'VE_SOM') {
          typeof obj.Info.CheckOut['VE_MUON'] !== 'undefined' &&
            delete obj.Info.CheckOut['VE_MUON']
        }
        if (WorkTrack.Info.CheckOut.TimekeepingType.value === 'VE_MUON') {
          typeof obj.Info.CheckOut['VE_SOM'] !== 'undefined' &&
            delete obj.Info.CheckOut['VE_SOM']
        }
      } else {
        delete obj.Info?.CheckOut['VE_SOM']
        delete obj.Info?.CheckOut['VE_MUON']
      }

      obj.Info.Type = WorkTrack?.Info?.Type?.value || ''

      obj.Info.CheckOut.Type = WorkTrack?.Info?.CheckOut?.Type?.value || ''
      // if (WorkTrack.Info.Type) {
      //   obj.Info.Type = WorkTrack.Info.Type.value
      // }
      // if (WorkTrack.Info.CheckOut.Type) {
      //   obj.Info.CheckOut.Type = WorkTrack.Info.CheckOut.Type.value
      // }
      if (
        WorkTrack?.Info?.CheckOut &&
        WorkTrack?.Info?.CheckOut?.WorkToday?.Value === WorkTrack.Info.CountWork
      ) {
        obj.Info.CheckOut.WorkToday = {
          ...(WorkTrack?.Info?.CheckOut?.WorkToday || {}),
          Value: WorkTrack.Info.CountWork
        }
      } else if (
        WorkTrack.Info.WorkToday &&
        WorkTrack.Info.WorkToday.Value === WorkTrack.Info.CountWork
      ) {
        obj.Info.WorkToday = WorkTrack.Info.WorkToday
      } else {
        obj.Info.WorkToday = {
          ...(WorkTrack.Info.WorkToday || {}),
          Value: WorkTrack.Info.CountWork
        }
      }
      if (WorkTrack?.Info?.ShiftWork?.value) {
        if (obj.CheckIn) {
          obj.Info.WorkToday = {
            ...obj.Info.WorkToday,
            TimeFrom: WorkTrack?.Info?.ShiftWork?.TimeFrom,
            TimeTo: WorkTrack?.Info?.ShiftWork?.TimeTo,
            Title: WorkTrack?.Info?.ShiftWork?.Title,
            CrValue: WorkTrack?.Info?.ShiftWork?.Value,
            hiddenTime: WorkTrack?.Info?.ShiftWork?.hiddenTime || false,
            index: WorkTrack?.Info?.ShiftWork?.index,
            isOff: WorkTrack?.Info?.ShiftWork?.isOff
          }
          if (WorkTrack?.Info?.ShiftWork?.hiddenTime) {
            delete obj.Info.WorkToday['TimeFrom']
            delete obj.Info.WorkToday['TimeTo']
            delete obj.Info.WorkToday['index']
            delete obj.Info.WorkToday['isOff']

            obj.Info.WorkToday['label'] = 'CTV: Theo giờ'
            obj.Info.WorkToday['value'] = 'CTV-THEO-GIO'
            obj.Info.WorkToday['SubTitle'] = 'CTV: Theo giờ'
            obj.Info.WorkToday['TimeTitle'] = 'CTV: Theo giờ'
          } else {
            if (obj?.Info?.WorkToday) {
              Object.keys(obj.Info.WorkToday).forEach(key => {
                if (
                  typeof obj.Info.WorkToday[key] === 'undefined' ||
                  String(obj.Info.WorkToday[key]).startsWith('CTV')
                ) {
                  delete obj.Info.WorkToday[key]
                }
              })
            }
          }
        }

        if (obj.CheckOut && obj.Info.CheckOut?.WorkToday) {
          obj.Info.CheckOut.WorkToday = {
            ...obj.Info.CheckOut.WorkToday,
            TimeFrom: WorkTrack?.Info?.ShiftWork?.TimeFrom,
            TimeTo: WorkTrack?.Info?.ShiftWork?.TimeTo,
            Title: WorkTrack?.Info?.ShiftWork?.Title,
            CrValue: WorkTrack?.Info?.ShiftWork?.Value,
            hiddenTime: WorkTrack?.Info?.ShiftWork?.hiddenTime || false,
            index: WorkTrack?.Info?.ShiftWork?.index,
            isOff: WorkTrack?.Info?.ShiftWork?.isOff
          }

          if (WorkTrack?.Info?.ShiftWork?.hiddenTime) {
            delete obj.Info.CheckOut.WorkToday['TimeFrom']
            delete obj.Info.CheckOut.WorkToday['TimeTo']
            delete obj.Info.CheckOut.WorkToday['index']
            delete obj.Info.CheckOut.WorkToday['isOff']

            obj.Info.CheckOut.WorkToday['label'] = 'CTV: Theo giờ'
            obj.Info.CheckOut.WorkToday['value'] = 'CTV-THEO-GIO'
            obj.Info.CheckOut.WorkToday['SubTitle'] = 'CTV: Theo giờ'
            obj.Info.CheckOut.WorkToday['TimeTitle'] = 'CTV: Theo giờ'
          } else {
            if (obj.Info.CheckOut.WorkToday) {
              Object.keys(obj.Info.CheckOut.WorkToday).forEach(key => {
                if (
                  typeof obj.Info.CheckOut.WorkToday[key] === 'undefined' ||
                  String(obj.Info.CheckOut.WorkToday[key]).startsWith('CTV')
                ) {
                  delete obj.Info.CheckOut.WorkToday[key]
                }
              })
            }
          }
        }

        delete obj?.Info?.ShiftWork
      }

      newValues.edit.push(obj)
    }

    saveTimeKeepMutation.mutate(newValues, {
      onSuccess: () => {
        refetch().then(
          () =>
            window.top.toastr &&
            window.top.toastr.success('Cập nhập thành công !', {
              timeOut: 1500
            })
        )
        if (filters?.From === moment().format('DD/MM/YYYY')) {
          WorksHelpers.addAdminRecord({
            database,
            data: newValues.edit.map(x => x.UserID)
          })
        }
      },
      onError: error => console.log(error)
    })
  }

  const autoUpdate = (values, setValues) => {
    setValues({
      ...values,
      list: (values?.list || []).map(calculateSalaryMember)
    })
  }

  const autoUpdateRatio = (values, resetForm, ratio) => {
    if (!ratio) return
    let { list } = values
    let newList = list.filter(
      x =>
        x.Dates.filter(
          d =>
            (d?.WorkTrack?.CheckIn &&
              moment(d.WorkTrack.CheckIn).format('HH:mm') !== '00:00') ||
            (d?.WorkTrack?.CheckOut &&
              moment(d.WorkTrack.CheckOut).format('HH:mm') !== '00:00')
        ).length > 0
    )
    let result = []
    for (let member of newList) {
      let newMember = {
        ...member
      }
      if (
        member.Dates.filter(
          d => d?.WorkTrack?.CheckIn || d?.WorkTrack?.CheckOut
        ).length > 0
      ) {
        let newDates = []
        for (let date of member.Dates) {
          let newDate = { ...date }
          let { WorkTrack } = date

          let newInfo = { ...(WorkTrack?.Info || {}) }

          newInfo['Ratio'] = {
            ...(WorkTrack?.Info?.Ratio || {}),
            CreateDate: moment().format('HH:mm DD/MM/YYYY'),
            workDays:
              newInfo?.CountWork && newInfo?.CountWork !== ''
                ? newInfo?.CountWork
                : '',
            TimekeepingTypeValue: newInfo?.TimekeepingTypeValue || '',
            TimekeepingTypeValueOut:
              newInfo?.CheckOut?.TimekeepingTypeValue || '',
            ratio
          }

          if (typeof newInfo['Ratio'].PrevWorkDays === 'undefined') {
            newInfo['Ratio'].PrevWorkDays = Number(
              newInfo['Ratio'].workDays || 0
            )
          }
          if (
            typeof newInfo['Ratio'].PrevTimekeepingTypeValue === 'undefined'
          ) {
            newInfo['Ratio'].PrevTimekeepingTypeValue =
              newInfo?.TimekeepingTypeValue || 0
          }

          if (
            typeof newInfo['Ratio'].PrevTimekeepingTypeValueOut === 'undefined'
          ) {
            newInfo['Ratio'].PrevTimekeepingTypeValueOut =
              newInfo?.CheckOut?.TimekeepingTypeValue || 0
          }

          if (WorkTrack?.Info?.Ratio?.ratio) {
            newInfo['Ratio'].PrevRatio = WorkTrack?.Info?.Ratio?.ratio
          }

          if (newInfo?.CountWork) {
            if (newInfo['Ratio']?.PrevWorkDays) {
              newInfo['CountWork'] =
                Number(newInfo['Ratio']?.PrevWorkDays) * ratio
            } else {
              newInfo['CountWork'] = Number(newInfo?.CountWork) * ratio
            }
          }

          if (newInfo?.TimekeepingTypeValue) {
            if (newInfo['Ratio']?.PrevTimekeepingTypeValue) {
              newInfo['TimekeepingTypeValue'] =
                Number(newInfo['Ratio']?.PrevTimekeepingTypeValue) * ratio
            } else {
              newInfo['TimekeepingTypeValue'] =
                Number(newInfo?.TimekeepingTypeValue) * ratio
            }
          }
          if (newInfo?.CheckOut?.TimekeepingTypeValue) {
            if (newInfo['Ratio']?.PrevTimekeepingTypeValueOut) {
              newInfo.CheckOut['TimekeepingTypeValue'] =
                Number(newInfo['Ratio']?.PrevTimekeepingTypeValueOut) * ratio
            } else {
              newInfo.CheckOut['TimekeepingTypeValue'] =
                Number(newInfo?.CheckOut?.TimekeepingTypeValue) * ratio
            }
          }

          newDate.WorkTrack.Info = newInfo
          newDates.push(newDate)
        }
        newMember.Dates = newDates
      }
      result.push(newMember)
    }
    resetForm({ list: result })
  }

  const normalizeBSSID = value =>
    value
      ?.toLowerCase()
      .split(':')
      .map(part => part.padStart(2, '0'))
      .join(':')

  const rowClassName = ({ rowData }) => {
    return (
      (rowData.Dates.some(x => x?.WorkTrack?.Info?.WorkToday?.isOff) &&
        '!bg-[#ffe2e5]') ||
      (rowData.Dates.some(
        x =>
          (x?.WorkTrack?.Info?.BSSID &&
            x?.WorkTrack?.Info?.WifiInfo?.WifiID &&
            normalizeBSSID(x?.WorkTrack?.Info?.BSSID) !==
              normalizeBSSID(x?.WorkTrack?.Info?.WifiInfo?.WifiID)) ||
          (x?.WorkTrack?.Info?.CheckOut?.BSSID &&
            x?.WorkTrack?.Info?.CheckOut?.WifiInfo?.WifiID &&
            normalizeBSSID(x?.WorkTrack?.Info?.CheckOut?.BSSID) !==
              normalizeBSSID(x?.WorkTrack?.Info?.CheckOut?.WifiInfo?.WifiID))
      ) &&
        '!bg-[#FFF4DE]')
    )
  }

  const onExport = () => {
    if (!ListWorkSheet?.data?.list) return
    setIsExport(true)

    window?.top?.loading &&
      window?.top?.loading('Đang thực hiện ...', () => {
        ExcelHepers.dataToExcel(
          'Chấm công ngày ' + filters.From + ' - ' + filters.StockID?.label,
          (sheet, workbook) => {
            workbook.suspendPaint()
            workbook.suspendEvent()

            let Head = [
              'NHÂN VIÊN',
              'CƠ SỞ',
              'NGÀY',
              'VÀO / RA',
              'CƠ SỞ CHẤM CÔNG',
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
            for (let data of ListWorkSheet?.data?.list || []) {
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
                      data?.FullName || '',
                      data?.StockTitle || '',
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
                    data?.FullName || '',
                    data?.StockTitle || '',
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
                    obj?.WorkTrack?.Info?.CheckOut?.TimekeepingType?.label ||
                      '',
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
            }

            let TotalRow = Response.length
            let TotalColumn = Head.length

            sheet.setArray(2, 0, Response)

            //title
            workbook
              .getActiveSheet()
              .getCell(0, 0)
              .value(
                'Chấm công ngày ' +
                  filters.From +
                  ' - ' +
                  filters.StockID?.label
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
              workbook.getActiveSheet().setFormatter(i + 3, 6, '#,#')
              workbook.getActiveSheet().setFormatter(i + 3, 10, '#,#')
            }

            for (const x of Rows) {
              for (let i of [0, 1, 2, 4, 9, 10, 11, 12]) {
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

  const onExportMonth = async () => {
    window?.top?.loading?.('Đang tải dữ liệu ...')
    const newObj = {
      ...filters,
      From: moment(filters.From, 'DD/MM/YYYY')
        .startOf('month')
        .format('DD/MM/YYYY'),
      To: moment(filters.From, 'DD/MM/YYYY')
        .endOf('month')
        .format('DD/MM/YYYY'),
      StockID: filters.StockID ? filters.StockID.ID : ''
    }

    const { data } = await worksheetApi.getAllWorkSheet(newObj)

    let Lists = data?.list
      ? data.list.map(item => {
          let WorkTimeSetting = item?.WorkTimeSetting
            ? JSON.parse(item?.WorkTimeSetting)
            : null
          return {
            ...item,
            Dates: item.Dates
              ? item.Dates.map(date => ({
                  ...date,
                  WorkTrack: date?.WorkTrack
                    ? {
                        ...date?.WorkTrack,
                        Stock: date?.WorkTrack?.StockID
                          ? {
                              label:
                                date?.WorkTrack?.StockID === 778
                                  ? 'Cơ sở tổng ( Công ty )'
                                  : date?.WorkTrack?.StockTitle,
                              value: date?.WorkTrack?.StockID
                            }
                          : null,
                        Info: date?.WorkTrack?.Info
                          ? {
                              ...date?.WorkTrack?.Info,
                              TimekeepingType:
                                CheckInOutHelpers.getTimekeepingType(
                                  date?.WorkTrack?.Info
                                ).Option,
                              TimekeepingTypeValue:
                                CheckInOutHelpers.getTimekeepingType(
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
                              CountWork: date?.WorkTrack?.Info?.WorkToday
                                ?.hiddenTime
                                ? 0
                                : date?.WorkTrack?.Info?.CheckOut?.WorkToday
                                ? date?.WorkTrack?.Info?.CheckOut?.WorkToday
                                    ?.Value
                                : date?.WorkTrack?.Info?.WorkToday?.Value || 0,
                              Note: date?.WorkTrack?.Info?.Note || '',
                              CheckOut: {
                                TimekeepingType:
                                  CheckInOutHelpers.getTimekeepingType(
                                    date?.WorkTrack?.Info?.CheckOut
                                  ).Option,
                                TimekeepingTypeValue:
                                  CheckInOutHelpers.getTimekeepingType(
                                    date?.WorkTrack?.Info?.CheckOut
                                  ).Value,
                                Type: date?.WorkTrack?.Info?.CheckOut?.Type
                                  ? {
                                      label:
                                        date?.WorkTrack?.Info?.CheckOut
                                          ?.Type === 'CA_NHAN'
                                          ? 'Việc cá nhân'
                                          : 'Việc công ty',
                                      value:
                                        date?.WorkTrack?.Info?.CheckOut?.Type
                                    }
                                  : '',
                                Desc:
                                  date?.WorkTrack?.Info?.CheckOut?.Desc || ''
                              },
                              WorkToday: {
                                ...date?.WorkTrack?.Info?.WorkToday
                              },
                              ShiftWork: getShiftWork({
                                WorkToday: date?.WorkTrack?.Info?.WorkToday,
                                WorkTimeSetting,
                                date
                              })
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
                              },
                              WorkToday: {
                                Value: ''
                              },
                              ShiftWork: getShiftWork({
                                WorkToday: date?.WorkTrack?.Info?.WorkToday,
                                WorkTimeSetting,
                                date
                              })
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
                          },
                          ShiftWork: getShiftWork({
                            WorkToday: null,
                            WorkTimeSetting,
                            date
                          })
                        },
                        Stock: CrStock
                          ? {
                              ...CrStock,
                              label: CrStock?.Title,
                              value: CrStock?.ID
                            }
                          : null
                      },
                  isFinish:
                    (item?.End &&
                      item?.End?.Info &&
                      Boolean(item?.End?.Info?.LUONG)) ||
                    false
                }))
              : []
          }
        })
      : []

    if (!Lists) {
      window?.top?.toastr?.clear?.()

      return
    }

    setIsExport(true)

    window?.top?.loading &&
      window?.top?.loading('Đang thực hiện ...', () => {
        ExcelHepers.dataToExcel(
          'Chấm công tháng ' +
            moment(filters.From).format('MM/YYYY') +
            ' - ' +
            filters.StockID?.label,
          (sheet, workbook) => {
            workbook.suspendPaint()
            workbook.suspendEvent()

            let Head = [
              'NHÂN VIÊN',
              'CƠ SỞ',
              'NGÀY',
              'VÀO / RA',
              'CƠ SỞ CHẤM CÔNG',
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
            for (let data of Lists || []) {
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
                      data?.FullName || '',
                      data?.StockTitle || '',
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
                    data?.FullName || '',
                    data?.StockTitle || '',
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
                    obj?.WorkTrack?.Info?.CheckOut?.TimekeepingType?.label ||
                      '',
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
            }

            let TotalRow = Response.length
            let TotalColumn = Head.length

            sheet.setArray(2, 0, Response)

            //title
            workbook
              .getActiveSheet()
              .getCell(0, 0)
              .value(
                'Chấm công tháng ' +
                  moment(filters.From).format('MM/YYYY') +
                  ' - ' +
                  filters.StockID?.label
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
              workbook.getActiveSheet().setFormatter(i + 3, 6, '#,#')
              workbook.getActiveSheet().setFormatter(i + 3, 10, '#,#')
            }

            for (const x of Rows) {
              for (let i of [0, 1, 2, 4, 9, 10, 11, 12]) {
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
    <>
      <Formik
        innerRef={formikRef}
        initialValues={ListWorkSheet.data}
        onSubmit={onSubmit}
        enableReinitialize={true}
      >
        {formikProps => {
          // errors, touched, handleChange, handleBlur
          const { values } = formikProps

          return (
            <Form className="h-100" autoComplete="off">
              <div className="card h-100 timekeeping !overflow-x-hidden">
                <div>
                  <div className="px-[1.75rem] h-[75px] flex items-center">
                    <div className="text-[30px] font-extrabold leading-[38px]">
                      Chấm công
                    </div>
                  </div>
                  <div className="flex justify-between gap-2 px-[1.75rem] py-[16px] bg-[#f8f8fb]">
                    <div className="d-flex align-items-center justify-content-center gap-2.5">
                      <div className="flex -space-x-px shadow-[0_1px_2px_0_rgb(0,0,0,0.05)] rounded-lg">
                        <button
                          onClick={() => navigate('/bang-cham-cong')}
                          className="focus:outline-none focus:ring-0 focus-visible:outline-none focus-visible:ring-0 bg-primary px-3 h-12 text-white border-[1px] border-solid border-primary text-[14px] font-medium hover:!bg-primary hover:text-white first:rounded-l-lg last:rounded-r-lg hover:border-primary hover:border-r-primary transition-all"
                          type="button"
                        >
                          Xem theo ngày
                        </button>
                        <button
                          onClick={() => navigate('danh-sach-theo-thang')}
                          className="focus:outline-none focus:ring-0 focus-visible:outline-none focus-visible:ring-0 bg-white px-3 h-12 text-gray-700 border-[1px] border-solid border-[#d3d3d3] text-[14px] font-medium hover:!bg-primary hover:text-white first:rounded-l-lg last:rounded-r-lg hover:border-primary hover:border-r-primary transition-all"
                          type="button"
                        >
                          Xem theo tháng
                        </button>
                      </div>

                      <div className="hidden lg:flex gap-2.5">
                        <div className="position-relative">
                          <input
                            className="h-12 outline-none border-[1px] border-solid border-[#d3d3d3] focus:border-primary shadow-[0_1px_2px_0_rgb(0,0,0,0.05)] rounded-[6px] w-250px pl-12"
                            type="text"
                            placeholder="Nhập tên nhân viên"
                            onChange={evt => {
                              if (typingTimeoutRef.current) {
                                clearTimeout(typingTimeoutRef.current)
                              }
                              typingTimeoutRef.current = setTimeout(() => {
                                setFilters(prevState => ({
                                  ...prevState,
                                  Key: evt.target.value
                                }))
                              }, 300)
                            }}
                          />
                          <div className="top-0 left-0 justify-center w-12 pointer-events-none position-absolute h-100 d-flex align-items-center">
                            <i className="fa-regular fa-magnifying-glass font-size-md text-[#878c93]"></i>
                          </div>
                        </div>
                        <div className="w-225px">
                          <Select
                            options={StocksList}
                            className="select-control select-control-2026"
                            classNamePrefix="select"
                            placeholder="Chọn cơ sở"
                            value={filters.StockID}
                            onChange={otp =>
                              setFilters(prevState => ({
                                ...prevState,
                                StockID: otp
                              }))
                            }
                          />
                        </div>
                        <div className="position-relative w-140px">
                          <DatePicker
                            selected={CrDate}
                            onChange={date => setCrDate(date)}
                            className="px-[16px] h-12 outline-none border-[1px] border-solid border-[#d3d3d3] focus:border-primary shadow-[0_1px_2px_0_rgb(0,0,0,0.05)] rounded-[6px] w-full"
                            dateFormat={'dd/MM/yyyy'}
                            maxDate={new Date()}
                          />
                          <i className="top-0 right-1 pointer-events-none fa-regular fa-calendar-range position-absolute w-25px h-100 d-flex align-items-center font-size-md text-[#878c93]"></i>
                        </div>
                        <Dropdown>
                          <OverlayTrigger
                            placement="top"
                            overlay={
                              <Tooltip id="tooltip">
                                <strong>Xuất Excel</strong>
                              </Tooltip>
                            }
                          >
                            <Dropdown.Toggle
                              variant="success"
                              id="timekeeping-export-dropdown"
                              aria-label="Xuất Excel"
                              type="button"
                              className="after:hidden !p-0 disabled:opacity-40 cursor-pointer flex items-center justify-center border-[1px] border-solid !border-[#d3d3d3] h-12 rounded-[6px] bg-white hover:!bg-[#f5f5f5] hover:!text-[#107c41] transiton-all w-12 shadow-[0_1px_2px_0_rgb(0,0,0,0.05)] font-medium !text-gray-700"
                              disabled={isExport}
                            >
                              {isExport && (
                                <div role="status">
                                  <svg
                                    aria-hidden="true"
                                    className="w-6 text-gray-200 animate-spin fill-primary"
                                    viewBox="0 0 100 101"
                                    fill="none"
                                    xmlns="http://www.w3.org/2000/svg"
                                  >
                                    <path
                                      d="M100 50.5908C100 78.2051 77.6142 100.591 50 100.591C22.3858 100.591 0 78.2051 0 50.5908C0 22.9766 22.3858 0.59082 50 0.59082C77.6142 0.59082 100 22.9766 100 50.5908ZM9.08144 50.5908C9.08144 73.1895 27.4013 91.5094 50 91.5094C72.5987 91.5094 90.9186 73.1895 90.9186 50.5908C90.9186 27.9921 72.5987 9.67226 50 9.67226C27.4013 9.67226 9.08144 27.9921 9.08144 50.5908Z"
                                      fill="currentColor"
                                    />
                                    <path
                                      d="M93.9676 39.0409C96.393 38.4038 97.8624 35.9116 97.0079 33.5539C95.2932 28.8227 92.871 24.3692 89.8167 20.348C85.8452 15.1192 80.8826 10.7238 75.2124 7.41289C69.5422 4.10194 63.2754 1.94025 56.7698 1.05124C51.7666 0.367541 46.6976 0.446843 41.7345 1.27873C39.2613 1.69328 37.813 4.19778 38.4501 6.62326C39.0873 9.04874 41.5694 10.4717 44.0505 10.1071C47.8511 9.54855 51.7191 9.52689 55.5402 10.0491C60.8642 10.7766 65.9928 12.5457 70.6331 15.2552C75.2735 17.9648 79.3347 21.5619 82.5849 25.841C84.9175 28.9121 86.7997 32.2913 88.1811 35.8758C89.083 38.2158 91.5421 39.6781 93.9676 39.0409Z"
                                      fill="currentFill"
                                    />
                                  </svg>
                                  <span className="sr-only">Loading...</span>
                                </div>
                              )}

                              {!isExport && (
                                <svg
                                  className="w-6"
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  xmlns="http://www.w3.org/2000/svg"
                                >
                                  <path
                                    d="M14 2H6C4.89543 2 4 2.89543 4 4V20C4 21.1046 4.89543 22 6 22H18C19.1046 22 20 21.1046 20 20V8L14 2Z"
                                    stroke="currentColor"
                                    strokeWidth={1.5}
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                  />

                                  <path
                                    d="M14 2V8H20"
                                    stroke="currentColor"
                                    strokeWidth={1.5}
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                  />

                                  <path
                                    d="M8 13L12 17"
                                    stroke="currentColor"
                                    strokeWidth={1.5}
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                  />

                                  <path
                                    d="M12 13L8 17"
                                    stroke="currentColor"
                                    strokeWidth={1.5}
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                  />

                                  <path
                                    d="M15 13H16"
                                    stroke="currentColor"
                                    strokeWidth={1.5}
                                    strokeLinecap="round"
                                  />

                                  <path
                                    d="M15 17H16"
                                    stroke="currentColor"
                                    strokeWidth={1.5}
                                    strokeLinecap="round"
                                  />
                                </svg>
                              )}
                            </Dropdown.Toggle>
                          </OverlayTrigger>
                          <Dropdown.Menu>
                            <Dropdown.Item
                              onClick={onExport}
                              disabled={isExport}
                            >
                              Tải xuống ngày{' '}
                              {moment(filters.From, 'DD/MM/YYYY').format(
                                'DD/MM/YYYY'
                              )}
                            </Dropdown.Item>
                            <Dropdown.Item
                              onClick={onExportMonth}
                              disabled={isExport}
                            >
                              Tải xuống tháng{' '}
                              {moment(filters.From, 'DD/MM/YYYY').format(
                                'MM/YYYY'
                              )}
                            </Dropdown.Item>
                          </Dropdown.Menu>
                        </Dropdown>
                      </div>

                      <div className="xl:hidden">
                        <Dropdown>
                          <Dropdown.Toggle className="!w-12 !h-12 flex items-center btn-success justify-center after:hidden !text-gray-700 !p-0 !bg-white !border-[1px] !border-solid !border-[#d3d3d3] !shadow-[0_1px_2px_0_rgb(0,0,0,0.05)] !rounded-[6px] hover:!bg-[#f5f5f5] transiton-all after:hidden">
                            <BarsArrowDownIcon className="w-7 absolute top-[10px] left-[11px]" />
                          </Dropdown.Toggle>

                          <Dropdown.Menu>
                            <Dropdown.Item
                              onClick={() =>
                                navigate('/bang-cham-cong/ca-lam-viec')
                              }
                            >
                              Ca làm việc
                            </Dropdown.Item>
                            <Dropdown.Item
                              onClick={() => navigate('thuong-phat')}
                            >
                              Thưởng phạt
                            </Dropdown.Item>
                            <Dropdown.Item
                              onClick={() =>
                                navigate(
                                  '/bang-cham-cong/phuong-thuc-cham-cong'
                                )
                              }
                            >
                              {!window.top?.GlobalConfig?.Admin
                                ?.an_cai_dai_dinh_vi
                                ? 'Định vị - Wifi'
                                : 'Wifi chấm công'}
                            </Dropdown.Item>
                            {window.top?.GlobalConfig?.Admin?.roster && (
                              <Dropdown.Item
                                onClick={() =>
                                  window?.top?.RosterSettingsModal &&
                                  window?.top?.RosterSettingsModal()
                                }
                              >
                                Lịch làm việc
                              </Dropdown.Item>
                            )}
                            <Dropdown.Divider
                              style={{
                                borderTop: '1px solid #ebebec',
                                opacity: 1
                              }}
                            />
                            <Dropdown.Item
                              onClick={() => navigate('danh-sach-xin-nghi')}
                            >
                              Xem danh sách ngày nghỉ
                            </Dropdown.Item>
                            <Dropdown.Item
                              onClick={() => navigate('danh-sach-theo-thang')}
                            >
                              Xem chấm công theo tháng
                            </Dropdown.Item>
                            <Dropdown.Divider
                              style={{
                                borderTop: '1px solid #ebebec',
                                opacity: 1
                              }}
                            />
                            <Dropdown.Item
                              className="lg:hidden"
                              onClick={() => setVisible(true)}
                            >
                              Bộ lọc
                            </Dropdown.Item>
                          </Dropdown.Menu>
                        </Dropdown>
                      </div>
                    </div>
                    <div className="hidden lg:block">
                      <div className="flex justify-between gap-2">
                        {window.top?.GlobalConfig?.Admin?.roster && (
                          <button
                            type="button"
                            className="gap-2.5 flex items-center justify-center border-[1px] border-solid border-[#d3d3d3] h-12 rounded-[6px] bg-white hover:!bg-[#f5f5f5] transiton-all px-[16px] shadow-[0_1px_2px_0_rgb(0,0,0,0.05)] font-medium text-gray-700"
                            onClick={() =>
                              window?.top?.RosterSettingsModal &&
                              window?.top?.RosterSettingsModal()
                            }
                          >
                            Lịch làm việc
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
                                d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 0 1 2.25-2.25h13.5A2.25 2.25 0 0 1 21 7.5v11.25m-18 0A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75m-18 0v-7.5A2.25 2.25 0 0 1 5.25 9h13.5A2.25 2.25 0 0 1 21 11.25v7.5m-9-6h.008v.008H12v-.008ZM12 15h.008v.008H12V15Zm0 2.25h.008v.008H12v-.008ZM9.75 15h.008v.008H9.75V15Zm0 2.25h.008v.008H9.75v-.008ZM7.5 15h.008v.008H7.5V15Zm0 2.25h.008v.008H7.5v-.008Zm6.75-4.5h.008v.008h-.008v-.008Zm0 2.25h.008v.008h-.008V15Zm0 2.25h.008v.008h-.008v-.008Zm2.25-4.5h.008v.008H16.5v-.008Zm0 2.25h.008v.008H16.5V15Z"
                              />
                            </svg>
                          </button>
                        )}
                        <button
                          type="button"
                          className="gap-2.5 flex items-center justify-center border-[1px] border-solid border-[#d3d3d3] h-12 rounded-[6px] bg-white hover:!bg-[#f5f5f5] transiton-all px-[16px] shadow-[0_1px_2px_0_rgb(0,0,0,0.05)] font-medium text-gray-700"
                          onClick={() => navigate('danh-sach-xin-nghi')}
                        >
                          Lịch nghỉ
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
                              d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 0 1 2.25-2.25h13.5A2.25 2.25 0 0 1 21 7.5v11.25m-18 0A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75m-18 0v-7.5A2.25 2.25 0 0 1 5.25 9h13.5A2.25 2.25 0 0 1 21 11.25v7.5"
                            />
                          </svg>
                        </button>
                        {/* <Dropdown>
                          <Dropdown.Toggle
                            className="border !w-11 !h-11 flex items-center justify-center after:hidden !p-0 !text-[#7e8299]"
                            id="dropdown-basic"
                          >
                            <i className="fa-regular fa-eye"></i>
                          </Dropdown.Toggle>

                          <Dropdown.Menu>
                            <Dropdown.Item
                              onClick={() => navigate('danh-sach-theo-thang')}
                            >
                              Xem chấm công theo tháng
                            </Dropdown.Item>
                            <Dropdown.Item
                              onClick={() => navigate('lich-lam-viec')}
                            >
                              Xem lịch làm việc
                            </Dropdown.Item>
                            <Dropdown.Item
                              onClick={() => navigate('danh-sach-xin-nghi')}
                            >
                              Xem danh sách xin nghỉ
                            </Dropdown.Item>
                          </Dropdown.Menu>
                        </Dropdown> */}
                        <Dropdown>
                          <Dropdown.Toggle
                            className="!w-12 !h-12 flex items-center btn-success justify-center after:hidden !text-gray-700 !p-0 !bg-white !border-[1px] !border-solid !border-[#d3d3d3] !shadow-[0_1px_2px_0_rgb(0,0,0,0.05)] !rounded-[6px] hover:!bg-[#f5f5f5] transiton-all"
                            id="dropdown-basic"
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
                                d="M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.325.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 0 1 1.37.49l1.296 2.247a1.125 1.125 0 0 1-.26 1.431l-1.003.827c-.293.241-.438.613-.43.992a7.723 7.723 0 0 1 0 .255c-.008.378.137.75.43.991l1.004.827c.424.35.534.955.26 1.43l-1.298 2.247a1.125 1.125 0 0 1-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.47 6.47 0 0 1-.22.128c-.331.183-.581.495-.644.869l-.213 1.281c-.09.543-.56.94-1.11.94h-2.594c-.55 0-1.019-.398-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 0 1-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 0 1-1.369-.49l-1.297-2.247a1.125 1.125 0 0 1 .26-1.431l1.004-.827c.292-.24.437-.613.43-.991a6.932 6.932 0 0 1 0-.255c.007-.38-.138-.751-.43-.992l-1.004-.827a1.125 1.125 0 0 1-.26-1.43l1.297-2.247a1.125 1.125 0 0 1 1.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.086.22-.128.332-.183.582-.495.644-.869l.214-1.28Z"
                              />
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z"
                              />
                            </svg>
                          </Dropdown.Toggle>

                          <Dropdown.Menu>
                            <Dropdown.Item
                              onClick={() =>
                                navigate('/bang-cham-cong/ca-lam-viec')
                              }
                            >
                              Ca làm việc
                            </Dropdown.Item>
                            <Dropdown.Item
                              onClick={() => navigate('thuong-phat')}
                            >
                              Thưởng phạt
                            </Dropdown.Item>
                            <Dropdown.Item
                              onClick={() =>
                                navigate(
                                  '/bang-cham-cong/phuong-thuc-cham-cong'
                                )
                              }
                            >
                              {!window.top?.GlobalConfig?.Admin
                                ?.an_cai_dai_dinh_vi
                                ? 'Định vị - Wifi'
                                : 'Wifi chấm công'}
                            </Dropdown.Item>
                            {window.top?.GlobalConfig?.Admin?.roster && (
                              <Dropdown.Item
                                className="xl:!hidden"
                                onClick={() =>
                                  window?.top?.RosterSettingsModal &&
                                  window?.top?.RosterSettingsModal()
                                }
                              >
                                Lịch làm việc
                              </Dropdown.Item>
                            )}
                          </Dropdown.Menu>
                        </Dropdown>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="p-0 card-body">
                  <FieldArray
                    name="list"
                    render={() => (
                      <AutoResizer>
                        {({ width, height }) => (
                          <Table
                            key={JSON.stringify(
                              values?.list?.map(item => item.UserID) || []
                            )}
                            className="BaseTable--has-hover"
                            fixed
                            rowKey="UserID"
                            width={width}
                            height={height}
                            columns={columns}
                            data={values?.list || []}
                            rowHeight={115}
                            ignoreFunctionInColumnCompare={false}
                            disabled={isLoading || Configs.isLoading}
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
                              isLoading || isFetching || Configs.isLoading ? (
                                <div className="top-0 flex justify-center overlay-layer bg-dark-o-10 h-100 zindex-1001 overlay-block">
                                  <div className="spinner spinner-primary"></div>
                                </div>
                              ) : null
                            }
                          />
                        )}
                      </AutoResizer>
                    )}
                  />
                </div>
                <div className="flex items-center justify-between card-footer">
                  <div>
                    <PickerCheckWorkTrack
                      CrDate={filters.From}
                      Lists={values?.list || []}
                      StockID={filters.StockID}
                      WorkShifts={Configs?.WorkShifts?.WorkShifts}
                    >
                      {({ open }) => (
                        <button
                          onClick={open}
                          className="btn btn-warning fw-500"
                          type="button"
                        >
                          Kiểm tra công
                        </button>
                      )}
                    </PickerCheckWorkTrack>
                  </div>
                  <div className="gap-2 d-flex justify-content-end align-items-center">
                    {window.top?.GlobalConfig?.Admin?.roster && (
                      <PickerAutoMarkOffday
                        filters={filters}
                        refetch={refetch}
                        StocksList={StocksList}
                      >
                        {({ open }) => (
                          <button
                            onClick={open}
                            type="button"
                            className={clsx(
                              'bg-[#ecf1f6] fw-500 border-0 h-[39px] rounded w-[42px]'
                            )}
                          >
                            <i className="fal fa-clipboard-list-check text-[18px]"></i>
                          </button>
                        )}
                      </PickerAutoMarkOffday>
                    )}
                    {adminTools_byStock?.hasRight && (
                      <PickerRatio
                        filters={filters}
                        onSubmit={val => {
                          autoUpdateRatio(values, formikProps.resetForm, val)
                        }}
                      >
                        {({ open }) => (
                          <button
                            onClick={open}
                            type="button"
                            className={clsx(
                              'bg-[#ecf1f6] fw-500 border-0 h-[39px] rounded w-[45px]'
                            )}
                          >
                            <i className="fal fa-users-cog text-[16px]"></i>
                          </button>
                        )}
                      </PickerRatio>
                    )}
                    {!isHidden && (
                      <>
                        {(window.top?.GlobalConfig?.Admin?.sua_ngay_cong ||
                          window?.top?.GlobalConfig?.Admin
                            ?.checkout_time_checkin) && (
                          <button
                            type="button"
                            onClick={() =>
                              autoUpdate(values, formikProps.setValues)
                            }
                            className={clsx(
                              'btn btn-primary fw-500',
                              saveTimeKeepMutation.isLoading &&
                                'spinner spinner-white spinner-right'
                            )}
                          >
                            Tự động tính lại
                          </button>
                        )}
                        {changed ? (
                          <button
                            type="button"
                            disabled={isLoading}
                            className={clsx(
                              'btn btn-warning fw-500',
                              isLoading && 'spinner spinner-white spinner-right'
                            )}
                            onClick={() => {
                              Swal.fire({
                                icon: 'warning',
                                title: 'Tải lại dữ liệu ?',
                                html: `Khi tải lại dữ liệu. Dữ liệu bạn đã nhập nhưng chưa thực hiện lưu thay đổi sẽ bị mất. Bạn vui lòng kiểm tra để không bị mất dữ liệu.`,
                                confirmButtonText: 'Xác nhận',
                                cancelButtonText: 'Đóng',
                                showCloseButton: true,
                                showCancelButton: true,
                                customClass: {
                                  confirmButton: 'btn btn-success'
                                  //cancelButton: "btn btn-danger",
                                },
                                showLoaderOnConfirm: true,
                                preConfirm: () => {
                                  return new Promise(
                                    async (resolve, reject) => {
                                      await refetch()
                                      resolve()
                                    }
                                  )
                                },
                                allowOutsideClick: () => !Swal.isLoading()
                              }).then(result => {
                                if (result.isConfirmed) {
                                  window?.top?.toastr?.success(
                                    'Tải lại thành công.',
                                    '',
                                    {
                                      timeOut: 200
                                    }
                                  )
                                }
                              })
                            }}
                          >
                            Tải lại dữ liệu
                          </button>
                        ) : (
                          <button
                            type="submit"
                            disabled={saveTimeKeepMutation.isLoading}
                            className={clsx(
                              'btn btn-success fw-500',
                              saveTimeKeepMutation.isLoading &&
                                'spinner spinner-white spinner-right'
                            )}
                          >
                            Lưu thay đổi
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </div>
            </Form>
          )
        }}
      </Formik>
      <Modal
        show={visible}
        onHide={() => setVisible(false)}
        dialogClassName="modal-content-right max-w-400px"
        scrollable={true}
        enforceFocus={false}
      >
        <Modal.Header closeButton>
          <Modal.Title className="font-title text-uppercase">
            Bộ lọc
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <div className="w-full !mb-5">
            <div className="mb-1">Nhân viên</div>
            <div className="position-relative">
              <input
                className="form-control"
                type="text"
                placeholder="Nhập tên nhân viên"
                onChange={evt => {
                  if (typingTimeoutRef.current) {
                    clearTimeout(typingTimeoutRef.current)
                  }
                  typingTimeoutRef.current = setTimeout(() => {
                    setFilters(prevState => ({
                      ...prevState,
                      Key: evt.target.value
                    }))
                  }, 300)
                }}
              />
              <i className="top-0 right-0 pointer-events-none fa-regular fa-magnifying-glass position-absolute w-30px h-100 d-flex align-items-center font-size-md text-muted"></i>
            </div>
          </div>
          <div className="w-full !mb-5">
            <div className="mb-1">Cơ sở</div>
            <Select
              options={StocksList}
              className="select-control"
              classNamePrefix="select"
              placeholder="Chọn cơ sở"
              value={filters.StockID}
              onChange={otp =>
                setFilters(prevState => ({
                  ...prevState,
                  StockID: otp
                }))
              }
            />
          </div>
          <div>
            <div className="mb-1">Ngày chấm công</div>
            <div className="position-relative">
              <DatePicker
                selected={CrDate}
                onChange={date => setCrDate(date)}
                className="form-control"
                dateFormat={'dd/MM/yyyy'}
                maxDate={new Date()}
              />
              <i className="top-0 right-0 pointer-events-none fa-regular fa-calendar-range position-absolute w-25px h-100 d-flex align-items-center font-size-md text-muted"></i>
            </div>
          </div>
        </Modal.Body>
      </Modal>
    </>
  )
}

export default TimekeepingHome
