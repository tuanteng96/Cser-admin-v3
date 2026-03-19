import React, { useEffect, useState } from "react";
import PropTypes from "prop-types";
import { OverlayTrigger, Popover, Table } from "react-bootstrap";
import { formatVND } from "../../../helpers/FormatHelpers";
import { Formik, FieldArray, Form } from "formik";
import NumberFormat from "react-number-format";
import moment from "moment";
import SelectType from "../components/SelectType";
import { useRoles } from "../../../helpers/useRoles";

import Text from "react-texty";

import "react-texty/styles.css";

moment.locale(); // vi

function AutoBouns({ OrderInfo, onSubmit, loading }) {
  const [initialValues, setInitialValues] = useState({
    AutoBouns: [],
  });

  const { adminTools_byStock } = useRoles(["adminTools_byStock"]);

  useEffect(() => {
    if (OrderInfo) {
      const { doanh_so, hoa_hong, oiItems } = OrderInfo;

      let newObj =
        oiItems && oiItems.length > 0
          ? oiItems.map((product) => {
              const Hoa_hong_arr = hoa_hong
                .filter((item) => item.SubSourceID === product.ID)
                .reduce((r, { Value, User, SubSourceID, ID }) => {
                  var temp = r.find((o) => o.User.ID === User.ID);
                  if (!temp) {
                    r.push({ Value, User, SubSourceID, ID });
                  } else {
                    temp.Value += Value;
                  }
                  return r;
                }, []);

              const T_Hoa_hong_arr = Hoa_hong_arr.map(
                (item) => item.Value,
              ).reduce((prev, curr) => prev + curr, 0);
              const Doanh_so_arr = doanh_so
                .filter((item) => item.OrderItemID === product.ID)
                .reduce((r, { Value, User, OrderItemID, ID, KpiType }) => {
                  var temp = r.find((o) => o.User.ID === User.ID);
                  if (!temp) {
                    r.push({
                      Value,
                      User,
                      OrderItemID,
                      ID,
                      Type: KpiType
                        ? { label: "Loại " + KpiType, value: KpiType }
                        : "",
                    });
                  } else {
                    temp.Value += Value;
                  }
                  return r;
                }, []);

              const T_Doanh_so_arr = Doanh_so_arr.map(
                (item) => item.Value,
              ).reduce((prev, curr) => prev + curr, 0);

              const new_Hoa_hong = Hoa_hong_arr.map((item) => ({
                SubSourceID: item.SubSourceID,
                User: item.User,
                Value: Math.round(
                  product.lan_thanh_toan?.thanh_toan_hien_tai *
                    (item.Value / product.lan_thanh_toan?.lan_thanh_toan_truoc),
                ),
              }));
              const new_Doanh_so = Doanh_so_arr.map((item) => ({
                OrderItemID: item.OrderItemID,
                User: item.User,
                Value: Math.round(
                  product.gia_tri_doanh_so * (item.Value / T_Doanh_so_arr),
                ),
                Type: item.Type,
              }));

              return {
                Product: product,
                Hoa_Hong: [...new_Hoa_hong],
                Doanh_So: [...new_Doanh_so],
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
        AutoBouns: newObj,
      }));
    }
  }, [OrderInfo]);

  let isHiddenPrice = false;

  if (window.top?.GlobalConfig?.Admin.hoa_hong_an_gia) {
    if (!adminTools_byStock?.hasRight) isHiddenPrice = true;
  }

  return (
    <Formik
      enableReinitialize
      initialValues={initialValues}
      onSubmit={onSubmit}
    >
      {(formikProps) => {
        const { values, handleBlur, setFieldValue } = formikProps;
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
          (values?.AutoBouns || []).forEach((item) => {
            (item?.[fieldName] || []).forEach((sub) => {
              const rawUserId = sub?.User?.ID ?? sub?.UserID;
              const userKey =
                rawUserId !== undefined &&
                rawUserId !== null &&
                rawUserId !== ""
                  ? `id:${String(rawUserId)}`
                  : `row:${sub?.User?.FullName || "unknown"}`;
              const fullName = sub?.User?.FullName || "Chưa xác định";
              const value = parseMoneyValue(sub?.Value);
              const prev = totals.get(userKey) || { fullName, total: 0 };
              totals.set(userKey, {
                ...prev,
                fullName: prev.fullName || fullName,
                total: prev.total + value,
              });
            });
          });
          return Array.from(totals.values()).sort((a, b) => b.total - a.total);
        };

        const hoaHongTotalByUser = getTotalByUser("Hoa_Hong");
        const doanhSoTotalByUser = getTotalByUser("Doanh_So");

        return (
          <Form>
            <div className="d-md-none">
              <div className="mb-3">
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
                              {x.fullName} ({isHiddenPrice ? '********' : formatVND(x.total)})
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
                              {x.fullName} ({isHiddenPrice ? '********' : formatVND(x.total)})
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
                      values.AutoBouns &&
                      values.AutoBouns.map((item, index) => (
                        <div className="mb-3 border rounded" key={index}>
                          <div className="p-3 border-bottom line-height-sm font-weight-boldest w-100 line-height-lg bg-light">
                            {item.Product.ProdTitle}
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
                                      {item.Product.ProdTitle} -{" "}
                                      {item.Product.ID}
                                    </div>
                                    <div>
                                      SL : {item.Product.Qty} *{" "}
                                      {formatVND(item.Product.don_gia)} ={" "}
                                      {formatVND(item.Product.ToPay)}
                                    </div>
                                    {/* <div>
                                GT_DS:{" "}
                                {formatVND(item.Product.gia_tri_doanh_so)}
                              </div>
                              <div>
                                GT_TT:{" "}
                                {formatVND(item.Product.gia_tri_thanh_toan)}
                              </div> */}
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
                              {item.Hoa_Hong && item.Hoa_Hong.length > 0 ? (
                                <FieldArray
                                  name={`AutoBouns[${index}].Hoa_Hong`}
                                  render={(arrayHelpers) =>
                                    item.Hoa_Hong &&
                                    item.Hoa_Hong.map((sub, idx) => (
                                      <div
                                        className="my-3 d-flex align-items-center"
                                        key={idx}
                                      >
                                        <div className="mb-1 w-120px pe-2">
                                          <Text className="mb-2 cursor-pointer text-truncate line-height-md font-weight-500 w-100">
                                            {sub.User.FullName}
                                          </Text>
                                        </div>
                                        <NumberFormat
                                          type={
                                            isHiddenPrice ? "password" : "text"
                                          }
                                          allowNegative
                                          name={`AutoBouns[${index}].Hoa_Hong[${idx}].Value`}
                                          placeholder={"Nhập giá trị"}
                                          className={`form-control flex-1`}
                                          isNumericString={true}
                                          thousandSeparator={true}
                                          value={sub.Value}
                                          onValueChange={(val) => {
                                            setFieldValue(
                                              `AutoBouns[${index}].Hoa_Hong[${idx}].Value`,
                                              val.floatValue
                                                ? val.floatValue
                                                : val.value,
                                              false,
                                            );
                                          }}
                                          onBlur={handleBlur}
                                          disabled={isHiddenPrice}
                                        />
                                        <div
                                          className="cursor-pointer text-danger w-30px text-end pl-5px font-size-sm"
                                          onClick={() =>
                                            arrayHelpers.remove(idx)
                                          }
                                        >
                                          Xóa
                                        </div>
                                      </div>
                                    ))
                                  }
                                />
                              ) : (
                                <div className="mt-5px font-size-sm">
                                  Chưa có thưởng doanh số
                                </div>
                              )}
                            </div>
                          </div>
                          <div className="p-3">
                            <div className="text-truncate font-weight-boldest w-100 text-muted">
                              Doanh số
                            </div>
                            <div>
                              {item.Doanh_So && item.Doanh_So.length > 0 ? (
                                <FieldArray
                                  name={`AutoBouns[${index}].Doanh_So`}
                                  render={(arrayHelpers) =>
                                    item.Doanh_So &&
                                    item.Doanh_So.map((sub, idx) => (
                                      <div
                                        className="my-4 d-flex align-items-center"
                                        key={idx}
                                      >
                                        <div className="mb-1 w-120px pe-2">
                                          <Text className="mb-2 cursor-pointer text-truncate line-height-md font-weight-500 w-100">
                                            {sub.User.FullName}
                                          </Text>
                                        </div>
                                        <NumberFormat
                                          type={
                                            isHiddenPrice ? "password" : "text"
                                          }
                                          allowNegative
                                          name={`AutoBouns[${index}].Doanh_So[${idx}].Value`}
                                          placeholder={"Nhập giá trị"}
                                          className={`form-control flex-1`}
                                          isNumericString={true}
                                          thousandSeparator={true}
                                          value={sub.Value}
                                          onValueChange={(val) => {
                                            setFieldValue(
                                              `AutoBouns[${index}].Doanh_So[${idx}].Value`,
                                              val.floatValue
                                                ? val.floatValue
                                                : val.value,
                                              false,
                                            );
                                          }}
                                          onBlur={handleBlur}
                                          disabled={isHiddenPrice}
                                        />
                                        <SelectType
                                          name={`AutoBouns[${index}].Doanh_So[${idx}].Type`}
                                          value={sub.Type}
                                          placeholder="Chọn loại"
                                          onChange={(option) => {
                                            setFieldValue(
                                              `AutoBouns[${index}].Doanh_So[${idx}].Type`,
                                              option,
                                              false,
                                            );
                                          }}
                                        />
                                        <div
                                          className="cursor-pointer text-danger w-30px text-end pl-5px font-size-sm"
                                          onClick={() =>
                                            arrayHelpers.remove(idx)
                                          }
                                        >
                                          Xóa
                                        </div>
                                      </div>
                                    ))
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
                      ))}
                  </div>
                </div>
              </div>
            </div>
            <div className="d-none d-md-block">
              <Table bordered responsive>
                <thead>
                  <tr>
                    <th className="align-middle min-w-200px w-30" rowSpan={2}>
                      Sản phẩm
                    </th>
                    <th className="text-center min-w-300px w-35">Hoa hồng</th>
                    <th
                      className="text-center w-35"
                      style={{
                        minWidth: window.top?.GlobalConfig?.Admin
                          ?.thuong_ds_theo_loai
                          ? "450px"
                          : "300px",
                      }}
                    >
                      Doanh số
                    </th>
                  </tr>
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
                              key={`hh-total-${x.fullName}-${idx}`}
                              className="px-2 py-1 font-medium rounded d-inline-block"
                              style={{
                                color: "#187DE4",
                                background: "#E1F0FF",
                                border: "1px solid #B8D9FF",
                              }}
                            >
                              {x.fullName} ({isHiddenPrice ? '********' : formatVND(x.total)})
                            </span>
                          ))
                        ) : (
                          <span className="text-muted font-size-sm">
                            Không có dữ liệu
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
                              key={`ds-total-${x.fullName}-${idx}`}
                              className="px-2 py-1 font-medium rounded d-inline-block"
                              style={{
                                color: "#0E7490",
                                background: "#ECFEFF",
                                border: "1px solid #99F6E4",
                              }}
                            >
                              {x.fullName} ({isHiddenPrice ? '********' : formatVND(x.total)})
                            </span>
                          ))
                        ) : (
                          <span className="text-muted font-size-sm">
                            Không có dữ liệu
                          </span>
                        )}
                      </div>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {values &&
                    values.AutoBouns &&
                    values.AutoBouns.map((item, index) => (
                      <tr
                        key={index}
                        style={{
                          background:
                            values.AutoBouns &&
                            values.AutoBouns.some(
                              (x) => x.Product?.so_lan_thuong > 0,
                            ) &&
                            item.Product?.so_lan_thuong === 0
                              ? "#FFF5F8"
                              : "#fff",
                        }}
                      >
                        <td>
                          <div>
                            <div className="fw-bolder">
                              {item.Product.ProdTitle} - {item.Product.ID}
                            </div>
                            <div>
                              SL : {item.Product.Qty} *{" "}
                              {formatVND(item.Product.don_gia)} ={" "}
                              {formatVND(item.Product.ToPay)}
                            </div>
                            {/* <div>
                              GT_DS: {formatVND(item.Product.gia_tri_doanh_so)}
                            </div>
                            <div>
                              GT_TT:{" "}
                              {formatVND(item.Product.gia_tri_thanh_toan)}
                            </div> */}
                            <div
                              className="text-danger"
                              style={{
                                marginTop: "5px",
                                fontWeight: "500",
                              }}
                            >
                              {values.AutoBouns &&
                                values.AutoBouns.some(
                                  (x) => x.Product?.so_lan_thuong > 0,
                                ) &&
                                item.Product?.so_lan_thuong === 0 && (
                                  <div>
                                    (*) Chưa có dữ liệu thưởng lần đầu cho sản
                                    phẩm này. Vui lòng tạo thưởng, doanh số thủ
                                    công cho sản phẩm này.
                                  </div>
                                )}
                            </div>
                          </div>
                        </td>
                        <td>
                          <FieldArray
                            name={`AutoBouns[${index}].Hoa_Hong`}
                            render={(arrayHelpers) =>
                              item.Hoa_Hong &&
                              item.Hoa_Hong.map((sub, idx) => (
                                <div
                                  className="gap-3 my-3 d-flex align-items-center"
                                  key={idx}
                                >
                                  <div className="!flex-1">
                                    <Text className="!mb-1 cursor-pointer text-truncate font-medium w-100">
                                      {sub.User.FullName}
                                    </Text>
                                  </div>
                                  <div className="w-[120px]">
                                    <NumberFormat
                                      type={isHiddenPrice ? "password" : "text"}
                                      allowNegative
                                      name={`AutoBouns[${index}].Hoa_Hong[${idx}].Value`}
                                      placeholder={"Nhập giá trị"}
                                      className={`form-control`}
                                      isNumericString={true}
                                      thousandSeparator={true}
                                      value={sub.Value}
                                      onValueChange={(val) => {
                                        setFieldValue(
                                          `AutoBouns[${index}].Hoa_Hong[${idx}].Value`,
                                          val.floatValue
                                            ? val.floatValue
                                            : val.value,
                                          false,
                                        );
                                      }}
                                      onBlur={handleBlur}
                                      disabled={isHiddenPrice}
                                    />
                                  </div>
                                  <div
                                    className="flex items-center justify-center !w-11 text-center rounded-full cursor-pointer text-danger h-11 bg-light"
                                    onClick={() => arrayHelpers.remove(idx)}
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
                                </div>
                              ))
                            }
                          />
                        </td>
                        <td>
                          <FieldArray
                            name={`AutoBouns[${index}].Doanh_So`}
                            render={(arrayHelpers) =>
                              item.Doanh_So &&
                              item.Doanh_So.map((sub, idx) => (
                                <div
                                  className="gap-3 my-3 d-flex align-items-center"
                                  key={idx}
                                >
                                  <div className="!flex-1">
                                    <Text className="!mb-1 cursor-pointer text-truncate font-weight-boldest w-100">
                                      {sub.User.FullName}
                                    </Text>
                                  </div>
                                  <div className="w-[120px]">
                                    <NumberFormat
                                      type={isHiddenPrice ? "password" : "text"}
                                      allowNegative
                                      name={`AutoBouns[${index}].Doanh_So[${idx}].Value`}
                                      placeholder={"Nhập giá trị"}
                                      className={`form-control`}
                                      isNumericString={true}
                                      thousandSeparator={true}
                                      value={sub.Value}
                                      onValueChange={(val) => {
                                        setFieldValue(
                                          `AutoBouns[${index}].Doanh_So[${idx}].Value`,
                                          val.floatValue
                                            ? val.floatValue
                                            : val.value,
                                          false,
                                        );
                                      }}
                                      onBlur={handleBlur}
                                      disabled={isHiddenPrice}
                                    />
                                  </div>
                                  <SelectType
                                    className="select-control w-[145px]"
                                    name={`AutoBouns[${index}].Doanh_So[${idx}].Type`}
                                    value={sub.Type}
                                    placeholder="Chọn loại"
                                    onChange={(option) => {
                                      setFieldValue(
                                        `AutoBouns[${index}].Doanh_So[${idx}].Type`,
                                        option,
                                        false,
                                      );
                                    }}
                                  />
                                  <div
                                    className="flex items-center justify-center !w-11 text-center rounded-full cursor-pointer text-danger h-11 bg-light"
                                    onClick={() => arrayHelpers.remove(idx)}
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
                                </div>
                              ))
                            }
                          />
                        </td>
                      </tr>
                    ))}
                </tbody>
              </Table>
            </div>
            <div>
              <button
                className={`btn btn-success ${
                  loading.autoBouns ? "spinner spinner-white spinner-right" : ""
                }`}
                type="submit"
                disabled={loading.autoBouns}
              >
                Cập nhật
              </button>
            </div>
          </Form>
        );
      }}
    </Formik>
  );
}

AutoBouns.propTypes = {
  OrderInfo: PropTypes.object,
};

export default AutoBouns;
