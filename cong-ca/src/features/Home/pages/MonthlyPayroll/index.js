import React, { useEffect, useId, useMemo, useRef, useState } from 'react'
import Table, { AutoResizer } from 'react-base-table'
import { useNavigate } from 'react-router-dom'
import 'react-base-table/styles.css'
import DatePicker from 'react-datepicker'
import { useSelector } from 'react-redux'
import Select from 'react-select'
import worksheetApi from 'src/api/worksheet.api'
import moment from 'moment'
import { useInfiniteQuery } from 'react-query'
import { ArrayHelpers } from 'src/helpers/ArrayHelpers'
import 'sweetalert2/src/sweetalert2.scss'
import Text from 'react-texty'
import {
  Dropdown,
  Modal,
  Overlay,
  OverlayTrigger,
  Popover,
  Tooltip
} from 'react-bootstrap'
import { PriceHelper } from 'src/helpers/PriceHelper'
import { BarsArrowDownIcon } from '@heroicons/react/24/solid'
import { InformationCircleIcon } from '@heroicons/react/24/outline'
import useWindowSize from 'src/hooks/useWindowSize'
import ExcelHepers from 'src/helpers/ExcelHepers'
import { useRoles } from 'src/hooks/useRoles'
import WorksHelpers from 'src/helpers/WorksHelpers'
import { CheckInOutHelpers } from 'src/helpers/CheckInOutHelpers'

const getShiftTimes = track => ({
  timeFrom: track?.Info?.WorkToday?.TimeFrom,
  timeTo:
    track?.Info?.CheckOut?.WorkToday?.TimeTo || track?.Info?.WorkToday?.TimeTo
})

/**
 * @typedef {'DI_MUON' | 'DI_SOM' | 'VE_MUON' | 'VE_SOM'} TimekeepingType
 * @typedef {{ TimeFrom?: string, TimeTo?: string }} WorkToday
 * @typedef {{
 *   CheckIn?: string,
 *   CheckOut?: string,
 *   Info?: { WorkToday?: WorkToday, CheckOut?: { WorkToday?: WorkToday } }
 * }} WorkTrack
 * @param {{ arr: WorkTrack[], type: TimekeepingType }} options
 * @returns {number}
 */
const sumTotalMinutes = ({ arr, type }) => {
  const isCheckIn = type === 'DI_MUON' || type === 'DI_SOM'
  const isLate = type === 'DI_MUON' || type === 'VE_MUON'
  const workdayWindow = window.top?.GlobalConfig?.Admin?.checkout_time_checkin

  return arr.reduce((total, track) => {
    const timestamp = isCheckIn ? track.CheckIn : track.CheckOut
    const { timeFrom, timeTo } = getShiftTimes(track)
    const shiftTime = isCheckIn ? timeFrom : timeTo
    const actual = moment(timestamp, moment.ISO_8601, true)
    if (!actual.isValid() || !moment(shiftTime, 'HH:mm', true).isValid()) {
      return total
    }

    let difference
    if (workdayWindow) {
      const { start, end } = WorksHelpers.getWorkTimeRange({
        CrDate: actual,
        TimeFrom: timeFrom,
        TimeTo: timeTo,
        CheckOutTimeCheckIn: workdayWindow
      })
      const scheduled = isCheckIn ? start : end
      difference = scheduled && actual.diff(scheduled, 'minutes')
    }

    if (!Number.isFinite(difference)) {
      difference = WorksHelpers.diffTimeIgnoreDate(
        actual.format('HH:mm'),
        shiftTime
      )
    }

    return total + Math.max(0, isLate ? difference : -difference)
  }, 0)
}

const getTimekeepingTracks = (list, type) => {
  const isCheckIn = type === 'DI_MUON' || type === 'DI_SOM'
  const isCompany = type === 'DI_SOM' || type === 'VE_MUON'

  return (list || []).filter(track => {
    const info = isCheckIn ? track?.Info : track?.Info?.CheckOut
    const savedType =
      info?.TimekeepingType?.value ||
      CheckInOutHelpers.getTimekeepingType(info).Option?.value
    if (
      savedType !== type ||
      !info.Type ||
      (info.Type === 'CONG_TY') !== isCompany
    ) {
      return false
    }

    const { timeFrom, timeTo } = getShiftTimes(track)
    return Boolean(isCheckIn ? timeFrom : timeTo)
  })
}

const getTimekeepingMinutes = list => ({
  DI_MUON_CA_NHAN_PHUT: sumTotalMinutes({
    arr: getTimekeepingTracks(list, 'DI_MUON'),
    type: 'DI_MUON'
  }),
  DI_SOM_CONG_TY_PHUT: sumTotalMinutes({
    arr: getTimekeepingTracks(list, 'DI_SOM'),
    type: 'DI_SOM'
  }),
  VE_MUON_CONG_TY_PHUT: sumTotalMinutes({
    arr: getTimekeepingTracks(list, 'VE_MUON'),
    type: 'VE_MUON'
  }),
  VE_SOM_CA_NHAN_PHUT: sumTotalMinutes({
    arr: getTimekeepingTracks(list, 'VE_SOM'),
    type: 'VE_SOM'
  })
})

