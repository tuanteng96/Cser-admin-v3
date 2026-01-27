import React from "react";
import PropTypes from "prop-types";
import { Modal } from "react-bootstrap";
import { Form, Formik } from "formik";
import * as Yup from "yup";
import { useState, useEffect } from "react";
import Select, { components } from "react-select";
import { useQuery } from "react-query";
import CalendarCrud from "../../App/modules/Calendar/_redux/CalendarCrud";
import DatePicker from "react-datepicker";

const phoneRegExp = /^((\\+[1-9]{1,4}[ \\-]*)|(\\([0-9]{2,3}\\)[ \\-]*)|([0-9]{2,4})[ \\-]*)*?[0-9]{3,4}?[ \\-]*[0-9]{3,4}?$/;

const genderOptions = [
  {
    label: "Nam",
    value: "1",
  },
  {
    label: "Nữ",
    value: "0",
  },
];

const MemberSchema = Yup.object().shape({
  FullName: Yup.string().required("Vui lòng nhập họ tên khách hàng."),
  Phone: Yup.string()
    .required("Vui lòng nhập số điện thoại.")
    .when([], {
      is: () => window?.top?.GlobalConfig?.Admin?.valid_phone === true,
      then: (schema) =>
        schema
          .matches(phoneRegExp, "Số điện thoại không hợp lệ.")
          .min(10, "Số điện thoại không hợp lệ.")
          .max(11, "Số điện thoại không hợp lệ."),
      otherwise: (schema) => schema, // không check regex khi isPhone = false
    }),
});

