import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { LayoutSplashScreen } from "../../../../layout/_core/SplashScreen";
import { isDevCode } from "../../../../helpers/DevHelpers";
import { setConfig } from "./jsonSlice";
import { setInfo } from "./authSlice";

function checkInfo(fn) {
  if (window.top.Info && window.top.GlobalConfig) {
    fn();
  } else {
    setTimeout(() => {
      checkInfo(fn);
    }, 50);
  }
}

function AuthInit({ isConfig, children }) {
  const [showSplashScreen, setShowSplashScreen] = useState(true);
  const dispatch = useDispatch();

  const { Token } = useSelector(({ Auth }) => ({
    Token: Auth?.token,
  }));

  useEffect(() => {
    async function requestUser() {
      if (isDevCode()) {
        window.Info = {
          AllGroups: [
            {
              IsCurrent: true,
              StockID: 12775,
              Name: "Cơ sở Hà Nội",
              Users: [
                {
                  Groups: [
                    { Title: "12775.order", ID: 6561 },
                    { Title: "12775.service", ID: 6562 },
                  ],
                  ID: 11695,
                  UserName: null,
                  FullName: "Nguyễn Hương Lan",
                  Avatar: "",
                  Level: "Chính thức",
                  StockID: null,
                  SoCaYeuCau: 0,
                  IsOPTLogin: null,
                },
                {
                  Groups: [{ Title: "12775.order", ID: 6561 }],
                  ID: 11702,
                  UserName: null,
                  FullName: "Nguyễn my ánh",
                  Avatar: "",
                  Level: "",
                  StockID: null,
                  SoCaYeuCau: 0,
                  IsOPTLogin: null,
                },
                {
                  Groups: [{ Title: "12775.service", ID: 6562 }],
                  ID: 11696,
                  UserName: null,
                  FullName: "Nguyễn Hà Phương",
                  Avatar: "",
                  Level: "Chuyên gia",
                  StockID: null,
                  SoCaYeuCau: 0,
                  IsOPTLogin: null,
                },
                {
                  Groups: [{ Title: "12775.service", ID: 6562 }],
                  ID: 11701,
                  UserName: null,
                  FullName: "Phạm Tuệ Minh",
                  Avatar: "",
                  Level: "",
                  StockID: null,
                  SoCaYeuCau: 0,
                  IsOPTLogin: null,
                },
                {
                  Groups: [{ Title: "12775.service", ID: 6562 }],
                  ID: 11703,
                  UserName: null,
                  FullName: "Lê Hoàng Anh",
                  Avatar: "",
                  Level: "",
                  StockID: null,
                  SoCaYeuCau: 0,
                  IsOPTLogin: null,
                },
                {
                  Groups: [{ Title: "12775.sales", ID: 6566 }],
                  ID: 11697,
                  UserName: null,
                  FullName: "Trần Phương Linh",
                  Avatar: "",
                  Level: "",
                  StockID: null,
                  SoCaYeuCau: 0,
                  IsOPTLogin: null,
                },
                {
                  Groups: [{ Title: "12775. Huấn luyện viên", ID: 6579 }],
                  ID: 11699,
                  UserName: null,
                  FullName: "HLV Ngọc",
                  Avatar: "",
                  Level: "",
                  StockID: null,
                  SoCaYeuCau: 0,
                  IsOPTLogin: null,
                },
              ],
            },
          ],
          Groups: [
            {
              Title: "Quản lý đặt lịch",
            },
            {
              Title: "Quản lý đánh giá",
            },
          ],
          User: {
            FullName: "Admin System",
            UserName: "admin",
            ID: 1,
          },
          Stocks: [
            {
              ID: 778,
              Title: "Quản lý cơ sở",
              ParentID: 0,
            },
            {
              ID: 12775,
              Title: "Cser Hà Nội",
              KeySEO:
                "{T2;08:00;02:00;30}{T3;08:00;02:00;30}{T4;08:00;02:00;30}{T5;08:00;02:00;30}{T6;08:00;02:00;30}{T7;08:00;02:00;30}{CN;08:00;02:00;30}",
            },
            {
              ID: 12778,
              Title: "Cser Hồ Chí Minh",
            },
            {
              ID: 11623,
              Title: "11622.Cser Đà Nẵng",
            },
            {
              ID: 11625,
              Title: "Cơ sở A",
            },
            {
              ID: 11626,
              Title: "Cơ sở B",
            },
          ],
          StockRights: [
            {
              ID: 12775,
              Title: "Cser Hà Nội",
            },
            {
              ID: 12778,
              Title: "Cser Hồ Chí Minh",
            },
            {
              ID: 11623,
              Title: "11622.Cser Đà Nẵng",
            },
            {
              ID: 11625,
              Title: "Cơ sở A",
            },
            {
              ID: 11626,
              Title: "Cơ sở B",
            },
          ],
          CrStockID: 12775, //8975
          rightsSum: {
            pos: {
              hasRight: true,
              stocks: [
                [
                  {
                    ID: 12775,
                    Title: "Cser Hà Nội",
                    KeySEO: "[18:20;20:20]{T6;10:20;18:30}{CN;10:20;18:30}",
                    ParentID: 778,
                  },
                  {
                    ID: 11542,
                    Title: "Cser Hồ Chí Minh",
                    KeySEO: "",
                    ParentID: 778,
                  },
                ],
              ],
              IsAllStock: true,
            },
            tele: {
              hasRight: true,
              stocks: [
                {
                  ID: 12775,
                  Title: "Cser Hà Nội",
                  KeySEO: "[18:20;20:20]{T6;10:20;18:30}{CN;10:20;18:30}",
                  ParentID: 778,
                },
                {
                  ID: 11542,
                  Title: "Cser Hồ Chí Minh",
                  KeySEO: "",
                  ParentID: 778,
                },
              ],
              IsAllStock: false,
            },
            teleAdv: {
              hasRight: true,
              stocks: [
                {
                  ID: 12775,
                  Title: "Cser Hà Nội",
                  KeySEO: "[18:20;20:20]{T6;10:20;18:30}{CN;10:20;18:30}",
                  ParentID: 778,
                },
                {
                  ID: 11542,
                  Title: "Cser Hồ Chí Minh",
                  KeySEO: "",
                  ParentID: 778,
                },
              ],
              IsAllStock: false,
            },
          },
          token:
            "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJBdXRoMlR5cGUiOiJVc2VyRW50IiwiSUQiOiIxIiwiVG9rZW5JZCI6IjEyMjk0MTAyMTE3MDA5OTYiLCJuYmYiOjE3OTY1NzM2NjQsImV4cCI6MTg4Mjk3MzY2NCwiaWF0IjoxNzk2NTczNjY0fQ.NJt-2IFucXMQssMq1NFiCxeqaHOT3bcuvKU4NHU7Ibs",
          rightTree: {
            groups: [
              {
                group: "Chức năng khác",
                rights: [
                  {
                    IsAllStock: true,
                    hasRight: true,
                    name: "adminTools",
                    subs: [
                      {
                        IsAllStock: true,
                        hasRight: true,
                        name: "adminTools_byStock",
                        name_and_group: "adminTools_byStock_adminTools",
                        stocks: "",
                        text: "Công cụ hệ thống - Điểm",
                        stocksList: [
                          {
                            ID: 12775,
                            Title: "Cser Beauty Hà Nội",
                          },
                        ],
                      },
                    ],
                  },
                ],
              },
              {
                group: "Phần mềm",
                rights: [
                  {
                    IsAllStock: true,
                    hasRight: true,
                    name: "pos_mng",
                    subs: [
                      {
                        IsAllStock: true,
                        hasRight: true,
                        name: "pos_mng",
                        name_and_group: "pos_mng_pos_mng",
                        stocks: "",
                        text: "Pos quản lý",
                        stocksList: [
                          {
                            ID: 12775,
                            Title: "Cser Hà Nội",
                          },
                          {
                            ID: 12778,
                            Title: "Cser Hồ Chí Minh",
                          },
                          {
                            ID: 11623,
                            Title: "11622.Cser Đà Nẵng",
                          },
                          {
                            ID: 11625,
                            Title: "Cơ sở A",
                          },
                          {
                            ID: 11626,
                            Title: "Cơ sở B",
                          },
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        };
        window.GlobalConfig = {
          APP: {
            Working: {
              TimeClose: "23:00:00",
              TimeOpen: "8:00:00",
            },
            SL_khach: true,
          },
          Admin: {
            calendar_book_show_staff: true,
            calendar_staff_filter_bystock: "",
            isCalendarKaraoke: false,
            Nola_chinhsachluongchitiet: true,
            isMultipleMembersBook: true,
            showEndBookCalendar: true,
            BookAddMore: true,
            Feedbackpro: true,
            dat_lich_hien_dv_an: true,
            toi_uu_bang_lich: false,
            dat_lich_tag: false,
            MasExportExcel: true,
            TextToSpeech: "zalo",
            PosActiveCalendar: "", //PickerCalendarRooms
            lop_hoc_diem: 10,
            kpiFinish: "Khách đến làm dịch vụ",
            kpiCancel: "Khách hủy",
            kpiCancelFinish: "Khách không đến",
            kpiSuccess: "Đặt lịch thành công",
            isRooms: true,
            isRooms_nang_cao: true,
            isAdminBooks: false,
            SettingBookOnline: true,
            SettingBookOnlineMinutes: 0,
            lop_hoc_pt: true,
            _checkout_time: "05:00;06:00",
            PosStatus: ["KHACH_DEN"],
            PosCalendarSlotHeight: "",
          },
          debug: true,
        };
      }
      checkInfo(() => {
        dispatch(setConfig(window.top.GlobalConfig));
        dispatch(setInfo(window.top.Info));
        setShowSplashScreen(false);
      });
    }

    if (Token) {
      setShowSplashScreen(false);
    } else {
      requestUser();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [Token]);

  return showSplashScreen ? <LayoutSplashScreen /> : <>{children}</>;
}

export default AuthInit;
