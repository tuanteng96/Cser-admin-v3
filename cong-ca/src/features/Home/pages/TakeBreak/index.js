import React, { useEffect, useMemo, useState } from 'react'
import Table, { AutoResizer } from 'react-base-table'
import { useNavigate } from 'react-router-dom'
import 'react-base-table/styles.css'
import DatePicker from 'react-datepicker'
import { useSelector } from 'react-redux'
import Select from 'react-select'
import SelectStaffs from 'src/components/Selects/SelectStaffs'
import worksheetApi from 'src/api/worksheet.api'
import moment from 'moment'
import { useInfiniteQuery, useMutation } from 'react-query'
import { ArrayHelpers } from 'src/helpers/ArrayHelpers'
import Swal from 'sweetalert2'
import 'sweetalert2/src/sweetalert2.scss'
import PickerTakeBreak from './components/PickerTakeBreak'
import Text from 'react-texty'
import { goBack } from 'src/helpers/NavigationHelpers'
import { Dropdown, Modal } from 'react-bootstrap'
import { BarsArrowDownIcon } from '@heroicons/react/24/solid'
import { useRoles } from 'src/hooks/useRoles'
import clsx from 'clsx'

let Options = [
  {
    label: 'Chờ duyệt',
    value: 'CHO_DUYET'
  },
  {
    label: 'Đã duyệt',
    value: 'DA_DUYET'
  }
]

