import React, { Fragment, useEffect, useRef, useState } from 'react'
import { ScrollSync, ScrollSyncPane } from 'react-scroll-sync'
import { NavLink } from 'react-router-dom'
import { useSelector } from 'react-redux'
import clsx from 'clsx'
import useWindowSize from 'src/hooks/useWindowSize'

import moment from 'moment'
import 'moment/locale/vi'

moment.locale('vi')

const calendarColumnClasses =
  'relative z-[1] min-w-[250px] w-[250px] flex-1 [&:not(:last-child)]:[border-right:1px_solid_#f4f4f4]'
const eventLabelClasses =
  'relative z-[3] flex min-w-[70px] cursor-pointer items-center justify-center rounded-[3px] px-[8px] text-[12px] font-medium leading-[20px] tracking-[0.3px] text-white [font-family:Inter,sans-serif]'

const HolidaycheduleLine = ({ member, item, onOpenModalHoliday }) => {
  const { TimeOpen, TimeClose } = useSelector(({ auth }) => ({
    TimeOpen: auth?.GlobalConfig?.APP?.Working?.TimeOpen || '00:00:00',
    TimeClose: auth?.GlobalConfig?.APP?.Working?.TimeClose || '23:59:00'
  }))
  const [option, setOption] = useState(null)

  useEffect(() => {
    if (item.WorkOffs && item.WorkOffs.length > 0) {
      const { Date } = item
      const newWorkOff = item.WorkOffs.map(({ GroupInfo, ...work }) => {
        const { From, To } = GroupInfo

        const isTimeOpen = moment(TimeOpen, 'HH:mm:ss').isAfter(
          moment(moment(From).format('HH:mm:ss'), 'HH:mm:ss')
        )
        const isTimeClose = moment(TimeClose, 'HH:mm:ss').isBefore(
          moment(moment(To).format('HH:mm:ss'), 'HH:mm:ss')
        )

        const FromTime = moment(Date).isAfter(moment(From), 'day')
          ? TimeOpen
          : isTimeOpen
          ? TimeOpen
          : moment(From).format('HH:mm:ss')
        const ToTime = moment(Date).isBefore(moment(To), 'day')
          ? TimeClose
          : isTimeClose
          ? TimeClose
          : moment(To).format('HH:mm:ss')

        //========================

        const TotalTime = moment(TimeClose, 'HH:mm:ss').diff(
          moment(TimeOpen, 'HH:mm:ss'),
          'seconds'
        )

        const TotalFrom = moment(FromTime, 'HH:mm:ss').diff(
          moment(TimeOpen, 'HH:mm:ss'),
          'seconds'
        )
        const TotalFromTo = moment(ToTime, 'HH:mm:ss').diff(
          moment(FromTime, 'HH:mm:ss'),
          'seconds'
        )
        const width = (TotalFromTo / TotalTime) * 100 + '%'
        const left = (TotalFrom / TotalTime) * 100 + '%'

        return {
          ...work,
          GroupInfo: {
            ...GroupInfo
          },
          style: {
            width,
            left,
            top: 0
          }
        }
      })
      setOption(newWorkOff)
    } else {
      setOption(null)
    }
  }, [item, TimeOpen, TimeClose])

  if (!option) return null
  return (
    <Fragment>
      {option &&
        option.map((otp, index) => (
          <div
            className="bg-stripes position-absolute h-100 zindex-2"
            style={{ ...otp.style }}
            key={index}
            onClick={() =>
              onOpenModalHoliday({
                ...otp,
                Member: member
              })
            }
          ></div>
        ))}
    </Fragment>
  )
}

const DayGridRender = ({ item, member, onOpenModalKeep }) => {
  const [HourList, setHourList] = useState([])
  const [isEvent, setIsEvent] = useState(false)

  useEffect(() => {
    if (item.UserWorks && item.UserWorks.length > 0) {
      setHourList(item.UserWorks[0].HourList)
    } else {
      setHourList([])
    }
  }, [item])

  useEffect(() => {
    if (item) {
      setIsEvent(moment().isAfter(item.Date))
    }
  }, [item])

  return (
    <div
      className={clsx(
        'flex h-full flex-col justify-center px-[8px]',
        !isEvent && 'cursor-no-drop'
      )}
      onClick={() =>
        isEvent &&
        onOpenModalKeep({
          HourList: HourList,
          ...item,
          Member: {
            ID: member.UserID,
            FullName: member.FullName
          }
        })
      }
    >
      {HourList &&
        HourList.map((hour, index) => (
          <div
            className="flex items-center justify-center [&:not(:last-child)]:mb-[6px]"
            key={index}
          >
            <div className={`${eventLabelClasses} bg-success`}>
              {hour.From || '--'}
            </div>
            <div className="relative z-[3] px-[8px] text-[#7e8299]">
              <i className="fa-regular fa-arrow-right-long"></i>
            </div>
            <div className={`${eventLabelClasses} bg-danger`}>
              {hour.To || '--'}
            </div>
          </div>
        ))}
    </div>
  )
}

