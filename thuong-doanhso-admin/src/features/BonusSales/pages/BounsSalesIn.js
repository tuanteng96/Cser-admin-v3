import React, { useEffect, useState } from "react";
import PropTypes from "prop-types";
import { OverlayTrigger, Popover, Table, Tooltip } from "react-bootstrap";
import { formatVND } from "../../../helpers/FormatHelpers";
import { Formik, FieldArray, Form } from "formik";
import NumberFormat from "react-number-format";
import moment from "moment";
import AutoSubmit from "../components/AutoSubmit";
import SelectType from "../components/SelectType";
import { useRoles } from "../../../helpers/useRoles";
import DatePicker from "react-datepicker";
import vi from "date-fns/locale/vi";
import "../../../_assets/plugins/react-datepicker/react-datepicker.css";
import BonusSaleCrud from "../_redux/BonusSaleCrud";
import * as Yup from "yup";
import clsx from "clsx";
import ConditionsHelpers from "../../../helpers/ConditionsHelpers";

import Text from "react-texty";

import "react-texty/styles.css";

moment.locale(); // vi

const UpdateSchema = Yup.object().shape({
  date: Yup.string().required("Vui lòng chọn ngày"),
});

const PickerDate = ({ children, sub, onRefresh }) => {
  const [loading, setLoading] = useState(false);
  const onSubmit = (values) => {
    setLoading(true);
    BonusSaleCrud.changeCashOrder({
      ...values,
      date: moment(values.date).format("YYYY-MM-DD"),
    })
      .then((res) => {
        onRefresh(() => {
          setLoading(false);
          window?.top?.toastr &&
            window?.top?.toastr.success("Cập nhật thành công.", "", {
              timeOut: 1000,
            });
          document.body.click();
        });
      })
      .catch((error) => console.log(error));
  };
  return (
    <OverlayTrigger
      rootClose
      trigger="click"
      placement="top"
      overlay={
        <Popover id="popover-positioned-top" title="Popover top">
          <Popover.Body className="p-0">
            <Formik
              enableReinitialize
              initialValues={{
                id: sub.ID,
                date: new Date(sub.CreateDate),
              }}
              onSubmit={onSubmit}
              validationSchema={UpdateSchema}
            >
              {(formikProps) => {
                const {
                  values,
                  handleBlur,
                  setFieldValue,
                  errors,
                  touched,
                } = formikProps;
                return (
                  <Form>
                    <div className="p-3" style={{ width: "250px" }}>
                      {sub?.stock?.Title && (
                        <div className="mb-2">{sub?.stock?.Title}</div>
                      )}
                      <div className="mb-3">
                        <DatePicker
                          name="date"
                          locale={vi}
                          className={clsx(
                            "w-100 transition bg-white border rounded outline-none disabled:bg-gray-200 disabled:border-gray-200 border-gray-300",
                            errors.date && touched.date && "error",
                          )}
                          //popperContainer={CalendarContainer}
                          timeIntervals={5}
                          placeholderText="Chọn ngày"
                          onChange={(val) => {
                            setFieldValue(`date`, val, false);
                          }}
                          selected={values.date ? values.date : null}
                          onBlur={handleBlur}
                          dateFormat="dd-MM-yyyy"
                        />
                      </div>
                      <button
                        className="btn btn-primary"
                        style={{
                          padding: "0.62rem 0.75rem",
                          fontSize: "13px",
                        }}
                        type="submit"
                        disabled={loading}
                      >
                        {loading ? "Đang cập nhật" : "Cập nhật"}
                      </button>
                    </div>
                  </Form>
                );
              }}
            </Formik>
          </Popover.Body>
        </Popover>
      }
    >
      <div className="cursor-pointer">{children}</div>
    </OverlayTrigger>
  );
};

const PickerDateDS = ({ children, sub, onRefresh }) => {
  const [loading, setLoading] = useState(false);
  const onSubmit = (values) => {
    setLoading(true);
    BonusSaleCrud.changeCashOrderDs({
      ...values,
      date: moment(values.date).format("YYYY-MM-DD"),
    })
      .then((res) => {
        onRefresh(() => {
          setLoading(false);
          window?.top?.toastr &&
            window?.top?.toastr.success("Cập nhật thành công.", "", {
              timeOut: 1000,
            });
          document.body.click();
        });
      })
      .catch((error) => console.log(error));
  };
  return (
    <OverlayTrigger
      rootClose
      trigger="click"
      placement="top"
      overlay={
        <Popover id="popover-positioned-top" title="Popover top">
          <Popover.Body className="p-0">
            <Formik
              enableReinitialize
              initialValues={{
                id: sub.ID,
                date: new Date(sub.CreateDate),
              }}
              validationSchema={UpdateSchema}
              onSubmit={onSubmit}
            >
              {(formikProps) => {
                const {
                  values,
                  errors,
                  touched,
                  setFieldValue,
                  handleBlur,
                } = formikProps;
                return (
                  <Form>
                    <div className="p-3" style={{ width: "250px" }}>
                      {sub?.stock?.Title && (
                        <div className="mb-2">{sub?.stock?.Title}</div>
                      )}
                      <div className="mb-3">
                        <DatePicker
                          name="date"
                          locale={vi}
                          className={clsx(
                            "w-100 transition bg-white border rounded outline-none disabled:bg-gray-200 disabled:border-gray-200 border-gray-300",
                            errors.date && touched.date && "error",
                          )}
                          //popperContainer={CalendarContainer}
                          timeIntervals={5}
                          placeholderText="Chọn ngày"
                          onChange={(val) => {
                            setFieldValue(`date`, val, false);
                          }}
                          onBlur={handleBlur}
                          selected={values.date ? values.date : null}
                          dateFormat="dd-MM-yyyy"
                        />
                      </div>
                      <button
                        className="btn btn-primary"
                        style={{
                          padding: "0.62rem 0.75rem",
                          fontSize: "13px",
                        }}
                        type="submit"
                        disabled={loading}
                      >
                        {loading ? "Đang cập nhật" : "Cập nhật"}
                      </button>
                    </div>
                  </Form>
                );
              }}
            </Formik>
          </Popover.Body>
        </Popover>
      }
    >
      <span className="cursor-pointer">{children}</span>
    </OverlayTrigger>
  );
};

