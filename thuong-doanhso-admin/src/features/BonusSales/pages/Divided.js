import React, { Fragment, useEffect, useState } from "react";
import { Table } from "react-bootstrap";
import Select from "react-select";
import NumberFormat from "react-number-format";
import { Formik, FieldArray, Form } from "formik";
import PropTypes from "prop-types";
import { TypeStaff } from "../../../Json/Json";
import { useSelector } from "react-redux";
import { useRoles } from "../../../helpers/useRoles";
import ConditionsHelpers from "../../../helpers/ConditionsHelpers";

import Text from "react-texty";

import "react-texty/styles.css";
import { formatVND } from "../../../helpers/FormatHelpers";
import { formatArray } from "../../../helpers/formatArray";

function Divided({ OrderInfo, onSubmit, loading, onClick }) {
  const { adminTools_byStock } = useRoles(["adminTools_byStock"]);

  const { UserID } = useSelector(({ Auth }) => ({
    UserID: Auth?.User?.ID,
  }));
  const [initialValuesAdd, setInitialValuesAdd] = useState({ ToAdd: [] });
  const [initialValues, setInitialValues] = useState({ divided: [] });

  useEffect(() => {
    if (OrderInfo) {
      const { oiItems } = OrderInfo;
      let newObt =
        oiItems && oiItems.length > 0
          ? oiItems.map((item) => ({
              Product: item,
              Staff: null,
              Type: TypeStaff[0],
            }))
          : [];
      if (
        window.top?.GlobalConfig?.Admin?.cai_dat_phi?.visible &&
        window.top?.GlobalConfig?.Admin?.cai_dat_phi?.an_tinh_hs_ds
      ) {
        newObt = newObt.filter(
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

      setInitialValuesAdd({ ToAdd: newObt });
    }
  }, [OrderInfo]);

  const getValueHH = ({ item, user }) => {
    if (typeof item.initialRose === "object") {
      if (
        item?.prodBonus?.BonusSaleLevels &&
        item?.prodBonus?.BonusSaleLevels.some((x) => x.Salary)
      ) {
        let { BonusSaleLevels } = item?.prodBonus;
        let index = BonusSaleLevels.findIndex((x) => x.Level === user.level);
        let Salary = 0;
        if (index > -1) {
          Salary = BonusSaleLevels[index].Salary;
        }
        return Salary * item.Qty;
      }
      return item.prodBonus.BonusSale * item.Qty;
    }

    if (
      item?.prodBonus?.BonusSaleLevels &&
      item?.prodBonus?.BonusSaleLevels.some((x) => x.Salary)
    ) {
      let { BonusSaleLevels } = item?.prodBonus;
      let index = BonusSaleLevels.findIndex((x) => x.Level === user.level);
      let Salary = 0;
      if (index > -1) {
        Salary = BonusSaleLevels[index].Salary;
      }
      if (Salary < 100) {
        return Math.round((item.gia_tri_thanh_toan_thuc_te * Salary) / 100);
      }
      return item.prodBonus.BonusSale > 100
        ? Math.round(
            (item.gia_tri_thanh_toan_thuc_te *
              item.prodBonus.BonusSale *
              item.Qty) /
              item.ToPay,
          )
        : Math.round(
            (item.prodBonus.BonusSale / 100) * item.gia_tri_thanh_toan_thuc_te,
          );
    }
    return item.prodBonus.BonusSale > 100
      ? item.gia_tri_thanh_toan * item.Qty
      : item.gia_tri_thanh_toan;
  };

  const getValueKTV = ({ item }) => {
    return item.prodBonus.BonusSale2 > 100
      ? Math.round(
          (item.prodBonus.BonusSale2 *
            item.gia_tri_thanh_toan_thuc_te *
            item.Qty) /
            item.ToPay,
        )
      : Math.round(
          item.gia_tri_thanh_toan_thuc_te * (item.prodBonus.BonusSale2 / 100),
        );
  };

  const onToAdd = (values, { resetForm }) => {
    const { ToAdd } = values;
    const itemChange =
      ToAdd && ToAdd.length > 0
        ? ToAdd.filter((item) => item.Staff && item.Staff.length > 0)
        : [];

    if (itemChange.length > 0) {
      let newArr = itemChange.map((item) => ({
        Product: item.Product,
        Hoa_Hong: item.Staff.map((x) => ({
          Product: item.Product,
          Staff: x,
          Value:
            item.Type.value === "KY_THUAT_VIEN"
              ? getValueKTV({ item: item.Product, user: x }) * (x?.Value / 100)
              : getValueHH({ item: item.Product, user: x }) * (x?.Value / 100),
        })),
        Doanh_So: item.Staff.map((x) => ({
          Product: item.Product,
          Staff: x,
          Value: item.Product.gia_tri_doanh_so / item.Staff.length,
        })),
      }));

      setInitialValues({ divided: newArr });
      resetForm();
    }
  };

  let isHiddenPrice = false;

  if (window.top?.GlobalConfig?.Admin.hoa_hong_an_gia) {
    if (!adminTools_byStock?.hasRight) isHiddenPrice = true;
  }

  return (
    <Fragment>
      <div className="row">
        <div className="col-md-12 col-xl-8">
          <div className="px-4 py-2 mb-3 border rounded">
            <Formik
              enableReinitialize
              initialValues={initialValuesAdd}
              onSubmit={onToAdd}
            >
              {(formikProps) => {
                const { values, setFieldValue, handleBlur } = formikProps;

                return (
                  <Form>
                    {values &&
                      values.ToAdd &&
                      values.ToAdd.map((item, index) => (
                        <div
                          className="my-3 d-flex align-md-items-center flex-column flex-md-row"
                          key={index}
                        >
                          <div className="w-md-250px fw-bold pe-4">
                            {item.Product.ProdTitle}
                          </div>
                          <div className="flex flex-col flex-1">
                            <div className="flex">
                              <div className="flex-1 pr-md-15px w-100 w-md-auto my-10px my-md-0">
                                <Select
                                  isMulti
                                  classNamePrefix="select"
                                  className={`select-control`}
                                  name={`ToAdd[${index}].Staff`}
                                  options={OrderInfo.nhan_vien}
                                  value={item.Staff}
                                  placeholder="Chọn Nhân viên"
                                  noOptionsMessage={() => "Không có lựa chọn"}
                                  onChange={(option) => {
                                    if (
                                      window.top?.GlobalConfig?.Admin
                                        ?.so_luong_nv_buoi_dv
                                    ) {
                                      if (
                                        option &&
                                        option.length >
                                          window.top?.GlobalConfig?.Admin
                                            ?.so_luong_nv_buoi_dv
                                      ) {
                                        window.top?.toastr?.error(
                                          "",
                                          `Chỉ có thể chọn tối đa ${window.top?.GlobalConfig?.Admin?.so_luong_nv_buoi_dv} nhân viên.`,
                                          { timeOut: 800 },
                                        );

                                        return;
                                      }
                                    }
                                    const indexType = TypeStaff.findIndex(
                                      (o) => o.value === option?.loai_hoa_hong,
                                    );
                                    if (indexType > -1) {
                                      setFieldValue(
                                        `ToAdd[${index}].Type`,
                                        TypeStaff[indexType],
                                        false,
                                      );
                                    } else {
                                      setFieldValue(
                                        `ToAdd[${index}].Type`,
                                        TypeStaff[0],
                                        false,
                                      );
                                    }

                                    let surplus = 100 % option.length;
                                    let newOption = [];
                                    if (option.length <= 10) {
                                      let arrCount = formatArray.arrayHH(
                                        option.length,
                                      );

                                      newOption =
                                        option && option.length > 0
                                          ? option.map((item, i) => ({
                                              ...item,
                                              Value: arrCount[i],
                                            }))
                                          : [];
                                    } else {
                                      newOption =
                                        option && option.length > 0
                                          ? option.map((item, i) => ({
                                              ...item,
                                              Value: 0,
                                            }))
                                          : [];
                                    }

                                    setFieldValue(
                                      `ToAdd[${index}].Staff`,
                                      newOption,
                                      false,
                                    );
                                  }}
                                  isSearchable
                                  isClearable
                                  menuPosition="fixed"
                                />
                              </div>
                              {!window.top?.GlobalConfig?.Admin
                                ?.hoa_hong_tu_van_ktv_an && (
                                <div className="w-md-225px">
                                  <Select
                                    classNamePrefix="select"
                                    className={`select-control`}
                                    name={`ToAdd[${index}].Type`}
                                    options={TypeStaff}
                                    value={item.Type}
                                    placeholder="Chọn loại nhân viên"
                                    noOptionsMessage={() => "Không có lựa chọn"}
                                    onChange={(option) => {
                                      setFieldValue(
                                        `ToAdd[${index}].Type`,
                                        option,
                                        false,
                                      );
                                    }}
                                    isSearchable
                                    menuPosition="fixed"
                                  />
                                </div>
                              )}
                            </div>
                            <FieldArray
                              name={`ToAdd[${index}].Staff`}
                              render={(arrayHelpers) => (
                                <>
                                  {values.ToAdd[index].Staff &&
                                    values.ToAdd[index].Staff.length >
                                      (window.top?.GlobalConfig?.Admin
                                        ?.hoa_hong_tu_van_tu_set
                                        ? 0
                                        : 1) && (
                                      <div className="border p-4 rounded mt-2.5 flex flex-col gap-3">
                                        {(values.ToAdd[index].Staff || []).map(
                                          (sub, i) => (
                                            <div
                                              className="d-flex align-items-center"
                                              key={i}
                                            >
                                              <div className="w-200px font-weight-bold">
                                                {sub.Fn}
                                              </div>
                                              <div className="flex-1">
                                                <div className="position-relative">
                                                  <NumberFormat
                                                    isAllowed={(values) => {
                                                      const {
                                                        formattedValue,
                                                        floatValue,
                                                      } = values;
                                                      return (
                                                        formattedValue === "" ||
                                                        floatValue <= 100
                                                      );
                                                    }}
                                                    allowNegative={false}
                                                    name={`ToAdd[${index}].Staff[${i}].Value`}
                                                    placeholder={"Nhập giá trị"}
                                                    className={`form-control`}
                                                    isNumericString={true}
                                                    //thousandSeparator={true}
                                                    value={sub.Value}
                                                    onValueChange={(val) => {
                                                      setFieldValue(
                                                        `ToAdd[${index}].Staff[${i}].Value`,
                                                        val.floatValue
                                                          ? val.floatValue
                                                          : val.value,
                                                        false,
                                                      );
                                                    }}
                                                    onBlur={handleBlur}
                                                  />
                                                  <div className="top-0 right-0 position-absolute h-100 w-45px d-flex align-items-center justify-content-center">
                                                    %
                                                  </div>
                                                </div>
                                              </div>
                                            </div>
                                          ),
                                        )}
                                      </div>
                                    )}
                                </>
                              )}
                            />
                          </div>
                        </div>
                      ))}

                    <div className="flex mb-3">
                      <div className="w-md-250px fw-bold"></div>
                      <div className="flex justify-between flex-1 gap-2">
                        <button type="submit" className="btn btn-primary">
                          Tạo mới
                        </button>
                      </div>
                    </div>
                  </Form>
                );
              }}
            </Formik>
          </div>
        </div>
      </div>
      {initialValues &&
        initialValues.divided &&
        initialValues.divided.length > 0 && (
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
                (values?.divided || []).forEach((item) => {
                  (item?.[fieldName] || []).forEach((sub) => {
                    const rawUserId = sub?.Staff?.ID ?? sub?.UserID;
                    const userKey =
                      rawUserId !== undefined &&
                      rawUserId !== null &&
                      rawUserId !== ""
                        ? `id:${String(rawUserId)}`
                        : `row:${sub?.Staff?.Fn || "unknown"}`;
                    const fullName = sub?.Staff?.Fn || "Chưa xác định";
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
                <Form>
                  <div className="d-md-none">
                    {values.divided.map((item, index) => (
                      <div className="mb-3 border rounded" key={index}>
                        <div className="p-3 border-bottom line-height-sm font-weight-boldest w-100 line-height-lg bg-light">
                          {item.Product.ProdTitle}
                        </div>
                        <div className="p-3 border-bottom">
                          <div className="text-truncate font-weight-boldest w-100 text-muted">
                            Hoa hồng
                          </div>
                          <div>
                            <FieldArray
                              name={`divided[${index}].Hoa_Hong`}
                              render={(arrayHelpers) =>
                                item.Hoa_Hong.map((sub, idx) => (
                                  <div
                                    className="my-2 d-flex align-items-center"
                                    key={idx}
                                  >
                                    <Text className="cursor-pointer text-truncate font-weight-boldest w-140px pe-3">
                                      {sub.Staff.Fn}
                                    </Text>
                                    <NumberFormat
                                      type={isHiddenPrice ? "password" : "text"}
                                      allowNegative
                                      name={`divided[${index}].Hoa_Hong[${idx}].Value`}
                                      placeholder={"Nhập giá trị"}
                                      className={`form-control flex-1`}
                                      isNumericString={true}
                                      thousandSeparator={true}
                                      value={sub.Value}
                                      onValueChange={(val) => {
                                        setFieldValue(
                                          `divided[${index}].Hoa_Hong[${idx}].Value`,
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
                                ))
                              }
                            />
                          </div>
                        </div>
                        <div className="p-3 border-bottom">
                          <div className="text-truncate font-weight-boldest w-100 text-muted">
                            Doanh số
                          </div>
                          <div>
                            <FieldArray
                              name={`divided[${index}].Doanh_So`}
                              render={(arrayHelpers) =>
                                item.Doanh_So.map((sub, idx) => (
                                  <div
                                    className="my-2 d-flex align-items-center"
                                    key={idx}
                                  >
                                    <Text className="cursor-pointer text-truncate font-weight-boldest w-140px pe-3">
                                      {sub.Staff.Fn}
                                    </Text>
                                    <NumberFormat
                                      type={isHiddenPrice ? "password" : "text"}
                                      allowNegative
                                      name={`divided[${index}].Doanh_So[${idx}].Value`}
                                      placeholder={"Nhập giá trị"}
                                      className={`form-control flex-1`}
                                      isNumericString={true}
                                      thousandSeparator={true}
                                      value={sub.Value}
                                      onValueChange={(val) => {
                                        setFieldValue(
                                          `divided[${index}].Doanh_So[${idx}].Value`,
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
                                ))
                              }
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="d-none d-md-block">
                    <Table bordered responsive>
                      <thead>
                        <tr>
                          <th
                            className="w-20 align-middle min-w-250px"
                            rowSpan={2}
                          >
                            Sản phẩm
                          </th>
                          <th className="w-40 text-center min-w-250px">
                            Hoa hồng
                          </th>
                          <th className="w-40 text-center min-w-250px">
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
                                    {x.fullName} (
                                    {isHiddenPrice
                                      ? "********"
                                      : formatVND(x.total)}
                                    )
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
                                    {x.fullName} (
                                    {isHiddenPrice
                                      ? "********"
                                      : formatVND(x.total)}
                                    )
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
                        {values.divided.map((item, index) => (
                          <tr key={index}>
                            <td className="vertical-align-middle font-weight-boldest">
                              {item.Product.ProdTitle}
                            </td>
                            <td>
                              <FieldArray
                                name={`divided[${index}].Hoa_Hong`}
                                render={(arrayHelpers) =>
                                  item.Hoa_Hong.map((sub, idx) => (
                                    <div
                                      className="gap-3 my-2 d-flex align-items-center"
                                      key={idx}
                                    >
                                      <div className="!flex-1">
                                        <Text className="!mb-1 cursor-pointer text-truncate font-medium w-100">
                                          {sub.Staff.Fn}
                                        </Text>
                                      </div>
                                      <div className="w-[150px]">
                                        <NumberFormat
                                          type={
                                            isHiddenPrice ? "password" : "text"
                                          }
                                          allowNegative
                                          name={`divided[${index}].Hoa_Hong[${idx}].Value`}
                                          placeholder={"Nhập giá trị"}
                                          className={`form-control`}
                                          isNumericString={true}
                                          thousandSeparator={true}
                                          value={sub.Value}
                                          onValueChange={(val) => {
                                            setFieldValue(
                                              `divided[${index}].Hoa_Hong[${idx}].Value`,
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
                                    </div>
                                  ))
                                }
                              />
                            </td>
                            <td>
                              <FieldArray
                                name={`divided[${index}].Doanh_So`}
                                render={(arrayHelpers) =>
                                  item.Doanh_So.map((sub, idx) => (
                                    <div
                                      className="gap-3 my-2 d-flex align-items-center"
                                      key={idx}
                                    >
                                      <div className="!flex-1">
                                        <Text className="!mb-1 cursor-pointer text-truncate font-medium w-100">
                                          {sub.Staff.Fn}
                                        </Text>
                                      </div>
                                      <div className="w-[150px]">
                                        <NumberFormat
                                          type={
                                            isHiddenPrice ? "password" : "text"
                                          }
                                          allowNegative
                                          name={`divided[${index}].Doanh_So[${idx}].Value`}
                                          placeholder={"Nhập giá trị"}
                                          className={`form-control`}
                                          isNumericString={true}
                                          thousandSeparator={true}
                                          value={sub.Value}
                                          onValueChange={(val) => {
                                            setFieldValue(
                                              `divided[${index}].Doanh_So[${idx}].Value`,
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
                        loading.divided
                          ? "spinner spinner-white spinner-right"
                          : ""
                      }`}
                      type="submit"
                      disabled={loading.divided}
                    >
                      Cập nhật
                    </button>
                    <button
                      className={`btn btn-danger ms-2`}
                      type="button"
                      onClick={() => setInitialValues({ divided: [] })}
                    >
                      Hủy
                    </button>
                  </div>
                </Form>
              );
            }}
          </Formik>
        )}
    </Fragment>
  );
}

Divided.propTypes = {
  OrderInfo: PropTypes.object,
};

export default Divided;