function CalendarFull({
  data,
  loading,
  CrDate,
  onOpenModalKeep,
  onOpenModalHoliday
}) {
  const elmScroll = useRef(null)
  const [isScroll, setIsScroll] = useState(false)
  const size = useWindowSize()

  useEffect(() => {
    if (elmScroll.current) {
      const { node } = elmScroll.current
      var WidthParent = node.clientWidth
      var WidthChild = 0
      if (node.childNodes && node.childNodes.length > 0) {
        WidthChild = node.childNodes[0].clientWidth
      }
      setIsScroll(WidthChild > WidthParent)
    }
  }, [elmScroll, data, size])

  return (
    <ScrollSync>
      <div
        className={clsx(
          'd-flex overlay relative h-[calc(100%-42px)] pt-[20px]',
          isScroll && 'in-scroll'
        )}
      >
        <div className="d-flex flex-column relative h-full w-[80px] pb-[var(--width-scrollbar)] [border:1px_solid_#f4f4f4] md:w-[300px] after:absolute after:bottom-0 after:left-0 after:h-[var(--width-scrollbar)] after:w-full after:content-[''] after:[border-top:1px_solid_#f4f4f4]">
          <div className="flex h-[50px] min-h-[50px] items-center bg-[#fdfdfd] px-[15px] text-[14px] font-semibold uppercase text-[#3f4254] [border-bottom:1px_solid_#f4f4f4] [font-family:Inter,sans-serif]">
            <div className="text-truncate">Danh sách nhân viên</div>
          </div>
          <ScrollSyncPane>
            <div className="overflow-scroll flex-grow-1 bg-[#fdfdfd] [&::-webkit-scrollbar]:h-0 [&::-webkit-scrollbar]:w-0 [&::-webkit-scrollbar-track]:h-0 [&::-webkit-scrollbar-track]:w-0 [&::-webkit-scrollbar-thumb]:h-0 [&::-webkit-scrollbar-thumb]:w-0">
              {data &&
                data.map((member, index) => (
                  <div
                    className="flex h-[70px] [border-bottom:1px_solid_#f4f4f4]"
                    key={index}
                  >
                    <NavLink
                      to={`/bang-cham-cong/${member.UserID}`}
                      className="fw-700 text-name text-decoration-none text-black text-capitalize w-100 flex h-full items-center px-[15px] text-[14px] font-bold"
                    >
                      <div className="text-truncate">{member.FullName}</div>
                    </NavLink>
                  </div>
                ))}
            </div>
          </ScrollSyncPane>
        </div>
        <div className="flex-1 h-100 overflow-auto d-flex flex-column relative [border-top:1px_solid_#f4f4f4] [border-right:1px_solid_#f4f4f4] [border-bottom:1px_solid_#f4f4f4] before:absolute before:right-0 before:top-0 before:z-[2] before:h-[50px] before:w-[var(--width-scrollbar)] before:bg-[#f4f4f4] before:content-['']">
          <ScrollSyncPane>
            <div className="d-flex relative h-[50px] min-h-[50px] overflow-scroll pr-[var(--width-scrollbar)] [border-bottom:1px_solid_#f4f4f4] [&::-webkit-scrollbar]:h-0 [&::-webkit-scrollbar]:w-0 [&::-webkit-scrollbar-track]:h-0 [&::-webkit-scrollbar-track]:w-0 [&::-webkit-scrollbar-thumb]:h-0 [&::-webkit-scrollbar-thumb]:w-0">
              <div className="d-flex min-w-[1750px] w-full">
                {Array(7)
                  .fill()
                  .map((o, index) => (
                    <div
                      key={index}
                      className={clsx(
                        calendarColumnClasses,
                        moment().format('DD-MM-YYYY') ===
                          moment(CrDate)
                            .clone()
                            .weekday(index)
                            .format('DD-MM-YYYY') && 'bg-[#fffdf3]'
                      )}
                    >
                      <div className="flex h-full items-center justify-center font-semibold text-[#3f4254]">
                        <span className="text-capitalize">
                          {moment(CrDate).clone().weekday(index).format('dddd')}
                        </span>
                        , Ngày
                        <span className="pl-3px">
                          {moment(CrDate)
                            .clone()
                            .weekday(index)
                            .format('DD/MM')}
                        </span>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          </ScrollSyncPane>
          <ScrollSyncPane ref={elmScroll}>
            <div className="overflow-scroll flex-grow-1 position-relative">
              {data &&
                data.map((member, idx) => (
                  <div
                    className="flex h-[70px] min-w-[1750px] w-full [border-bottom:1px_solid_#f4f4f4]"
                    key={idx}
                  >
                    {member.Dates &&
                      member.Dates.map((item, index) => (
                        <div
                          className={clsx(
                            calendarColumnClasses,
                            moment(item.Date).format('DD-MM-YYYY') ===
                              moment().format('DD-MM-YYYY') && 'bg-[#fffdf3]'
                          )}
                          key={index}
                        >
                          <DayGridRender
                            item={item}
                            member={member}
                            onOpenModalKeep={onOpenModalKeep}
                          />
                          <HolidaycheduleLine
                            item={item}
                            member={member}
                            onOpenModalHoliday={onOpenModalHoliday}
                          />
                        </div>
                      ))}
                  </div>
                ))}
            </div>
          </ScrollSyncPane>
        </div>
        <div
          className={clsx(
            'overlay-layer bg-dark-o-10 top-0 zindex-1001 top-20px',
            loading && 'overlay-block'
          )}
        >
          <div className="spinner spinner-primary"></div>
        </div>
      </div>
    </ScrollSync>
  )
}

export default CalendarFull