function BounsSalesIn({
  OrderInfo,
  onSubmit,
  onRefresh,
  loading,
  setLoading,
  onInit,
  isLoading,
}) {
  const [initialValues, setInitialValues] = useState({
    BounsSalesIn: [],
  });

  useEffect(() => {
    if (!isLoading && OrderInfo?.oiItems) {
      const { doanh_so, hoa_hong, oiItems } = OrderInfo;
      let newObj =
        oiItems && oiItems.length > 0
          ? oiItems.map((product) => {
              const Hoa_hong_arr = hoa_hong.filter(
                (item) => item.SubSourceID === product.ID,
              );
              const Doanh_so_arr = doanh_so
                .filter((item) => item.OrderItemID === product.ID)
                .map((x) => ({
                  ...x,
                  Type: { label: "Loại " + x.KpiType, value: x.KpiType },
                }));

              return {
                Product: product,
                Hoa_Hong: Hoa_hong_arr,
                Doanh_So: Doanh_so_arr,
              };
            })
          : [];

      if (
        window.top?.GlobalConfig?.Admin?.cai_dat_phi?.visible &&
        window.top?.GlobalConfig?.Admin?.cai_dat_phi?.an_tinh_hs_ds
      ) {
        newObj = newObj.filter(
          (x) =>
            x.Product.ProdTitle !==
              window.top?.GlobalConfig?.Admin?.cai_dat_phi?.TIP?.ProdTitle &&
            x.Product.ProdTitle !==
              window.top?.GlobalConfig?.Admin?.cai_dat_phi?.PHIDICHVU
                ?.ProdTitle &&
            x.Product.ProdTitle !==
              window.top?.GlobalConfig?.Admin?.cai_dat_phi?.PHIQUETTHE
                ?.ProdTitle,
        );
      }

      setInitialValues((prevState) => ({
        ...prevState,
        BounsSalesIn: newObj,
      }));
      let hasAdd =
        newObj &&
        newObj.some(
          (x) =>
            (x.Doanh_So && x.Doanh_So.length > 0) ||
            (x.Hoa_Hong && x.Hoa_Hong.length > 0),
        );
    }
  }, [OrderInfo, isLoading]);

  const { adminTools_byStock } = useRoles(["adminTools_byStock"]);

  let isHiddenPrice = false;

  if (window.top?.GlobalConfig?.Admin.hoa_hong_an_gia) {
    if (!adminTools_byStock?.hasRight) isHiddenPrice = true;
  }

  const getUser = (ID) => {
    let FullName = "Chưa xác định";
    if (window.top?.Info?.AllGroups && window.top?.Info?.AllGroups.length > 0) {
      let Users = Array.from(
        new Map(
          window.top?.Info?.AllGroups.flatMap((g) => g.Users || []).map((u) => [
            u.ID,
            u,
          ]),
        ).values(),
      );
      let UserFind = Users.find((x) => String(x.ID) === String(ID));
      if (UserFind?.FullName) FullName = UserFind?.FullName;
    }
    return FullName;
  };

  return (
    <Formik
      enableReinitialize
      initialValues={initialValues}
      onSubmit={onSubmit}
    >
      {(formikProps) => {
        const {
          values,
          submitForm,
          handleBlur,
          setFieldValue,
          initialValues,
          errors,
        } = formikProps;

        return (
          <Form className="position-relative">
            {loading && (
              <div
                className="top-0 left-0 position-absolute w-100 h-100 d-flex align-items-center justify-content-center"
                style={{
                  background: "rgb(255 255 255 / 40%)",
                  zIndex: 10,
                }}
              >
                <div role="status">
                  <svg
                    aria-hidden="true"
                    style={{
                      width: "3rem",
                      fill: "#1c64f2",
                      color: "#e6e7eb",
                      animation: "spinner-border .75s linear infinite",
                    }}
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
                </div>
              </div>
            )}
            <div className="d-md-none">
              {(() => {
                const getDateKey = (value) =>
                  value ? moment(value).format("YYYY-MM-DD") : "";
                const allDateKeys = Array.from(
                  new Set(
                    (values?.BounsSalesIn || []).flatMap((item) => [
                      ...(item?.Hoa_Hong || []).map((sub) =>
                        getDateKey(sub.CreateDate),
                      ),
                      ...(item?.Doanh_So || []).map((sub) =>
                        getDateKey(sub.CreateDate),
                      ),
                    ]),
                  ),
                )
                  .filter(Boolean)
                  .sort((a, b) => moment(b).valueOf() - moment(a).valueOf());

                const dateKeys = allDateKeys.length > 0 ? allDateKeys : ["all"];

                const parseMoneyValue = (value) => {
                  if (typeof value === "number") return value;
                  const cleaned = String(value ?? "")
                    .replace(/\s/g, "")
                    .replace(/[^\d,.-]/g, "")
                    .replace(/\./g, "")
                    .replace(/,/g, ".");
                  const parsed = Number(cleaned);
                  return Number.isFinite(parsed) ? parsed : 0;
                };

                const formatAmount = (value) =>
                  new Intl.NumberFormat("vi-VN").format(Number(value) || 0);

                return dateKeys.map((dateKey) => {
                  const getTotalByUser = (fieldName) => {
                    const totals = new Map();
                    (values?.BounsSalesIn || []).forEach((item) => {
                      (item?.[fieldName] || []).forEach((sub) => {
                        if (
                          dateKey !== "all" &&
                          getDateKey(sub.CreateDate) !== dateKey
                        ) {
                          return;
                        }
                        const rawUserId = sub?.User?.ID ?? sub?.UserID;
                        const userKey =
                          rawUserId !== undefined &&
                          rawUserId !== null &&
                          rawUserId !== ""
                            ? `id:${String(rawUserId)}`
                            : `row:${String(
                                sub?.ID ||
                                  `${sub?.User?.FullName ||
                                    "unknown"}-${sub?.CreateDate ||
                                    ""}-${fieldName}`,
                              )}`;
                        const fullName =
                          sub?.User?.FullName ||
                          getUser(rawUserId) ||
                          "Chưa xác định";
                        const value = parseMoneyValue(sub?.Value);
                        const prev = totals.get(userKey) || {
                          fullName,
                          total: 0,
                        };
                        totals.set(userKey, {
                          ...prev,
                          fullName: prev.fullName || fullName,
                          total: prev.total + value,
                        });
                      });
                    });

                    return Array.from(totals.values()).sort(
                      (a, b) => b.total - a.total,
                    );
                  };

                  const hoaHongTotalByUser = getTotalByUser("Hoa_Hong");
                  const doanhSoTotalByUser = getTotalByUser("Doanh_So");

                  return (
                    <div key={`mobile-${dateKey}`} className="mb-3">
                      {dateKey !== "all" && (
                        <div
                          className="px-3 py-2"
                          style={{
                            background: "#E1F0FF",
                            color: "#187DE4",
                            borderColor: "#B8D9FF",
                            fontWeight: 700,
                          }}
                        >
                          <span
                            className="px-2 py-1 rounded d-inline-block"
                            style={{
                              background: "#fff",
                              border: "1px solid #B8D9FF",
                            }}
                          >
                            Ngày{" "}
                            {moment(dateKey, "YYYY-MM-DD").format("DD.MM.YYYY")}
                          </span>
                        </div>
                      )}
                      <div className="p-3 border">
                        {(hoaHongTotalByUser.length > 0 ||
                          doanhSoTotalByUser.length > 0) && (
                          <div className="p-3 mb-3 border rounded bg-light">
                            <div className="mb-2">
                              <div className="mb-1 text-muted font-size-sm">
                                Hoa hồng
                              </div>
                              {hoaHongTotalByUser.length > 0 ? (
                                hoaHongTotalByUser.map((x, idx) => (
                                  <span
                                    key={`m-hh-${x.fullName}-${idx}`}
                                    className="px-2 py-1 rounded d-inline-block mr-5px mb-5px"
                                    style={{
                                      fontSize: "12px",
                                      color: "#187DE4",
                                      background: "#E1F0FF",
                                      border: "1px solid #B8D9FF",
                                    }}
                                  >
                                    {x.fullName} ({formatAmount(x.total)})
                                  </span>
                                ))
                              ) : (
                                <span className="text-muted font-size-sm">
                                  {/* Không có dữ liệu */}
                                </span>
                              )}
                            </div>
                            <div>
                              <div className="mb-1 text-muted font-size-sm">
                                Doanh số
                              </div>
                              {doanhSoTotalByUser.length > 0 ? (
                                doanhSoTotalByUser.map((x, idx) => (
                                  <span
                                    key={`m-ds-${x.fullName}-${idx}`}
                                    className="px-2 py-1 rounded d-inline-block mr-5px mb-5px"
                                    style={{
                                      fontSize: "12px",
                                      color: "#0E7490",
                                      background: "#ECFEFF",
                                      border: "1px solid #99F6E4",
                                    }}
                                  >
                                    {x.fullName} ({formatAmount(x.total)})
                                  </span>
                                ))
                              ) : (
                                <span className="text-muted font-size-sm">
                                  {/* Không có dữ liệu */}
                                </span>
                              )}
                            </div>
                          </div>
                        )}

                        <div
                          style={{
                            display: "flex",
                            flexDirection: "column",
                            gap: "15px",
                          }}
                        >
                          {values &&
                            values.BounsSalesIn &&
                            values.BounsSalesIn.map((item, index) => {
                              const hoaHongByDate = (item.Hoa_Hong || [])
                                .map((sub, idx) => ({ sub, idx }))
                                .filter(
                                  ({ sub }) =>
                                    dateKey === "all" ||
                                    getDateKey(sub.CreateDate) === dateKey,
                                );
                              const doanhSoByDate = (item.Doanh_So || [])
                                .map((sub, idx) => ({ sub, idx }))
                                .filter(
                                  ({ sub }) =>
                                    dateKey === "all" ||
                                    getDateKey(sub.CreateDate) === dateKey,
                                );

                              if (
                                dateKey !== "all" &&
                                hoaHongByDate.length === 0 &&
                                doanhSoByDate.length === 0
                              ) {
                                return null;
                              }

                              return (
                                <div className="border rounded" key={index}>
                                  <div className="p-3 border-bottom line-height-sm font-weight-boldest w-100 line-height-lg bg-light">
                                    {item.Product.ProdTitle}
                                    {((item.Hoa_Hong &&
                                      item.Hoa_Hong.length > 0) ||
                                      (item.Doanh_So &&
                                        item.Doanh_So.length > 0)) && (
                                      <span
                                        className="cursor-pointer text-danger pl-5px"
                                        style={{ fontWeight: "400" }}
                                        onClick={() => {
                                          const nextHoaHong =
                                            dateKey === "all"
                                              ? []
                                              : (item.Hoa_Hong || []).filter(
                                                  (sub) =>
                                                    getDateKey(sub.CreateDate) !==
                                                    dateKey,
                                                );
                                          const nextDoanhSo =
                                            dateKey === "all"
                                              ? []
                                              : (item.Doanh_So || []).filter(
                                                  (sub) =>
                                                    getDateKey(sub.CreateDate) !==
                                                    dateKey,
                                                );
                                          setFieldValue(
                                            `BounsSalesIn[${index}].Hoa_Hong`,
                                            nextHoaHong,
                                            false,
                                          );
                                          setFieldValue(
                                            `BounsSalesIn[${index}].Doanh_So`,
                                            nextDoanhSo,
                                            false,
                                          );
                                        }}
                                      >
                                        [Xoá]
                                      </span>
                                    )}
                                    <OverlayTrigger
                                      trigger="click"
                                      placement="bottom"
                                      overlay={
                                        <Popover
                                          id="popover-trigger-click"
                                          title="Popover bottom"
                                        >
                                          <div className="p-3">
                                            <div className="fw-bolder mb-10px">
                                              {item.Product.ProdTitle}
                                            </div>
                                            <div>
                                              SL : {item.Product.Qty} *{" "}
                                              {formatVND(item.Product.don_gia)}{" "}
                                              = {formatVND(item.Product.ToPay)}
                                            </div>
                                          </div>
                                        </Popover>
                                      }
                                    >
                                      <span className="ml-10px">
                                        <i className="fa-sharp fa-solid fa-circle-info text-warning"></i>
                                      </span>
                                    </OverlayTrigger>
                                  </div>
                                  <div className="p-3 border-bottom">
                                    <div className="text-truncate font-weight-boldest w-100 text-muted">
                                      Hoa hồng
                                    </div>
                                    <div>
                                      {hoaHongByDate.length > 0 ? (
                                        <FieldArray
                                          name={`BounsSalesIn[${index}].Hoa_Hong`}
                                          render={(arrayHelpers) =>
                                            hoaHongByDate.map(
                                              ({ sub, idx }) => (
                                                <div className="my-3" key={idx}>
                                                  <div className="mb-2 w-100">
                                                    <OverlayTrigger
                                                      rootClose
                                                      trigger={["click"]}
                                                      placement="top"
                                                      overlay={(props) => (
                                                        <Tooltip
                                                          id="button-tooltip"
                                                          {...props}
                                                        >
                                                          NV thực hiện:{" "}
                                                          {getUser(sub.UserID)}
                                                        </Tooltip>
                                                      )}
                                                    >
                                                      <Text className="mb-2 cursor-pointer text-truncate line-height-md font-weight-boldest w-100">
                                                        {sub?.User?.FullName}
                                                      </Text>
                                                    </OverlayTrigger>
                                                    <div
                                                      className="text-muted line-height-sm"
                                                      style={{
                                                        fontSize: "12px",
                                                      }}
                                                    >
                                                      {!ConditionsHelpers.isDisabledSalesSommission(
                                                        sub,
                                                        adminTools_byStock?.hasRight,
                                                      ) ? (
                                                        <>
                                                          <PickerDate
                                                            onRefresh={
                                                              onRefresh
                                                            }
                                                            sub={sub}
                                                          >
                                                            <span className="cursor-pointer">
                                                              {moment(
                                                                sub.CreateDate,
                                                              ).format(
                                                                "DD.MM.YYYY",
                                                              )}
                                                            </span>
                                                          </PickerDate>
                                                        </>
                                                      ) : (
                                                        <span className="cursor-pointer">
                                                          {moment(
                                                            sub.CreateDate,
                                                          ).format(
                                                            "DD.MM.YYYY",
                                                          )}
                                                        </span>
                                                      )}{" "}
                                                      - <span>#{sub.ID}</span>
                                                    </div>
                                                  </div>
                                                  <div className="d-flex align-items-center w-100">
                                                    <NumberFormat
                                                      type={
                                                        isHiddenPrice
                                                          ? "password"
                                                          : "text"
                                                      }
                                                      allowNegative
                                                      name={`BounsSalesIn[${index}].Hoa_Hong[${idx}].Value`}
                                                      placeholder={
                                                        "Nhập giá trị"
                                                      }
                                                      className={`form-control flex-1`}
                                                      isNumericString={true}
                                                      thousandSeparator={true}
                                                      value={sub.Value}
                                                      onValueChange={(val) => {
                                                        setFieldValue(
                                                          `BounsSalesIn[${index}].Hoa_Hong[${idx}].Value`,
                                                          val.floatValue
                                                            ? val.floatValue
                                                            : val.value,
                                                          false,
                                                        );
                                                      }}
                                                      onBlur={handleBlur}
                                                      disabled={
                                                        ConditionsHelpers.isDisabledSalesSommission(
                                                          sub,
                                                          adminTools_byStock?.hasRight,
                                                        ) || isHiddenPrice
                                                      }
                                                    />
                                                    {!ConditionsHelpers.isDisabledSalesSommission(
                                                      sub,
                                                      adminTools_byStock?.hasRight,
                                                    ) && (
                                                      <div
                                                        className="cursor-pointer text-danger w-30px text-end pl-5px font-size-sm"
                                                        onClick={() =>
                                                          arrayHelpers.remove(
                                                            idx,
                                                          )
                                                        }
                                                      >
                                                        Xóa
                                                      </div>
                                                    )}
                                                  </div>
                                                </div>
                                              ),
                                            )
                                          }
                                        />
                                      ) : (
                                        <div className="mt-5px font-size-sm">
                                          Chưa có thưởng hoa hồng
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                  <div className="p-3">
                                    <div className="text-truncate font-weight-boldest w-100 text-muted">
                                      Doanh số
                                    </div>
                                    <div>
                                      {doanhSoByDate.length > 0 ? (
                                        <FieldArray
                                          name={`BounsSalesIn[${index}].Doanh_So`}
                                          render={(arrayHelpers) =>
                                            doanhSoByDate.map(
                                              ({ sub, idx }) => (
                                                <div className="my-3" key={idx}>
                                                  <div className="mb-2 w-100">
                                                    <OverlayTrigger
                                                      rootClose
                                                      trigger={["click"]}
                                                      placement="top"
                                                      overlay={(props) => (
                                                        <Tooltip
                                                          id="button-tooltip"
                                                          {...props}
                                                        >
                                                          NV thực hiện:{" "}
                                                          {getUser(sub.UserID)}
                                                        </Tooltip>
                                                      )}
                                                    >
                                                      <Text className="mb-2 cursor-pointer text-truncate line-height-md font-weight-boldest w-100">
                                                        {sub?.User?.FullName}
                                                      </Text>
                                                    </OverlayTrigger>
                                                    <div
                                                      className="text-muted line-height-sm"
                                                      style={{
                                                        fontSize: "12px",
                                                      }}
                                                    >
                                                      {!ConditionsHelpers.isDisabledSalesSommission(
                                                        sub,
                                                        adminTools_byStock?.hasRight,
                                                      ) ? (
                                                        <>
                                                          <PickerDate
                                                            onRefresh={
                                                              onRefresh
                                                            }
                                                            sub={sub}
                                                          >
                                                            <span className="cursor-pointer">
                                                              {moment(
                                                                sub.CreateDate,
                                                              ).format(
                                                                "DD.MM.YYYY",
                                                              )}
                                                            </span>
                                                          </PickerDate>
                                                        </>
                                                      ) : (
                                                        <span className="cursor-pointer">
                                                          {moment(
                                                            sub.CreateDate,
                                                          ).format(
                                                            "DD.MM.YYYY",
                                                          )}
                                                        </span>
                                                      )}{" "}
                                                      - <span>#{sub.ID}</span>
                                                    </div>
                                                  </div>
                                                  <NumberFormat
                                                    type={
                                                      isHiddenPrice
                                                        ? "password"
                                                        : "text"
                                                    }
                                                    allowNegative
                                                    name={`BounsSalesIn[${index}].Doanh_So[${idx}].Value`}
                                                    placeholder={"Nhập giá trị"}
                                                    className={`form-control`}
                                                    isNumericString={true}
                                                    thousandSeparator={true}
                                                    value={sub.Value}
                                                    onValueChange={(val) => {
                                                      setFieldValue(
                                                        `BounsSalesIn[${index}].Doanh_So[${idx}].Value`,
                                                        val.floatValue
                                                          ? val.floatValue
                                                          : val.value,
                                                        false,
                                                      );
                                                    }}
                                                    onBlur={handleBlur}
                                                    disabled={
                                                      ConditionsHelpers.isDisabledSalesSommission(
                                                        sub,
                                                        adminTools_byStock?.hasRight,
                                                      ) || isHiddenPrice
                                                    }
                                                  />
                                                  <SelectType
                                                    className="mt-2 select-control"
                                                    name={`BounsSalesIn[${index}].Doanh_So[${idx}].Type`}
                                                    value={sub.Type}
                                                    placeholder="Chọn loại"
                                                    onChange={(option) => {
                                                      setFieldValue(
                                                        `BounsSalesIn[${index}].Doanh_So[${idx}].Type`,
                                                        option,
                                                        false,
                                                      );
                                                    }}
                                                    isDisabled={ConditionsHelpers.isDisabledSalesSommission(
                                                      sub,
                                                      adminTools_byStock?.hasRight,
                                                    )}
                                                  />
                                                  <div className="mt-2">
                                                    {!ConditionsHelpers.isDisabledSalesSommission(
                                                      sub,
                                                      adminTools_byStock?.hasRight,
                                                    ) && (
                                                      <div
                                                        className="cursor-pointer text-danger w-30px text-end pl-5px font-size-sm"
                                                        onClick={() =>
                                                          arrayHelpers.remove(
                                                            idx,
                                                          )
                                                        }
                                                      >
                                                        Xóa
                                                      </div>
                                                    )}
                                                  </div>
                                                </div>
                                              ),
                                            )
                                          }
                                        />
                                      ) : (
                                        <div className="mt-5px font-size-sm">
                                          Chưa có thưởng doanh số
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                        </div>
                      </div>
                    </div>
                  );
                });
              })()}
            </div>
            <div className="d-none d-md-block position-relative">
              {(() => {
                const getDateKey = (value) =>
                  value ? moment(value).format("YYYY-MM-DD") : "";
                const allDateKeys = Array.from(
                  new Set(
                    (values?.BounsSalesIn || []).flatMap((item) => [
                      ...(item?.Hoa_Hong || []).map((sub) =>
                        getDateKey(sub.CreateDate),
                      ),
                      ...(item?.Doanh_So || []).map((sub) =>
                        getDateKey(sub.CreateDate),
                      ),
                    ]),
                  ),
                )
                  .filter(Boolean)
                  .sort((a, b) => moment(b).valueOf() - moment(a).valueOf());

                const dateKeys = allDateKeys.length > 0 ? allDateKeys : ["all"];

                return dateKeys.map((dateKey) => {
                  const parseMoneyValue = (value) => {
                    if (typeof value === "number") return value;
                    const cleaned = String(value ?? "")
                      .replace(/\s/g, "")
                      .replace(/[^\d,.-]/g, "")
                      .replace(/\./g, "")
                      .replace(/,/g, ".");
                    const parsed = Number(cleaned);
                    return Number.isFinite(parsed) ? parsed : 0;
                  };
                  const getTotalByUser = (fieldName) => {
                    const totals = new Map();
                    (values?.BounsSalesIn || []).forEach((item) => {
                      (item?.[fieldName] || []).forEach((sub) => {
                        if (
                          dateKey !== "all" &&
                          getDateKey(sub.CreateDate) !== dateKey
                        ) {
                          return;
                        }

                        const rawUserId = sub?.User?.ID ?? sub?.UserID;
                        const userKey =
                          rawUserId !== undefined &&
                          rawUserId !== null &&
                          rawUserId !== ""
                            ? `id:${String(rawUserId)}`
                            : `row:${String(
                                sub?.ID ||
                                  `${sub?.User?.FullName ||
                                    "unknown"}-${sub?.CreateDate ||
                                    ""}-${fieldName}`,
                              )}`;
                        const fullName =
                          sub?.User?.FullName ||
                          getUser(rawUserId) ||
                          "Chưa xác định";
                        const value = parseMoneyValue(sub?.Value);

                        const prev = totals.get(userKey) || {
                          fullName,
                          total: 0,
                        };
                        totals.set(userKey, {
                          ...prev,
                          fullName: prev.fullName || fullName,
                          total: prev.total + value,
                        });
                      });
                    });

                    return Array.from(totals.values()).sort(
                      (a, b) => b.total - a.total,
                    );
                  };

                  const hoaHongTotalByUser = getTotalByUser("Hoa_Hong");
                  const doanhSoTotalByUser = getTotalByUser("Doanh_So");

                  return (
                    <div key={dateKey} className="!mb-3.5 last:!mb-0">
                      <Table className="mb-0" bordered responsive>
                        <thead className="bg-light">
                          <tr>
                            <th
                              className="align-middle min-w-200px w-30"
                              style={{
                                background: "#E1F0FF",
                                color: "#187DE4",
                                borderColor: "#B8D9FF",
                                fontWeight: 700,
                              }}
                              rowSpan={2}
                            >
                              <div className="flex justify-center w-full h-full">
                                <span
                                  className="px-2 py-1 rounded d-inline-block"
                                  style={{
                                    background: "#fff",
                                    border: "1px solid #B8D9FF",
                                  }}
                                >
                                  {dateKey === "all"
                                    ? "Sản phẩm / Dịch vụ"
                                    : `Ngày ${moment(
                                        dateKey,
                                        "YYYY-MM-DD",
                                      ).format("DD.MM.YYYY")}`}
                                </span>
                              </div>
                            </th>
                            <th className="text-center min-w-300px w-35">
                              Hoa hồng
                            </th>
                            <th
                              className="text-center w-35"
                              style={{
                                minWidth: window.top?.GlobalConfig?.Admin
                                  ?.thuong_ds_theo_loai
                                  ? "480px"
                                  : "300px",
                              }}
                            >
                              Doanh số
                            </th>
                          </tr>
                          {(hoaHongTotalByUser.length > 0 ||
                            doanhSoTotalByUser.length > 0) && (
                            <tr>
                              <th>
                                <div
                                  style={{
                                    display: "flex",
                                    gap: "10px",
                                    flexWrap: "wrap",
                                  }}
                                >
                                  {hoaHongTotalByUser.length > 0 ? (
                                    hoaHongTotalByUser.map((x, idx) => (
                                      <span
                                        key={`${x.fullName}-${idx}`}
                                        className="px-2 py-1 font-medium rounded d-inline-block"
                                        style={{
                                          color: "#187DE4",
                                          background: "#E1F0FF",
                                          border: "1px solid #B8D9FF",
                                        }}
                                      >
                                        {x.fullName} ({formatVND(x.total)}đ)
                                      </span>
                                    ))
                                  ) : (
                                    <span className="text-muted">
                                      {/* Không có dữ liệu */}
                                    </span>
                                  )}
                                </div>
                              </th>
                              <th>
                                <div
                                  style={{
                                    display: "flex",
                                    gap: "10px",
                                    flexWrap: "wrap",
                                  }}
                                >
                                  {doanhSoTotalByUser.length > 0 ? (
                                    doanhSoTotalByUser.map((x, idx) => (
                                      <span
                                        key={`${x.fullName}-${idx}`}
                                        className="px-2 py-1 font-medium rounded d-inline-block"
                                        style={{
                                          color: "#0E7490",
                                          background: "#ECFEFF",
                                          border: "1px solid #99F6E4",
                                        }}
                                      >
                                        {x.fullName} ({formatVND(x.total)}đ)
                                      </span>
                                    ))
                                  ) : (
                                    <span className="text-muted">
                                      {/* Không có dữ liệu */}
                                    </span>
                                  )}
                                </div>
                              </th>
                            </tr>
                          )}
                        </thead>
                        <tbody>
                          {values &&
                            values.BounsSalesIn &&
                            values.BounsSalesIn.map((item, index) => {
                              const hoaHongByDate = (item.Hoa_Hong || [])
                                .map((sub, idx) => ({ sub, idx }))
                                .filter(
                                  ({ sub }) =>
                                    dateKey === "all" ||
                                    getDateKey(sub.CreateDate) === dateKey,
                                );
                              const doanhSoByDate = (item.Doanh_So || [])
                                .map((sub, idx) => ({ sub, idx }))
                                .filter(
                                  ({ sub }) =>
                                    dateKey === "all" ||
                                    getDateKey(sub.CreateDate) === dateKey,
                                );

                              if (
                                dateKey !== "all" &&
                                hoaHongByDate.length === 0 &&
                                doanhSoByDate.length === 0
                              ) {
                                return null;
                              }

                              return (
                                <tr key={index}>
                                  <td className="align-middle">
                                    <div>
                                      <div className="fw-bolder mb-10px">
                                        {item.Product.ProdTitle}
                                        {((item.Hoa_Hong &&
                                          item.Hoa_Hong.length > 0) ||
                                          (item.Doanh_So &&
                                            item.Doanh_So.length > 0)) &&
                                          ConditionsHelpers.isDeleteProductSalesSommission(
                                            item,
                                            adminTools_byStock?.hasRight,
                                          ) && (
                                            <span
                                              className="align-text-bottom cursor-pointer text-danger pl-5px"
                                              style={{ fontWeight: "400" }}
                                              onClick={() => {
                                                const nextHoaHong =
                                                  dateKey === "all"
                                                    ? []
                                                    : (
                                                        item.Hoa_Hong || []
                                                      ).filter(
                                                        (sub) =>
                                                          getDateKey(
                                                            sub.CreateDate,
                                                          ) !== dateKey,
                                                      );
                                                const nextDoanhSo =
                                                  dateKey === "all"
                                                    ? []
                                                    : (
                                                        item.Doanh_So || []
                                                      ).filter(
                                                        (sub) =>
                                                          getDateKey(
                                                            sub.CreateDate,
                                                          ) !== dateKey,
                                                      );
                                                setFieldValue(
                                                  `BounsSalesIn[${index}].Hoa_Hong`,
                                                  nextHoaHong,
                                                  false,
                                                );
                                                setFieldValue(
                                                  `BounsSalesIn[${index}].Doanh_So`,
                                                  nextDoanhSo,
                                                  false,
                                                );
                                              }}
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
                                                  d="M15 12H9m12 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"
                                                />
                                              </svg>
                                            </span>
                                          )}
                                      </div>
                                      <div>
                                        SL : {item.Product.Qty} *{" "}
                                        {formatVND(item.Product.don_gia)} ={" "}
                                        {formatVND(item.Product.ToPay)}
                                      </div>
                                    </div>
                                  </td>
                                  <td>
                                    <FieldArray
                                      name={`BounsSalesIn[${index}].Hoa_Hong`}
                                      render={(arrayHelpers) =>
                                        hoaHongByDate.map(
                                          ({ sub, idx: subIndex }) => (
                                            <div
                                              className="gap-3 my-3 d-flex align-items-center"
                                              key={subIndex}
                                            >
                                              <div className="!flex-1">
                                                <OverlayTrigger
                                                  rootClose
                                                  trigger={["click"]}
                                                  placement="top"
                                                  overlay={(props) => (
                                                    <Tooltip
                                                      id="button-tooltip"
                                                      {...props}
                                                    >
                                                      NV thực hiện:{" "}
                                                      {getUser(sub.UserID)}
                                                    </Tooltip>
                                                  )}
                                                >
                                                  <Text className="!mb-1 cursor-pointer text-truncate font-weight-boldest w-100">
                                                    {sub?.User?.FullName}
                                                  </Text>
                                                </OverlayTrigger>
                                                <div className="flex items-center gap-1.5 text-muted line-height-sm">
                                                  <span>#{sub.ID}</span>

                                                  {!ConditionsHelpers.isDisabledSalesSommission(
                                                    sub,
                                                    adminTools_byStock?.hasRight,
                                                  ) && (
                                                    <>
                                                      <span>-</span>
                                                      <PickerDate
                                                        onRefresh={onRefresh}
                                                        sub={sub}
                                                      >
                                                        <>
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
                                                              d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L10.582 16.07a4.5 4.5 0 0 1-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 0 1 1.13-1.897l8.932-8.931Zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0 1 15.75 21H5.25A2.25 2.25 0 0 1 3 18.75V8.25A2.25 2.25 0 0 1 5.25 6H10"
                                                            />
                                                          </svg>
                                                        </>
                                                      </PickerDate>
                                                    </>
                                                  )}
                                                </div>
                                              </div>
                                              <div className="w-[120px]">
                                                <NumberFormat
                                                  type={
                                                    isHiddenPrice
                                                      ? "password"
                                                      : "text"
                                                  }
                                                  allowNegative
                                                  name={`BounsSalesIn[${index}].Hoa_Hong[${subIndex}].Value`}
                                                  placeholder={"Nhập giá trị"}
                                                  className={`form-control`}
                                                  isNumericString={true}
                                                  thousandSeparator={true}
                                                  value={sub.Value}
                                                  onValueChange={(val) => {
                                                    setFieldValue(
                                                      `BounsSalesIn[${index}].Hoa_Hong[${subIndex}].Value`,
                                                      val.floatValue
                                                        ? val.floatValue
                                                        : val.value,
                                                      false,
                                                    );
                                                  }}
                                                  onBlur={handleBlur}
                                                  disabled={
                                                    ConditionsHelpers.isDisabledSalesSommission(
                                                      sub,
                                                      adminTools_byStock?.hasRight,
                                                    ) || isHiddenPrice
                                                  }
                                                />
                                              </div>
                                              {!ConditionsHelpers.isDisabledSalesSommission(
                                                sub,
                                                adminTools_byStock?.hasRight,
                                              ) && (
                                                <div
                                                  className="flex items-center justify-center !w-11 text-center rounded-full cursor-pointer text-danger h-11 bg-light"
                                                  onClick={() =>
                                                    arrayHelpers.remove(
                                                      subIndex,
                                                    )
                                                  }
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
                                                      d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0"
                                                    />
                                                  </svg>
                                                </div>
                                              )}
                                            </div>
                                          ),
                                        )
                                      }
                                    />
                                  </td>
                                  <td>
                                    <FieldArray
                                      name={`BounsSalesIn[${index}].Doanh_So`}
                                      render={(arrayHelpers) =>
                                        doanhSoByDate.map(
                                          ({ sub, idx: subIndex }) => (
                                            <div
                                              className="gap-3 my-3 d-flex align-items-center"
                                              key={subIndex}
                                            >
                                              <div className="!flex-1">
                                                <OverlayTrigger
                                                  rootClose
                                                  trigger={["click"]}
                                                  placement="top"
                                                  overlay={(props) => (
                                                    <Tooltip
                                                      id="button-tooltip"
                                                      {...props}
                                                    >
                                                      NV thực hiện:{" "}
                                                      {getUser(sub.UserID)}
                                                    </Tooltip>
                                                  )}
                                                >
                                                  <Text className="!mb-1 cursor-pointer text-truncate font-weight-boldest w-100">
                                                    {sub?.User?.FullName}
                                                  </Text>
                                                </OverlayTrigger>
                                                <div className="flex items-center gap-1.5 text-muted line-height-sm">
                                                  <span>#{sub.ID}</span>
                                                  {!ConditionsHelpers.isDisabledSalesSommission(
                                                    sub,
                                                    adminTools_byStock?.hasRight,
                                                  ) && (
                                                    <>
                                                      <span>-</span>
                                                      <PickerDateDS
                                                        onRefresh={onRefresh}
                                                        sub={sub}
                                                      >
                                                        <>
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
                                                              d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L10.582 16.07a4.5 4.5 0 0 1-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 0 1 1.13-1.897l8.932-8.931Zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0 1 15.75 21H5.25A2.25 2.25 0 0 1 3 18.75V8.25A2.25 2.25 0 0 1 5.25 6H10"
                                                            />
                                                          </svg>
                                                        </>
                                                      </PickerDateDS>
                                                    </>
                                                  )}
                                                </div>
                                              </div>
                                              <div className="w-[120px]">
                                                <NumberFormat
                                                  type={
                                                    isHiddenPrice
                                                      ? "password"
                                                      : "text"
                                                  }
                                                  allowNegative
                                                  name={`BounsSalesIn[${index}].Doanh_So[${subIndex}].Value`}
                                                  placeholder={"Nhập giá trị"}
                                                  className={`form-control`}
                                                  isNumericString={true}
                                                  thousandSeparator={true}
                                                  value={sub.Value}
                                                  onValueChange={(val) => {
                                                    setFieldValue(
                                                      `BounsSalesIn[${index}].Doanh_So[${subIndex}].Value`,
                                                      val.floatValue
                                                        ? val.floatValue
                                                        : val.value,
                                                      false,
                                                    );
                                                  }}
                                                  onBlur={handleBlur}
                                                  disabled={
                                                    ConditionsHelpers.isDisabledSalesSommission(
                                                      sub,
                                                      adminTools_byStock?.hasRight,
                                                    ) || isHiddenPrice
                                                  }
                                                />
                                              </div>
                                              <SelectType
                                                className="select-control w-[145px]"
                                                name={`BounsSalesIn[${index}].Doanh_So[${subIndex}].Type`}
                                                value={sub.Type}
                                                placeholder="Chọn loại"
                                                onChange={(option) => {
                                                  setFieldValue(
                                                    `BounsSalesIn[${index}].Doanh_So[${subIndex}].Type`,
                                                    option,
                                                    false,
                                                  );
                                                }}
                                                isDisabled={ConditionsHelpers.isDisabledSalesSommission(
                                                  sub,
                                                  adminTools_byStock?.hasRight,
                                                )}
                                              />
                                              {!ConditionsHelpers.isDisabledSalesSommission(
                                                sub,
                                                adminTools_byStock?.hasRight,
                                              ) && (
                                                <div
                                                  className="flex items-center justify-center !w-11 text-center rounded-full cursor-pointer text-danger h-11 bg-light"
                                                  onClick={() =>
                                                    arrayHelpers.remove(
                                                      subIndex,
                                                    )
                                                  }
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
                                                      d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0"
                                                    />
                                                  </svg>
                                                </div>
                                              )}
                                            </div>
                                          ),
                                        )
                                      }
                                    />
                                  </td>
                                </tr>
                              );
                            })}
                        </tbody>
                      </Table>
                    </div>
                  );
                });
              })()}
            </div>
            <AutoSubmit
              values={values}
              submitForm={submitForm}
              initialValues={initialValues}
              setLoading={setLoading}
              errors={errors}
            />
          </Form>
        );
      }}
    </Formik>
  );
}

BounsSalesIn.propTypes = {
  OrderInfo: PropTypes.object,
  onSubmit: PropTypes.func,
};

export default BounsSalesIn;