function ModalCreateMember({ show, onHide, onSubmit, initialDefault }) {
  const [initialValues, setInitialValues] = useState({});

  useEffect(() => {
    setInitialValues(initialDefault);
  }, [initialDefault]);

  const { isLoading, data } = useQuery({
    queryKey: ["memberDataAdd"],
    queryFn: async () => {
      let { Sources } = await CalendarCrud.memberDataAdd();

      return Sources
        ? Sources.map((x) => ({
            label: x.text,
            value: x.text,
          }))
        : [];
    },
  });

  return (
    <Modal
      size="md"
      dialogClassName="modal-max-sm modal-content-right"
      show={show}
      onHide={onHide}
      scrollable={true}
    >
      <Formik
        initialValues={initialValues}
        validationSchema={MemberSchema}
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
                  Thông tin khách hàng
                </Modal.Title>
              </Modal.Header>
              <Modal.Body className="px-0 py-6">
                <div className="px-6 mb-4 form-group form-group-ezs last:!mb-0">
                  <label className="mb-1 d-none d-md-block">
                    Tên khách hàng
                  </label>
                  <input
                    className={`form-control ${
                      errors.FullName && touched.FullName
                        ? "is-invalid solid-invalid"
                        : ""
                    }`}
                    name="FullName"
                    value={values.FullName}
                    placeholder="Nhập họ tên"
                    onChange={handleChange}
                    onBlur={handleBlur}
                    autoComplete="off"
                  ></input>
                </div>
                <div className="px-6 mb-4 form-group form-group-ezs last:!mb-0">
                  <label className="mb-1 d-none d-md-block">
                    Số điện thoại
                  </label>
                  <input
                    className={`form-control ${
                      errors.Phone && touched.Phone
                        ? "is-invalid solid-invalid"
                        : ""
                    }`}
                    name="Phone"
                    value={values.Phone}
                    placeholder="Nhập số điện thoại"
                    onChange={handleChange}
                    onBlur={handleBlur}
                    autoComplete="off"
                  ></input>
                </div>
                {window?.top?.GlobalConfig?.Admin?.BookAddMore && (
                  <>
                    <div className="px-6 mb-4 form-group form-group-ezs last:!mb-0">
                      <label className="mb-1 d-none d-md-block">
                        Ngày sinh
                      </label>
                      <div className="relative">
                        <DatePicker
                          name="Birth"
                          selected={values.Birth ? new Date(values.Birth) : ""}
                          onChange={(date) => setFieldValue("Birth", date)}
                          onBlur={handleBlur}
                          className={`form-control ${
                            errors.Birth && touched.Birth
                              ? "is-invalid solid-invalid"
                              : ""
                          }`}
                          shouldCloseOnSelect={false}
                          dateFormat="dd/MM/yyyy"
                          placeholderText="DD/MM/YYYY"
                        />
                        <div className="absolute top-0 right-0 flex items-center justify-center w-12 h-full pointer-events-none text-muted">
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            fill="none"
                            viewBox="0 0 24 24"
                            strokeWidth={1.5}
                            stroke="currentColor"
                            className="w-6"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              d="M6.75 2.994v2.25m10.5-2.25v2.25m-14.252 13.5V7.491a2.25 2.25 0 0 1 2.25-2.25h13.5a2.25 2.25 0 0 1 2.25 2.25v11.251m-18 0a2.25 2.25 0 0 0 2.25 2.25h13.5a2.25 2.25 0 0 0 2.25-2.25m-18 0v-7.5a2.25 2.25 0 0 1 2.25-2.25h13.5a2.25 2.25 0 0 1 2.25 2.25v7.5m-6.75-6h2.25m-9 2.25h4.5m.002-2.25h.005v.006H12v-.006Zm-.001 4.5h.006v.006h-.006v-.005Zm-2.25.001h.005v.006H9.75v-.006Zm-2.25 0h.005v.005h-.006v-.005Zm6.75-2.247h.005v.005h-.005v-.005Zm0 2.247h.006v.006h-.006v-.006Zm2.25-2.248h.006V15H16.5v-.005Z"
                            />
                          </svg>
                        </div>
                      </div>
                    </div>
                    <div className="px-6 mb-4 form-group form-group-ezs last:!mb-0">
                      <label className="mb-1 d-none d-md-block">Địa chỉ</label>
                      <textarea
                        className={`form-control ${
                          errors.Address && touched.Address
                            ? "is-invalid solid-invalid"
                            : ""
                        }`}
                        name="Address"
                        value={values.Address}
                        placeholder="Nhập địa chỉ"
                        onChange={handleChange}
                        onBlur={handleBlur}
                        autoComplete="off"
                      ></textarea>
                    </div>
                    <div className="px-6 mb-4 form-group form-group-ezs last:!mb-0">
                      <label className="mb-1 d-none d-md-block">
                        Giới tính
                      </label>
                      <Select
                        isSearchable
                        isClearable
                        classNamePrefix="select"
                        className="select-control"
                        options={genderOptions}
                        placeholder="Chọn giới tính"
                        value={values.gender}
                        onChange={(value) => setFieldValue("gender", value)}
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
                    <div className="px-6 mb-4 form-group form-group-ezs last:!mb-0">
                      <label className="mb-1 d-none d-md-block">
                        Nguồn khách hàng
                      </label>
                      <Select
                        isLoading={isLoading}
                        isDisabled={isLoading}
                        isSearchable
                        isClearable
                        classNamePrefix="select"
                        className="select-control"
                        options={data || []}
                        placeholder="Chọn nguồn"
                        value={values.Source}
                        onChange={(value) => setFieldValue("Source", value)}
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
                  </>
                )}
                <div className="px-6 mb-4 form-group form-group-ezs last:!mb-0">
                  <div className="d-flex align-items-center justify-content-between">
                    <label className="mr-3">
                      <div>Tạo đặt lịch cho khách lẻ</div>
                      <div className="text-muted font-weight-light">
                        Mặc định sẽ tạo khách hàng mới
                      </div>
                    </label>
                    <span className="switch switch-sm switch-icon">
                      <label>
                        <input
                          type="checkbox"
                          name="PassersBy"
                          onChange={(evt) =>
                            setFieldValue("PassersBy", evt.target.checked)
                          }
                          onBlur={handleBlur}
                          checked={values.PassersBy}
                        />
                        <span />
                      </label>
                    </span>
                  </div>
                </div>
              </Modal.Body>
              <Modal.Footer className="justify-content-between">
                <div>
                  <button
                    type="submit"
                    className={`btn btn-sm btn-primary w-auto my-0 mr-2 h-auto`}
                    disabled={false}
                  >
                    Lưu thông tin
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-secondary"
                    onClick={onHide}
                  >
                    Đóng
                  </button>
                </div>
                <div></div>
              </Modal.Footer>
            </Form>
          );
        }}
      </Formik>
    </Modal>
  );
}

ModalCreateMember.propTypes = {
  show: PropTypes.bool,
  onHide: PropTypes.func,
  onSubmit: PropTypes.func,
};
ModalCreateMember.defaultProps = {
  show: false,
  onHide: null,
  onSubmit: null,
};

export default ModalCreateMember;