const sumTimekeepingValue = (list, type) => {
  const isCheckIn = type === 'DI_MUON' || type === 'DI_SOM'

  return (list || []).reduce((total, track) => {
    const info = isCheckIn ? track?.Info : track?.Info?.CheckOut
    const saved = CheckInOutHelpers.getTimekeepingType(info)
    if ((info?.TimekeepingType?.value || saved.Option?.value) !== type) {
      return total
    }

    const fallback = saved.Option?.value === type ? saved.Value : 0
    const value = info?.TimekeepingTypeValue
    const amount = Number(value == null || value === '' ? fallback : value)
    return total + (Number.isFinite(amount) ? Math.abs(amount) : 0)
  }, 0)
}

const formatTimekeepingCount = (count, minutes) => {
  const totalCount = count ?? 0
  if (!(minutes > 0)) return String(totalCount)

  const hours = Math.floor(minutes / 60)
  const remainingMinutes = minutes % 60
  const duration = `${hours ? `${hours}h` : ''}${
    remainingMinutes ? `${remainingMinutes}p` : ''
  }`

  return `${totalCount} (${duration})`
}

function TimekeepingCount({ count, minutes, list, type, label }) {
  const id = useId()
  const buttonRef = useRef(null)
  const closeTimer = useRef(null)
  const [mode, setMode] = useState(null)
  const tracks = getTimekeepingTracks(list, type)
  const show = tracks.length > 0 && mode !== null

  useEffect(() => () => window.clearTimeout(closeTimer.current), [])

  const openOnHover = event => {
    if (event.pointerType !== 'mouse') return
    window.clearTimeout(closeTimer.current)
    setMode(current => current || 'hover')
  }

  const closeOnLeave = event => {
    if (event.pointerType !== 'mouse' || mode !== 'hover') return
    window.clearTimeout(closeTimer.current)
    closeTimer.current = window.setTimeout(() => {
      setMode(current => (current === 'hover' ? null : current))
    }, 180)
  }

  const toggleOnClick = () => {
    window.clearTimeout(closeTimer.current)
    setMode(current => (current === 'click' ? null : 'click'))
  }

  const hide = event => {
    if (event.type === 'click' && buttonRef.current?.contains(event.target)) {
      return
    }
    window.clearTimeout(closeTimer.current)
    setMode(null)
  }

  return (
    <div className="flex items-center justify-between w-full gap-1 whitespace-nowrap">
      <span>{formatTimekeepingCount(count, minutes)}</span>
      {tracks.length > 0 && (
        <>
          <button
            ref={buttonRef}
            type="button"
            aria-label={`Xem ngày chấm công: ${label}`}
            aria-expanded={show}
            aria-controls={show ? id : undefined}
            onPointerEnter={openOnHover}
            onPointerLeave={closeOnLeave}
            onClick={toggleOnClick}
            className="flex shrink-0 items-center justify-center size-7 rounded bg-transparent border-0 p-0 text-warning hover:bg-yellow-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-current"
          >
            <InformationCircleIcon className="size-6" aria-hidden="true" />
          </button>
          <Overlay
            target={buttonRef.current}
            show={show}
            placement="bottom"
            flip
            rootClose
            onHide={hide}
          >
            {props => (
              <Popover
                {...props}
                id={id}
                role="region"
                aria-label={label}
                onPointerEnter={openOnHover}
                onPointerLeave={closeOnLeave}
              >
                <Popover.Header as="div" className="!p-3">
                  {label}
                </Popover.Header>
                <Popover.Body className="p-0">
                  <ul
                    className="list-none m-0 p-0 max-h-[min(16rem,45vh)] overflow-y-auto divide-y divide-solid divide-gray-200"
                    tabIndex={0}
                  >
                    {show &&
                      tracks.map((track, index) => {
                        const checkIn = moment(
                          track.CheckIn,
                          moment.ISO_8601,
                          true
                        )
                        const checkOut = moment(
                          track.CheckOut,
                          moment.ISO_8601,
                          true
                        )
                        const date = checkIn.isValid() ? checkIn : checkOut
                        const { timeFrom, timeTo } = getShiftTimes(track)

                        return (
                          <li key={index} className="!p-3 whitespace-nowrap">
                            <div className="font-semibold">
                              {date.isValid() ? date.format('DD/MM/YYYY') : '—'}{' '}
                              ({timeFrom} – {timeTo})
                            </div>
                            <div>
                              Vào{' '}
                              {checkIn.isValid()
                                ? checkIn.format('HH:mm')
                                : '—'}
                              {' · '}
                              Ra{' '}
                              {checkOut.isValid()
                                ? checkOut.format('HH:mm')
                                : '—'}
                            </div>
                          </li>
                        )
                      })}
                  </ul>
                </Popover.Body>
              </Popover>
            )}
          </Overlay>
        </>
      )}
    </div>
  )
}

