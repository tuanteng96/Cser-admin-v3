import clsx from 'clsx'
import React, { useEffect, useState } from 'react'
import { Placeholder } from 'react-bootstrap'
import { useTranslation } from 'react-i18next'
import { useQuery } from 'react-query'
import bookingApi from 'src/api/booking.api'
import StocksProvincesFilter from '../Home/components/StocksProvincesFilter'
import { Controller, useForm } from 'react-hook-form'
import { yupResolver } from '@hookform/resolvers/yup'
import * as yup from 'yup'
import { PickerTreatment } from './components'
import DatePicker from 'react-datepicker'
import moment from 'moment'

const schemaBook = yup
  .object({
    StockID: yup.string().required('Vui lòng chọn cơ sở.')
  })
  .required()

const ConvertViToEn = (str, toUpperCase = false) => {
  str = str.toLowerCase()
  str = str.replace(/à|á|ạ|ả|ã|â|ầ|ấ|ậ|ẩ|ẫ|ă|ằ|ắ|ặ|ẳ|ẵ/g, 'a')
  str = str.replace(/è|é|ẹ|ẻ|ẽ|ê|ề|ế|ệ|ể|ễ/g, 'e')
  str = str.replace(/ì|í|ị|ỉ|ĩ/g, 'i')
  str = str.replace(/ò|ó|ọ|ỏ|õ|ô|ồ|ố|ộ|ổ|ỗ|ơ|ờ|ớ|ợ|ở|ỡ/g, 'o')
  str = str.replace(/ù|ú|ụ|ủ|ũ|ư|ừ|ứ|ự|ử|ữ/g, 'u')
  str = str.replace(/ỳ|ý|ỵ|ỷ|ỹ/g, 'y')
  str = str.replace(/đ/g, 'd')
  // Some system encode vietnamese combining accent as individual utf-8 characters
  str = str.replace(/\u0300|\u0301|\u0303|\u0309|\u0323/g, '') // Huyền sắc hỏi ngã nặng
  str = str.replace(/\u02C6|\u0306|\u031B/g, '') // Â, Ê, Ă, Ơ, Ư

  return toUpperCase ? str.toUpperCase() : str
}

