import { Form, Formik } from "formik";
import React, { useEffect, useState } from "react";
import { Modal } from "react-bootstrap";
import { createPortal } from "react-dom";
import SelectStocks from "../../../../components/Select/SelectStocks/SelectStocks";
import DatePicker from "react-datepicker";
import vi from "date-fns/locale/vi";
import Select from "react-select";
import { useRoles } from "../../../../hooks/useRoles";
import SelectOsClass from "../../../../components/Select/SelectOsClass/SelectOsClass";
import clsx from "clsx";
import SelectStaffs from "../../../../components/Select/SelectStaffs/SelectStaffs";
import { useSelector } from "react-redux";
import SelectRootService from "../../../../components/Select/SelectRootService/SelectRootService";

var RatingList = [
  {
    value: 1,
    label: "😍 Tuyệt vời",
  },
  {
    value: 2,
    label: "😕 Có vấn đề nhỏ",
  },
  {
    value: 3,
    label: "😧 Không hài lòng",
  },
];

var FeedBackStatus = [
  {
    value: "0",
    label: "Chưa xử lý",
  },
  {
    value: "1",
    label: "Đã xử lý, Lỗi nhân viên",
  },
  {
    value: "2",
    label: "Đã xử lý, Lỗi khách quan",
  },
];

let Status = [
  { label: "Đã hoàn thành", value: "1" },
  { label: "Chưa hoàn thành", value: "0" },
];

let WorkingTime = [
  { label: "Trong giờ", value: "1" },
  { label: "Ngoài giờ", value: "0" },
];

