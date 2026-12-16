import React, { useEffect, useState } from 'react'
import { useDispatch } from 'react-redux'
import { DevHelpers } from 'src/helpers/DevHelpers'
import useWindowSize from 'src/hooks/useWindowSize'
import { LayoutSplashScreen } from 'src/layout/_core/SplashScreen'
import { setProfile } from './AuthSlice'
import moreApi from 'src/api/more.api'

async function checkInfo(fn) {
  if (window.top.Info && window.top.token && window.top.GlobalConfig) {
    let { data } = await moreApi.getNameConfig('App.webnoti')
    let FirebaseApp = null
    if (
      data?.data &&
      data?.data.filter(x => x.Name === 'App.webnoti').length > 0
    ) {
      let firebaseStr = data?.data.filter(x => x.Name === 'App.webnoti')[0][
        'ValueText'
      ]

      FirebaseApp = firebaseStr
    }

    fn({ FirebaseApp })
  } else {
    setTimeout(() => {
      checkInfo(fn)
    }, 50)
  }
}

function AuthInit(props) {
  const [showSplashScreen, setShowSplashScreen] = useState(true)
  const dispatch = useDispatch()
  // We should request user by authToken before rendering the application
  const size = useWindowSize()

  useEffect(() => {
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
    document.documentElement.style.setProperty(
      '--width-scrollbar',
      scrollbarWidth + 'px'
    )
  }, [size])

  useEffect(() => {
    async function requestUser() {
      if (DevHelpers.isDevelopment()) {
        window.Info = {
          User: {
            FullName: 'Admin System',
            UserName: 'admin',
            ID: 1
          },
          Stocks: [
            {
              ID: 778,
              Title: 'Quản lý cơ sở',
              ParentID: 0
            },
            {
              ID: 12676,
              Title: 'Cser Hà Nội'
            },
            {
              ID: 11374,
              Title: 'Cser Hồ Chí Minh'
            },
            {
              ID: 12370,
              Title: '11622.Cser Đà Nẵng'
            },
            {
              ID: 11625,
              Title: 'Cơ sở A'
            },
            {
              ID: 11626,
              Title: 'Cơ sở B'
            }
          ],
          StockRights: [
            {
              ID: 12676,
              Title: 'Cser Hà Nội'
            },
            {
              ID: 11374,
              Title: 'Cser Hồ Chí Minh'
            },
            {
              ID: 12370,
              Title: '11622.Cser Đà Nẵng'
            },
            {
              ID: 11625,
              Title: 'Cơ sở A'
            },
            {
              ID: 11626,
              Title: 'Cơ sở B'
            }
          ],
          CrStockID: 12370, //8975
          rightsSum: {
            cong_ca: {
              hasRight: true,
              stocks: [
                { ID: 12676, Title: 'Cser Hà Nội' },
                { ID: 11374, Title: 'Cser Hồ Chí Minh' },
                { ID: 12370, Title: 'Cser Đà nẵng' }
              ],
              IsAllStock: true
            }
          },
          rightTree: {
            groups: [
              {
                group: 'Cài đặt',
                rights: [
                  {
                    IsAllStock: true,
                    hasRight: true,
                    name: 'user',
                    text: 'Quản lý nhân viên',
                    subs: [
                      {
                        IsAllStock: false,
                        hasRight: true,
                        name: 'usrmng',
                        stocks: '',
                        text: 'Quản lý nhân viên',
                        stocksList: [
                          {
                            ID: 12370,
                            Title: 'Cser Hà Nội'
                          }
                        ]
                      }
                    ]
                  }
                ]
              },
              {
                group: 'Phần mềm',
                rights: [
                  {
                    IsAllStock: true,
                    hasRight: true,
                    name: 'ketoan_hcns',
                    subs: [
                      {
                        IsAllStock: true,
                        hasRight: true,
                        name: 'cong_ca',
                        stocks: '',
                        text: 'Công ca',
                        stocksList: [
                          {
                            ID: 12370,
                            Title: 'Cser Hà Nội'
                          },
                          {
                            ID: 11374,
                            Title: 'Cser Hồ Chí Minh'
                          },
                          {
                            ID: 12370,
                            Title: 'Cser Đà nẵng'
                          }
                        ]
                      }
                    ]
                  }
                ]
              }
            ]
          }
        }
        window.token =
          'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJBdXRoMlR5cGUiOiJVc2VyRW50IiwiSUQiOiIxMDY3MSIsIlRva2VuSWQiOiIxMTI2MDEwNDg0NzAwMDE5IiwibmJmIjoxNzg5MzgwNzU0LCJleHAiOjE4NzU3ODA3NTQsImlhdCI6MTc4OTM4MDc1NH0.SRN8hrJ-d4PdHgdlJrgVOZVoBXcLbpD2UQE0siW0Vfg'
        window.GlobalConfig = {
          Admin: {
            Nola_chinhsachluongchitiet: true,
            checkout_time_checkin: '05:00;05:00',
            roster: true,
            Chamcong_Coso_tong: true,
            phu_cap_ngay_cong2: 0.4,
            phu_cap_ngay_cong: 0.9
          },
          APP: {
            isTimekeepingHour: true,
            Working: {
              TimeClose: '21:00:00',
              TimeOpen: '10:00:00'
            }
          },
          Timekeeping: {
            Version: 2
          }
        }
      }
      checkInfo(({ FirebaseApp }) => {
        dispatch(
          setProfile({
            Info: window.top.Info,
            Token: window.top.token,
            GlobalConfig: window.top.GlobalConfig,
            FirebaseApp: FirebaseApp
          })
        )
        setShowSplashScreen(false)
      })
    }

    if (!window.top.Info || !window.top.token || !window.top.GlobalConfig) {
      requestUser()
    } else {
      ;(async () => {
        let { data } = await moreApi.getNameConfig('App.webnoti')
        let FirebaseApp = null
        if (
          data?.data &&
          data?.data.filter(x => x.Name === 'App.webnoti').length > 0
        ) {
          let firebaseStr = data?.data.filter(x => x.Name === 'App.webnoti')[0][
            'ValueText'
          ]

          FirebaseApp = firebaseStr
        }
        dispatch(
          setProfile({
            Info: window.top.Info,
            Token: window.top.token,
            GlobalConfig: window.top.GlobalConfig,
            FirebaseApp
          })
        )
        setShowSplashScreen(false)
      })()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return showSplashScreen ? <LayoutSplashScreen /> : <>{props.children}</>
}

export default AuthInit
