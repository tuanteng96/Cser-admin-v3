import React, { Fragment, useEffect, useState } from "react";
import { useSelector } from "react-redux";
import Advanced from "./pages/Advanced";
import Divided from "./pages/Divided";
import BonusSaleCrud from "./_redux/BonusSaleCrud";
import BounsSalesIn from "./pages/BounsSalesIn";
import Equally from "./pages/Equally";
import AutoBouns from "./pages/AutoBouns";
import { Dropdown } from "react-bootstrap";
import EquallyMuti from "./pages/EquallyMuti";
import { useRoles } from "../../helpers/useRoles";
import CreateBonus from "./pages/CreateBonus";

const isVisible = (Type) => {
  return Type.some((item) => item.Visible);
};

const BonusSales = () => {
  const { OrderID, ToPost, hideButton } = useSelector(({ Auth }) => ({
    OrderID: Auth.OrderID,
    CrStockID: Auth.CrStockID,
    UserID: Auth?.User?.ID,
    hideButton:
      (Auth?.Order?.Status === "finish" &&
        Auth?.Order?.AdminAction === "TANG_DH_KET_THUC_NO") ||
      (Auth?.Order?.Status === "finish" &&
        Auth?.Order?.AdminAction === "KHOA_NO_KET_THUC_NO"),
    ToPost: Auth?.ToPost,
  }));
  const [OrderInfo, setOrderInfo] = useState({});

  const { adminTools_byStock } = useRoles(["adminTools_byStock"]);

  const [Type, setType] = useState([
    // {
    //   ID: -1,
    //   Name: "CreateBonus",
    //   Title: "Tạo mới thưởng hoa hồng, doanh số",
    //   Visible: false,
    //   IsActive: false,
    //   Hide: false,
    //   className: "btn btn-primary",
    // },
    {
      ID: 1,
      Name: "Equally",
      Title: window.top?.GlobalConfig?.Admin?.Hoahongdsnew
        ? "Chọn nhanh nhân viên"
        : "Áp dụng 1 hoặc nhiều NV",
      Visible: false,
      IsActive: false,
      Hide: window.top?.GlobalConfig?.Admin?.Hoahongdsnew,
      className: "btn btn-primary",
    },
    {
      ID: 2,
      Name: "Divided",
      Title: window.top?.GlobalConfig?.Admin?.Hoahongdsnew
        ? "Thêm mới"
        : "Áp dụng nhiều NV mỗi người 1 SP",
      Visible: false,
      IsActive: false,
      Hide: false,
      className: "btn btn-primary",
    },
    {
      ID: 3,
      Name: "Advanced",
      Title: "Nâng cao",
      Visible: false,
      IsActive: false,
      Hide: window.top?.GlobalConfig?.Admin?.thuong_ds_nang_cao
        ? !adminTools_byStock?.hasRight
        : window.top?.GlobalConfig?.Admin?.thuong_ds_nang_cao,
      className: "btn btn-primary",
    },
    {
      ID: 4,
      Name: "AutoBouns",
      Title: "Thưởng tự động",
      Visible: false,
      IsActive: false,
      Hide: true,
      className: "btn btn-danger",
    },
  ]);

  const [isLoading, setIsLoading] = useState(false);
  const [loading, setLoading] = useState({
    divided: false,
    advanced: false,
    equally: false,
    autoBouns: false,
    salesin: false,
  });

  useEffect(() => {
    getInfoOrder();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const { hoa_hong, doanh_so, oiItems } = OrderInfo;
    if (hoa_hong && doanh_so && oiItems) {
      const isItem = oiItems.some(
        (item) => item.gia_tri_doanh_so > 0 || item.gia_tri_thanh_toan,
      );

      if (isItem && (hoa_hong.length > 0 || doanh_so.length > 0)) {
        const index = Type.findIndex((item) => item.Name === "AutoBouns");
        let TypeObj = Object.assign([], Type);
        TypeObj[index].Hide = false;
        setType(TypeObj);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [OrderInfo]);

  const getInfoOrder = (callback) => {
    setIsLoading(true);
    let dataPost = {
      OrderID,
    };
    if (ToPost) {
      dataPost = {
        ...dataPost,
        ...(ToPost || {}),
      };
    }
    BonusSaleCrud.getOrderItem(dataPost)
      .then(({ data }) => {
        const StaffStock = data?.nhan_vien || [];
        const newStaff =
          StaffStock.length > 0
            ? StaffStock.map((item) => ({
                ...item,
                label: item.co_so,
                options: item.ds
                  ? item.ds.map((user) => ({
                      ...user,
                      label: user.Fn,
                      value: user.ID,
                    }))
                  : [],
              }))
            : [];
        const newData = {
          ...data,
          nhan_vien: newStaff,
          oiItems: data.oiItems.map((item) => {
            let obj = {
              ...item,
              label: item.ProdTitle,
              value: item.ID,
            };
            if (item.gia_tri_thanh_toan === "NaN") {
              obj.initialRose = item.prodBonus;
            }
            return obj;
          }),
        };

        setOrderInfo(newData);

        if (
          (newData?.doanh_so?.length === 0 ||
            newData?.hoa_hong?.length === 0) &&
          window.top?.GlobalConfig?.Admin?.Hoahongdsnew
        ) {
          handleType(Type[1]);
        }
        setIsLoading(false);
        callback && callback();
      })
      .catch((error) => {
        setIsLoading(false);
        console.log(error);
      });
  };

  const handleType = (item) => {
    setType((prevState) =>
      prevState.map((o) => ({
        ...o,
        Visible: o.ID === item.ID ? o.Visible : !o.Visible,
        IsActive: o.ID === item.ID ? !o.IsActive : o.Visible,
      })),
    );
  };

  var THUONG_TU_DONG = () => {
    handleType({
      ID: 4,
      Name: "AutoBouns",
      Title: "Thưởng tự động",
      Visible: false,
      IsActive: false,
      Hide: true,
      className: "btn btn-danger",
    });
  };
  window.THUONG_TU_DONG = THUONG_TU_DONG;

  const onToBack = () => {
    setType((prevState) =>
      prevState.map((o) => ({
        ...o,
        Visible: false,
        IsActive: false,
        Hide:
          o.Name === "Equally" && window.top?.GlobalConfig?.Admin?.Hoahongdsnew
            ? true
            : o.Hide,
      })),
    );
  };

  const getNameActive = () => {
    const index = Type.findIndex((item) => !item.Visible);
    return Type[index];
  };

  const onSubmitEqually = ({ equally }) => {
    setLoading((prevState) => ({
      ...prevState,
      equally: true,
    }));
    const Hoa_Hong = [].concat.apply(
      [],
      equally && equally.length > 0 ? equally.map((item) => item.Hoa_Hong) : [],
    );
    let Doanh_So = [];
    if (window.top?.GlobalConfig?.Admin?.thuong_ds_theo_loai) {
      Doanh_So = [].concat
        .apply(
          [],
          equally && equally.length > 0
            ? equally.map((item) => item.Doanh_So)
            : [],
        )
        .map((x) => ({ ...x, Type: x.Type ? x.Type.value : "" }));
    } else {
      Doanh_So = [].concat.apply(
        [],
        equally && equally.length > 0
          ? equally.map((item) => item.Doanh_So)
          : [],
      );
    }
    const dataSubmit = {
      OrderID: OrderID,
      save: {
        them_hoa_hong: Hoa_Hong.map((item) => ({
          Value: item.Value || 0,
          ReceiverUserID: item.Staff?.ID,
          SubSourceID: item.Product?.ID,
        })).filter((o) => o.Value !== null),
        them_doanh_so: Doanh_So.map((item) => ({
          Value: item.Value || 0,
          ReceiverUserID: item.Staff?.ID,
          OrderItemID: item.Product?.ID,
          KpiType: item.Type,
        })).filter((o) => o.Value !== null),
      },
    };
    BonusSaleCrud.postOrderItem(dataSubmit)
      .then((response) => {
        window?.top?.OrderBonusCallback &&
          window?.top?.OrderBonusCallback(response?.data);
        window.top.bodyEvent &&
          window.top.bodyEvent("ui_changed", {
            name: "AD_1_hoac_nhieu_NV",
            mid: 0,
            orderId: OrderID,
          });
        getInfoOrder(() => {
          setLoading((prevState) => ({
            ...prevState,
            equally: false,
          }));
          onToBack();
        });
      })
      .catch((error) => console.log(error));
  };

  const onSubmitDivided = ({ divided }) => {
    setLoading((prevState) => ({
      ...prevState,
      divided: true,
    }));
    const Hoa_Hong = [].concat.apply(
      [],
      divided && divided.length > 0 ? divided.map((item) => item.Hoa_Hong) : [],
    );
    const Doanh_So = [].concat.apply(
      [],
      divided && divided.length > 0 ? divided.map((item) => item.Doanh_So) : [],
    );
    const dataSubmit = {
      OrderID: OrderID,
      save: {
        them_hoa_hong: Hoa_Hong.map((item) => ({
          Value: item.Value || 0,
          ReceiverUserID: item.Staff?.ID,
          SubSourceID: item.Product?.ID,
        })).filter((o) => o.Value !== null),
        them_doanh_so: Doanh_So.map((item) => ({
          Value: item.Value || 0,
          ReceiverUserID: item.Staff?.ID,
          OrderItemID: item.Product?.ID,
        })).filter((o) => o.Value !== null),
      },
    };
    BonusSaleCrud.postOrderItem(dataSubmit)
      .then((response) => {
        window?.top?.OrderBonusCallback &&
          window?.top?.OrderBonusCallback(response?.data);

        window.top.bodyEvent &&
          window.top.bodyEvent("ui_changed", {
            name: "AD_nhieu_NV_moi_ng_1_SP",
            mid: 0,
            orderId: OrderID,
          });
        getInfoOrder(() => {
          setLoading((prevState) => ({
            ...prevState,
            divided: false,
          }));
          onToBack();
        });
      })
      .catch((error) => console.log(error));
  };

  const onSubmitAutoBouns = ({ AutoBouns }) => {
    setLoading((prevState) => ({
      ...prevState,
      autoBouns: true,
    }));
    const Hoa_Hong = [].concat.apply(
      [],
      AutoBouns && AutoBouns.length > 0
        ? AutoBouns.map((item) => item.Hoa_Hong)
        : [],
    );
    const Doanh_So = [].concat.apply(
      [],
      AutoBouns && AutoBouns.length > 0
        ? AutoBouns.map((item) => item.Doanh_So)
        : [],
    );
    const dataSubmit = {
      OrderID: OrderID,
      save: {
        them_hoa_hong: Hoa_Hong.map((item) => ({
          Value: item.Value || 0,
          ReceiverUserID: item.User?.ID,
          SubSourceID: item.SubSourceID,
        })).filter((o) => o.Value !== null),
        them_doanh_so: Doanh_So.map((item) => ({
          Value: item.Value || 0,
          ReceiverUserID: item.User?.ID,
          OrderItemID: item.OrderItemID,
          KpiType: item.Type ? item.Type.value : "",
        })).filter((o) => o.Value !== null),
      },
    };
    BonusSaleCrud.postOrderItem(dataSubmit)
      .then((response) => {
        window?.top?.OrderBonusCallback &&
          window?.top?.OrderBonusCallback(response?.data);

        window.top.bodyEvent &&
          window.top.bodyEvent("ui_changed", {
            name: "AD_thuong_tu_dong",
            mid: 0,
            orderId: OrderID,
          });
        getInfoOrder(() => {
          setLoading((prevState) => ({
            ...prevState,
            autoBouns: false,
          }));
          onToBack();
        });
      })
      .catch((error) => console.log(error));
  };

  const onSubmitAdvanced = async ({ advanced }) => {
    setLoading((prevState) => ({
      ...prevState,
      advanced: true,
    }));
    const newData = advanced.filter(
      (item) =>
        typeof item === "object" &&
        item.Product?.ID &&
        item.Value &&
        item.Staff?.ID,
    );
    const Hoa_hong = newData
      .filter((item) => item.Type.value === "hoa_hong")
      .map((item) => ({
        Value: item.Value || 0,
        ReceiverUserID: item.Staff?.ID,
        SubSourceID: item.Product?.ID,
      }))
      .filter((o) => o.Value !== null);
    const Doanh_so = newData
      .filter((item) => item.Type.value === "doanh_so")
      .map((item) => ({
        Value: item.Value || 0,
        ReceiverUserID: item.Staff?.ID,
        OrderItemID: item.Product?.ID,
        KpiType: item?.KpiType?.value || "",
      }))
      .filter((o) => o.Value !== null);
    const dataSubmit = {
      OrderID: OrderID,
      save: {
        them_hoa_hong: Hoa_hong,
        them_doanh_so: Doanh_so,
      },
    };

    BonusSaleCrud.postOrderItem(dataSubmit)
      .then((response) => {
        window?.top?.OrderBonusCallback &&
          window?.top?.OrderBonusCallback(response?.data);

        getInfoOrder(() => {
          window.top.bodyEvent &&
            window.top.bodyEvent("ui_changed", {
              name: "AD_nag_cao",
              mid: 0,
              orderId: OrderID,
            });
          setLoading((prevState) => ({
            ...prevState,
            advanced: false,
          }));
          onToBack();
        });
      })
      .catch((error) => console.log(error));
  };

  const onSubmitUpdate = async ({ BounsSalesIn }) => {
    setLoading((prevState) => ({
      ...prevState,
      salesin: true,
    }));
    const Hoa_Hong = [].concat.apply(
      [],
      BounsSalesIn && BounsSalesIn.length > 0
        ? BounsSalesIn.map((item) => item.Hoa_Hong)
        : [],
    );
    const Doanh_So = [].concat.apply(
      [],
      BounsSalesIn && BounsSalesIn.length > 0
        ? BounsSalesIn.map((item) => item.Doanh_So)
        : [],
    );
    const dataSubmit = {
      OrderID: OrderID,
      save: {
        hoa_hong: Hoa_Hong.map((item) => ({
          ID: item.ID || 0,
          Value: item.Value,
          ReceiverUserID: item.User?.ID,
          SubSourceID: item.SubSourceID,
        })).filter((o) => o.Value !== null),
        doanh_so: Doanh_So.map((item) => ({
          ID: item.ID || 0,
          Value: item.Value,
          ReceiverUserID: item.User?.ID,
          OrderItemID: item.OrderItemID,
          KpiType: item.Type ? item.Type.value : "",
        })).filter((o) => o.Value !== null),
      },
    };
    BonusSaleCrud.postOrderItem(dataSubmit)
      .then((response) => {
        window?.top?.OrderBonusCallback &&
          window?.top?.OrderBonusCallback(response?.data);

        getInfoOrder(() => {
          setLoading((prevState) => ({
            ...prevState,
            salesin: false,
          }));
          window.top.bodyEvent &&
            window.top.bodyEvent("ui_changed", {
              name: "AD_chinh_sua",
              mid: 0,
              orderId: OrderID,
            });
        });
      })
      .catch((error) => console.log(error));
  };

  let checkVisible =
    Type.filter((item) => !item.Visible && !item.Hide).length === 1;

  return (
    <div className="flex flex-col w-full h-full">
      {!hideButton && (
        <div className="d-flex p-3.5 gap-2">
          {isVisible(Type) && (
            <button
              className="mb-2 btn btn-secondary mb-sm-0"
              onClick={onToBack}
            >
              <i className="icon-xs ki ki-bold-arrow-back"></i>
              <span className="d-none d-md-inline-block">Quay lại</span>
            </button>
          )}
          {window.top?.GlobalConfig?.Admin?.Hoahongdsnew &&
            isVisible(Type) &&
            getNameActive().Name === "Divided" && (
              <button
                type="button"
                className="btn btn-success h-[44px] md:h-auto"
                onClick={() => {
                  setType((prevState) =>
                    prevState.map((o) => ({
                      ...o,
                      Visible: o.Name === "Equally" ? false : true,
                      IsActive: o.Name === "Equally" ? !o.IsActive : o.Visible,
                      Hide: o.Name === "Equally" ? false : o.Hide,
                    })),
                  );
                }}
              >
                Chọn nhanh nhân viên
              </button>
            )}

          {!checkVisible &&
            Type.filter((item) => !item.Visible && !item.Hide).map(
              (item, index) => (
                <button
                  className={`${item.className} d-none d-md-inline-block w-100 w-md-auto mb-2 mb-md-0`}
                  key={index}
                  onClick={() => handleType(item)}
                  disabled={item.IsActive}
                >
                  {item.Title}
                </button>
              ),
            )}
          <Dropdown
            className={`d-md-none flex-1 ${
              isVisible(Type) ? "hidden-arrow" : ""
            }`}
          >
            <Dropdown.Toggle
              className="w-100 text-truncate"
              variant="primary"
              id="dropdown-basic"
            >
              {isVisible(Type) ? getNameActive().Title : "Thêm mới"}
            </Dropdown.Toggle>
            {!isVisible(Type) && (
              <Dropdown.Menu>
                {Type.filter((item) => !item.Visible && !item.Hide).map(
                  (item, index) => (
                    <Dropdown.Item key={index} onClick={() => handleType(item)}>
                      {item.Title}
                    </Dropdown.Item>
                  ),
                )}
              </Dropdown.Menu>
            )}
          </Dropdown>
        </div>
      )}
      {!isVisible(Type) && (
        <div className="px-3.5 pb-3.5">
          <BounsSalesIn
            isLoading={isLoading}
            OrderInfo={OrderInfo}
            onSubmit={onSubmitUpdate}
            onRefresh={getInfoOrder}
            loading={loading.salesin}
            setLoading={() =>
              setLoading((prevState) => ({
                ...prevState,
                salesin: true,
              }))
            }
          />
        </div>
      )}

      {isVisible(Type) && (
        <Fragment>
          {getNameActive().Name === "Equally" && (
            <div className="px-3.5 pb-3.5">
              {window.top?.GlobalConfig?.Admin?.hoa_hong_dac_biet ? (
                <EquallyMuti
                  OrderInfo={OrderInfo}
                  loading={loading}
                  onSubmit={onSubmitEqually}
                />
              ) : (
                <Equally
                  OrderInfo={OrderInfo}
                  loading={loading}
                  onSubmit={onSubmitEqually}
                />
              )}
            </div>
          )}
          {getNameActive().Name === "Divided" && (
            <div className="px-3.5 pb-3.5">
              <Divided
                OrderInfo={OrderInfo}
                loading={loading}
                onSubmit={onSubmitDivided}
                onClick={() => {
                  setType((prevState) =>
                    prevState.map((o) => ({
                      ...o,
                      Visible: o.Name === "Equally" ? false : true,
                      IsActive: o.Name === "Equally" ? !o.IsActive : o.Visible,
                      Hide: o.Name === "Equally" ? false : o.Hide,
                    })),
                  );
                }}
              />
            </div>
          )}
          {getNameActive().Name === "Advanced" && (
            <div className="px-3.5 pb-3.5">
              <Advanced
                OrderInfo={OrderInfo}
                loading={loading}
                onSubmit={onSubmitAdvanced}
              />
            </div>
          )}
          {getNameActive().Name === "AutoBouns" && (
            <div className="px-3.5 pb-3.5">
              <AutoBouns
                OrderInfo={OrderInfo}
                loading={loading}
                onSubmit={onSubmitAutoBouns}
              />
            </div>
          )}
          {getNameActive().Name === "CreateBonus" && (
            <CreateBonus OrderInfo={OrderInfo} loading={loading} />
          )}
        </Fragment>
      )}
    </div>
  );
};

export default BonusSales;