function PickerRatingFilter({ children, filters, onChange }) {
  const { adminTools_byStock } = useRoles(["adminTools_byStock"]);

  const { Stocks } = useSelector(({ Auth }) => ({
    Stocks: Auth?.Stocks
      ? [
          {
            label: "Tất cả",
            value: 0,
          },
          ...Auth?.Stocks.filter((x) => x.ParentID !== 0).map((o) => ({
            ...o,
            value: o.ID,
            label: o.Title,
          })),
        ]
      : [],
  }));

  const [visible, setVisible] = useState(false);
  let [initialValues, setInitialValues] = useState({
    FromDate: new Date(),
    ToDate: new Date(),
    StockID: "",
    Value: "",
    Status: "",
    FeedBackStatus: "",
    ServiceID: "",
  });

  useEffect(() => {
    if (visible) {
      setInitialValues({
        ...filters,
      });
    }

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const onHide = () => setVisible(false);

  const onSubmit = (values, { resetForm }) => {
    onChange(values);
    onHide();
  };

  return (
    <>
      {children({
        open: () => setVisible(true),
      })}
      {visible &&
        createPortal(
          <Modal
            //size="sm"
            dialogClassName="modal-max-sm"
            show={visible}
            onHide={onHide}
            scrollable={true}
          >
            <Formik
              initialValues={initialValues}
              onSubmit={onSubmit}
              enableReinitialize
            >
              {(formikProps) => {
                const {
                  errors,
                  touched,
                  values,
                  handleBlur,
                  setFieldValue,
                } = formikProps;

                return (
                  <Form className="h-100 d-flex flex-column">
                    <Modal.Header className="open-close" closeButton>
                      <Modal.Title className="text-uppercase">
                        Bộ lọc
                      </Modal.Title>
                    </Modal.Header>
                    <Modal.Body>
                      <div className="mb-3.5 last:mb-0">
                        <div className="mb-px text-gray-700">Từ ngày</div>
                        <div>
                          <DatePicker
                            locale={vi}
                            selected={
                              values.FromDate ? new Date(values.FromDate) : null
                            }
                            onChange={(date) => setFieldValue("FromDate", date)}
                            className="!h-11 form-control !rounded-[4px] !text-[15px]"
                            shouldCloseOnSelect={true}
                            dateFormat="dd/MM/yyyy"
                            placeholderText="Chọn từ ngày"
                          />
                        </div>
                      </div>
                      <div className="mb-3.5 last:mb-0">
                        <div className="mb-px text-gray-700">Đến ngày</div>
                        <div>
                          <DatePicker
                            locale={vi}
                            selected={
                              values.ToDate ? new Date(values.ToDate) : null
                            }
                            onChange={(date) => setFieldValue("ToDate", date)}
                            className="!h-11 form-control !rounded-[4px] !text-[15px]"
                            shouldCloseOnSelect={true}
                            dateFormat="dd/MM/yyyy"
                            placeholderText="Chọn từ ngày"
                          />
                        </div>
                      </div>
                      <div className="mb-3.5 last:mb-0">
                        <div className="mb-px text-gray-700">Cơ sở</div>
                        <div>
                          <SelectStocks
                            StockRoles={Stocks || []}
                            isClearable
                            className={`select-control select-control-md`}
                            classNamePrefix="select"
                            value={values.StockID}
                            isSearchable
                            name="StockID"
                            placeholder="Chọn cơ sở"
                            onChange={(option) => {
                              setFieldValue(
                                "StockID",
                                option ? option.value : ""
                              );
                            }}
                            menuPosition="fixed"
                            onBlur={handleBlur}
                          />
                        </div>
                      </div>
                      <div className="mb-3.5 last:mb-0">
                        <div className="mb-px text-gray-700">Đánh giá</div>
                        <Select
                          isClearable
                          classNamePrefix="select"
                          className="select-control select-control-md"
                          options={RatingList}
                          placeholder="Chọn đánh giá"
                          value={RatingList.find(
                            (x) => x.value === values.Value
                          )}
                          onChange={(value) => setFieldValue("Value", value)}
                          blurInputOnSelect={true}
                          noOptionsMessage={() => "Không có dữ liệu."}
                          menuPortalTarget={document.body}
                          menuPosition="fixed"
                          styles={{
                            menuPortal: (base) => ({
                              ...base,
                              zIndex: 9999,
                            }),
                          }}
                        />
                      </div>
                      <div className="mb-3.5 last:mb-0">
                        <div className="mb-px text-gray-700">Tình trạng</div>
                        <div>
                          <Select
                            isClearable
                            classNamePrefix="select"
                            className="select-control select-control-md"
                            options={FeedBackStatus}
                            placeholder="Chọn tình trạng"
                            value={FeedBackStatus.find(
                              (x) => x.value === values.FeedBackStatus
                            )}
                            onChange={(value) =>
                              setFieldValue("FeedBackStatus", value)
                            }
                            blurInputOnSelect={true}
                            noOptionsMessage={() => "Không có dữ liệu."}
                            menuPortalTarget={document.body}
                            menuPosition="fixed"
                            styles={{
                              menuPortal: (base) => ({
                                ...base,
                                zIndex: 9999,
                              }),
                            }}
                          />
                        </div>
                      </div>
                      <div className="mb-3.5 last:mb-0">
                        <div className="mb-px text-gray-700">Dịch vụ</div>
                        <div>
                          <SelectRootService
                            className={`select-control select-control-sm ${
                              errors.ServiceID && touched.ServiceID
                                ? "is-invalid solid-invalid"
                                : ""
                            }`}
                            classNamePrefix="select"
                            value={values.ServiceID}
                            isSearchable
                            isClearable
                            name="ServiceID"
                            placeholder="Chọn dịch vụ"
                            onChange={(option) => {
                              setFieldValue("ServiceID", option);
                            }}
                            menuPosition="fixed"
                            onBlur={handleBlur}
                          />
                        </div>
                      </div>
                    </Modal.Body>
                    <Modal.Footer>
                      <button
                        type="button"
                        className="mr-2 btn btn-sm btn-secondary"
                        onClick={onHide}
                      >
                        Hủy
                      </button>
                      <button type="submit" className="btn btn-sm btn-primary">
                        Tìm kiếm
                      </button>
                    </Modal.Footer>
                  </Form>
                );
              }}
            </Formik>
          </Modal>,
          document.body
        )}
    </>
  );
}

export default PickerRatingFilter;