function TakeBreakPage(props) {
  const navigate = useNavigate()

  const handleGoBack = () => goBack(navigate)

  const { Stocks, CrStockID, rightTree } = useSelector(({ auth }) => ({
    Stocks: auth?.Info?.Stocks || [],
    CrStockID: auth?.Info?.CrStockID,
    rightTree: auth?.Info?.rightTree
  }))
  const [StocksList, setStocksList] = useState([])
  const [visible, setVisible] = useState(false)
  const [filters, setFilters] = useState({
    StockID: '', // ID Stock
    From: moment().startOf('month').toDate(), // Ngày bắt đầu
    To: moment().endOf('month').toDate(), // Ngày kết thúc
    pi: 1, // Trang hiện tại
    ps: 20, // Số lượng item
    Status: ''
  })

  const { cong_ca } = useRoles({
    nameRoles: ['cong_ca'],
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

  const { data, fetchNextPage, hasNextPage, refetch, isLoading, isFetching } =
    useInfiniteQuery({
      queryKey: ['ListWorkOff', filters],
      queryFn: async ({ pageParam = 1 }) => {
        const newObj = {
          filter: {
            From: filters.From ? moment(filters.From).format('YYYY-MM-DD') : '',
            To: filters.To ? moment(filters.To).format('YYYY-MM-DD') : '',
            StockID: filters.StockID ? filters.StockID.value : '',
            UserIDs: filters.UserID ? [filters.UserID.value] : '',
            Status: filters.Status || ''
          },
          pi: pageParam,
          ps: filters.ps
        }

        const { data } = await worksheetApi.listWorkOff(newObj)
        return (
          {
            ...data,
            pcount: data?.pcount || 1
          } || []
        )
      },
      getNextPageParam: (lastPage, pages) => {
        return lastPage.pi === lastPage.pcount ? undefined : lastPage.pi + 1
      },
      keepPreviousData: true,
      enabled: Boolean(filters.StockID && filters.From && filters.To)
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
        width: 300,
        title: 'Họ tên nhân viên',
        key: 'User.FullName',
        sortable: false,
        cellRenderer: ({ rowData }) => rowData?.User?.FullName
      },
      {
        width: 200,
        title: 'Ngày tạo',
        key: 'CreateDate',
        sortable: false,
        cellRenderer: ({ rowData }) =>
          moment(rowData.CreateDate).format('HH:mm DD-MM-YYYY')
      },
      {
        width: 200,
        title: 'Nghỉ từ',
        key: 'From',
        sortable: false,
        cellRenderer: ({ rowData }) =>
          moment(rowData.From).format('HH:mm DD-MM-YYYY')
      },
      {
        width: 200,
        title: 'Nghỉ đến',
        key: 'To',
        sortable: false,
        cellRenderer: ({ rowData }) =>
          moment(rowData.To).format('HH:mm DD-MM-YYYY')
      },
      {
        width: 250,
        title: 'Loại nghỉ',
        key: 'Type',
        sortable: false,
        cellRenderer: ({ rowData }) =>
          rowData?.Type === 1 ? 'Nghỉ phép' : 'Nghỉ thường'
      },
      {
        width: 350,
        title: 'Lý do',
        key: 'Desc',
        sortable: false,
        cellRenderer: ({ rowData }) => rowData?.Desc
      },
      {
        width: 180,
        title: '#',
        key: '#',
        sortable: false,
        cellRenderer: ({ rowData }) => (
          <div className="flex w-full justify-content-center gap-1.5">
            {rowData.Status !== 'DA_DUYET' && (
              <button
                onClick={() => onFinish(rowData)}
                type="button"
                className="btn btn-xs btn-success !py-1.5 !rounded-[4px] !px-[10px]"
              >
                Duyệt
              </button>
            )}

            <PickerTakeBreak item={rowData}>
              {({ open }) => (
                <button
                  type="button"
                  className="btn btn-xs btn-primary !py-1.5 !rounded-[4px] !px-[10px]"
                  onClick={open}
                >
                  Sửa
                </button>
              )}
            </PickerTakeBreak>

            <button
              type="button"
              className="btn btn-xs btn-danger !py-1.5 !rounded-[4px] !px-[10px]"
              onClick={() => onDelete(rowData)}
            >
              Xoá
            </button>
          </div>
        ),
        headerClassName: () => 'justify-content-center',
        style: {
          textAlign: 'center'
        },
        frozen: 'right'
      }
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  )

  const updateMutation = useMutation({
    mutationFn: async body => {
      let rs = await worksheetApi.deleteWorkOff(body)
      await refetch()
      return rs
    }
  })

  const deleteMutation = useMutation({
    mutationFn: async body => {
      let rs = await worksheetApi.deleteWorkOff(body)
      await refetch()
      return rs
    }
  })

  const onDelete = ({ ID }) => {
    Swal.fire({
      title: 'Xóa lịch nghỉ này',
      text: 'Bạn đang muốn thực hiện xóa lịch nghỉ này ?',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#3085d6',
      cancelButtonColor: '#d33',
      confirmButtonText: 'Thực hiện',
      cancelButtonText: 'Hủy',
      showLoaderOnConfirm: true,
      preConfirm: login =>
        new Promise((resolve, reject) => {
          deleteMutation.mutate(
            { delete: [ID] },
            {
              onSettled: () => {
                resolve()
              }
            }
          )
        })
    }).then(result => {
      if (result.isConfirmed) {
        window.top.toastr &&
          window.top.toastr.success('Xóa thành công', {
            timeOut: 1500
          })
      }
    })
  }

  const onFinish = values => {
    let newValues = {
      ID: values.ID || 0,
      From: values.From && moment(values.From).format('YYYY-MM-DD HH:mm:ss'),
      To: values.To && moment(values.To).format('YYYY-MM-DD HH:mm:ss'),
      UserID: values.UserID,
      Desc: values?.Desc || '',
      CreateDate: values.CreateDate
        ? moment(values.CreateDate, 'YYYY-MM-DD HH:mm').format(
            'YYYY-MM-DD HH:mm'
          )
        : moment().format('YYYY-MM-DD HH:mm'),
      Status: 'DA_DUYET',
      Type: values.Type
    }
    Swal.fire({
      title: 'Xác nhận duyệt lịch nghỉ này',
      text: `Bạn đang muốn thực hiện duyệt lịch nghỉ của nhân viên ${
        values?.User?.FullName
      } từ ${moment(values.From).format('HH:mm DD-MM-YYYY')} đến ${moment(
        values.To
      ).format('HH:mm DD-MM-YYYY')} ?`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#3085d6',
      denyButtonColor: '#3085d6',
      cancelButtonColor: '#d33',
      confirmButtonText: 'Duyệt nghỉ thường',
      denyButtonText: 'Duyệt nghỉ phép',
      cancelButtonText: 'Hủy',
      showLoaderOnConfirm: true,
      showDenyButton: true,
      preDeny: () =>
        new Promise((resolve, reject) => {
          //Duyệt nghỉ phép
          newValues.Type = 1
          if (window?.top?.GlobalConfig?.Admin?.duyet_nghi_phep_co_cong) {
            Swal.fire({
              title: 'Nhập số công',
              input: 'number',
              inputAttributes: { autocapitalize: 'off' },
              showCancelButton: true,
              confirmButtonText: 'Thực hiện',
              cancelButtonText: 'Đóng',
              showLoaderOnConfirm: true,
              confirmButtonColor: '#3085d6',
              preConfirm: async val => {
                if (!val || Number(val) <= 0) {
                  return Swal.showValidationMessage(
                    `Vui lòng nhập số công nghỉ phép.`
                  )
                }

                const dataCheckInOut = {
                  edit: [
                    {
                      CheckIn: moment(values.From)
                        .set({
                          hour: 0,
                          minute: 0,
                          second: 0,
                          millisecond: 0
                        })
                        .format('YYYY-MM-DD HH:mm'),
                      CheckOut: moment(values.From)
                        .set({
                          hour: 0,
                          minute: 0,
                          second: 0,
                          millisecond: 0
                        })
                        .format('YYYY-MM-DD HH:mm'),
                      UserID: values?.UserID || '',
                      StockID: values?.User?.StockID || values?.StockID || 0,
                      Info: {
                        WorkToday: {
                          Value: val
                        },
                        Note: `Nghỉ phép từ ngày ${moment(values.From).format(
                          'HH:mm DD-MM-YYYY'
                        )} đến ngày ${moment(values.To).format(
                          'HH:mm DD-MM-YYYY'
                        )}`
                      }
                    }
                  ]
                }
                let work = worksheetApi.checkinWorkSheet(dataCheckInOut)
                let update = await worksheetApi.deleteWorkOff({
                  edit: [newValues]
                })

                await refetch()
                return {
                  work,
                  update
                }
              },
              allowOutsideClick: () => !Swal.isLoading()
            }).then(result => {
              if (result.isConfirmed) {
                window.top.toastr &&
                  window.top.toastr.success('Duyệt thành công', {
                    timeOut: 1500
                  })
              }
            })
          } else {
            updateMutation.mutate(
              { edit: [newValues] },
              {
                onSettled: () => {
                  resolve()
                }
              }
            )
          }
        }),
      preConfirm: () => {
        //Duyệt nghỉ thường
        newValues.Type = 0
        return new Promise((resolve, reject) => {
          updateMutation.mutate(
            { edit: [newValues] },
            {
              onSettled: () => {
                resolve()
              }
            }
          )
        })
      }
    }).then(result => {
      if (result.isConfirmed) {
        window.top.toastr &&
          window.top.toastr.success('Duyệt thành công', {
            timeOut: 1500
          })
      }
    })
  }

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

  return (
    <div className="h-100 card">
      <div className="card-header d-block p-20px !min-h-[75px] !md-min-h-[125px]">
        <div className="d-flex justify-content-between">
          <h3 className="text-uppercase">
            <div className="d-flex align-items-baseline">
              <div className="cursor-pointer d-flex" onClick={handleGoBack}>
                <div className="w-20px">
                  <i className="ml-0 fa-regular fa-chevron-left vertical-align-middle text-muted"></i>
                </div>
                Danh sách xin nghỉ
              </div>
            </div>
          </h3>
          <div className="flex">
            <div className="hidden lg:flex gap-2.5">
              <div className="w-225px">
                <SelectStaffs
                  className="select-control select-control-solid"
                  menuPosition="fixed"
                  name="UserID"
                  onChange={otp =>
                    setFilters(prevState => ({ ...prevState, UserID: otp }))
                  }
                  value={filters.UserID}
                  isClearable={true}
                />
              </div>
              <div className="w-225px">
                <Select
                  options={StocksList}
                  className="select-control select-control-solid"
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
              <div className="w-[170px]">
                <Select
                  isClearable
                  placeholder="Chọn trạng thái"
                  classNamePrefix="select"
                  noOptionsMessage={({ inputValue }) => 'Không có dữ liệu'}
                  options={Options}
                  className={clsx('select-control select-control-solid')}
                  menuPosition="fixed"
                  name="Status"
                  onChange={otp => {
                    setFilters(prevState => ({
                      ...prevState,
                      Status: otp?.value || ''
                    }))
                  }}
                  value={Options.filter(x => x.value === filters.Status)}
                />
              </div>
              <div className="position-relative w-[220px]">
                <DatePicker
                  onChange={dates => {
                    const [start, end] = dates
                    setFilters(prevState => ({
                      ...prevState,
                      From: start,
                      To: end
                    }))
                  }}
                  placeholderText="Chọn ngày"
                  className="form-control form-control-solid"
                  dateFormat={'dd/MM/yyyy'}
                  selectsRange
                  startDate={filters.From}
                  endDate={filters.To}
                />
                <i className="top-0 right-0 pointer-events-none fa-regular fa-calendar-range position-absolute w-25px h-100 d-flex align-items-center font-size-md text-muted"></i>
              </div>
            </div>
            <div className="h-40px w-1px border-right mx-15px"></div>
            <div className="lg:hidden">
              <Dropdown>
                <Dropdown.Toggle className="!h-[40px] w-[40px] btn-success after:hidden">
                  <BarsArrowDownIcon className="w-7 absolute top-[10px] left-[11px]" />
                </Dropdown.Toggle>

                <Dropdown.Menu>
                  <PickerTakeBreak>
                    {({ open }) => (
                      <Dropdown.Item onClick={open}>
                        Tạo lịch nghỉ
                      </Dropdown.Item>
                    )}
                  </PickerTakeBreak>
                  <Dropdown.Item onClick={() => setVisible(true)}>
                    Bộ lọc
                  </Dropdown.Item>
                </Dropdown.Menu>
              </Dropdown>
            </div>
            <div className="hidden lg:block">
              <PickerTakeBreak>
                {({ open }) => (
                  <button
                    type="button"
                    className="btn btn-primary min-w-[40px]"
                    onClick={open}
                  >
                    Tạo lịch nghỉ
                  </button>
                )}
              </PickerTakeBreak>
            </div>
          </div>
        </div>
      </div>
      <div className="relative overflow-auto card-body p-20px">
        <AutoResizer>
          {({ width, height }) => (
            <Table
              fixed
              components={{ TableCell, TableHeaderCell }}
              rowHeight={60}
              rowClassName={({ rowData }) => {
                return rowData?.Status !== 'DA_DUYET' ? '!bg-[#fffae0]' : ''
              }}
              rowKey="ID"
              width={width}
              height={height}
              columns={columns}
              data={List}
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
          <div className="w-full !mb-5">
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
            <div className="mb-1">Ngày nghỉ</div>
            <div className="position-relative">
              <DatePicker
                onChange={dates => {
                  const [start, end] = dates
                  setFilters(prevState => ({
                    ...prevState,
                    From: start,
                    To: end
                  }))
                }}
                placeholderText="Chọn ngày"
                className="form-control"
                dateFormat={'dd/MM/yyyy'}
                selectsRange
                startDate={filters.From}
                endDate={filters.To}
              />
              <i className="top-0 right-0 pointer-events-none fa-regular fa-calendar-range position-absolute w-25px h-100 d-flex align-items-center font-size-md text-muted"></i>
            </div>
          </div>
        </Modal.Body>
      </Modal>
    </div>
  )
}

export default TakeBreakPage
