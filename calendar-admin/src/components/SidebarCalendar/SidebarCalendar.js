import React, { useContext, useEffect, useState } from "react";
import PropTypes from "prop-types";
import { components } from "react-select";
// import DatePicker from "react-datepicker";
import { Form, Formik, useFormikContext } from "formik";
import { useWindowSize } from "../../hooks/useWindowSize";
import StatusList from "./StatusList";
import AdvancedList from "./AdvancedList";
import PerfectScrollbar from "react-perfect-scrollbar";
import { AppContext } from "../../App/App";
import SelectStocksTelesale from "../Select/SelectStocksTelesale/SelectStocksTelesale";
import clsx from "clsx";

SidebarCalendar.propTypes = {
  onOpenModal: PropTypes.func,
  onSubmit: PropTypes.func,
  filters: PropTypes.object,
  loading: PropTypes.bool,
};
SidebarCalendar.defaultProps = {
  onOpenModal: null,
  onSubmit: null,
  filters: null,
  loading: false,
};

const perfectScrollbarOptions = {
  wheelSpeed: 2,
  wheelPropagation: false,
};

const Control = ({ children, ...props }) => {
  // @ts-ignore
  const { classIcon } = props.selectProps;

  return (
    <components.Control {...props}>
      <i
        className={classIcon}
        style={{ fontSize: "15px", color: "#5f6368", padding: "0 0 0 10px" }}
      ></i>
      {children}
    </components.Control>
  );
};

const ValueChangeListener = () => {
  const { submitForm, values } = useFormikContext();

  useEffect(() => {
    if (values.From && values.To) {
      submitForm();
    }
  }, [values, submitForm]);

  return null;
};

const initialDefault = {
  MemberID: null,
  StockID: 0,
  From: new Date(), //yyyy-MM-dd
  To: null, //yyyy-MM-dd,
  Status: null,
  UserServiceIDs: null,
};

function SidebarCalendar({
  onOpenModal,
  onSubmit,
  filters,
  loading,
  onOpenFilter,
  onHideFilter,
  isFilter,
  headerTitle,
  onOpenModalLock,
  onOpenModalRoom,
  isRooms,
  TagsList,
  statusColors,
}) {
  const [initialValues, setInitialValues] = useState(initialDefault);
  const { width } = useWindowSize();
  const { isTelesales } = useContext(AppContext);

  useEffect(() => {
    if (filters) {
      setInitialValues(filters);
    }
  }, [filters]);

  return (
    <div className="ezs-calendar__sidebar">
      {!window?.top?.GlobalConfig?.Admin?.newpos_an_nut && (
        <div className="header-sidebar p-15px">
          <div className="d-flex justify-content-between align-items-center">
            {!isTelesales && (
              <div className="d-flex w-xl-100">
                <button
                  className="bg-[#222] text-white !rounded-[4px] btn-sm h-[40px] px-15px w-100 hover:opacity-80"
                  type="button"
                  onClick={onOpenModal}
                >
                  {width > 1200 ? (
                    "Tạo đặt lịch mới"
                  ) : (
                    <i className="fal fa-plus !pr-0"></i>
                  )}
                </button>
              </div>
            )}
            <div className="d-xl-none align-items-center font-size-lg font-weight-bolder">
              {headerTitle}
            </div>
            <button
              className="p-0 btn btn-info h-40px d-xl-none w-45px"
              onClick={onOpenFilter}
            >
              <i className="p-0 fa-regular fa-magnifying-glass font-size-md"></i>
            </button>
          </div>
        </div>
      )}

      <div
        className={clsx("sidebar-bg", isFilter && "show")}
        onClick={onHideFilter}
      ></div>
      <Formik
        initialValues={initialValues}
        onSubmit={onSubmit}
        enableReinitialize
      >
        {(formikProps) => {
          const { values, setFieldValue, handleBlur } = formikProps;
          return (
            <Form
              className={clsx(
                "sidebar-body d-flex flex-column",
                isFilter && "show",
                window?.top?.GlobalConfig?.Admin?.newpos_an_nut && "mt-15px",
              )}
            >
              <PerfectScrollbar
                options={perfectScrollbarOptions}
                className="scroll"
                style={{ position: "relative", touchAction: "none" }}
              >
                <div className="px-15px">
                  {isTelesales && (
                    <div className="mb-0 form-group form-group-ezs">
                      <div>
                        <SelectStocksTelesale
                          noOptionsMessage={() => "không có sơ sở"}
                          classIcon="far fa-map-marker-alt"
                          classNamePrefix="select"
                          value={values.StockID}
                          components={{
                            Control,
                          }}
                          //isLoading={true}
                          //isDisabled={true}
                          isSearchable
                          //menuIsOpen={true}
                          name="StockID"
                          placeholder="Chọn cơ sở"
                          onChange={(option) => {
                            setFieldValue(
                              "StockID",
                              option ? option.value : "",
                            );
                          }}
                          menuPosition="fixed"
                          onBlur={handleBlur}
                          menuPortalTarget={document.body}
                        />
                      </div>
                    </div>
                  )}

                  <AdvancedList formikProps={formikProps} TagsList={TagsList} />
                  <StatusList statusColors={statusColors} />
                </div>
              </PerfectScrollbar>

              {width > 991 ? (
                <ValueChangeListener />
              ) : (
                <div className="sidebar-footer">
                  <div className="d-flex justify-content-between">
                    <button
                      type="submit"
                      className={`btn btn-primary btn-sm d-block ${
                        loading ? "spinner spinner-white spinner-right" : ""
                      } w-auto my-0 mr-0 h-auto`}
                      disabled={loading}
                    >
                      Tìm kiếm
                    </button>
                    <button
                      type="button"
                      className={`btn btn-secondary w-auto my-0 mr-0 h-auto`}
                      onClick={onHideFilter}
                    >
                      Đóng
                    </button>
                  </div>
                </div>
              )}
            </Form>
          );
        }}
      </Formik>
    </div>
  );
}

export default SidebarCalendar;
