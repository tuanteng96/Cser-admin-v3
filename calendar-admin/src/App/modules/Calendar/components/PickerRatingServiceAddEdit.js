import { FieldArray, Form, Formik } from "formik";
import React, { useEffect, useRef, useState } from "react";
import { Modal } from "react-bootstrap";
import { createPortal } from "react-dom";
import { useSelector } from "react-redux";
import SelectStocks from "../../../../components/Select/SelectStocks/SelectStocks";
import { NumericFormat } from "react-number-format";
import moment from "moment";
import clsx from "clsx";
import * as Yup from "yup";
import { useMutation, useQueryClient } from "react-query";
import CalendarCrud from "../_redux/CalendarCrud";
import SelectMember from "../../../../components/Select/SelectMember/SelectMember";
import SelectStaffsService from "../../../../components/Select/SelectStaffsService/SelectStaffsService";
import Select from "react-select";
import { toUrlServer } from "../../../../helpers/AssetsHelpers";
import DatePicker from "react-datepicker";
import SelectRootService from "../../../../components/Select/SelectRootService/SelectRootService";

const UploadImages = ({ onChange, isError }) => {
  let fileInputRef = useRef(null);

  const uploadsMutation = useMutation({
    mutationFn: (body) => CalendarCrud.sendMultiFiles(body),
  });

  const allMutation = useMutation({
    mutationFn: (body) => uploadAll(body),
  });

  const uploadAll = async (files) => {
    let results = [];
    for (const i in files) {
      let formData = new FormData();
      formData.append(files[i].name, files[i]);

      const data = await uploadsMutation.mutateAsync(formData);
      results = [...results, ...(data?.lst || [])];
    }

    return results.map((x) => x.result);
  };

  const handleFiles = (e) => {
    const files = Array.from(e.target.files);
    if (!files.length) return;

    allMutation.mutate(files, {
      onSuccess: (rs) => {
        onChange?.(rs);
      },
    });
  };

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={handleFiles}
        value={null}
      />
      <div
        onClick={() => fileInputRef?.current?.click()}
        className="flex flex-col items-center justify-center cursor-pointer aspect-square text-[rgb(142,142,142)] relative overflow-hidden"
        style={{
          border: isError ? "1px dashed #F64E60" : "1px dashed #d1d3e0",
          borderRadius: "5px",
        }}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
          strokeWidth="{1.5}"
          stroke="currentColor"
          className="w-8"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="m2.25 15.75 5.159-5.159a2.25 2.25 0 0 1 3.182 0l5.159 5.159m-1.5-1.5 1.409-1.409a2.25 2.25 0 0 1 3.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 0 0 1.5-1.5V6a1.5 1.5 0 0 0-1.5-1.5H3.75A1.5 1.5 0 0 0 2.25 6v12a1.5 1.5 0 0 0 1.5 1.5Zm10.5-11.25h.008v.008h-.008V8.25Zm.375 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Z"
          />
        </svg>
        <div className="text-[12px] mt-[5px] font-medium">Thêm ảnh</div>
        {allMutation.isLoading && (
          <div className="absolute top-0 left-0 flex items-center justify-center w-full h-full bg-white/[.8]">
            <div role="status">
              <svg
                aria-hidden="true"
                className="w-8 h-8 text-gray-300 animate-spin fill-primary"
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
      </div>
    </>
  );
};

const AddEditSchema = Yup.object().shape({
  // Title: Yup.string().required("Vui lòng nhập tên lớp."),
  MemberID: Yup.object().required("Vui lòng chọn khách hàng"),
  UserID: Yup.object().required("Vui lòng chọn nhân viên"),
  OSJSON: Yup.object().required("Vui lòng chọn dịch vụ"),
  PhotoJSON: Yup.array().when("MemberID", {
    is: (val) => {
      return !val?.IsPerformedByCustomer;
    },
    then: Yup.array()
      .min(1, "Vui lòng thêm ít nhất 1 hình ảnh.")
      .required("Vui lòng thêm hình ảnh."),
    otherwise: Yup.array().nullable(true),
  }),
});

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

let initialValue = {
  ID: 0,
  MemberID: "",
  MemberJSON: "",
  Value: 1, //1,2,3
  StockID: "",
  StockTitle: "",
  OSJSON: null,
  OSID: "",
  Desc: "",
  Status: "",
  FeedBackStatus: "",
  FeedBackDesc: "",
  PhotoJSON: [],
  UserID: "",
  UserJSON: "",
  CreateDate: new Date(),
};

function PickerRatingServiceAddEdit({ children, rowData, isRating = true, isRights = false }) {
  const queryClient = useQueryClient();

  const { AuthCrStockID, Stocks } = useSelector(({ Auth }) => ({
    AuthCrStockID: Auth.CrStockID,
    Stocks: Auth?.Stocks
      ? Auth?.Stocks.filter((x) => x.ParentID !== 0).map((o) => ({
          ...o,
          value: o.ID,
          label: o.Title,
        }))
      : [],
  }));

  const [visible, setVisible] = useState(false);
  let [initialValues, setInitialValues] = useState(initialValue);

  useEffect(() => {
    if (rowData) {
      let MemberID = null;
      let UserID = null;
      if (rowData.MemberJSON) {
        let MemberParse = JSON.parse(rowData.MemberJSON);
        MemberID = {
          ...MemberParse,
          label: MemberParse?.FullName,
          value: MemberParse?.ID,
        };
      }
      if (rowData.UserJSON) {
        let UserParse = JSON.parse(rowData.UserJSON);
        UserID = {
          ...UserParse,
          label: UserParse?.FullName,
          value: UserParse?.ID,
        };
      }

      let OSJSON = rowData?.OSJSON ? JSON.parse(rowData?.OSJSON) : null;

      setInitialValues({
        ...initialValue,
        ...rowData,
        PhotoJSON: rowData?.PhotoJSON ? JSON.parse(rowData?.PhotoJSON) : [],
        OSJSON: OSJSON
          ? {
              ...OSJSON,
              label: OSJSON?.ServiceTitle,
              value: OSJSON?.ServiceID,
            }
          : null,
        MemberJSON: rowData?.MemberJSON
          ? JSON.parse(rowData?.MemberJSON)
          : null,
        MemberID,
        UserID,
      });
    } else {
      setInitialValues({
        ...initialValue,
        StockID: AuthCrStockID,
      });
    }

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const onHide = () => setVisible(false);

  const addEditMutation = useMutation({
    mutationFn: async (body) => {
      let rs = await CalendarCrud.addEditIpadFeedback(body);
      await queryClient.invalidateQueries({ queryKey: ["FeedbackList"] });
      return rs;
    },
  });

  const onSubmit = (values, { resetForm }) => {
    let StockTitle = Stocks?.find((x) => x.ID === values.StockID);

    let dataPost = {
      edit: [],
      notification: [],
    };

    let newValues = {
      ...values,
      CreateDate: moment(values.CreateDate).format("YYYY-MM-DD HH:mm"),
      StockTitle: StockTitle?.Title || "",
      MemberID: values?.MemberID?.value,
      MemberJSON: JSON.stringify({
        FullName: values?.MemberID?.label,
        ID: values?.MemberID?.value,
        Phone: values?.MemberID?.phone || values?.MemberID?.Phone,
        IsPerformedByCustomer: values?.MemberID?.IsPerformedByCustomer || false,
      }),
      PhotoJSON:
        values?.PhotoJSON && values?.PhotoJSON.length > 0
          ? JSON.stringify(values?.PhotoJSON)
          : "",
      UserID: values?.UserID?.value,
      UserJSON: JSON.stringify({
        FullName: values?.UserID?.label,
        ID: values?.UserID?.value,
      }),
    };

    newValues["OSJSON"] = JSON.stringify({
      ServiceID: values?.OSJSON?.value,
      ServiceTitle: values?.OSJSON?.label,
      ID: values.OSID,
    });

    dataPost.edit = [newValues];

    if (!values.ID && values.Value === "3" && values.Status === "1") {
      dataPost.notification.push({
        UserID: values?.UserID,
        Message: `Bạn nhận 1 đánh giá KHÔNG HÀI LÒNG từ khách hàng ${values?.UserJSON?.FullName}. Hệ thống đã kích hoạt chế độ CHẶN phục vụ khách này trong tương lai.`,
      });
    }

    if (!dataPost.notification || dataPost.notification.length === 0) {
      delete dataPost.notification;
    }

    addEditMutation.mutate(dataPost, {
      onSuccess: (data) => {
        resetForm();
        window?.top?.toastr?.success("Lưu thành công.", "", {
          timeOut: 200,
        });
        onHide();
      },
    });
  };

  return (
    <>
      {children({
        open: () => setVisible(true),
      })}
      {visible &&
        createPortal(
          <Modal
            size="md"
            dialogClassName="modal-max-sm modal-content-right"
            show={visible}
            onHide={onHide}
            scrollable={true}
          >
            <Formik
              initialValues={initialValues}
              validationSchema={AddEditSchema}
              onSubmit={onSubmit}
              enableReinitialize
            >
              {(formikProps) => {
                const {
                  errors,
                  touched,
                  values,
                  handleChange,
                  handleBlur,
                  setFieldValue,
                } = formikProps;

                return (
                  <Form className="h-100 d-flex flex-column">
                    <Modal.Header className="open-close" closeButton>
                      <Modal.Title className="text-uppercase">
                        {initialValues?.ID
                          ? "Chỉnh sửa đánh giá"
                          : "Thêm mới đánh giá"}
                      </Modal.Title>
                    </Modal.Header>
                    <Modal.Body>
                      <div className="mb-3.5 last:mb-0">
                        <label className="mb-px text-gray-700">
                          Thời gian thực hiện
                        </label>
                        <DatePicker
                          name="CreateDate"
                          selected={
                            values.CreateDate ? new Date(values.CreateDate) : ""
                          }
                          onChange={(date) => setFieldValue("CreateDate", date)}
                          onBlur={handleBlur}
                          className={`form-control rounded-[5px] ${
                            errors.CreateDate && touched.CreateDate
                              ? "is-invalid solid-invalid"
                              : ""
                          }`}
                          shouldCloseOnSelect={false}
                          dateFormat="dd/MM/yyyy HH:mm"
                          timeFormat="HH:mm"
                          placeholderText="Chọn thời gian"
                          timeInputLabel="Thời gian"
                          showTimeSelect
                          timeIntervals={15}
                          disabled={!isRating}
                        />
                      </div>
                      <div className="mb-3.5 last:mb-0">
                        <div className="mb-px text-gray-700">Khách hàng</div>
                        <SelectMember
                          className={`select-control select-control-sm ${
                            errors.MemberID && touched.MemberID
                              ? "is-invalid solid-invalid"
                              : ""
                          }`}
                          classNamePrefix="select"
                          value={values.MemberID}
                          isSearchable
                          isClearable
                          name="MemberID"
                          placeholder="Chọn khách hàng"
                          onChange={(option) => {
                            setFieldValue("MemberID", option);
                          }}
                          menuPosition="fixed"
                          onBlur={handleBlur}
                          isDisabled={!isRating}
                        />
                      </div>
                      <div className="mb-3 last:mb-0">
                        <div className="mb-px text-gray-700">Nhân viên</div>
                        <SelectStaffsService
                          className={`select-control select-control-sm ${
                            errors.UserID && touched.UserID
                              ? "is-invalid solid-invalid"
                              : ""
                          }`}
                          classNamePrefix="select"
                          value={values.UserID}
                          isSearchable
                          isClearable
                          name="UserID"
                          placeholder="Chọn nhân viên"
                          onChange={(option) => {
                            setFieldValue("UserID", option);
                          }}
                          menuPosition="fixed"
                          onBlur={handleBlur}
                          isDisabled={!isRating}
                        />
                      </div>
                      <div className="mb-3.5 last:mb-0 flex">
                        <div
                          className="flex items-center gap-2 cursor-pointer"
                          onClick={() => {
                            isRating &&
                              setFieldValue(
                                "Status",
                                values.Status === "1" ? "0" : "1"
                              );
                          }}
                        >
                          <div
                            className={clsx(
                              "w-[18px] h-[18px] rounded-sm flex items-center justify-center",
                              values.Status === "1"
                                ? "bg-primary text-white"
                                : "bg-[#EBEDF3] text-[#EBEDF3]",
                              !isRating && "opacity-50"
                            )}
                            style={{
                              border: "1px solid #EBEDF3",
                            }}
                          >
                            ✓
                          </div>
                          <div
                            className={clsx(
                              values.Status === "1"
                                ? "text-danger"
                                : "text-gray-700"
                            )}
                          >
                            Chặn nhân viên
                          </div>
                        </div>
                      </div>
                      <div className="mb-3.5 last:mb-0">
                        <div className="mb-px text-gray-700">Cơ sở</div>
                        <SelectStocks
                          className={`select-control select-control-sm ${
                            errors.StockID && touched.StockID
                              ? "is-invalid solid-invalid"
                              : ""
                          }`}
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
                          isDisabled={!isRating}
                        />
                      </div>
                      <div className="mb-3.5 last:mb-0">
                        <div className="mb-px text-gray-700">
                          ID buổi dịch vụ
                        </div>
                        <NumericFormat
                          allowLeadingZeros
                          name="OSID"
                          value={values.OSID}
                          className={clsx(
                            "form-control !text-[14px] !rounded-[4px]",
                            errors?.OSID &&
                              touched?.OSID &&
                              "is-invalid solid-invalid"
                          )}
                          placeholder="Nhập ID"
                          onValueChange={(val) =>
                            setFieldValue("OSID", val.value)
                          }
                          autoComplete="off"
                          disabled={!isRating}
                        />
                      </div>
                      <div className="mb-3.5 last:mb-0">
                        <div className="mb-px text-gray-700">Dịch vụ</div>
                        <div>
                          <SelectRootService
                            className={`select-control select-control-sm ${
                              errors.OSJSON && touched.OSJSON
                                ? "is-invalid solid-invalid"
                                : ""
                            }`}
                            classNamePrefix="select"
                            value={values.OSJSON}
                            isSearchable
                            isClearable
                            name="OSJSON"
                            placeholder="Chọn dịch vụ"
                            onChange={(option) => {
                              setFieldValue("OSJSON", option);
                            }}
                            menuPosition="fixed"
                            onBlur={handleBlur}
                            isDisabled={!isRating}
                          />
                        </div>
                      </div>
                      <div className="mb-3.5 last:mb-0">
                        <div className="mb-px text-gray-700">Đánh giá</div>
                        <div>
                          <Select
                            classNamePrefix="select"
                            className="select-control select-control-md"
                            options={RatingList}
                            placeholder="Chọn đánh giá"
                            value={RatingList.find(
                              (x) => x.value === values.Value
                            )}
                            onChange={(value) =>
                              setFieldValue("Value", value?.value)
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
                            isDisabled={!isRating}
                          />
                        </div>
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
                              setFieldValue(
                                "FeedBackStatus",
                                value?.value || ""
                              )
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
                            isDisabled={!isRights}
                          />
                        </div>
                      </div>
                      <div className="mb-3.5 last:mb-0">
                        <div className="mb-px text-gray-700">
                          Ghi chú liên hệ khách hàng
                        </div>
                        <div>
                          <textarea
                            disabled={!isRights}
                            name="FeedBackDesc"
                            value={values.FeedBackDesc}
                            className={clsx(
                              "form-control !text-[14px] !rounded-[4px]",
                              errors?.FeedBackDesc &&
                                touched?.FeedBackDesc &&
                                "is-invalid solid-invalid"
                            )}
                            placeholder="Nhập ghi chú"
                            onChange={handleChange}
                            onBlur={handleBlur}
                            autoComplete="off"
                            rows={3}
                          ></textarea>
                        </div>
                      </div>

                      <div className="mb-3.5 last:mb-0">
                        <div className="mb-px text-gray-700">Mô tả</div>
                        <div>
                          <textarea
                            disabled={!isRating}
                            name="Desc"
                            value={values.Desc}
                            className={clsx(
                              "form-control !text-[14px] !rounded-[4px]",
                              errors?.Desc &&
                                touched?.Desc &&
                                "is-invalid solid-invalid"
                            )}
                            placeholder="Nhập mô tả"
                            onChange={handleChange}
                            onBlur={handleBlur}
                            autoComplete="off"
                            rows={3}
                          ></textarea>
                        </div>
                      </div>
                      <div className="mb-3.5 last:mb-0">
                        <div className="mb-px text-gray-700">Hình ảnh</div>

                        <FieldArray
                          name="PhotoJSON"
                          render={(arrayHelpers) => (
                            <div className="grid grid-cols-4 gap-3.5">
                              {values.PhotoJSON &&
                                values.PhotoJSON.length > 0 &&
                                values.PhotoJSON.map((images, index) => (
                                  <div
                                    className="relative cursor-pointer aspect-square"
                                    key={index}
                                    style={{
                                      border: "1px dashed #d1d3e0",
                                      borderRadius: "5px",
                                    }}
                                    onClick={() => {
                                      window?.top
                                        ?.open(
                                          toUrlServer(
                                            "/upload/image/" + images
                                          ),
                                          "_blank"
                                        )
                                        .focus();
                                    }}
                                  >
                                    <img
                                      alt={`Ảnh đánh giá ${index + 1}`}
                                      src={toUrlServer(
                                        "/upload/image/" + images
                                      )}
                                      className="w-full h-full object-contain rounded-[5px]"
                                    />
                                    {isRating && (
                                      <div
                                        className="absolute z-10 flex items-center justify-center w-[22px] h-[22px] bg-white rounded-full shadow-lg -top-2 -right-2 text-danger"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          arrayHelpers.remove(index);
                                        }} // remove a friend from the list
                                      >
                                        <svg
                                          xmlns="http://www.w3.org/2000/svg"
                                          fill="none"
                                          viewBox="0 0 24 24"
                                          strokeWidth="{1.5}"
                                          stroke="currentColor"
                                          className="w-4"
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
                                ))}
                              {(!isRights && !isRating) &&
                                (!values.PhotoJSON ||
                                  values.PhotoJSON.length === 0) && (
                                  <div className="col-span-4 mt-1.5 text-muted text-[14px]">
                                    Không có hình ảnh.
                                  </div>
                                )}
                              {(isRights || isRating) && (
                                <UploadImages
                                  isError={Boolean(
                                    errors.PhotoJSON && touched.PhotoJSON
                                  )}
                                  onChange={(val) => {
                                    if (val && val.length > 0) {
                                      for (let img of val) {
                                        arrayHelpers.push(img);
                                      }
                                    }
                                  }}
                                />
                              )}
                            </div>
                          )}
                        />
                        {errors.PhotoJSON && touched.PhotoJSON && (
                          <div className="text-danger text-[12px] mt-1.5">
                            {errors.PhotoJSON}
                          </div>
                        )}
                      </div>
                    </Modal.Body>
                    <Modal.Footer className="justify-content-between">
                      <div className="d-flex w-100">
                        <button
                          type="button"
                          className="mr-2 btn btn-sm btn-secondary"
                          onClick={onHide}
                        >
                          Hủy
                        </button>
                        {(isRights || isRating) && (
                          <button
                            type="submit"
                            className={`btn btn-sm btn-primary flex-1 ${
                              addEditMutation.isLoading
                                ? "spinner spinner-white spinner-right"
                                : ""
                            } w-auto my-0 mr-0 h-auto`}
                            disabled={addEditMutation.isLoading}
                          >
                            {initialValues?.ID ? "Lưu thay đổi" : "Thêm mới"}
                          </button>
                        )}
                      </div>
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

export default PickerRatingServiceAddEdit;
