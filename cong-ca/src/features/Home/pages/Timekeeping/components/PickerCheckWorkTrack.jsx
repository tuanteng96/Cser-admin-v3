import moment from 'moment'
import React, { Fragment, useEffect, useState } from 'react'
import { Button, Modal } from 'react-bootstrap'
import { createPortal } from 'react-dom'
import { useQuery } from 'react-query'
import worksheetApi from 'src/api/worksheet.api'
import { PriceHelper } from 'src/helpers/PriceHelper'

function PickerCheckWorkTrack({ children, CrDate, Lists, StockID }) {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    if (visible) {
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible])

  const { isFetching, data } = useQuery({
    queryKey: ['PickerCheckWorkTrack', visible],
    queryFn: async () => {
      let { data: rsServices } = await worksheetApi.getServicesPerformed({
        StockID: StockID?.value || '',
        DateStart: CrDate,
        DateEnd: CrDate,
        Pi: 1,
        Ps: 2000,
        MemberID: '',
        Status: '',
        Warranty: '',
        StaffID: '',
        StarRating: '',
        Dich_vu_chuyen_doi_khong_hop_le: 0,
        IsMemberSet: '',
        CardServiceID: '',
        ServiceOriginalID: '',
        TransfUserID: '',
        ShowsX: '2',
        MemberGroupID: ''
      })
      let Services = rsServices?.result?.Items || []

      let { data: Roots } = await worksheetApi.getRootsMinutes()

      let newLists = Lists.map(x => ({
        ...x,
        Dates: x.Dates
          ? x.Dates.filter(
              k =>
                (k.WorkTrack?.CheckIn || k.WorkTrack?.CheckOut) &&
                (k.WorkTrack?.Info?.TimekeepingTypeValue ||
                  k.WorkTrack?.Info?.CheckOut?.TimekeepingTypeValue) &&
                (!k.WorkTrack?.Info?.ShiftWork ||
                k.WorkTrack?.Info?.ShiftWork?.value === 'CTV-THEO-GIO'
                  ? true
                  : k.WorkTrack?.Info?.Type?.value === 'CONG_TY' ||
                    k.WorkTrack?.Info?.CheckOut?.Type?.value === 'CONG_TY')
            )
          : []
      }))
        .filter(x => x.Dates && x.Dates.length > 0)
        .map(x => ({
          ...x,
          WorkTrack: x.Dates[0]?.WorkTrack,
          WorkTimeSetting: x.WorkTimeSetting
            ? JSON.parse(x.WorkTimeSetting)
            : null,
          ServicesIn: Services
            ? Services.filter(
                o =>
                  o?.StaffSalaries &&
                  o?.StaffSalaries.some(k => k?.StaffId === x.UserID)
              )
                .map(k => {
                  let RootID = Roots?.find(
                    o => o.ID === (k.ProdServiceID2 || k.ProdServiceID)
                  )
                  return {
                    ...k,
                    ServiceMinutes: RootID?.ServiceMinutes || 0,
                    BookEnd: moment(k.BookDate)
                      .add(RootID?.ServiceMinutes || 0, 'minutes')
                      .format('YYYY-MM-DDTHH:mm:ss')
                  }
                })
                .sort(
                  (a, b) =>
                    moment(a.BookDate).valueOf() - moment(b.BookDate).valueOf()
                )
            : null,
          ServicesOut: Services
            ? Services.filter(
                o =>
                  o?.StaffSalaries &&
                  o?.StaffSalaries.some(k => k?.StaffId === x.UserID)
              )
                .map(k => {
                  let RootID = Roots?.find(
                    o => o.ID === (k.ProdServiceID2 || k.ProdServiceID)
                  )
                  return {
                    ...k,
                    ServiceMinutes: RootID?.ServiceMinutes || 0,
                    BookEnd: moment(k.BookDate)
                      .add(RootID?.ServiceMinutes || 0, 'minutes')
                      .format('YYYY-MM-DDTHH:mm:ss')
                  }
                })
                .sort(
                  (a, b) =>
                    moment(b.BookEnd).valueOf() - moment(a.BookEnd).valueOf()
                )
            : null
        }))
        .map(x => ({
          ...x,
          ServiceIn:
            x.ServicesIn && x.ServicesIn.length > 0
              ? x.ServicesIn[0].BookDate
              : null,
          ServiceOut:
            x.ServicesOut && x.ServicesOut.length > 0
              ? x.ServicesOut[0].BookEnd
              : null
        }))
        .map(x => {
          let obj = {
            ...x,
            MinutesIn: '',
            MinutesOut: '',
            CTV: x?.WorkTrack?.Info?.ShiftWork?.value === 'CTV-THEO-GIO'
          }

          if (x.ServiceIn && x?.WorkTrack?.CheckIn) {
            obj.MinutesIn = moment(x.ServiceIn).diff(
              moment(x?.WorkTrack?.CheckIn),
              'minutes'
            )
          }
          if (x.ServiceOut && x?.WorkTrack?.CheckOut) {
            obj.MinutesOut = moment(x?.ServiceOut).diff(
              moment(x?.WorkTrack?.CheckOut),
              'minutes'
            )
          }
          return obj
        })
        .sort((x, y) => Number(x.CTV) - Number(y.CTV))

      return newLists
    },
    enabled: visible
  })

  return (
    <>
      {children({
        open: () => setVisible(true),
        close: () => setVisible(false)
      })}
      {createPortal(
        <Modal
          show={visible}
          onHide={() => setVisible(false)}
          centered
          scrollable
          size="xl"
        >
          <Modal.Header closeButton>
            <Modal.Title>Kiểm tra công ngày {CrDate}</Modal.Title>
          </Modal.Header>
          <Modal.Body className="!p-4">
            {isFetching && 'Đang tải dữ liệu ...'}
            {!isFetching && (
              <div className="relative overflow-x-auto">
                <table className="table w-full mb-0 table-bordered">
                  <thead className="bg-light">
                    <tr>
                      <th className="align-middle !px-3.5 !pb-2 !pt-2.5 w-[220px] min-w-[220px]">
                        Tên nhân viên
                      </th>
                      <th className="align-middle !px-3.5 !pb-2 !pt-2.5 w-[150px] min-w-[150px]">
                        Vào / Ra
                      </th>
                      <th className="align-middle !px-3.5 !pb-2 !pt-2.5 w-[150px] min-w-[150px]">
                        In / Out dịch vụ
                      </th>
                      <th className="align-middle !px-3.5 !pb-2 !pt-2.5 w-[120px] min-w-[120px]">
                        Phút chênh
                      </th>
                      <th className="align-middle !px-3.5 !pb-2 !pt-2.5 w-[180px] min-w-[180px]">
                        Loại
                      </th>
                      <th className="align-middle !px-3.5 !pb-2 !pt-2.5 w-[130px] min-w-[130px]">
                        Thưởng / Phạt
                      </th>
                      <th className="align-middle !px-3.5 !pb-2 !pt-2.5 w-[220px] min-w-[220px]">
                        Lý do
                      </th>
                      <th className="align-middle !px-3.5 !pb-2 !pt-2.5 w-[220px] min-w-[220px]">
                        Mô tả lý do
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {data &&
                      data.map((item, index) => (
                        <React.Fragment key={index}>
                          <tr>
                            <td
                              className="align-middle !px-3.5 !pb-2 !pt-2.5"
                              rowSpan={2}
                            >
                              <div className="font-semibold">
                                {item.FullName}
                              </div>
                              {item?.WorkTrack?.Info?.ShiftWork?.value ===
                              'CTV-THEO-GIO' ? (
                                <div className="text-muted">(CTV theo giờ)</div>
                              ) : (
                                ''
                              )}
                              {item?.WorkTimeSetting?.ShiftID ? (
                                <div className="text-muted">
                                  <div>{item?.WorkTimeSetting?.ShiftName}</div>
                                  <div>
                                    ({item?.WorkTrack?.Info?.ShiftWork?.Title})
                                    (
                                    {item?.WorkTrack?.Info?.ShiftWork?.TimeFrom}{' '}
                                    - {item?.WorkTrack?.Info?.ShiftWork?.TimeTo}
                                    )
                                  </div>
                                </div>
                              ) : (
                                <></>
                              )}
                            </td>
                            <td className="!px-3.5 !pb-2 !pt-2.5">
                              {item.WorkTrack?.CheckIn
                                ? moment(item.WorkTrack?.CheckIn).format(
                                    'HH:mm DD/MM/YYYY'
                                  )
                                : '--'}
                            </td>
                            <td className="!px-3.5 !pb-2 !pt-2.5">
                              {item.ServiceIn
                                ? moment(item.ServiceIn).format(
                                    'HH:mm DD/MM/YYYY'
                                  )
                                : '--'}
                            </td>
                            <td className="!px-3.5 !pb-2 !pt-2.5">
                              {item?.MinutesIn}
                            </td>
                            <td className="!px-3.5 !pb-2 !pt-2.5">
                              {item?.WorkTrack?.Info?.TimekeepingType?.label}
                            </td>
                            <td className="!px-3.5 !pb-2 !pt-2.5">
                              {PriceHelper.formatVND(
                                item.WorkTrack?.Info?.TimekeepingTypeValue
                              )}
                            </td>
                            <td className="!px-3.5 !pb-2 !pt-2.5">
                              {item?.WorkTrack?.Info?.Type?.label}
                            </td>
                            <td className="!px-3.5 !pb-2 !pt-2.5">
                              {item?.WorkTrack?.Info?.Desc}
                            </td>
                          </tr>

                          <tr>
                            <td className="!px-3.5 !pb-2 !pt-2.5">
                              {item.WorkTrack?.CheckOut
                                ? moment(item.WorkTrack?.CheckOut).format(
                                    'HH:mm DD/MM/YYYY'
                                  )
                                : '--'}
                            </td>
                            <td className="!px-3.5 !pb-2 !pt-2.5">
                              {item.ServiceOut
                                ? moment(item.ServiceOut).format(
                                    'HH:mm DD/MM/YYYY'
                                  )
                                : '--'}
                            </td>
                            <td className="!px-3.5 !pb-2 !pt-2.5">
                              {item?.MinutesOut}
                            </td>
                            <td className="!px-3.5 !pb-2 !pt-2.5">
                              {
                                item?.WorkTrack?.Info?.CheckOut?.TimekeepingType
                                  ?.label
                              }
                            </td>
                            <td className="!px-3.5 !pb-2 !pt-2.5">
                              {PriceHelper.formatVND(
                                item.WorkTrack?.Info?.CheckOut
                                  ?.TimekeepingTypeValue
                              )}
                            </td>
                            <td className="!px-3.5 !pb-2 !pt-2.5">
                              {item?.WorkTrack?.Info?.CheckOut?.Type?.label}
                            </td>
                            <td className="!px-3.5 !pb-2 !pt-2.5">
                              {item?.WorkTrack?.Info?.CheckOut?.Desc}
                            </td>
                          </tr>
                        </React.Fragment>
                      ))}
                  </tbody>
                </table>
              </div>
            )}
          </Modal.Body>
          <Modal.Footer>
            <Button
              className="mr-5px"
              variant="secondary"
              onClick={() => setVisible(false)}
            >
              Đóng
            </Button>
          </Modal.Footer>
        </Modal>,
        document.body
      )}
    </>
  )
}

export default PickerCheckWorkTrack
