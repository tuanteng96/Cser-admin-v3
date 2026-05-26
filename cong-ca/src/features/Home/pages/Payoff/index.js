import clsx from 'clsx'
import { FieldArray, Form, Formik } from 'formik'
import React, { useState } from 'react'
import { OverlayTrigger, Table, Tooltip } from 'react-bootstrap'
import { useMutation, useQuery } from 'react-query'
import { useNavigate } from 'react-router-dom'
import moreApi from 'src/api/more.api'
import { NumericFormat } from 'react-number-format'
import Select from 'react-select'
import Swal from 'sweetalert2'
import { PriceHelper } from 'src/helpers/PriceHelper'
import { goBack } from 'src/helpers/NavigationHelpers'

let OptionsMethod = [
  {
    label: '{UNIT} mỗi phút {GT}',
    value: 'MOI_PHUT'
  },
  {
    label: '{UNIT} theo ngưỡng {GT} (Khoảng thời gian)',
    value: 'PHAT_THEO_NGUONG'
  }
]

let Options = [
  {
    label: 'Theo số tiền',
    value: 'THEO_SO_TIEN'
  },
  {
    label: 'Tính theo lương giờ của nhân viên',
    value: 'LUONG_GIO'
  },
  {
    label: 'Tính theo ngày công',
    value: 'NGAY_CONG'
  },
  {
    label: 'Tính theo số phút',
    value: 'SO_PHUT'
  },
  {
    label: 'Tính theo số phút x lương từng người',
    value: 'PHUT_NHAN_LUONG'
  }
]

let initialValueOption = {
  Type: 'MOI_PHUT',
  Options: [
    {
      FromMinute: 0,
      ToMinute: 1440,
      Value: '',
      Method: ''
    }
  ]
}

let isHidden =
  window.top?.Info?.Groups &&
  window.top?.Info?.Groups.length > 0 &&
  window.top?.Info?.Groups.findIndex(
    x => x.Title.toUpperCase().indexOf('CHẤM CÔNG') > -1
  ) > -1