function MonthlyPayroll(props) {
  const navigate = useNavigate()

  const { CrStockID, rightTree } = useSelector(({ auth }) => ({
    Stocks: auth?.Info?.Stocks || [],
    CrStockID: auth?.Info?.CrStockID,
    rightsSum: auth?.Info?.rightsSum?.cong_ca || {},
    rightTree: auth?.Info?.rightTree
  }))

  const [StocksList, setStocksList] = useState([])
  const [visible, setVisible] = useState(false)
  const [filters, setFilters] = useState({
    StockID: '', // ID Stock
    Month: new Date(),
    pi: 1, // Trang hiện tại
    ps: 20 // Số lượng item
  })
  const [isExport, setIsExport] = useState(false)

  const { width } = useWindowSize()

  const { cong_ca } = useRoles({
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

  const { data, fetchNextPage, hasNextPage, isLoading, isFetching } =
    useInfiniteQuery({
      queryKey: ['ListUserSalary', filters],
      queryFn: async ({ pageParam = 1 }) => {
        const newObj = {
          mon: filters.Month ? moment(filters.Month).format('MM/YYYY') : '',
          stockid: filters.StockID ? filters.StockID.value : '',
          // UserIDs: filters.UserID ? [filters.UserID.value] : '',
          pi: pageParam,
          ps: filters.ps
        }
        const { data } = await worksheetApi.listUserSalary(newObj)
        return (
          {
            ...data,
            pcount: data?.pcount || 1,
            pi: pageParam,
            list:
              data?.list?.map(item => ({
                ...item,
                UserID: item.User.ID,
                TrackValue: {
                  ...item.TrackValue,
                  ...getTimekeepingMinutes(item.TrackValue?.List),
                  DI_MUON_TIEN: sumTimekeepingValue(
                    item.TrackValue?.List,
                    'DI_MUON'
                  ),
                  VE_SOM_TIEN: sumTimekeepingValue(
                    item.TrackValue?.List,
                    'VE_SOM'
                  ),
                  DI_SOM_TIEN: sumTimekeepingValue(
                    item.TrackValue?.List,
                    'DI_SOM'
                  ),
                  VE_MUON_TIEN: sumTimekeepingValue(
                    item.TrackValue?.List,
                    'VE_MUON'
                  )
                }
              })) || []
          } || []
        )
      },
      getNextPageParam: (lastPage, pages) => {
        return lastPage.pi === lastPage.pcount ? undefined : lastPage.pi + 1
      },
      keepPreviousData: true,
      enabled: Boolean(filters.StockID && filters.Month)
    })

  let List = ArrayHelpers.useInfiniteQuery(data?.pages, 'list')

  const columns = useMemo(
    () => [
      {
        key: 'index',
        title: 'STT',
        dataKey: 'index',
        cellRenderer: ({ rowIndex }) =>
          filters.ps * (filters.pi - 1) + (rowIndex + 1),
        width: 60,
        sortable: false,
        align: 'center'
      },
      {
        width: width > 767 ? 300 : 200,
        title: 'Họ tên nhân viên',
        key: 'User.FullName',
        sortable: false,
        cellRenderer: ({ rowData }) => (
          <OverlayTrigger
            placement="top"
            overlay={
              <Tooltip className="min-w-[200px]" id="tooltip">
                <div className="text-left text-[14px]">
                  <div className="mb-1.5">
                    <div className="text-muted">ID</div>
                    <div className="font-semibold text-black">
                      {rowData?.User?.ID}
                    </div>
                  </div>
                  <div>
                    <div className="text-muted">Tài khoản</div>
                    <div className="font-semibold text-black">
                      {rowData?.User?.UserName}
                    </div>
                  </div>
                </div>
              </Tooltip>
            }
          >
            <div className="max-w-full cursor-pointer">
              {rowData?.User?.FullName}
            </div>
          </OverlayTrigger>
        ),
        className: 'font-semibold'
      },
      {
        width: width > 767 ? 150 : 120,
        title: 'Số công',
        key: 'TrackValue.WorkQty',
        cellRenderer: ({ rowData }) => rowData?.TrackValue?.WorkQty,
        sortable: false
      },
      {
        width: width > 767 ? 145 : 120,
        title: 'Phụ cấp ngày',
        key: 'TrackValue.WorkQtyAllowance',
        cellRenderer: ({ rowData }) => {
          if (window.top?.GlobalConfig?.Admin?.phu_cap_ngay_cong2) {
            return PriceHelper.formatVND(
              (rowData?.TrackValue?.WorkQtyAllowance || 0) *
                (rowData?.TrackValue?.Config?.Values?.TRO_CAP_NGAY || 0) +
                (rowData?.TrackValue?.WorkQtyAllowance2 || 0) *
                  ((rowData?.TrackValue?.Config?.Values?.TRO_CAP_NGAY || 0) / 2)
            )
          }
          return PriceHelper.formatVND(
            (rowData?.TrackValue?.WorkQtyAllowance || 0) *
              (rowData?.TrackValue?.Config?.Values?.TRO_CAP_NGAY || 0)
          )
        },
        sortable: false
      },
      {
        width: width > 767 ? 210 : 180,
        title: 'Tổng lương chấm công',
        key: 'NGAY_LUONG_CO_BAN',
        sortable: false,
        cellRenderer: ({ rowData }) =>
          PriceHelper.formatVND(
            rowData?.TrackValue?.WorkQty !== rowData?.NGAY_CONG
              ? rowData?.TrackValue?.WorkQty * rowData?.NGAY_LUONG_CO_BAN
              : rowData?.LUONG_CO_BAN_THANG
          )
      },
      {
        width: width > 767 ? 190 : 140,
        title: 'Đi muộn việc cá nhân',
        key: 'TrackValue.SO_LAN_DI_MUON_CN',
        cellRenderer: ({ rowData, column }) => (
          <TimekeepingCount
            count={rowData?.TrackValue?.SO_LAN_DI_MUON_CN}
            minutes={rowData?.TrackValue?.DI_MUON_CA_NHAN_PHUT}
            list={rowData?.TrackValue?.List}
            type="DI_MUON"
            label={column.title}
          />
        ),
        className: 'tabular-nums',
        sortable: false
      },
      {
        width: width > 767 ? 180 : 140,
        title: 'Đi sớm việc công ty',
        key: 'TrackValue.SO_LAN_DI_SOM_CTY',
        cellRenderer: ({ rowData, column }) => (
          <TimekeepingCount
            count={rowData?.TrackValue?.SO_LAN_DI_SOM_CTY}
            minutes={rowData?.TrackValue?.DI_SOM_CONG_TY_PHUT}
            list={rowData?.TrackValue?.List}
            type="DI_SOM"
            label={column.title}
          />
        ),
        className: 'tabular-nums',
        sortable: false
      },
      {
        width: width > 767 ? 190 : 140,
        title: 'Về muộn việc công ty',
        key: 'TrackValue.SO_LAN_VE_MUON_CTY',
        cellRenderer: ({ rowData, column }) => (
          <TimekeepingCount
            count={rowData?.TrackValue?.SO_LAN_VE_MUON_CTY}
            minutes={rowData?.TrackValue?.VE_MUON_CONG_TY_PHUT}
            list={rowData?.TrackValue?.List}
            type="VE_MUON"
            label={column.title}
          />
        ),
        className: 'tabular-nums',
        sortable: false
      },
      {
        width: width > 767 ? 180 : 140,
        title: 'Về sớm việc cá nhân',
        key: 'TrackValue.SO_LAN_VE_SOM_CN',
        cellRenderer: ({ rowData, column }) => (
          <TimekeepingCount
            count={rowData?.TrackValue?.SO_LAN_VE_SOM_CN}
            minutes={rowData?.TrackValue?.VE_SOM_CA_NHAN_PHUT}
            list={rowData?.TrackValue?.List}
            type="VE_SOM"
            label={column.title}
          />
        ),
        className: 'tabular-nums',
        sortable: false
      },
      {
        width: width > 767 ? 180 : 140,
        title: 'Phạt đi muộn',
        key: 'TrackValue.DI_MUON_TIEN',
        cellRenderer: ({ rowData }) =>
          PriceHelper.formatVND(-(rowData?.TrackValue?.DI_MUON_TIEN ?? 0)),
        className: 'tabular-nums',
        sortable: false
      },
      {
        width: width > 767 ? 180 : 140,
        title: 'Phạt về sớm',
        key: 'TrackValue.VE_SOM_TIEN',
        cellRenderer: ({ rowData }) =>
          PriceHelper.formatVND(-(rowData?.TrackValue?.VE_SOM_TIEN ?? 0)),
        className: 'tabular-nums',
        sortable: false
      },
      {
        width: width > 767 ? 245 : 180,
        title: 'Tổng phạt (Đi muộn, về sớm)',
        key: 'DI_MUON+VE_SOM',
        sortable: false,
        cellRenderer: ({ rowData }) =>
          rowData.TrackValue.DI_MUON + rowData.TrackValue.VE_SOM > 0
            ? `-${PriceHelper.formatVND(
                rowData.TrackValue.DI_MUON + rowData.TrackValue.VE_SOM
              )}`
            : PriceHelper.formatVND(
                rowData.TrackValue.DI_MUON + rowData.TrackValue.VE_SOM
              ),
        hidden: true
      },
      {
        width: width > 767 ? 180 : 140,
        title: 'Tăng ca đi sớm',
        key: 'TrackValue.DI_SOM_TIEN',
        cellRenderer: ({ rowData }) =>
          PriceHelper.formatVND(rowData?.TrackValue?.DI_SOM_TIEN ?? 0),
        className: 'tabular-nums',
        sortable: false
      },
      {
        width: width > 767 ? 180 : 140,
        title: 'Tăng ca về muộn',
        key: 'TrackValue.VE_MUON_TIEN',
        cellRenderer: ({ rowData }) =>
          PriceHelper.formatVND(rowData?.TrackValue?.VE_MUON_TIEN ?? 0),
        className: 'tabular-nums',
        sortable: false
      },
      {
        width: width > 767 ? 200 : 180,
        title: 'Tổng Tăng ca, Thêm giờ',
        key: 'DI_SOM+VE_MUON',
        sortable: false,
        cellRenderer: ({ rowData }) =>
          `${PriceHelper.formatVND(
            rowData.TrackValue.DI_SOM + rowData.TrackValue.VE_MUON
          )}`,
        hidden: true
      },
      {
        width: width > 767 ? 180 : 180,
        title: 'Tổng lương tháng',
        key: 'Total',
        sortable: false,
        cellRenderer: ({ rowData }) => {
          let LUONG_CO_BAN =
            rowData?.TrackValue?.WorkQty !== rowData?.NGAY_CONG
              ? rowData?.TrackValue?.WorkQty * rowData?.NGAY_LUONG_CO_BAN
              : rowData?.LUONG_CO_BAN_THANG

          let TONG_LUONG_THANG =
            LUONG_CO_BAN -
            (rowData?.TrackValue?.DI_MUON + rowData?.TrackValue?.VE_SOM) +
            (rowData?.TrackValue?.DI_SOM + rowData?.TrackValue?.VE_MUON) +
            (rowData?.TrackValue?.WorkQtyAllowance || 0) *
              (rowData?.TrackValue?.Config?.Values?.TRO_CAP_NGAY || 0)

          if (window.top?.GlobalConfig?.Admin?.phu_cap_ngay_cong2) {
            TONG_LUONG_THANG =
              LUONG_CO_BAN -
              (rowData?.TrackValue?.DI_MUON + rowData?.TrackValue?.VE_SOM) +
              (rowData?.TrackValue?.DI_SOM + rowData?.TrackValue?.VE_MUON) +
              (rowData?.TrackValue?.WorkQtyAllowance || 0) *
                (rowData?.TrackValue?.Config?.Values?.TRO_CAP_NGAY || 0) +
              (rowData?.TrackValue?.WorkQtyAllowance2 || 0) *
                ((rowData?.TrackValue?.Config?.Values?.TRO_CAP_NGAY || 0) / 2)
          }

          return PriceHelper.formatVND(TONG_LUONG_THANG)
        },
        frozen: 'right',
        className: 'font-semibold'
      },
      {
        width: 135,
        title: '#',
        key: '#',
        sortable: false,
        cellRenderer: ({ rowData }) => (
          <div className="flex items-center justify-center w-full">
            <button
              onClick={() =>
                navigate(
                  `/bang-cham-cong/${rowData?.User?.ID}?CrDate=${moment(
                    filters?.Month
                  ).format('DD/MM/YYYY')}&StockID=${rowData?.User?.StockID}`
                )
              }
              type="button"
              className="text-[13px] font-medium h-[35px] px-3.5 rounded-[4px] text-white border-0 bg-primary"
            >
              Xem chi tiết
            </button>
          </div>
        ),
        frozen: 'right',
        headerClassName: 'justify-center'
      }
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [width]
  )

  const TableCell = ({ className, cellData }) => (
    <Text tooltipMaxWidth={280} className={className}>
      {cellData}
    </Text>
  )

  const TableHeaderCell = ({ className, column }) => (
    <Text tooltipMaxWidth={280} className={className}>
      {column.title}
    </Text>
  )

  const onExport = () => {
    window?.top?.loading &&
      window?.top?.loading('Đang thực hiện ...', () => {
        setIsExport(true)
        const newObj = {
          mon: filters.Month ? moment(filters.Month).format('MM/YYYY') : '',
          stockid: filters.StockID ? filters.StockID.ID : '',
          // UserIDs: filters.UserID ? [filters.UserID.value] : '',
          pi: 1,
          ps: 5000
        }
        worksheetApi.listUserSalary(newObj).then(({ data }) => {
          ExcelHepers.dataToExcel(
            'Chấm công tháng ' + moment(filters.Month).format('MM-YYYY'),
            (sheet, workbook) => {
              workbook.suspendPaint()
              workbook.suspendEvent()
              let Head = [
                'STT',
                'HỌ TÊN NHÂN VIÊN',
                'SỐ CÔNG',
                'PHỤ CẤP NGÀY',
                'ĐI MUỘN VIỆC CÁ NHÂN',
                'ĐI MUỘN VIỆC CÁ NHÂN (Phút)',
                'ĐI SỚM VIỆC CÔNG TY',
                'ĐI SỚM VIỆC CÔNG TY (Phút)',
                'VỀ MUỘN VIỆC CÔNG TY',
                'VỀ MUỘN VIỆC CÔNG TY (Phút)',
                'VỀ SỚM VIỆC CÁ NHÂN',
                'VỀ SỚM VIỆC CÁ NHÂN (Phút)',
                'TỔNG LƯƠNG CHẤM CÔNG',
                'TỔNG PHẠT (ĐI SỚM / VỀ MUỘN)',
                'TĂNG CA ĐI SỚM',
                'TĂNG CA VỀ MUỘN',
                'TỔNG TĂNG CA, THÊM GIỜ',
                'TỔNG LƯƠNG THÁNG'
              ]

              let Response = [Head]

              if (data?.list && data?.list.length > 0) {
                for (let [index, item] of data?.list.entries()) {
                  let LUONG_CO_BAN =
                    item?.TrackValue?.WorkQty !== item?.NGAY_CONG
                      ? item?.TrackValue?.WorkQty * item?.NGAY_LUONG_CO_BAN
                      : item?.LUONG_CO_BAN_THANG
                  let TONG_LUONG_THANG =
                    LUONG_CO_BAN -
                    (item.TrackValue.DI_MUON + item.TrackValue.VE_SOM) +
                    (item.TrackValue.DI_SOM + item.TrackValue.VE_MUON) +
                    (item?.TrackValue?.WorkQtyAllowance || 0) *
                      (item?.TrackValue?.Config?.Values?.TRO_CAP_NGAY || 0)

                  if (window.top?.GlobalConfig?.Admin?.phu_cap_ngay_cong2) {
                    TONG_LUONG_THANG =
                      LUONG_CO_BAN -
                      (item.TrackValue.DI_MUON + item.TrackValue.VE_SOM) +
                      (item.TrackValue.DI_SOM + item.TrackValue.VE_MUON) +
                      (item?.TrackValue?.WorkQtyAllowance || 0) *
                        (item?.TrackValue?.Config?.Values?.TRO_CAP_NGAY || 0) +
                      (item?.TrackValue?.WorkQtyAllowance2 || 0) *
                        ((item?.TrackValue?.Config?.Values?.TRO_CAP_NGAY || 0) /
                          2)
                  }
                  const minutes = getTimekeepingMinutes(item.TrackValue?.List)
                  let newArray = [
                    index + 1,
                    item?.User?.FullName,
                    item?.TrackValue?.WorkQty,
                    (item?.TrackValue?.WorkQtyAllowance || 0) *
                      (item?.TrackValue?.Config?.Values?.TRO_CAP_NGAY || 0),
                    item?.TrackValue?.SO_LAN_DI_MUON_CN,
                    minutes.DI_MUON_CA_NHAN_PHUT || null,
                    item?.TrackValue?.SO_LAN_DI_SOM_CTY,
                    minutes.DI_SOM_CONG_TY_PHUT || null,
                    item?.TrackValue?.SO_LAN_VE_MUON_CTY,
                    minutes.VE_MUON_CONG_TY_PHUT || null,
                    item?.TrackValue?.SO_LAN_VE_SOM_CN,
                    minutes.VE_SOM_CA_NHAN_PHUT || null,
                    LUONG_CO_BAN,
                    item?.TrackValue.DI_MUON + item?.TrackValue.VE_SOM > 0
                      ? `-${item?.TrackValue.DI_MUON + item?.TrackValue.VE_SOM}`
                      : item?.TrackValue.DI_MUON + item?.TrackValue.VE_SOM,
                    sumTimekeepingValue(item.TrackValue?.List, 'DI_SOM'),
                    sumTimekeepingValue(item.TrackValue?.List, 'VE_MUON'),
                    item?.TrackValue.DI_SOM + item?.TrackValue.VE_MUON,
                    TONG_LUONG_THANG
                  ]
                  Response.push(newArray)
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
                  'Chấm công tháng- ' + moment(filters.Month).format('MM-YYYY')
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

              for (let i = 0; i <= TotalRow; i++) {
                workbook.getActiveSheet().setFormatter(i + 3, 3, '#,#')
                workbook.getActiveSheet().setFormatter(i + 3, 4, '#,#')
                workbook.getActiveSheet().setFormatter(i + 3, 13, '#,#')
                workbook.getActiveSheet().setFormatter(i + 3, 14, '#,##0')
                workbook.getActiveSheet().setFormatter(i + 3, 15, '#,##0')
                workbook.getActiveSheet().setFormatter(i + 3, 16, '#,#')
                workbook.getActiveSheet().setFormatter(i + 3, 17, '#,#')
              }

              window.top?.toastr?.remove()

              //Finish
              workbook.resumePaint()
              workbook.resumeEvent()

              setIsExport(false)
            }
          )
        })
      })
  }

  return (
    <div className="h-100 card">
      <div style={{ borderBottom: '1px solid #eeeeee' }}>
        <div className="px-[1.75rem] h-[75px] flex items-center">
          <div className="text-[30px] font-extrabold leading-[38px]">
            Chấm công
          </div>
        </div>
        <div>
          <div className="flex justify-between bg-[#f8f8fb] py-[16px] px-[1.75rem]">
            <div className="flex justify-between gap-2">
              <div className="d-flex align-items-center justify-content-center gap-2.5">
                <div className="flex -space-x-px shadow-[0_1px_2px_0_rgb(0,0,0,0.05)] rounded-lg">
                  <button
                    onClick={() => navigate('/bang-cham-cong')}
                    className="bg-white px-3 h-12 text-gray-700 border-[1px] border-solid border-[#d3d3d3] text-[14px] font-medium hover:!bg-primary hover:text-white first:rounded-l-lg last:rounded-r-lg hover:border-primary hover:border-r-primary transition-all"
                    type="button"
                  >
                    Xem theo ngày
                  </button>
                  <button
                    onClick={() =>
                      navigate('/bang-cham-cong/danh-sach-theo-thang')
                    }
                    className="bg-primary px-3 h-12 text-white border-[1px] border-solid border-primary text-[14px] font-medium hover:!bg-primary hover:text-white first:rounded-l-lg last:rounded-r-lg hover:border-primary hover:border-r-primary transition-all"
                    type="button"
                  >
                    Xem theo tháng
                  </button>
                </div>
                <div className="hidden lg:flex gap-2.5">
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
                  <div className="position-relative w-150px">
                    <DatePicker
                      showMonthYearPicker
                      onChange={dates => {
                        setFilters(prevState => ({
                          ...prevState,
                          Month: dates
                        }))
                      }}
                      placeholderText="Chọn tháng"
                      className="px-[16px] h-12 outline-none border-[1px] border-solid border-[#d3d3d3] focus:border-primary shadow-[0_1px_2px_0_rgb(0,0,0,0.05)] rounded-[6px] w-full"
                      dateFormat={'MM/yyyy'}
                      selected={filters.Month}
                    />
                    <i className="top-0 right-1 pointer-events-none fa-regular fa-calendar-range position-absolute w-25px h-100 d-flex align-items-center font-size-md text-[#878c93]"></i>
                  </div>
                  <OverlayTrigger
                    placement="top"
                    overlay={
                      <Tooltip id="tooltip">
                        <strong>Xuất Excel</strong>
                      </Tooltip>
                    }
                  >
                    <button
                      type="button"
                      className="disabled:opacity-40 cursor-pointer flex items-center justify-center border-[1px] border-solid border-[#d3d3d3] h-12 rounded-[6px] bg-white hover:!bg-[#f5f5f5] hover:!text-[#107c41] transiton-all w-12 shadow-[0_1px_2px_0_rgb(0,0,0,0.05)] font-medium text-gray-700"
                      onClick={onExport}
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
                    </button>
                  </OverlayTrigger>
                </div>
                <div className="xl:hidden">
                  <Dropdown>
                    <Dropdown.Toggle className="!w-12 !h-12 flex items-center btn-success justify-center after:hidden !text-gray-700 !p-0 !bg-white !border-[1px] !border-solid !border-[#d3d3d3] !shadow-[0_1px_2px_0_rgb(0,0,0,0.05)] !rounded-[6px] hover:!bg-[#f5f5f5] transiton-all after:hidden">
                      <BarsArrowDownIcon className="w-7 absolute top-[10px] left-[11px]" />
                    </Dropdown.Toggle>

                    <Dropdown.Menu>
                      <Dropdown.Item
                        onClick={() => navigate('/bang-cham-cong/ca-lam-viec')}
                      >
                        Ca làm việc
                      </Dropdown.Item>
                      <Dropdown.Item
                        onClick={() => navigate('/bang-cham-cong/thuong-phat')}
                      >
                        Thưởng phạt
                      </Dropdown.Item>
                      <Dropdown.Item
                        onClick={() =>
                          navigate('/bang-cham-cong/phuong-thuc-cham-cong')
                        }
                      >
                        {!window.top?.GlobalConfig?.Admin?.an_cai_dai_dinh_vi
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
                        onClick={() =>
                          navigate('/bang-cham-cong/danh-sach-xin-nghi')
                        }
                      >
                        Xem danh sách ngày nghỉ
                      </Dropdown.Item>
                      <Dropdown.Item
                        onClick={() =>
                          navigate('/bang-cham-cong/danh-sach-theo-thang')
                        }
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
                      <Dropdown.Item className="lg:hidden" onClick={onExport}>
                        Xuất Excel
                      </Dropdown.Item>
                    </Dropdown.Menu>
                  </Dropdown>
                </div>
              </div>
            </div>
            <div className="hidden md:block">
              <div className="flex justify-between gap-2">
                {window.top?.GlobalConfig?.Admin?.roster && (
                  <button
                    type="button"
                    className="gap-2.5 hidden lg:flex items-center justify-center border-[1px] border-solid border-[#d3d3d3] h-12 rounded-[6px] bg-white hover:!bg-[#f5f5f5] transiton-all px-[16px] shadow-[0_1px_2px_0_rgb(0,0,0,0.05)] font-medium text-gray-700"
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
                  className="gap-2.5 hidden lg:flex items-center justify-center border-[1px] border-solid border-[#d3d3d3] h-12 rounded-[6px] bg-white hover:!bg-[#f5f5f5] transiton-all px-[16px] shadow-[0_1px_2px_0_rgb(0,0,0,0.05)] font-medium text-gray-700"
                  onClick={() => navigate('/bang-cham-cong/danh-sach-xin-nghi')}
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
                      onClick={() => navigate('/bang-cham-cong/ca-lam-viec')}
                    >
                      Ca làm việc
                    </Dropdown.Item>
                    <Dropdown.Item
                      onClick={() => navigate('/bang-cham-cong/thuong-phat')}
                    >
                      Thưởng phạt
                    </Dropdown.Item>
                    <Dropdown.Item
                      onClick={() =>
                        navigate('/bang-cham-cong/phuong-thuc-cham-cong')
                      }
                    >
                      {!window.top?.GlobalConfig?.Admin?.an_cai_dai_dinh_vi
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
      </div>
      <div className="relative p-0 overflow-auto card-body">
        <AutoResizer>
          {({ width, height }) => (
            <Table
              fixed
              components={{ TableCell, TableHeaderCell }}
              rowKey="UserID"
              width={width}
              height={height}
              columns={columns}
              data={List}
              rowHeight={60}
              ignoreFunctionInColumnCompare={false}
              loadingMore={hasNextPage}
              disabled={isLoading}
              onEndReached={fetchNextPage}
              onEndReachedThreshold={300}
              emptyRenderer={() =>
                (!isLoading || !isFetching) && (
                  <div
                    className="h-full d-flex justify-content-center align-items-center"
                    style={{ fontSize: '15px' }}
                  >
                    Không có dữ liệu
                  </div>
                )
              }
              overlayRenderer={() =>
                isLoading || isFetching ? (
                  <div
                    id="splash-screen"
                    className="kt-splash-screen"
                    style={{
                      background: 'rgb(255 255 255 / 58%)'
                    }}
                  >
                    <svg className="splash-spinner" viewBox="0 0 50 50">
                      <circle
                        className="path"
                        cx={25}
                        cy={25}
                        r={20}
                        fill="none"
                        strokeWidth={5}
                      />
                    </svg>
                  </div>
                ) : null
              }
            />
          )}
        </AutoResizer>
      </div>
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
          {/* <div className="w-full !mb-5">
            <div className="mb-1">Nhân viên</div>
            <SelectStaffs
              className="select-control"
              menuPosition="fixed"
              name="UserID"
              onChange={otp =>
                setFilters(prevState => ({ ...prevState, UserID: otp }))
              }
              value={filters.UserID}
              isClearable={true}
            />
          </div> */}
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
            <div className="mb-1">Tháng</div>
            <div className="position-relative">
              <DatePicker
                showMonthYearPicker
                onChange={dates => {
                  setFilters(prevState => ({
                    ...prevState,
                    Month: dates
                  }))
                }}
                placeholderText="Chọn tháng"
                className="form-control"
                dateFormat={'MM/yyyy'}
                selected={filters.Month}
              />
              <i className="top-0 right-0 pointer-events-none fa-regular fa-calendar-range position-absolute w-25px h-100 d-flex align-items-center font-size-md text-muted"></i>
            </div>
          </div>
        </Modal.Body>
        <div className="p-[16px]">
          <button
            type="button"
            className="w-full h-[42px] bg-primary px-4 text-white border-0 rounded hover:opacity-90 transition-all"
            onClick={onExport}
            disabled={isExport}
          >
            Xuất Excel
          </button>
        </div>
      </Modal>
    </div>
  )
}

export default MonthlyPayroll