function ClassPage(props) {
  const { t } = useTranslation()

  const [visible, setVisible] = useState(false)
  const [isLoading, setIsLoading] = useState(false)

  const { control, handleSubmit, watch, setValue, reset } = useForm({
    defaultValues: {
      ID: 0,
      StockID: '',
      ProdIDs: '',
      Events: '',
      EventsList: '',
      MemberID: { ID: '43550', FullName: '', MobilePhone: '' }, //{ ID: '43550', FullName: '', MobilePhone: '' }
      Date: null,
      Key: '',
      Class: null,
      Books: null
    },
    resolver: yupResolver(schemaBook)
  })

  let {
    ProdIDs,
    StockID,
    MemberID,
    Date: watchDate,
    Events,
    Class,
    Books,
    Key,
    EventsList
  } = watch()

  const Stocks = useQuery({
    queryKey: ['Stocks'],
    queryFn: async () => {
      let { data } = await bookingApi.getStock()
      const StocksNotBook = window?.GlobalConfig?.StocksNotBook || ''
      const newStocks = data?.data?.all
        ? data.data.all
            .filter(
              item => item.ParentID !== 0 && !StocksNotBook.includes(item.ID)
            )
            .map(item => ({ ...item, ID: `${item.ID}` }))
        : []
      return newStocks || []
    }
  })

  const EventsClass = useQuery({
    queryKey: ['Events', { ProdIDs, StockID, MemberID, watchDate }],
    queryFn: async () => {
      let filter = {
        ProdIDs: [ProdIDs?.ProdID],
        StockID: [StockID],
        From: null,
        To: null,
        ClassIDs: [],
        TeachIDs: [],
        MemberIDs: [],
        BeginFrom: moment(watchDate)
          .set({
            hour: '00',
            minute: '00',
            second: '00'
          })
          .format('YYYY-MM-DD HH:mm'),
        BeginTo: moment(watchDate)
          .set({
            hour: '23',
            minute: '59',
            second: '59'
          })
          .format('YYYY-MM-DD HH:mm'),
        Pi: 1,
        Ps: 100
      }
      let data = await bookingApi.getSheduleOsList({
        data: filter
      })

      let rs = await bookingApi.getSheduleClassList({
        data: {
          StockID: [StockID],
          ClassIDs: ProdIDs?.ClassList ? ProdIDs?.ClassList.map(x => x.ID) : [],
          From: null,
          To: null,
          Pi: 1,
          Ps: 1000
        }
      })

      let ListClass =
        rs?.data?.Items && rs?.data?.Items.length > 0
          ? rs?.data?.Items.map(item => {
              let newItem = { ...item }
              if (item?.TimeSlotCustom && item?.TimeSlotCustom.length > 0) {
                const TimeSlotActive = item?.TimeSlotCustom.find(item =>
                  moment(watchDate).isBetween(
                    moment(item.DateFrom),
                    moment(item.DateTo).endOf('day'),
                    undefined,
                    '[]'
                  )
                )
                if (TimeSlotActive) {
                  newItem.TimeSlotPrev = newItem.TimeSlot
                  newItem.TimeSlot = TimeSlotActive?.TimeSlot || []
                }
              }
              return newItem
            })
          : []
      let OsClass = data?.data?.Items || []

      let Events = []
      for (let clss of ListClass) {
        if (clss.TimeSlot && clss.TimeSlot.length > 0) {
          for (let day of clss.TimeSlot) {
            if (day.Items && day.Items.length > 0) {
              let Date =
                day.Index !== 0
                  ? moment(watchDate, 'e')
                      .startOf('week')
                      .isoWeekday(day.Index)
                      .format('YYYY-MM-DD')
                  : moment(watchDate, 'e')
                      .startOf('week')
                      .isoWeekday(day.Index)
                      .add(7, 'day')
                      .format('YYYY-MM-DD')

              if (Date === moment(watchDate).format('YYYY-MM-DD')) {
                for (let item of day.Items) {
                  let newObj = {
                    Class: clss,
                    Day: day,
                    TimeFrom: item.from,
                    DateFrom:
                      day.Index !== 0
                        ? moment(watchDate, 'e')
                            .startOf('week')
                            .isoWeekday(day.Index)
                            .toDate()
                        : moment(watchDate, 'e')
                            .startOf('week')
                            .isoWeekday(day.Index)
                            .add(7, 'day')
                            .toDate(),
                    start: moment()
                      .set({
                        hour: moment(item.from, 'HH:mm').get('hour'),
                        minute: moment(item.from, 'HH:mm').get('minute'),
                        second: moment(item.from, 'HH:mm').get('second')
                      })
                      .toDate(),
                    end: moment()
                      .set({
                        hour: moment(item.from, 'HH:mm').get('hour'),
                        minute: moment(item.from, 'HH:mm').get('minute'),
                        second: moment(item.from, 'HH:mm').get('second')
                      })
                      .add(clss.Minutes, 'minutes')
                      .toDate(),
                    className: `!bg-[#d0d0d0] h-[130px]`,
                    resourceIds: [clss.ID + '-' + day.Index]
                  }

                  let index =
                    OsClass &&
                    OsClass.findIndex(o => {
                      return (
                        o.OrderServiceClassID === clss.ID &&
                        moment(o.TimeBegin, 'YYYY-MM-DD HH:mm').day() ===
                          day.Index &&
                        moment(o.TimeBegin, 'YYYY-MM-DD HH:mm').isBetween(
                          moment(newObj.DateFrom).set({
                            hour: moment(newObj.TimeFrom, 'HH:mm').get('hour'),
                            minute: moment(newObj.TimeFrom, 'HH:mm').get(
                              'minute'
                            ),
                            second: moment(newObj.TimeFrom, 'HH:mm').get(
                              'second'
                            )
                          }),
                          moment(newObj.DateFrom).set({
                            hour: moment(newObj.TimeFrom, 'HH:mm').get('hour'),
                            minute: moment(newObj.TimeFrom, 'HH:mm').get(
                              'minute'
                            ),
                            second: moment(newObj.TimeFrom, 'HH:mm').get(
                              'second'
                            )
                          }),
                          null,
                          '[]'
                        )
                      )
                    })
                  if (index > -1) {
                    let { Member } = OsClass[index]
                    if (Member.Status) {
                      newObj.className = `!bg-[#8951fc] h-[130px]`
                    } else if (
                      Member?.Lists &&
                      Member?.Lists?.length > 0 &&
                      Member?.Lists?.length === clss.MemberTotal
                    ) {
                      newObj.className = `!bg-danger h-[130px]`
                      newObj.Status = 1
                    } else {
                      newObj.className = `!bg-success h-[130px]`
                    }
                    newObj.ClassInfo = OsClass[index]
                  }
                  Events.push(newObj)
                }
              }
            }
          }
        }
      }

      Events = Events.filter(x => {
        if (
          x?.ClassInfo?.Member?.Lists &&
          x?.ClassInfo?.Member?.Lists.length > 0
        ) {
          return (
            x?.ClassInfo?.Member?.Lists.findIndex(
              x => x?.Member?.MemberID === Number(MemberID?.ID)
            ) === -1
          )
        }
        return true
      }).filter(x => x.Class.Title.indexOf('(*)') === -1)
      let newEvents = []

      for (let book of Events) {
        let index = newEvents.findIndex(x => x.Class.ID === book.Class.ID)
        if (index > -1) {
          newEvents[index].Items = [...newEvents[index].Items, book].sort(
            (left, right) => {
              return moment
                .utc(
                  moment(left.DateFrom)
                    .set({
                      hour: moment(left.TimeFrom, 'HH:mm').get('hour'),
                      minute: moment(left.TimeFrom, 'HH:mm').get('minute'),
                      second: moment(left.TimeFrom, 'HH:mm').get('second')
                    })
                    .toDate()
                )
                .diff(
                  moment.utc(
                    moment(right.DateFrom)
                      .set({
                        hour: moment(right.TimeFrom, 'HH:mm').get('hour'),
                        minute: moment(right.TimeFrom, 'HH:mm').get('minute'),
                        second: moment(right.TimeFrom, 'HH:mm').get('second')
                      })
                      .toDate()
                  )
                )
            }
          )
        } else {
          newEvents.push({
            Class: book.Class,
            Items: [book]
          })
        }
      }
      return newEvents || []
    },
    onSuccess: rs => {
      setValue('Events', rs)
      setValue('EventsList', rs)
    },
    enabled: Boolean(watchDate && ProdIDs && StockID)
  })

  const BanBlock = useQuery({
    queryKey: ['BanBlock'],
    queryFn: async () => {
      let { data } = await bookingApi.getConfigName('camlophoc')
      let rs = null

      if (data?.data && data?.data?.length > 0) {
        rs = data.data[0]?.Value ? JSON.parse(data.data[0].Value) : null
      }
      return rs || []
    }
  })

  useEffect(() => {
    if (Key !== null) {
      if (Key) {
        setValue(
          'Events',
          EventsList
            ? EventsList?.filter(x =>
                ConvertViToEn(x.Class.Title, true).includes(
                  ConvertViToEn(Key, true)
                )
              )
            : []
        )
      } else {
        setValue('Events', EventsList)
      }
    }

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [Key])

  const onSubmit = async values => {
    if (!values.StockID) {
      window.top?.toastr &&
        window.top?.toastr.error('Vui lòng chọn cơ sở.', '', {
          timeOut: 1000
        })
    } else if (!values.ProdIDs) {
      window.top?.toastr &&
        window.top?.toastr.error('Vui lòng chọn thẻ liệu trình.', '', {
          timeOut: 1000
        })
    } else if (!values.Date) {
      window.top?.toastr &&
        window.top?.toastr.error('Vui lòng chọn thời gian.', '', {
          timeOut: 1000
        })
    } else if (!values.Books) {
      window.top?.toastr &&
        window.top?.toastr.error('lòng chọn lớp học.', '', {
          timeOut: 1000
        })
    } else {
      setIsLoading(true)
      let { Books, ProdIDs, StockID, Date, UserRequest, MemberID } = values

      if (UserRequest && Books.Class.MemberTotal === 1) {
        let rsCoachs = await bookingApi.getSheduleOsList({
          data: {
            StockID: [StockID],
            ClassIDs: [],
            ProdIDs: [],
            TeachIDs: [],
            MemberIDs: [],
            From: null,
            To: null,
            Pi: 1,
            Ps: 1000,
            BeginFrom: moment(Date)
              .set({
                hour: '00',
                minute: '00',
                second: '00'
              })
              .format('YYYY-MM-DD HH:mm:ss'),
            BeginTo: moment(Date)
              .set({
                hour: '23',
                minute: '59',
                second: '59'
              })
              .format('YYYY-MM-DD HH:mm:ss')
          }
        })
        if (rsCoachs.data.Items && rsCoachs.data.Items.length > 0) {
          let index = rsCoachs.data.Items.findIndex(
            x =>
              moment(x.TimeBegin, 'YYYY-MM-DD HH:mm').format(
                'DD-MM-YYYY HH:mm'
              ) ===
                moment(Books?.DateFrom)
                  .set({
                    hour: moment(Books?.TimeFrom, 'HH:mm').get('hour'),
                    minute: moment(Books?.TimeFrom, 'HH:mm').get('minute'),
                    second: moment(Books?.TimeFrom, 'HH:mm').get('second')
                  })
                  .format('DD-MM-YYYY HH:mm') &&
              x.TeacherID === UserRequest?.value
          )
          if (index > -1) {
            window.top?.toastr &&
              window.top?.toastr.error(
                `Bạn không thể chọn huấn luyện viên ${
                  UserRequest?.label
                } lúc ${moment(Books?.DateFrom)
                  .set({
                    hour: moment(Books?.TimeFrom, 'HH:mm').get('hour'),
                    minute: moment(Books?.TimeFrom, 'HH:mm').get('minute'),
                    second: moment(Books?.TimeFrom, 'HH:mm').get('second')
                  })
                  .format(
                    'HH:mm DD-MM-YYYY'
                  )} vì lý do huấn luyện viên không trống lịch khung giờ này. Vui lòng thay đổi khung giờ hoặc huấn luyện viên.`,
                '',
                {
                  timeOut: 1000
                }
              )
            setIsLoading(false)
            return
          }
        }
      }

      let rs = await bookingApi.getSheduleOsList({
        data: {
          StockID: [StockID],
          ClassIDs: [Books?.Class?.ID],
          ProdIDs: [ProdIDs?.ProdID],
          TeachIDs: [],
          MemberIDs: [],
          From: null,
          To: null,
          Pi: 1,
          Ps: 1000,
          BeginFrom: moment(Date)
            .set({
              hour: '00',
              minute: '00',
              second: '00'
            })
            .format('YYYY-MM-DD HH:mm:ss'),
          BeginTo: moment(Date)
            .set({
              hour: '23',
              minute: '59',
              second: '59'
            })
            .format('YYYY-MM-DD HH:mm:ss')
        }
      })

      let index = rs?.data?.Items.findIndex(x => {
        return (
          Books?.Class?.ID === x?.Class?.ID &&
          moment(Date)
            .set({
              hour: moment(Books.TimeFrom, 'HH:mm').get('hour'),
              minute: moment(Books.TimeFrom, 'HH:mm').get('minute'),
              second: moment(Books.TimeFrom, 'HH:mm').get('second')
            })
            .format('DD-MM-YYYY HH:mm') ===
            moment(x.TimeBegin).format('DD-MM-YYYY HH:mm')
        )
      })

      if (index === -1) {
        if (
          isDisabled({
            ...Books,
            ClassInfo: null
          })
        ) {
          window.top?.toastr &&
            window.top?.toastr.error(
              `Bạn không thể đặt lịch cho lớp ${
                Books?.Class?.Title
              } lúc ${moment(Books?.DateFrom)
                .set({
                  hour: moment(Books?.TimeFrom, 'HH:mm').get('hour'),
                  minute: moment(Books?.TimeFrom, 'HH:mm').get('minute'),
                  second: moment(Books?.TimeFrom, 'HH:mm').get('second')
                })
                .format('HH:mm DD-MM-YYYY')} vì đã quá thời gian đăng ký.`,
              '',
              {
                timeOut: 1000
              }
            )
          setIsLoading(false)
          return
        }
        let newValues = {
          ID: 0,
          StockID: StockID,
          TimeBegin: Books?.DateFrom
            ? moment(Books?.DateFrom)
                .set({
                  hour: moment(Books?.TimeFrom, 'HH:mm').get('hour'),
                  minute: moment(Books?.TimeFrom, 'HH:mm').get('minute'),
                  second: moment(Books?.TimeFrom, 'HH:mm').get('second')
                })
                .format('YYYY-MM-DD HH:mm:ss')
            : null,
          OrderServiceClassID: Books?.Class?.ID,
          TeacherID: '',
          Member: {
            Lists: [
              {
                Member: {
                  MemberID: MemberID?.ID,
                  FullName: MemberID?.FullName,
                  ID: MemberID?.ID,
                  Phone: MemberID?.MobilePhone
                },
                Os: {
                  OsID: ProdIDs?.OS?.ID,
                  ID: ProdIDs?.OS?.ID,
                  Title: ProdIDs?.OS?.OrderTitle
                },
                Status: ''
              }
            ],
            Status: ''
          },
          MemberID: 0,
          Desc: ''
        }

        if (values.UserRequest) {
          newValues.Member['UserRequest'] = {
            ID: values.UserRequest?.value,
            FullName: values.UserRequest?.label
          }
        }

        let { data: dataOs } = await bookingApi.addEditSheduleOs({
          data: { arr: [newValues] }
        })
        if (dataOs.Inserted && dataOs.Inserted.length > 0) {
          await bookingApi.addEditSheduleUpdateOs({
            data: {
              arr: [
                {
                  ID: ProdIDs?.OS?.ID,
                  Desc: '(Đã xếp lớp)',
                  UserID: 0,
                  removeDesc: true
                }
              ]
            }
          })
          await bookingApi.bookContact({
            contact: {
              StockID: StockID,
              Fullname: MemberID?.FullName,
              Phone1: MemberID?.MobilePhone,
              Address: '',
              Email: '',
              Content: `${MemberID?.FullName} / ${
                MemberID?.MobilePhone || 'No Phone'
              }  đăng ký học lớp${Books.Class.Title} ${
                UserRequest ? ` với huấn luyện viên ${UserRequest?.label}` : ''
              } tại cơ sở ${getStocksByName(StockID, true)} ngày ${moment(
                Books.DateFrom
              ).format('DD-MM-YYYY')} lúc ${Books.TimeFrom} - Dịch vụ thẻ ${
                ProdIDs?.OS?.OrderTitle
              }`
            }
          })

          window.top?.toastr &&
            window.top?.toastr.error('Đặt lịch thành công.', '', {
              timeOut: 1000
            })
          window.top?.onRefreshListClass && window.top.onRefreshListClass()
          window.top?.onHideBooking && window.top.onHideBooking()

          setIsLoading(false)
        } else {
          window.top?.toastr &&
            window.top?.toastr.error('Xảy ra lỗi. Vui lòng thử lại', '', {
              timeOut: 1000
            })
          setIsLoading(false)
        }
      } else {
        let ClassInfo = rs?.data?.Items[index]
        let newLists = [...(ClassInfo.Member.Lists || [])]
        if (
          newLists.length > 0 &&
          newLists.length >= ClassInfo.Class.MemberTotal
        ) {
          window.top?.toastr &&
            window.top?.toastr.error(
              `Lớp ${ClassInfo?.Class?.Title} lúc ${moment(
                ClassInfo.TimeBegin
              ).format(
                'HH:mm DD-MM-YYYY'
              )} đã đầy học viên. Vui lòng chọn khoảng thời gian khác.`,
              '',
              {
                timeOut: 1000
              }
            )
          setIsLoading(false)
          return
        }
        newLists.push({
          Member: {
            MemberID: MemberID?.ID,
            FullName: MemberID?.FullName,
            ID: MemberID?.ID,
            Phone: MemberID?.MobilePhone || ''
          },
          Os: {
            OsID: ProdIDs?.OS?.ID,
            ID: ProdIDs?.OS?.ID,
            Title: ProdIDs?.OS?.OrderTitle
          },
          Status: ''
        })
        let newValues = {
          CreateDate: moment(ClassInfo?.CreateDate).format('YYYY-MM-DD HH:mm'),
          ID: ClassInfo?.ID,
          StockID: ClassInfo?.StockID,
          TimeBegin: moment(ClassInfo?.TimeBegin).format('YYYY-MM-DD HH:mm:ss'),
          OrderServiceClassID: ClassInfo?.OrderServiceClassID,
          TeacherID: ClassInfo.TeacherID,
          Member: {
            ...ClassInfo.Member,
            Lists: newLists
          },
          MemberID: 0,
          Desc: ''
        }
        let { data: dataOs } = await bookingApi.addEditSheduleOs({
          data: { arr: [newValues] }
        })

        if (dataOs.Updated && dataOs.Updated.length > 0) {
          await bookingApi.addEditSheduleUpdateOs({
            data: {
              arr: [
                {
                  ID: ProdIDs?.OS?.ID,
                  Desc: '(Đã xếp lớp)',
                  UserID: 0,
                  removeDesc: true
                }
              ]
            }
          })
          await bookingApi.bookContact({
            contact: {
              StockID: StockID,
              Fullname: MemberID.FullName,
              Phone1: MemberID.MobilePhone,
              Address: '',
              Email: '',
              Content: `${MemberID.FullName} / ${
                MemberID.MobilePhone || 'No Phone'
              }  đăng ký học lớp ${
                Books.Class.Title
              } tại cơ sở ${getStocksByName(StockID, true)} ngày ${moment(
                Books.DateFrom
              ).format('DD-MM-YYYY')} lúc ${Books.TimeFrom} - Dịch vụ thẻ ${
                ProdIDs?.OS?.OrderTitle
              }`
            }
          })
          window.top?.toastr &&
            window.top?.toastr.error('Đặt lịch thành công.', '', {
              timeOut: 1000
            })
          setIsLoading(false)
          window.top?.onRefreshListClass && window.top.onRefreshListClass()
          window.top?.onHideBooking && window.top.onHideBooking()
        } else {
          window.top?.toastr &&
            window.top?.toastr.error('Xảy ra lỗi. Vui lòng thử lại', '', {
              timeOut: 1000
            })
          setIsLoading(false)
        }
      }
    }
  }

  const getStocksByName = (CrStockID, isName = false) => {
    let Stock =
      Stocks?.data &&
      Stocks?.data?.find(x => Number(x.ID) === Number(CrStockID))
    if (isName) {
      return Stock ? Stock?.Title : 'Chưa xác định cơ sở'
    }
    return Stock ? (
      <div>
        {t('booking.BAN_DANG_DAT_LICH_TAI')}
        <span className="pl-6px text-app2 fw-600">{Stock?.Title}</span>
      </div>
    ) : (
      <>{t('booking.BAN_CHUA_CHON_CO_SO_DAT_LICH')}</>
    )
  }

  const isDisabled = item => {
    if (
      !item?.ClassInfo ||
      (item?.ClassInfo && item?.ClassInfo?.Member?.Lists?.length === 0)
    ) {
      let TimeStart = moment(item.DateFrom).set({
        hour: moment(item.TimeFrom, 'HH:mm').get('hour'),
        minute: moment(item.TimeFrom, 'HH:mm').get('minute'),
        second: moment(item.TimeFrom, 'HH:mm').get('second')
      })
      return (
        moment(TimeStart).diff(moment(), 'minutes') <
        (Number(item?.Class?.MO_LOP) > 0
          ? Number(item?.Class?.MO_LOP)
          : window?.GlobalConfig?.Admin?.lop_hoc_pt_phut || 0)
      )
    }

    if (item?.ClassInfo && item?.ClassInfo?.Member?.Lists?.length > 0) {
      let TimeEnd = moment(item.DateFrom)
        .set({
          hour: moment(item.TimeFrom, 'HH:mm').get('hour'),
          minute: moment(item.TimeFrom, 'HH:mm').get('minute'),
          second: moment(item.TimeFrom, 'HH:mm').get('second')
        })
        .add(item?.ClassInfo?.Class?.Minutes, 'minute')

      return moment(TimeEnd).diff(moment(), 'minutes') < 0
    }
    return false
  }

  window.top.handleReset = obj => {
    reset({
      ID: 0,
      StockID: obj?.StockID || '',
      ProdIDs: '',
      Events: '',
      EventsList: '',
      MemberID: obj?.Member || null,
      Date: null,
      Key: '',
      Class: null,
      Books: null
    })
  }

  window.top.resetOs = obj => {
    reset({
      ID: 0,
      StockID: obj?.StockID || '',
      ProdIDs: '',
      Events: '',
      EventsList: '',
      MemberID: obj?.Member || null,
      Date: null,
      Key: '',
      Class: null,
      Books: null
    })
  }

  const isBan = (item, values, checkMode = 'start_in_range') => {
    // overlap : chỉ cần thời gian có phần nào trùng với khung giờ bị cấm thì sẽ bị chặn
    // inside: chỉ khi thời gian hoàn toàn nằm trong khung giờ bị cấm thì mới bị chặn
    // start_in_range: chỉ chặn khi giờ bắt đầu nằm trong khung bị cấm

    const hasNoMember =
      !item?.ClassInfo || item?.ClassInfo?.Member?.Lists?.length === 0

    if (!hasNoMember) return false

    const stockId = Number(values?.StockID)
    const block = BanBlock?.data?.find(x => Number(x.StockID) === stockId)

    if (!block) return false

    const banTimes = block?.BanClasses || []
    const itemDate = moment(item?.DateFrom).format('YYYY-MM-DD')

    const timeOpen = {
      start: item?.TimeFrom,
      end: moment(item?.TimeFrom, 'HH:mm')
        .add(item?.Class?.Minutes || 0, 'minute')
        .format('HH:mm')
    }

    const checkTimeMatch = (times = []) => {
      const startA = moment(timeOpen.start, 'HH:mm')
      const endA = moment(timeOpen.end, 'HH:mm')

      return times.some(t => {
        const startB = moment(t?.start, 'HH:mm')
        const endB = moment(t?.end, 'HH:mm')

        if (!startB.isValid() || !endB.isValid()) return false

        if (checkMode === 'inside') {
          return startA.isSameOrAfter(startB) && endA.isSameOrBefore(endB)
        }

        if (checkMode === 'overlap') {
          return startA.isBefore(endB) && endA.isAfter(startB)
        }

        // mặc định: start_in_range
        return startA.isSameOrAfter(startB) && startA.isBefore(endB)
        // nếu muốn tính cả trường hợp bằng giờ kết thúc:
        // return startA.isSameOrAfter(startB) && startA.isSameOrBefore(endB);
      })
    }

    for (const ban of banTimes) {
      const isMatchClass =
        ban?.Classes?.some(x => x.ID === item?.Class?.ID) ||
        ban?.Classes?.some(x => x.ID === '-1')

      if (!isMatchClass) continue

      // Không có Dates => chặn toàn bộ
      if (!ban?.Dates?.length) return true

      for (const date of ban.Dates) {
        const isAllDate = !date?.date
        const isCurrentDate = date?.date === itemDate

        if (!isAllDate && !isCurrentDate) continue

        // Không có times => chặn cả ngày
        if (!date?.times?.length) return true

        // Có times => check theo mode
        if (checkTimeMatch(date.times)) return true
      }
    }

    return false
  }

  return (
    <form
      className="flex flex-col overflow-hidden h-100 position-relative font-number"
      onSubmit={handleSubmit(onSubmit)}
    >
      <div className="text-center bg-white border-bottom p-15px text-uppercase fw-700 font-size-md">
        Đặt lịch lớp học
      </div>
      <div className="overflow-auto grow">
        <div className="bg-white mt-3px pt-15px pl-15px pr-15px pb-5px location">
          <div className="fw-700 text-uppercase mb-10px">
            1. {t('booking.CHON_CO_SO')}
          </div>
          <div className="p-0 container-fluid">
            {!Stocks?.isLoading && (
              <Controller
                name="StockID"
                control={control}
                render={({ field, fieldState }) => (
                  <>
                    {window?.top?.GlobalConfig?.APP?.ByProvince && (
                      <div className="mb-8px">
                        {field.value ? (
                          <>{getStocksByName(field.value)}</>
                        ) : (
                          <>{t('booking.BAN_CHUA_CHON_CO_SO_DAT_LICH')}</>
                        )}

                        <div
                          className="cursor-pointer text-primary mt-2px text-underline"
                          onClick={() => setVisible(true)}
                        >
                          {!field.value ? (
                            <>{t('booking.THAY_DOI_CO_SO')}?</>
                          ) : (
                            <>{t('booking.CHON_CO_SO')}?</>
                          )}
                        </div>

                        {fieldState?.invalid && fieldState?.error?.message && (
                          <div className="text-danger mt-3px">
                            {t('booking.VUI_LONG_CHON_CS_DAT_LICH')}
                          </div>
                        )}

                        <StocksProvincesFilter
                          isOpen={visible}
                          onClose={() => setVisible(false)}
                          Stocks={Stocks?.data}
                          onChange={val => {
                            field.onChange(val.ID || '')
                            setValue('Books', null)
                            setValue('Events', null)
                            setValue('EventsList', null)
                            setValue('Key', '')
                            setValue('UserRequest', null)
                            setVisible(false)
                          }}
                          StockActive={field.value}
                        />
                      </div>
                    )}
                    {!window?.top?.GlobalConfig?.APP?.ByProvince && (
                      <div className="row mx--6px">
                        {Stocks?.data &&
                          Stocks?.data.map((item, index) => (
                            <div className="col-6 px-6px" key={index}>
                              <div className="location-item mb-10px">
                                <input
                                  name="StockID"
                                  type="radio"
                                  value={item.ID}
                                  checked={
                                    field.value &&
                                    Number(field.value) === Number(item.ID)
                                  }
                                  onChange={() => {
                                    field.onChange(item.ID)
                                    setValue('Books', null)
                                    setValue('Events', null)
                                    setValue('EventsList', null)
                                    setValue('Key', '')
                                    setValue('UserRequest', null)
                                  }}
                                />
                                <div
                                  className={clsx(
                                    'location-item__title',
                                    fieldState?.invalid &&
                                      fieldState?.error?.message &&
                                      'border-danger'
                                  )}
                                >
                                  <span>{item.Title}</span>
                                  <i className="fa-solid fa-street-view"></i>
                                </div>
                              </div>
                            </div>
                          ))}
                      </div>
                    )}
                  </>
                )}
              />
            )}
            {Stocks?.isLoading && (
              <>
                <div className="row mx--6px">
                  {Array(2)
                    .fill()
                    .map((item, index) => (
                      <div className="col-6 px-6px" key={index}>
                        <div className="location-item mb-10px h-[47px]">
                          <div className="location-item__title">
                            <Placeholder animation="glow">
                              <Placeholder xs={8} />
                            </Placeholder>
                            <i className="fa-solid fa-street-view"></i>
                          </div>
                        </div>
                      </div>
                    ))}
                </div>
              </>
            )}
          </div>
        </div>
        <div className="bg-white mt-1px p-15px">
          <div className="fw-700 text-uppercase mb-10px">
            2. Chọn thẻ liệu trình
          </div>
          <PickerTreatment
            value={ProdIDs?.value || ''}
            MemberID={MemberID}
            onChange={val => {
              setValue('ProdIDs', val)
              setValue('Events', null)
              setValue('EventsList', null)
              setValue('Key', '')
            }}
          >
            {({ open }) => (
              <div className="p-0 container-fluid">
                {ProdIDs ? (
                  <div>
                    Bạn đang chọn thẻ
                    <span className="pl-6px text-app2 fw-600">
                      {ProdIDs?.label} (Còn {ProdIDs?.OSList?.length || 0} buổi)
                    </span>
                  </div>
                ) : (
                  'Bạn chưa chọn thẻ liệu trình.'
                )}

                <div
                  className="cursor-pointer text-primary mt-2px text-underline"
                  onClick={() => {
                    if (!StockID) {
                      window.top?.toastr &&
                        window.top?.toastr.error(
                          'Vui lòng chọn cơ sở trước.',
                          '',
                          {
                            timeOut: 1000
                          }
                        )
                    } else {
                      open()
                    }
                  }}
                >
                  {ProdIDs
                    ? 'Thay đổi thẻ liệu trình ?'
                    : 'Chọn thẻ liệu trình ?'}
                </div>
              </div>
            )}
          </PickerTreatment>
        </div>
        <div className="bg-white mt-1px p-15px">
          <div className="fw-700 text-uppercase mb-10px">3. Chọn thời gian</div>
          <div className="p-0 container-fluid">
            <Controller
              name="Date"
              control={control}
              render={({ field, fieldState }) => (
                <div className="grid grid-cols-3 gap-2">
                  <div
                    className={clsx(
                      'h-[45px] rounded flex items-center justify-center text-[12px] font-medium cursor-pointer',
                      field.value &&
                        moment().format('DD-MM-YYYY') ===
                          moment(field.value).format('DD-MM-YYYY')
                        ? 'bg-white border-solid border-[1px] border-[var(--ezs-color)] text-[var(--ezs-color)]'
                        : 'bg-[#edf2f7] border-[#edf2f7] text-[#718096]'
                    )}
                    onClick={() => {
                      setValue('Date', moment().toDate())
                      setValue('Books', null)
                      setValue('Events', null)
                      setValue('EventsList', null)
                      setValue('Key', '')
                      setValue('UserRequest', null)
                    }}
                  >
                    Hôm nay {moment().format('DD/MM')}
                  </div>
                  <div
                    className={clsx(
                      'h-[45px] rounded flex items-center justify-center text-[12px] font-medium',
                      field.value &&
                        moment().add(1, 'days').format('DD-MM-YYYY') ===
                          moment(field.value).format('DD-MM-YYYY')
                        ? 'bg-white border-solid border-[1px] border-[var(--ezs-color)] text-[var(--ezs-color)]'
                        : 'bg-[#edf2f7] border-[#edf2f7] text-[#718096]',
                      ProdIDs?.OS?.EndDate &&
                        moment(moment(ProdIDs?.OS?.EndDate, 'YYYY-MM-DD')).diff(
                          moment(
                            moment().add(1, 'days').format('DD-MM-YYYY'),
                            'DD-MM-YYYY'
                          ),
                          'days'
                        ) < 0 &&
                        'opacity-40 pointer-events-none'
                    )}
                    onClick={() => {
                      setValue('Date', moment().add(1, 'days').toDate())
                      setValue('Books', null)
                      setValue('Events', null)
                      setValue('EventsList', null)
                      setValue('Key', '')
                      setValue('UserRequest', null)
                    }}
                  >
                    Ngày mai {moment().add(1, 'days').format('DD/MM')}
                  </div>
                  <div>
                    <div className="position-relative">
                      <DatePicker
                        onChange={v => {
                          setValue('Date', v)
                          setValue('Books', null)
                          setValue('Events', null)
                          setValue('EventsList', null)
                          setValue('Key', '')
                          setValue('UserRequest', null)
                        }}
                        selected={
                          field.value &&
                          ![moment(), moment().add(1, 'day')].some(d =>
                            moment(field.value).isSame(d, 'day')
                          )
                            ? field.value
                            : null
                        }
                        placeholderText="Ngày khác"
                        className={clsx(
                          'form-control h-[45px] !text-[13px]',
                          field.value &&
                            ![moment(), moment().add(1, 'day')].some(d =>
                              moment(field.value).isSame(d, 'day')
                            ) &&
                            '!border-solid !border-[1px] !border-[var(--ezs-color)] !text-[var(--ezs-color)]'
                        )}
                        dateFormat="dd/MM/yyyy"
                        minDate={moment().add(2, 'days').toDate()}
                        maxDate={
                          ProdIDs?.OS?.EndDate
                            ? moment(ProdIDs?.OS?.EndDate).toDate()
                            : moment(ProdIDs?.OS?.EndDate)
                                .add(360, 'years')
                                .toDate()
                        }
                        //isClearable={DateChoose}
                      />
                    </div>
                  </div>
                </div>
              )}
            />
          </div>
        </div>
        <div className="bg-white mt-1px p-15px">
          <div className="fw-700 text-uppercase mb-10px">4. Chọn lớp học</div>
          <div className="p-0 container-fluid">
            {watchDate && StockID && ProdIDs && (
              <Controller
                name="Key"
                control={control}
                render={({ field, fieldState }) => (
                  <div className="mb-15px position-relative">
                    <div className="absolute text-[#bcbcbc] left-4 z-10 top-2/4 -translate-y-2/4">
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
                          d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z"
                        />
                      </svg>
                    </div>

                    <input
                      style={{
                        width: '100%',
                        height: '45px',
                        border: '1px solid #e4e4e4',
                        borderRadius: '4px',
                        padding: '0 15px 0 45px',
                        position: 'relative',
                        outline: 'none'
                      }}
                      type="text"
                      value={field.value}
                      placeholder="Nhập tên lớp ?"
                      onChange={field.onChange}
                    />
                    {field.value && (
                      <div
                        style={{
                          position: 'absolute',
                          width: '45px',
                          height: '100%',
                          top: '0',
                          right: '0',
                          display: 'flex',
                          justifyContent: 'center',
                          color: '#222222'
                        }}
                        onClick={e => field.onChange('')}
                      >
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          fill="none"
                          viewBox="0 0 24 24"
                          strokeWidth="1.5"
                          stroke="currentColor"
                          style={{
                            width: '22px'
                          }}
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M6 18 18 6M6 6l12 12"
                          />
                        </svg>
                      </div>
                    )}
                  </div>
                )}
              />
            )}
            {Events && Events.length > 0 && (
              <>
                {Events.map((item, index) => (
                  <div
                    className="bg-white rounded !shadow mb-15px last:!mb-0"
                    style={{
                      border:
                        Class?.Class?.ID === item.Class?.ID
                          ? '1px solid var(--ezs-color)'
                          : '1px solid #F3F6F9',
                      overflow: 'hidden'
                    }}
                    key={index}
                    onClick={() => {
                      setValue('Class', item)
                    }}
                  >
                    <div
                      className={clsx(
                        'pl-15px py-12px fw-500 position-relative cursor-pointer',
                        Class?.Class?.ID === item.Class?.ID
                          ? 'text-white'
                          : 'text-primary'
                      )}
                      style={{
                        background:
                          Class?.Class?.ID === item.Class?.ID
                            ? 'var(--ezs-color)'
                            : '#f3f3f3',
                        paddingRight: '45px'
                      }}
                    >
                      <div>{item.Class.Title}</div>
                      {Class?.Class?.ID === item.Class?.ID && (
                        <div
                          style={{
                            position: 'absolute',
                            right: '15px',
                            top: '50%',
                            transform: 'translateY(-50%)'
                          }}
                        >
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            fill="none"
                            viewBox="0 0 24 24"
                            strokeWidth="1.5"
                            stroke="currentColor"
                            className="w-20px"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              d="m4.5 12.75 6 6 9-13.5"
                            />
                          </svg>
                        </div>
                      )}
                    </div>
                    {Class?.Class?.ID === item.Class?.ID && (
                      <div
                        style={{
                          padding: '12px',
                          display: 'grid',
                          gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                          gap: '12px'
                        }}
                      >
                        {item.Items &&
                          item.Items.map((sub, i) => (
                            <div
                              className="flex cursor-pointer fw-500"
                              style={{
                                border:
                                  Books?.Class?.ID === item.Class?.ID &&
                                  Books?.TimeFrom === sub.TimeFrom
                                    ? '1px solid var(--ezs-color)'
                                    : '1px solid #edf2f8',
                                background:
                                  Books?.Class?.ID === sub?.Class?.ID &&
                                  Books?.TimeFrom === sub.TimeFrom
                                    ? '#fff'
                                    : '#edf2f8',
                                textAlign: 'center',
                                height: '45px',
                                display: 'flex',
                                // alignItems: "center",
                                justifyContent: 'center',
                                borderRadius: '3px',
                                color:
                                  Books?.Class?.ID === sub?.Class?.ID &&
                                  Books?.TimeFrom === sub.TimeFrom
                                    ? 'var(--ezs-color)'
                                    : '#718096',
                                fontSize: '13px',
                                flexDirection: 'column',
                                opacity:
                                  ((sub?.ClassInfo?.Member?.Lists?.length > 0 &&
                                    sub?.ClassInfo?.Member?.Lists?.length ===
                                      item.Class.MemberTotal) ||
                                    isDisabled(sub) ||
                                    isBan(sub, watch())) &&
                                  '.6'
                              }}
                              key={i}
                              onClick={e => {
                                e.stopPropagation()

                                if (
                                  sub?.ClassInfo?.Member?.Lists?.length > 0 &&
                                  sub?.ClassInfo?.Member?.Lists?.length ===
                                    item.Class.MemberTotal
                                )
                                  return

                                if (isDisabled(sub)) {
                                  window.top?.toastr &&
                                    window.top?.toastr.error(
                                      'Đã sát giờ học hoặc quá giờ học, vui lòng liên hệ cơ sở để được hỗ trợ.',
                                      '',
                                      {
                                        timeOut: 1000
                                      }
                                    )
                                  return
                                }
                                if (isBan(sub, watch())) {
                                  window.top?.toastr &&
                                    window.top?.toastr.error(
                                      'Lớp học đã đóng lịch trong khung giờ này. Vui lòng liên hệ cơ sở để được hỗ trợ.',
                                      '',
                                      {
                                        timeOut: 1000
                                      }
                                    )
                                  return
                                }
                                if (
                                  Books?.Class?.ID === sub?.Class?.ID &&
                                  Books?.TimeFrom === sub.TimeFrom
                                ) {
                                  setValue('Books', null)
                                } else {
                                  setValue('Books', sub)
                                }
                              }}
                            >
                              <div>
                                {moment()
                                  .set({
                                    hour: moment(sub.TimeFrom, 'HH:mm').get(
                                      'hour'
                                    ),
                                    minute: moment(sub.TimeFrom, 'HH:mm').get(
                                      'minute'
                                    )
                                  })
                                  .format('HH:mm')}
                                <span className="px-2px">-</span>
                                {moment()
                                  .set({
                                    hour: moment(sub.TimeFrom, 'HH:mm').get(
                                      'hour'
                                    ),
                                    minute: moment(sub.TimeFrom, 'HH:mm').get(
                                      'minute'
                                    )
                                  })
                                  .add(sub?.Class?.Minutes, 'minute')
                                  .format('HH:mm')}
                              </div>
                              {sub?.ClassInfo?.Member?.Lists?.length > 0 && (
                                <div
                                  style={{
                                    lineHeight: '12px'
                                  }}
                                >
                                  ({sub?.ClassInfo?.Member?.Lists?.length || 0}
                                  <span>/</span>
                                  {item.Class.MemberTotal})
                                </div>
                              )}
                            </div>
                          ))}
                      </div>
                    )}

                    {Class?.Class?.ID === item.Class?.ID &&
                      item.Class?.MemberTotal === 1 && (
                        <div className="px-12px pb-12px">
                          <div className="mb-5px">Huấn luyện viên</div>
                          {/* <CoachSelect
                            StockID={values?.StockID?.value || ''}
                            onChange={val => {
                              setFieldValue('UserRequest', val)
                            }}
                            value={values.UserRequest}
                          /> */}
                        </div>
                      )}
                  </div>
                ))}
              </>
            )}
            {(!Events || Events.length === 0) && (
              <div>
                Chưa tìm thấy lớp học phù hợp. Vui lòng thay đổi từ khoá, ngày
                hoặc thẻ liệu trình.
              </div>
            )}
          </div>
        </div>
      </div>
      <div>
        <button className="btn btn-ezs w-100 rounded-0 text-uppercase h-42px fw-500">
          Đặt lịch ngay
        </button>
      </div>
      {(EventsClass?.isLoading || isLoading) && (
        <div className="absolute top-0 left-0 z-20 flex items-center justify-center w-full h-full bg-white/60">
          <div className="flex justify-center" role="status">
            <svg
              aria-hidden="true"
              className="text-gray-200 w-11 h-11 animate-spin fill-primary"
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
        </div>
      )}
    </form>
  )
}

export default ClassPage