function PayOffPage(props) {
  const navigate = useNavigate()
  const [initialValues, setInitialValues] = useState({
    DI_SOM: initialValueOption,
    DI_MUON: initialValueOption,
    VE_SOM: initialValueOption,
    VE_MUON: initialValueOption
  })
  const [active, setActive] = useState('DI_MUON')

  const { isLoading, refetch, data } = useQuery({
    queryKey: ['congcaconfig'],
    queryFn: async () => {
      const { data } = await moreApi.getNameConfig('congcaconfig')
      return data?.data && data?.data.length > 0 ? data?.data[0] : []
    },
    onSettled: data => {
      if (data) {
        let result = data.Value
          ? JSON.parse(data.Value)
          : {
              DI_SOM: initialValueOption,
              DI_MUON: initialValueOption,
              VE_SOM: initialValueOption,
              VE_MUON: initialValueOption
            }

        setInitialValues({
          DI_SOM:
            Array.isArray(result?.DI_SOM) && result?.DI_SOM.length > 0
              ? mapOptions(result?.DI_SOM)
              : initialValueOption,
          DI_MUON:
            Array.isArray(result?.DI_MUON) && result?.DI_MUON.length > 0
              ? mapOptions(result?.DI_MUON)
              : initialValueOption,
          VE_SOM:
            Array.isArray(result?.VE_SOM) && result?.VE_SOM.length > 0
              ? mapOptions(result?.VE_SOM)
              : initialValueOption,
          VE_MUON:
            Array.isArray(result?.VE_MUON) && result?.VE_MUON.length > 0
              ? mapOptions(result?.VE_MUON)
              : initialValueOption
        })
      }
    }
  })

  const mapOptions = arr => {
    let obj = {
      Type: '',
      Options: []
    }
    if (arr && arr.length > 0) {
      let isType = arr.some(x => typeof x.Method === 'undefined')
      if (isType) {
        obj.Type = 'PHAT_THEO_NGUONG'
      } else {
        obj.Type = arr[0].Method
      }
      for (let key of arr) {
        let newKey = { ...key }

        if (key.Method === 'MOI_PHUT') {
          newKey.Value = newKey.Value * -1
        }
        if (key.Method === 'PHAT_THEO_NGUONG') {
          if (newKey.Value === -60) {
            newKey.CalculationType = 'PHUT_NHAN_LUONG'
          } else if (newKey.Value > 100) {
            newKey.CalculationType = 'THEO_SO_TIEN'
          } else if (newKey.Value > 0 && newKey.Value <= 100) {
            newKey.CalculationType = 'LUONG_GIO'
          } else if (newKey.Value < 0 && newKey.Value >= -100) {
            newKey.CalculationType = 'NGAY_CONG'

            newKey.Value = newKey.Value * -1
          } else if (newKey.Value < -100) {
            newKey.CalculationType = 'SO_PHUT'

            newKey.Value = newKey.Value * -1
          } else {
            newKey.CalculationType = 'THEO_SO_TIEN'
          }
        }
        obj.Options.push(newKey)
      }
    } else {
      obj = {
        Type: 'MOI_PHUT',
        Options: [
          {
            FromMinute: 0,
            ToMinute: 1440,
            Value: '',
            Method: ''
          }
        ]
      }
    }
    return obj
  }

  const savePayOffMutation = useMutation({
    mutationFn: async body => {
      let rs = await moreApi.saveConfigName(body)
      await refetch()
      return rs
    }
  })

  const onSubmit = values => {
    let newValues = {}
    for (const obj in values) {
      newValues[obj] = values[obj].Options.map(x => ({
        ...x,
        Value: values[obj].Type === 'MOI_PHUT' ? x.Value * -1 : x.Value,
        Method: values[obj].Type
      }))
        .map(obj => {
          let newObj = { ...obj }
          if (
            newObj.CalculationType === 'NGAY_CONG' ||
            newObj.CalculationType === 'SO_PHUT'
          ) {
            newObj.Value = obj.Value * -1
          }
          if (newObj.CalculationType) delete newObj.CalculationType
          return newObj
        })
        .filter(x => x.Value !== '' && x.FromMinute !== '' && x.ToMinute !== '')
    }

    savePayOffMutation.mutate(
      {
        name: 'congcaconfig',
        data: newValues
      },
      {
        onSuccess: data => {
          window.top.toastr &&
            window.top.toastr.success('Cập nhập thành công !', {
              timeOut: 1500
            })
        },
        onError: error => console.log(error)
      }
    )
  }

  const getByName = name => {
    switch (name) {
      case 'DI_SOM':
        return 'Tăng ca đi sớm'
      case 'DI_MUON':
        return 'Phạt đi muộn'
      case 'VE_SOM':
        return 'Phạt về sớm'
      case 'VE_MUON':
        return 'Tăng ca về muộn'
      default:
    }
  }

  const getByNameVi = name => {
    switch (name) {
      case 'DI_SOM':
        return 'đi sớm'
      case 'DI_MUON':
        return 'đi muộn'
      case 'VE_SOM':
        return 'về sớm'
      case 'VE_MUON':
        return 'về muộn'
      default:
    }
  }

  const getUnit = name => {
    if (name === 'DI_SOM' || name === 'VE_MUON') {
      return 'Thưởng'
    }
    return 'Phạt'
  }

  const onChangeTab = (key, values) => {
    let result = data?.Value
      ? JSON.parse(data.Value)
      : {
          DI_SOM: initialValueOption,
          DI_MUON: initialValueOption,
          VE_SOM: initialValueOption,
          VE_MUON: initialValueOption
        }

    result = {
      DI_SOM:
        Array.isArray(result?.DI_SOM) && result?.DI_SOM.length > 0
          ? mapOptions(result?.DI_SOM)
          : initialValueOption,
      DI_MUON:
        Array.isArray(result?.DI_MUON) && result?.DI_MUON.length > 0
          ? mapOptions(result?.DI_MUON)
          : initialValueOption,
      VE_SOM:
        Array.isArray(result?.VE_SOM) && result?.VE_SOM.length > 0
          ? mapOptions(result?.VE_SOM)
          : initialValueOption,
      VE_MUON:
        Array.isArray(result?.VE_MUON) && result?.VE_MUON.length > 0
          ? mapOptions(result?.VE_MUON)
          : initialValueOption
    }

    if (
      JSON.stringify({
        ...result[active],
        Options: result[active].Options.filter(
          x => x.Value !== '' && x.FromMinute !== '' && x.ToMinute !== ''
        )
      }) ===
      JSON.stringify({
        ...values[active],
        Options: values[active].Options.filter(
          x => x.Value !== '' && x.FromMinute !== '' && x.ToMinute !== ''
        ).map(x => ({
          ...x
          //Value: x.Value > 0 && x.Method === 'MOI_PHUT' ? x.Value * -1 : x.Value
        }))
      })
    ) {
      setActive(key)
    } else {
      Swal.fire({
        title: 'Xác nhận lưu thay đổi ?',
        text: `Bạn có muốn thực hiện lưu thay đổi tại cấu hình ${getByName(
          active
        )}`,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#3085d6',
        //cancelButtonColor: '#d33',
        confirmButtonText: 'Lưu thay đổi',
        cancelButtonText: 'Không lưu',
        showLoaderOnConfirm: true,
        preConfirm: async () => {
          let newValues = {}
          for (const obj in values) {
            newValues[obj] = values[obj].Options.map(x => ({
              ...x,
              Value: values[obj].Type === 'MOI_PHUT' ? x.Value * -1 : x.Value,
              Method: values[obj].Type
            })).filter(
              x => x.Value !== '' && x.FromMinute !== '' && x.ToMinute !== ''
            )
          }
          let rs = await savePayOffMutation.mutateAsync({
            name: 'congcaconfig',
            data: newValues
          })
          return rs
        },
        allowOutsideClick: () => !Swal.isLoading()
      }).then(result => {
        if (result.isConfirmed) {
        } else {
          refetch()
        }
        setActive(key)
      })
    }
  }

  const getDesc = (method, item, type) => {
    if (item === 'DI_MUON') {
      if (method?.value === 'MOI_PHUT') {
        return `Trừ tiền lũy tiến theo từng phút nhân viên đi trễ`
      }
      if (method?.value === 'PHAT_THEO_NGUONG') {
        return (
          <div>
            <div>
              Phạt cố định một khoản tiền nếu số phút đi muộn rơi vào các khoảng
              cấu hình.
            </div>
            {type !== 'PHAT_THEO_NGUONG' && (
              <div className="mt-1">
                <div className="italic">
                  - Đi muộn từ 1 - 10 phút: bị phạt 30.000đ
                </div>
                <div className="italic">
                  - Đi muộn từ 11 - 30 phút: bị phạt 50.000đ
                </div>
                <div className="italic">
                  - Đi muộn từ 31 - 60 phút: bị phạt 1/4 ngày công
                </div>
              </div>
            )}
          </div>
        )
      }
    } else if (item === 'VE_SOM') {
      if (method?.value === 'MOI_PHUT') {
        return `Trừ tiền lũy tiến theo từng phút nhân viên về sớm`
      }
      if (method?.value === 'PHAT_THEO_NGUONG') {
        return (
          <div>
            <div>
              Phạt cố định một khoản tiền nếu số phút về sớm rơi vào các khoảng
              cấu hình.
            </div>
            {type !== 'PHAT_THEO_NGUONG' && (
              <div className="mt-1">
                <div className="italic">
                  - Về sớm từ 1 - 10 phút: bị phạt 30.000đ
                </div>
                <div className="italic">
                  - Về sớm từ 11 - 30 phút: bị phạt 50.000đ
                </div>
                <div className="italic">
                  - Về sớm từ 31 - 60 phút: bị phạt 1/4 ngày công
                </div>
              </div>
            )}
          </div>
        )
      }
    } else if (item === 'DI_SOM') {
      if (method?.value === 'MOI_PHUT') {
        return `Cộng tiền lũy tiến theo từng phút nhân viên đi sớm`
      }
      if (method?.value === 'PHAT_THEO_NGUONG') {
        return (
          <div>
            <div>
              Cộng cố định một khoản tiền nếu số phút đi sớm rơi vào các khoảng
              cấu hình.
            </div>
            {type !== 'PHAT_THEO_NGUONG' && (
              <div className="mt-1">
                <div className="italic">
                  - Đi sớm từ 1 - 10 phút: cộng thêm 30.000đ
                </div>
                <div className="italic">
                  - Đi sớm từ 11 - 30 phút: cộng thêm 50.000đ
                </div>
                <div className="italic">
                  - Đi sớm từ 31 - 60 phút: cộng thêm 1/4 ngày công
                </div>
              </div>
            )}
          </div>
        )
      }
    } else if (item === 'VE_MUON') {
      if (method?.value === 'MOI_PHUT') {
        return `Cộng tiền lũy tiến theo từng phút nhân viên về muộn`
      }
      if (method?.value === 'PHAT_THEO_NGUONG') {
        return (
          <div>
            <div>
              Cộng cố định một khoản tiền nếu số phút về muộn rơi vào các khoảng
              cấu hình.
            </div>
            {type !== 'PHAT_THEO_NGUONG' && (
              <div className="mt-1">
                <div className="italic">
                  - Về muộn từ 1 - 10 phút: cộng thêm 30.000đ
                </div>
                <div className="italic">
                  - Về muộn từ 11 - 30 phút: cộng thêm 50.000đ
                </div>
                <div className="italic">
                  - Về muộn từ 31 - 60 phút: cộng thêm 1/4 ngày công
                </div>
              </div>
            )}
          </div>
        )
      }
    }
  }

  const getPlaceholder = type => {
    if (type === 'THEO_SO_TIEN') {
      return 'Nhập số tiền - Ví dụ : 5.000, 10.000, ...'
    }
    if (type === 'LUONG_GIO') {
      return 'Nhập hệ số - Ví dụ : 0.5 hoặc 1'
    }
    if (type === 'NGAY_CONG') {
      return 'Nhập hệ số - Ví dụ : 0.5 hoặc 1'
    }
    if (type === 'SO_PHUT') {
      return 'Nhập số tiền - Ví dụ : 1.000, 2.000, ...'
    }
  }

  const capitalize = (str = '') => str.charAt(0).toUpperCase() + str.slice(1)

  const getDescType = arg => {
    let textType =
      arg.Type === 'DI_SOM' || arg.Type === 'VE_MUON' ? 'Cộng thêm' : 'Bị phạt'
    if (arg.CalculationType === 'THEO_SO_TIEN') {
      return (
        <>
          <span>{capitalize(getByNameVi(arg.Type))}</span> từ
          <span className="px-1 font-medium text-danger">
            {arg.FromMinute}p
          </span>
          đến
          <span className="px-1 font-medium text-danger">{arg.ToMinute}p</span>
          phút - {textType}
          <span className="pl-1 font-medium text-danger">
            {PriceHelper.formatVND(arg.Value)}đ
          </span>
          .
        </>
      )
    }
    if (arg.CalculationType === 'LUONG_GIO') {
      return (
        <>
          <span>{capitalize(getByNameVi(arg.Type))}</span> từ
          <span className="px-1 font-medium text-danger">
            {arg.FromMinute}p
          </span>
          đến
          <span className="px-1 font-medium text-danger">{arg.ToMinute}p</span>
          phút - {textType}
          <span className="px-1 font-medium text-danger">
            {arg.Value <= 100 ? arg.Value : PriceHelper.formatVND(arg.Value)}
          </span>
          x (Lương giờ của nhân viên).
        </>
      )
    }
    if (arg.CalculationType === 'NGAY_CONG') {
      return (
        <>
          <span>{capitalize(getByNameVi(arg.Type))}</span> từ
          <span className="px-1 font-medium text-danger">
            {arg.FromMinute}p
          </span>
          đến
          <span className="px-1 font-medium text-danger">{arg.ToMinute}p</span>
          phút - {textType}
          <span className="px-1 font-medium text-danger">{arg.Value}</span>
          ngày công.
        </>
      )
    }
    if (arg.CalculationType === 'SO_PHUT') {
      return (
        <>
          <span>{capitalize(getByNameVi(arg.Type))}</span> từ
          <span className="px-1 font-medium text-danger">
            {arg.FromMinute}p
          </span>
          đến
          <span className="px-1 font-medium text-danger">{arg.ToMinute}p</span>
          phút - Mỗi phút {textType}
          <span className="pl-1 font-medium text-danger">
            {PriceHelper.formatVND(arg.Value)}đ
          </span>
        </>
      )
    }
    if (arg.CalculationType === 'PHUT_NHAN_LUONG') {
      return (
        <>
          <span>{capitalize(getByNameVi(arg.Type))}</span> từ
          <span className="px-1 font-medium text-danger">
            {arg.FromMinute}p
          </span>
          đến
          <span className="px-1 font-medium text-danger">{arg.ToMinute}p</span>
          phút - {textType} (Số phút đi muộn) x (Lương giờ / 60)
        </>
      )
    }
  }

  return (
    <Formik
      enableReinitialize={true}
      initialValues={initialValues}
      onSubmit={onSubmit}
      key={Date.now()}
    >
      {formikProps => {
        // errors, touched, handleChange, handleBlur
        const { values, setFieldValue } = formikProps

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
                      Thưởng phạt
                    </div>
                  </div>
                </h3>
                {!isHidden && (
                  <button
                    type="submit"
                    className="btn fw-500 btn-primary h-12 !px-4"
                    disabled={savePayOffMutation.isLoading}
                  >
                    {savePayOffMutation.isLoading && (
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

            <div className="relative flex h-[calc(100%-75px)] bg-[#f4f4f4] px-[20px] py-[25px]">
              <div className="max-w-[1200px] mx-auto w-full h-full">
                <div className="bg-white border rounded-xl border-[#e5e5e5] shadow-[0_1px_2px_0_rgb(0,0,0,0.05)] h-full flex flex-col">
                  <div className="flex gap-4 px-4 pt-1.5 border-bottom">
                    <div className="flex items-center font-semibold text-lg uppercase h-[60x] leading-[60px]">
                      Cài đặt
                    </div>
                    <div className="flex h-full">
                      {[
                        {
                          Key: 'DI_MUON',
                          Title: 'Phạt đi muộn',
                          Desc1: 'Desc 1'
                        },
                        {
                          Key: 'VE_SOM',
                          Title: 'Phạt về sớm'
                        },
                        {
                          Key: 'VE_MUON',
                          Title: 'Tăng ca về muộn'
                        },
                        {
                          Key: 'DI_SOM',
                          Title: 'Tăng ca đi sớm'
                        }
                      ].map((x, i) => (
                        <div
                          key={i}
                          onClick={() => {
                            onChangeTab(x.Key, values)
                          }}
                          className={clsx(
                            'uppercase flex items-center justify-center no-underline px-[1.5rem] h-full text-[15px] font-semibold hover:text-primary transition cursor-pointer relative after:content-[""] after:absolute after:w-full after:h-[1px] after:-bottom-[1px] after:left-0',
                            active === x.Key
                              ? 'text-primary after:bg-primary'
                              : 'text-[#64748b] after:bg-transparent'
                          )}
                        >
                          {x.Title}
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="p-4 overflow-auto grow">
                    <div className="flex justify-center">
                      {/* Container của thông báo */}
                      <div className="mb-3 flex items-center w-full px-4 py-3 bg-[#f8faff] border border-[#d6e4ff] rounded-md">
                        {/* Icon Information */}
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          className="flex-shrink-0 w-5 h-5 mr-3 text-primary"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <circle cx="12" cy="12" r="10" />
                          <line x1="12" y1="16" x2="12" y2="12" />
                          <line x1="12" y1="8" x2="12.01" y2="8" />
                        </svg>

                        {/* Nội dung text */}
                        <div className="text-[14px] text-[#334155] leading-snug">
                          Hệ thống chỉ cho phép áp dụng
                          <span className="px-1 font-medium text-primary">
                            một
                          </span>
                          loại chính sách phạt đi muộn tại một thời điểm (Theo
                          phút hoặc Theo ngưỡng).
                        </div>
                      </div>
                    </div>
                    {Object.keys(values)
                      .filter(x => x === active)
                      .map((item, index) => (
                        <div key={index}>
                          {/* <div className="!p-5 font-semibold text-lg uppercase">
                            {getByName(item)}
                          </div> */}
                          <div>
                            {OptionsMethod.map((method, index) => (
                              <div
                                className="border border-[#efefef] rounded mb-3 last:!mb-0 overflow-hidden"
                                key={index}
                              >
                                <div className="flex bg-gray-100">
                                  <div
                                    className="cursor-pointer flex items-center gap-3 p-[16px]"
                                    onClick={() => {
                                      setFieldValue(
                                        `${item}.Type`,
                                        method.value
                                      )
                                      setFieldValue(`${item}.Options`, [
                                        {
                                          FromMinute:
                                            method.value === 'MOI_PHUT'
                                              ? 0
                                              : '',
                                          ToMinute:
                                            method.value === 'MOI_PHUT'
                                              ? 1440
                                              : '',
                                          Value: '',
                                          Method: '',
                                          CalculationType: 'THEO_SO_TIEN'
                                        }
                                      ])
                                    }}
                                  >
                                    <label className="inline-flex items-center">
                                      <div
                                        className={clsx(
                                          "relative w-11 h-6 peer-focus:outline-none rounded-full peer peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all",
                                          values[item]?.Type === method.value
                                            ? 'after:translate-x-full bg-primary'
                                            : 'bg-gray-200'
                                        )}
                                      />
                                    </label>
                                    <div>
                                      <div className="text-lg font-medium">
                                        {method.label
                                          .replaceAll('{GT}', getByNameVi(item))
                                          .replaceAll('{UNIT}', getUnit(item))}
                                      </div>
                                      <div className="text-[#64748b] mt-px font-light">
                                        {getDesc(
                                          method,
                                          item,
                                          values[item]?.Type
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                </div>
                                {values[item]?.Type === method.value && (
                                  <div>
                                    {values[item]?.Type === 'MOI_PHUT' ? (
                                      <div className="p-[16px]">
                                        <div className="grid w-full grid-cols-2 gap-12">
                                          <div>
                                            <div className="flex gap-3">
                                              <div className="w-[195px] pt-2.5">
                                                <div className="capitalize">
                                                  {getByNameVi(item)} từ phút
                                                  thứ
                                                </div>
                                              </div>
                                              <div className="relative flex-1 min-w-0">
                                                <NumericFormat
                                                  name="FromMinute"
                                                  value={
                                                    values[item].Options[0]
                                                      .FromMinute
                                                  }
                                                  className="form-control"
                                                  placeholder="Nhập số phút"
                                                  onValueChange={val =>
                                                    setFieldValue(
                                                      `${item}.Options[0].FromMinute`,
                                                      val.floatValue
                                                        ? val.floatValue
                                                        : val.value
                                                    )
                                                  }
                                                  autoComplete="off"
                                                />
                                                <div className="absolute top-0 right-0 flex items-center justify-center w-16 h-full pointer-events-none text-muted">
                                                  Phút
                                                </div>
                                              </div>
                                            </div>
                                          </div>
                                          <div>
                                            <div className="flex gap-3">
                                              <div className="w-[195px] pt-2.5">
                                                Giá trị {getUnit(item)} trên mỗi
                                                phút
                                              </div>
                                              <div className="flex-1 min-w-0">
                                                <NumericFormat
                                                  name="Value"
                                                  value={
                                                    values[item].Options[0]
                                                      .Value
                                                  }
                                                  className="flex-1 w-full form-control"
                                                  type="text"
                                                  placeholder="Nhập 1 số tiền - ví dụ: 5.000"
                                                  onValueChange={val =>
                                                    setFieldValue(
                                                      `${item}.Options[0].Value`,
                                                      val.floatValue
                                                        ? val.floatValue
                                                        : val.value
                                                    )
                                                  }
                                                  autoComplete="off"
                                                  allowLeadingZeros
                                                  thousandSeparator={true}
                                                  //allowNegative={false}
                                                />
                                                {values[item].Options[0].Value >
                                                  0 && (
                                                  <div className="mt-2 text-muted">
                                                    <span className="pr-1">
                                                      {capitalize(
                                                        getByNameVi(item)
                                                      )}
                                                    </span>
                                                    từ
                                                    <span className="px-1 font-medium text-danger">
                                                      {values[item].Options[0]
                                                        .FromMinute || 0}
                                                    </span>
                                                    phút trở đi bị phạt
                                                    <span className="px-1 font-medium text-danger">
                                                      {PriceHelper.formatVND(
                                                        values[item].Options[0]
                                                          .Value
                                                      )}
                                                    </span>
                                                    x (Số phút)
                                                    <span className="pl-1">
                                                      {getByNameVi(item)}
                                                    </span>
                                                  </div>
                                                )}
                                              </div>
                                            </div>
                                          </div>
                                        </div>
                                      </div>
                                    ) : (
                                      <Table
                                        responsive
                                        bordered
                                        className="mb-0"
                                      >
                                        <thead>
                                          <tr>
                                            <th className="text-center !px-3 py-3 min-w-[55px] w-[55px] max-w-[55px]">
                                              STT
                                            </th>
                                            <th className="!px-3 py-3 min-w-[160px] w-[160px]">
                                              {getByNameVi(item)} Từ (Phút)
                                            </th>
                                            <th className="!px-3 py-3 min-w-[160px] w-[160px]">
                                              {getByNameVi(item)} Đến (Phút)
                                            </th>
                                            <th className="!px-3 py-3 min-w-[250px] w-[330px]">
                                              Cách tính tiền {getUnit(item)}
                                            </th>
                                            <th className="!px-3 py-3 min-w-[180px]">
                                              Giá trị
                                            </th>
                                            <th className="text-center !px-3 py-3 w-[90px] min-w-[90px]">
                                              #
                                            </th>
                                          </tr>
                                        </thead>
                                        <FieldArray
                                          name={`${item}.Options`}
                                          render={arrayHelpers => (
                                            <tbody>
                                              {values[item].Options.map(
                                                (x, i) => (
                                                  <tr key={i}>
                                                    <td
                                                      className={clsx(
                                                        'text-center !px-3 py-3'
                                                      )}
                                                    >
                                                      {i + 1}
                                                    </td>
                                                    <td className="!px-3 py-3">
                                                      <NumericFormat
                                                        name="FromMinute"
                                                        value={x.FromMinute}
                                                        className="form-control"
                                                        placeholder="Nhập số phút"
                                                        onValueChange={val =>
                                                          setFieldValue(
                                                            `${item}.Options[${i}].FromMinute`,
                                                            val.floatValue
                                                              ? val.floatValue
                                                              : val.value
                                                          )
                                                        }
                                                        autoComplete="off"
                                                      />
                                                    </td>
                                                    <td className="!px-3 py-3">
                                                      <NumericFormat
                                                        name="ToMinute"
                                                        value={x.ToMinute}
                                                        className="form-control"
                                                        type="text"
                                                        placeholder="Nhập số phút"
                                                        onValueChange={val =>
                                                          setFieldValue(
                                                            `${item}.Options[${i}].ToMinute`,
                                                            val.floatValue
                                                              ? val.floatValue
                                                              : val.value
                                                          )
                                                        }
                                                        autoComplete="off"
                                                      />
                                                    </td>
                                                    <td className="!px-3 py-3">
                                                      <Select
                                                        options={Options}
                                                        className="select-control"
                                                        classNamePrefix="select"
                                                        placeholder="Chọn cách"
                                                        value={Options?.find(
                                                          k =>
                                                            k.value ===
                                                            x?.CalculationType
                                                        )}
                                                        onChange={otp => {
                                                          setFieldValue(
                                                            `${item}.Options[${i}].CalculationType`,
                                                            otp?.value || ''
                                                          )
                                                          if (
                                                            otp?.value ===
                                                            'PHUT_NHAN_LUONG'
                                                          ) {
                                                            setFieldValue(
                                                              `${item}.Options[${i}].Value`,
                                                              -60
                                                            )
                                                          } else {
                                                            setFieldValue(
                                                              `${item}.Options[${i}].Value`,
                                                              ''
                                                            )
                                                          }
                                                        }}
                                                        menuPortalTarget={
                                                          document.body
                                                        }
                                                        menuPosition="fixed"
                                                        styles={{
                                                          menuPortal: base => ({
                                                            ...base,
                                                            zIndex: 9999
                                                          })
                                                        }}
                                                      />
                                                    </td>
                                                    <td className="!px-3 py-3">
                                                      <NumericFormat
                                                        disabled={
                                                          x.Value === -60
                                                        }
                                                        name="Value"
                                                        value={
                                                          x.Value === -60
                                                            ? ''
                                                            : x.Value
                                                        }
                                                        className="form-control"
                                                        type="text"
                                                        placeholder={
                                                          x.Value === -60
                                                            ? '(Số phút) x (Lương theo giờ)'
                                                            : getPlaceholder(
                                                                x.CalculationType
                                                              )
                                                        }
                                                        onValueChange={val =>
                                                          setFieldValue(
                                                            `${item}.Options[${i}].Value`,
                                                            val.floatValue
                                                              ? val.floatValue
                                                              : val.value
                                                          )
                                                        }
                                                        autoComplete="off"
                                                        allowLeadingZeros
                                                        thousandSeparator={true}
                                                        //allowNegative={false}
                                                      />
                                                      {x.Value !== '' &&
                                                        x.Value !== 0 && (
                                                          <div className="mt-2 text-muted">
                                                            {getDescType({
                                                              FromMinute:
                                                                x.FromMinute,
                                                              ToMinute:
                                                                x.ToMinute,
                                                              Value: x.Value,
                                                              Type: item,
                                                              CalculationType:
                                                                x.CalculationType
                                                            })}
                                                          </div>
                                                        )}
                                                    </td>
                                                    <td className="align-middle text-center !px-3 py-3">
                                                      <button
                                                        disabled={
                                                          (values[item].Options
                                                            .length === 1 &&
                                                            x.FromMinute ===
                                                              '' &&
                                                            x.ToMinute === '' &&
                                                            x.Value === '') ||
                                                          isHidden
                                                        }
                                                        type="button"
                                                        className="btn btn-danger btn-xs w-[30px] h-[30px] disabled:opacity-30"
                                                        onClick={() => {
                                                          if (
                                                            values[item].Options
                                                              .length === 1
                                                          ) {
                                                            setFieldValue(
                                                              `${item}.Options`,
                                                              [
                                                                {
                                                                  FromMinute:
                                                                    '',
                                                                  ToMinute: '',
                                                                  Value: '',
                                                                  Method: '',
                                                                  CalculationType:
                                                                    'THEO_SO_TIEN'
                                                                }
                                                              ]
                                                            )
                                                          } else {
                                                            arrayHelpers.remove(
                                                              i
                                                            )
                                                          }
                                                        }}
                                                      >
                                                        <i className="fa fa-trash"></i>
                                                      </button>
                                                    </td>
                                                  </tr>
                                                )
                                              )}
                                              {!isHidden && (
                                                <tr>
                                                  <td
                                                    className="!px-4 py-3"
                                                    colSpan={5}
                                                  >
                                                    <div className="flex justify-start gap-2.5">
                                                      {/* <PickerImages
                                                        Src={`/huong-dan-${item}.png`}
                                                      >
                                                        {({ open }) => (
                                                          <button
                                                            onClick={open}
                                                            type="button"
                                                            className="px-3 py-2 text-[13px] text-white border-0 rounded outline-none bg-[#7e7e7e] hover:opacity-80 transition-all"
                                                          >
                                                            Cách nhập giá trị
                                                          </button>
                                                        )}
                                                      </PickerImages> */}

                                                      <button
                                                        type="button"
                                                        onClick={() => {
                                                          arrayHelpers.push({
                                                            FromMinute: '',
                                                            ToMinute: '',
                                                            Value: '',
                                                            Method: '',
                                                            CalculationType:
                                                              'THEO_SO_TIEN'
                                                          })
                                                        }}
                                                        className="flex items-center h-12 px-4 gap-1.5 font-medium text-gray-500 transition-all bg-white rounded-lg outline-none hover:text-primary"
                                                        style={{
                                                          border:
                                                            '1px dashed #c6c6c6'
                                                        }}
                                                      >
                                                        <svg
                                                          xmlns="http://www.w3.org/2000/svg"
                                                          fill="none"
                                                          viewBox="0 0 24 24"
                                                          stroke-width="1.5"
                                                          stroke="currentColor"
                                                          class="w-5"
                                                        >
                                                          <path
                                                            stroke-linecap="round"
                                                            stroke-linejoin="round"
                                                            d="M12 4.5v15m7.5-7.5h-15"
                                                          />
                                                        </svg>
                                                        Thêm mức {getUnit(item)}
                                                      </button>
                                                    </div>
                                                  </td>
                                                </tr>
                                              )}
                                            </tbody>
                                          )}
                                        />
                                      </Table>
                                    )}
                                  </div>
                                )}
                              </div>
                            ))}
                            {/* <Table responsive bordered className="mb-0">
                            <thead>
                              <tr>
                                <th className="!px-3 py-3 min-w-[260px] w-[260px]">
                                  <div className="flex items-center justify-between">
                                    Cách thức
                                    <OverlayTrigger
                                     
                                      key="bottom"
                                      placement="bottom"
                                      overlay={
                                        <Tooltip id={`tooltip-top`}>
                                          <div className="font-light text-left text-[#222] text-[13px]">
                                            <div className="mb-2.5 pb-2.5 border-b border-[#ebedf3] border-solid border-t-0 border-l-0 border-r-0">
                                              <span className="font-medium">
                                                Khoảng thời gian: Thưởng/Phạt
                                              </span>{' '}
                                              sẽ được tính theo các mốc thười
                                              gian{' '}
                                              <span className="font-medium">
                                                A -> B.
                                              </span>
                                            </div>
                                            <div className="mb-2.5 pb-2.5 border-b border-[#ebedf3] border-solid border-t-0 border-l-0 border-r-0">
                                              <span className="font-medium">
                                                Số PHÚT chênh lệch: Thưởng/Phạt
                                              </span>{' '}
                                              sẽ được tính theo mỗi{' '}
                                              <span className="font-medium">
                                                PHÚT chênh lệch.
                                              </span>
                                            </div>
                                            <div>
                                              <span className="font-medium">
                                                Nâng cao:
                                              </span>{' '}
                                              hỗ trợ Setup 2 cách thức
                                              <span className="font-medium">
                                                Khoảng thời gian & Số PHÚT chênh
                                                lệch.
                                              </span>
                                            </div>
                                          </div>
                                        </Tooltip>
                                      }
                                    >
                                      <i className="fas fa-info-circle text-warning text-[15px]"></i>
                                    </OverlayTrigger>
                                  </div>
                                </th>
                                <th className="text-center !px-3 py-3 min-w-[55px] w-[55px]">
                                  STT
                                </th>
                                <th className="!px-3 py-3 min-w-[230px] w-[230px]">
                                  <div className="flex items-center justify-between">
                                    Loại
                                    <OverlayTrigger
                                      //trigger={['hover']}
                                      key="bottom"
                                      placement="bottom"
                                      overlay={
                                        <Tooltip id={`tooltip-top`}>
                                          <div className="font-light text-left text-[#222] text-[13px]">
                                            <div className="mb-3 pb-3 border-b border-[#ebedf3] border-solid border-t-0 border-l-0 border-r-0">
                                              <div className="mb-1 font-medium">
                                                Khoảng thời gian:
                                              </div>
                                              <div>
                                                <div>
                                                  + loại{' '}
                                                  <span className="font-medium">
                                                    Số tiền: A -> B : x
                                                  </span>{' '}
                                                  || (x) sẽ có giá trị VND.
                                                </div>
                                                <div>
                                                  + loại{' '}
                                                  <span className="font-medium">
                                                    Lương giờ: A -> B: x
                                                  </span>{' '}
                                                  || (x) sẽ có giá trị{' '}
                                                  <span className="font-medium">
                                                    x
                                                  </span>{' '}
                                                  lần lương của 1 giờ. (1h).
                                                </div>
                                                <div>
                                                  + loại{' '}
                                                  <span className="font-medium">
                                                    Số công: A - B: x
                                                  </span>{' '}
                                                  || (x) sẽ có giá trị{' '}
                                                  <span>x</span> lần 1 công.
                                                </div>
                                              </div>
                                            </div>
                                            <div className="mb-1 font-medium">
                                              Số PHÚT chênh lệch:
                                            </div>
                                            <div>
                                              <div>
                                                + loại{' '}
                                                <span className="font-medium">
                                                  Lương giờ: Thưởng/Phạt = x *
                                                  số PHÚT chênh lệch
                                                </span>{' '}
                                                || (x) sẽ là lương mỗi PHÚT của
                                                nhân viên (lương 1h/60).
                                              </div>
                                              <div>
                                                + loại{' '}
                                                <span className="font-medium">
                                                  Số tiền: Thưởng/Phạt = x * số
                                                  PHÚT chênh lệch
                                                </span>{' '}
                                                || (x) sẽ là giá trị VND bạn
                                                nhập.
                                              </div>
                                            </div>
                                          </div>
                                        </Tooltip>
                                      }
                                    >
                                      <i className="fas fa-info-circle text-warning text-[15px]"></i>
                                    </OverlayTrigger>
                                  </div>
                                </th>
                                <th className="!px-3 py-3 min-w-[150px] w-[150px]">
                                  Từ (Phút)
                                </th>
                                <th className="!px-3 py-3 min-w-[150px] w-[150px]">
                                  Đến (Phút)
                                </th>
                                <th className="!px-3 py-3 min-w-[180px] w-[300px]">
                                  Giá trị
                                </th>
                                <th className="!px-3 py-3 min-w-[180px] w-[270px]"></th>
                                <th className="text-center !px-3 py-3 w-[90px] min-w-[90px]">
                                  #
                                </th>
                              </tr>
                            </thead>
                            <FieldArray
                              name={item}
                              render={arrayHelpers => (
                                <tbody>
                                  {values[item] &&
                                    values[item].length > 0 &&
                                    values[item].map((x, i) => (
                                      <tr key={i}>
                                        {(values[item][0].Method !==
                                          'KHOANG_THOI_GIAN' ||
                                          (values[item][0].Method ===
                                            'KHOANG_THOI_GIAN' &&
                                            i === 0)) && (
                                          <td
                                            className="align-middle !px-3 py-3"
                                            rowSpan={
                                              values[item][i].Method ===
                                              'KHOANG_THOI_GIAN'
                                                ? values[item].length
                                                : 1
                                            }
                                          >
                                            <Select
                                              //isClearable
                                              cacheOptions
                                              defaultOptions
                                              options={OptionsMethod}
                                              className="select-control"
                                              classNamePrefix="select"
                                              placeholder="Chọn cách thức"
                                              noOptionsMessage={() =>
                                                'Không có dữ liệu'
                                              }
                                              onChange={val => {
                                                if (
                                                  x.Method &&
                                                  (x.Method ===
                                                    'KHOANG_THOI_GIAN' ||
                                                    val?.value ===
                                                      'KHOANG_THOI_GIAN')
                                                ) {
                                                  Swal.fire({
                                                    title:
                                                      'Xác nhận thay đổi ?',
                                                    text: `Khi chuyển đổi cách thức dữ liệu ${getByName(
                                                      item
                                                    )} sẽ bị làm mới !`,
                                                    icon: 'warning',
                                                    showCancelButton: true,
                                                    confirmButtonColor:
                                                      '#3085d6',
                                                    //cancelButtonColor: '#d33',
                                                    confirmButtonText:
                                                      'Xác nhận',
                                                    cancelButtonText: 'Đóng'
                                                  }).then(result => {
                                                    if (result.isConfirmed) {
                                                      setFieldValue(`${item}`, [
                                                        {
                                                          FromMinute: '',
                                                          ToMinute: '',
                                                          Value: '',
                                                          Type: '',
                                                          Method:
                                                            val?.value || ''
                                                        }
                                                      ])
                                                    }
                                                  })
                                                } else {
                                                  setFieldValue(
                                                    `${item}[${i}].Method`,
                                                    val?.value || ''
                                                  )
                                                }
                                              }}
                                              value={
                                                x.Method
                                                  ? OptionsMethod.filter(
                                                      o => o.value === x.Method
                                                    )
                                                  : null
                                              }
                                              menuPosition="fixed"
                                              styles={{
                                                menuPortal: base => ({
                                                  ...base,
                                                  zIndex: 9999
                                                })
                                              }}
                                              menuPortalTarget={document.body}
                                            />
                                          </td>
                                        )}

                                        <td
                                          className={clsx(
                                            'align-middle text-center !px-3 py-3',
                                            x.Method === 'SO_PHUT_CHENH_LECH' &&
                                              'opacity-30'
                                          )}
                                        >
                                          {i + 1}
                                        </td>
                                        <td className="align-middle !px-3 py-3">
                                          {x.Method && (
                                            <>
                                              {x.Method === 'NANG_CAO' ? (
                                                '---'
                                              ) : (
                                                <Select
                                                  isClearable
                                                  cacheOptions
                                                  defaultOptions
                                                  options={OptionsType.filter(
                                                    o => {
                                                      if (
                                                        x.Method ===
                                                        'SO_PHUT_CHENH_LECH'
                                                      ) {
                                                        return (
                                                          o.value !== 'SO_CONG'
                                                        )
                                                      }
                                                      return o
                                                    }
                                                  )}
                                                  className="select-control"
                                                  classNamePrefix="select"
                                                  placeholder="Chọn loại"
                                                  noOptionsMessage={() =>
                                                    'Không có dữ liệu'
                                                  }
                                                  onChange={val => {
                                                    setFieldValue(
                                                      `${item}[${i}].Type`,
                                                      val?.value || ''
                                                    )
                                                    if (
                                                      x?.Method ===
                                                      'SO_PHUT_CHENH_LECH'
                                                    ) {
                                                      if (
                                                        val?.value ===
                                                        'LUONG_GIO'
                                                      ) {
                                                        setFieldValue(
                                                          `${item}[${i}].Value`,
                                                          -60
                                                        )
                                                        setFieldValue(
                                                          `${item}[${i}].ToMinute`,
                                                          1440
                                                        )
                                                      }
                                                      if (
                                                        val?.value === 'SO_TIEN'
                                                      ) {
                                                        setFieldValue(
                                                          `${item}[${i}].Value`,
                                                          0
                                                        )
                                                        setFieldValue(
                                                          `${item}[${i}].ToMinute`,
                                                          1440
                                                        )
                                                      }
                                                    } else {
                                                      setFieldValue(
                                                        `${item}[${i}].Value`,
                                                        ''
                                                      )
                                                      setFieldValue(
                                                        `${item}[${i}].ToMinute`,
                                                        ''
                                                      )
                                                    }
                                                  }}
                                                  value={
                                                    x.Type
                                                      ? OptionsType.filter(
                                                          o =>
                                                            o.value === x.Type
                                                        )
                                                      : null
                                                  }
                                                  menuPosition="fixed"
                                                  styles={{
                                                    menuPortal: base => ({
                                                      ...base,
                                                      zIndex: 9999
                                                    })
                                                  }}
                                                  menuPortalTarget={
                                                    document.body
                                                  }
                                                />
                                              )}
                                            </>
                                          )}
                                        </td>
                                        <td className="align-middle !px-3 py-3">
                                          {x.Method && (
                                            <NumericFormat
                                              name="FromMinute"
                                              value={x.FromMinute}
                                              className="form-control"
                                              placeholder="Nhập số phút"
                                              onValueChange={val =>
                                                setFieldValue(
                                                  `${item}[${i}].FromMinute`,
                                                  val.floatValue
                                                    ? val.floatValue
                                                    : val.value
                                                )
                                              }
                                              autoComplete="off"
                                            />
                                          )}
                                        </td>
                                        <td className="align-middle !px-3 py-3">
                                          {x.Method && (
                                            <>
                                              {x.Method ===
                                              'SO_PHUT_CHENH_LECH' ? (
                                                <div>---</div>
                                              ) : (
                                                <NumericFormat
                                                  name="ToMinute"
                                                  value={x.ToMinute}
                                                  className="form-control"
                                                  type="text"
                                                  placeholder="Nhập số phút"
                                                  onValueChange={val =>
                                                    setFieldValue(
                                                      `${item}[${i}].ToMinute`,
                                                      val.floatValue
                                                        ? val.floatValue
                                                        : val.value
                                                    )
                                                  }
                                                  autoComplete="off"
                                                />
                                              )}
                                            </>
                                          )}
                                        </td>
                                        <td className="align-middle !px-3 py-3 w-[300px]">
                                          {x.Method && (
                                            <>
                                              {x.Method ===
                                                'SO_PHUT_CHENH_LECH' &&
                                              x.Type === 'LUONG_GIO' ? (
                                                <>(Tính theo lương 1h/60) </>
                                              ) : (
                                                <div className="position-relative">
                                                  <NumericFormat
                                                    name="Value"
                                                    value={x.Value}
                                                    className="form-control"
                                                    type="text"
                                                    placeholder={getPlaceholder(
                                                      {
                                                        Type: x.Type,
                                                        Method: x.Method
                                                      }
                                                    )}
                                                    onValueChange={val =>
                                                      setFieldValue(
                                                        `${item}[${i}].Value`,
                                                        val.floatValue
                                                          ? val.floatValue
                                                          : val.value
                                                      )
                                                    }
                                                    autoComplete="off"
                                                    allowLeadingZeros
                                                    thousandSeparator={true}
                                                    //allowNegative={false}
                                                  />
                                                  {x.Method === 'NANG_CAO' ? (
                                                    <PickerReward
                                                      Title={`${getByName(
                                                        item
                                                      )} (Giá trị từ ${
                                                        x.FromMinute || '--'
                                                      } phút đến ${
                                                        x.ToMinute || '--'
                                                      } phút)`}
                                                      onChange={val => {
                                                        setFieldValue(
                                                          `${item}[${i}].Value`,
                                                          val
                                                        )
                                                      }}
                                                    >
                                                      {({ open }) => (
                                                        <div
                                                          onClick={open}
                                                          className="top-0 right-0 cursor-pointer position-absolute h-100 text-warning"
                                                          style={{
                                                            width: '40px',
                                                            fontSize: '16px',
                                                            display: 'flex',
                                                            justifyContent:
                                                              'center',
                                                            alignItems: 'center'
                                                          }}
                                                        >
                                                          <i className="fas fa-info-circle"></i>
                                                        </div>
                                                      )}
                                                    </PickerReward>
                                                  ) : (
                                                    <>
                                                      {getUnit({
                                                        Type: x.Type,
                                                        Method: x.Method
                                                      }) &&
                                                        x.Value !== '' && (
                                                          <div className="absolute top-0 right-0 h-full px-3 flex items-center justify-center text-[12px] text-muted font-medium pointer-events-none">
                                                            {getUnit({
                                                              Type: x.Type,
                                                              Method: x.Method
                                                            })}
                                                          </div>
                                                        )}
                                                    </>
                                                  )}
                                                </div>
                                              )}
                                            </>
                                          )}
                                        </td>
                                        <td className="align-middle !px-3 py-3">
                                          {x.Value !== '' &&
                                            renderNote({
                                              Name: item,
                                              Item: x
                                            })}
                                        </td>
                                        <td className="align-middle text-center !px-3 py-3">
                                         
                                          <button
                                            type="button"
                                            className="btn btn-danger btn-xs w-[30px] h-[30px]"
                                            onClick={() =>
                                              arrayHelpers.remove(i)
                                            }
                                            disabled={!x.Method}
                                          >
                                            <i className="fa fa-trash"></i>
                                          </button>
                                        </td>
                                      </tr>
                                    ))}
                                  {values[item] && values[item].length > 0 && (
                                    <tr>
                                      <td
                                        className="align-middle !px-3 py-3 text-right"
                                        colSpan={7}
                                      >
                                        <button
                                          disabled={
                                            values[item][0].Method ===
                                            'SO_PHUT_CHENH_LECH'
                                          }
                                          type="button"
                                          className="btn btn-success btn-xs h-[38px] !px-[12px]"
                                          onClick={() => {
                                            arrayHelpers.push({
                                              FromMinute:
                                                values[item][0].Method ===
                                                'KHOANG_THOI_GIAN'
                                                  ? values[item][
                                                      values[item].length - 1
                                                    ].ToMinute
                                                  : '',
                                              ToMinute:
                                                values[item][0].Method ===
                                                'KHOANG_THOI_GIAN'
                                                  ? values[item][
                                                      values[item].length - 1
                                                    ].ToMinute +
                                                    (values[item][
                                                      values[item].length - 1
                                                    ].ToMinute -
                                                      values[item][
                                                        values[item].length - 1
                                                      ].FromMinute)
                                                  : '',
                                              Value: '',
                                              Type:
                                                values[item][0].Method ===
                                                'KHOANG_THOI_GIAN'
                                                  ? values[item][
                                                      values[item].length - 1
                                                    ].Type
                                                  : '',
                                              Method:
                                                values[item][
                                                  values[item].length - 1
                                                ].Method
                                            })
                                          }}
                                        >
                                          Thêm cấu hình
                                        </button>
                                      </td>
                                    </tr>
                                  )}

                                  {(!values[item] ||
                                    values[item].length === 0) && (
                                    <tr>
                                      <td
                                        className="text-center !px-3 py-5"
                                        colSpan={6}
                                      >
                                        <div className="min-h-[200px] flex items-center justify-center flex-col">
                                          <div className="mb-3.5">
                                            Chưa có cấu hình
                                          </div>
                                          <button
                                            type="button"
                                            className="btn btn-success btn-xs h-[30px]"
                                            onClick={() =>
                                              arrayHelpers.push({
                                                FromMinute: '',
                                                ToMinute: '',
                                                Value: '',
                                                Type: '',
                                                Method: ''
                                              })
                                            }
                                          >
                                            <i className="fa fa-plus mr-1.5"></i>{' '}
                                            Tạo cấu hình
                                          </button>
                                        </div>
                                      </td>
                                    </tr>
                                  )}
                                </tbody>
                              )}
                            />
                          </Table> */}
                          </div>
                        </div>
                      ))}
                  </div>
                  {!isHidden && (
                    <div className="flex justify-end p-4 border-top">
                      <button
                        type="submit"
                        className="h-12 btn fw-500 btn-primary !px-4"
                        disabled={savePayOffMutation.isLoading}
                      >
                        {savePayOffMutation.isLoading && (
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
                    </div>
                  )}
                </div>
              </div>
              <div
                className={clsx(
                  'overlay-layer bg-dark-o-10 absolute top-0 left-0 w-full h-full flex items-center justify-center',
                  isLoading ? 'visible' : 'invisible'
                )}
              >
                <div className="spinner spinner-primary"></div>
              </div>
            </div>
          </Form>
        )
      }}
    </Formik>
  )
}

export default PayOffPage
