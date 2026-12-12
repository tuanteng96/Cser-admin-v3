import React from "react";
import { components } from "react-select";
import { FieldArray } from "formik";
import clsx from "clsx";
import { Plus, Trash2 } from "lucide-react";
import SelectBookingService from "../Select/SelectBookingService/SelectBookingService";
import SelectStaffsService2 from "../Select/SelectStaffsService2/SelectStaffsService2";
import SelectServiceBed from "../Select/SelectServiceBed/SelectServiceBed";
import "./ModalCalendar.css";

export const CustomOptionStaff = ({ children, ...props }) => {
  const { Thumbnail, label } = props.data;
  return (
    <components.Option {...props}>
      <div className="d-flex align-items-center">
        {Thumbnail && (
          <div className="mr-3 overflow-hidden w-20px h-20px rounded-circle d-flex align-items-center justify-content-center">
            <img className="w-100" src={Thumbnail} alt={label} />
          </div>
        )}

        {children}
      </div>
    </components.Option>
  );
};

// Dịch vụ theo từng khách của luồng Nola, dùng cho modal lịch và trang đặt lịch popup.
function NolaMemberServices({
  values,
  setFieldValue,
  resourceErrors,
  bufferAfterMinutes = 0,
}) {
  // Khi tắt cờ chỉ ẩn phần nhập; ExtraRooms đã lưu trước đó vẫn được giữ.
  const allowExtraRooms =
    window?.top?.GlobalConfig?.Admin?.Nola_chinhsachluongchitiet === true;

  return (
    <section className="px-6 py-4 booking-calendar booking-services border-top" aria-label="Dịch vụ theo khách hàng">
      <FieldArray
        name="MultipleMembers"
        render={(arrayHelpers) => (
          <div className="booking-customer-list">
            {Array.from(
              new Set(
                (values.MultipleMembers || []).map(
                  (item) => item.Index,
                ),
              ),
            ).map((customerIndex) => {
              const services = values.MultipleMembers.map(
                (item, index) => ({ item, index }),
              ).filter(
                ({ item }) => item.Index === customerIndex,
              );
              return (
                <div
                  className="booking-customer"
                  key={customerIndex}
                  role="group"
                  aria-label={`Khách hàng ${customerIndex + 1}`}
                >
                  <div className="booking-customer-header">
                    <div className="booking-customer-title">
                      <h4>Khách hàng {customerIndex + 1}</h4>
                    </div>
                    <button
                      type="button"
                      className="booking-delete-customer"
                      title={`Xóa khách hàng ${customerIndex + 1}`}
                      aria-label={`Xóa khách hàng ${customerIndex +
                        1}`}
                      onClick={() => {
                        setFieldValue(
                          "MultipleMembers",
                          values.MultipleMembers.filter(
                            (member) =>
                              member.Index !== customerIndex,
                          ).map((member) => ({
                            ...member,
                            Index:
                              member.Index > customerIndex
                                ? member.Index - 1
                                : member.Index,
                          })),
                        );
                      }}
                    >
                      <Trash2 size={16} aria-hidden="true" />
                    </button>
                  </div>
                  <div className="booking-customer-body">
                    <div
                      className={clsx(
                        "booking-service-list",
                        services.length > 1 &&
                          "booking-service-list--timeline",
                      )}
                    >
                      {services.map(
                        ({ item, index }, serviceIndex) => (
                          <div
                            className="booking-service"
                            key={index}
                          >
                            {services.length > 1 && (
                              <span
                                className="booking-service-number"
                                aria-hidden="true"
                              >
                                {serviceIndex + 1}
                              </span>
                            )}
                            <div className="booking-service-card">
                              {services.length > 1 && (
                                <div className="booking-service-heading">
                                  <span>
                                    Dịch vụ {serviceIndex + 1} ·{" "}
                                    {serviceIndex === 0
                                      ? "Thực hiện đầu tiên"
                                      : "Thực hiện tiếp theo"}
                                  </span>
                                  <button
                                    type="button"
                                    className="booking-delete-service"
                                    aria-label={`Xóa dịch vụ ${serviceIndex +
                                      1} của khách hàng ${item.Index +
                                      1}`}
                                    title="Xóa dịch vụ"
                                    onClick={() =>
                                      arrayHelpers.remove(index)
                                    }
                                  >
                                    <Trash2
                                      size={16}
                                      aria-hidden="true"
                                    />
                                  </button>
                                </div>
                              )}
                              <div className="booking-field">

                                <SelectBookingService
                                  StockID={values.StockID}
                                  MemberID={values.MemberID?.value || ""}
                                  inputId={`booking-service-${index}`}
                                  aria-label="Dịch vụ"
                                  className="select-control"
                                  value={item.RootIdS}
                                  onChange={(option) =>
                                    setFieldValue(
                                      `MultipleMembers[${index}].RootIdS`,
                                      option,
                                    )
                                  }
                                  name="MultipleMembers.RootIdS"
                                />
                              </div>
                              <div className="booking-assignment">
                                <div className="booking-field">

                                  <SelectStaffsService2
                                    StockID={values.StockID}
                                    BookDate={values.BookDate}
                                    inputId={`booking-staff-${index}`}
                                    aria-label="Nhân viên thực hiện"
                                    aria-invalid={Boolean(resourceErrors[index]?.UserServiceIDs)}
                                    aria-describedby={resourceErrors[index]?.UserServiceIDs ? `booking-staff-error-${index}` : undefined}
                                    MemberID={
                                      values.MemberID?.value ||
                                      ""
                                    }
                                    className={`select-control ${
                                      resourceErrors[index]?.UserServiceIDs
                                        ? "is-invalid solid-invalid"
                                        : ""
                                    }`}
                                    classNamePrefix="select"
                                    isLoading={false}
                                    isDisabled={false}
                                    isClearable
                                    isSearchable
                                    isMulti
                                    menuPosition="fixed"
                                    name={`MultipleMembers[${index}].UserServiceIDs`}
                                    value={item.UserServiceIDs}
                                    onChange={(option) =>
                                      setFieldValue(
                                        `MultipleMembers[${index}].UserServiceIDs`,
                                        option,
                                      )
                                    }
                                    placeholder="Chọn nhân viên"
                                    components={{
                                      Option: CustomOptionStaff,
                                    }}
                                    noOptionsMessage={({
                                      inputValue,
                                    }) =>
                                      !inputValue
                                        ? "Không có nhân viên"
                                        : "Không tìm thấy nhân viên"
                                    }
                                  />
                                  {resourceErrors[index]?.UserServiceIDs && (
                                    <div id={`booking-staff-error-${index}`} role="alert" className="booking-resource-error">{resourceErrors[index].UserServiceIDs}</div>
                                  )}
                                </div>
                                {window?.top?.GlobalConfig
                                  ?.Admin?.isRooms && (
                                  <div className="booking-field">

                                    <SelectServiceBed
                                      inputId={`booking-room-${index}`}
                                      aria-label="Giường / Phòng"
                                      aria-invalid={Boolean(resourceErrors[index]?.Room)}
                                      aria-describedby={resourceErrors[index]?.Room ? `booking-room-error-${index}` : undefined}
                                      StockID={values.StockID}
                                      className={clsx("select-control", resourceErrors[index]?.Room && "is-invalid solid-invalid")}
                                      classNamePrefix="select"
                                      isClearable
                                      isSearchable
                                      noOptionsMessage={({
                                        inputValue,
                                      }) =>
                                        !inputValue
                                          ? "Không có giường"
                                          : "Không tìm thấy giường"
                                      }
                                      value={item.Room}
                                      onChange={(option) => {
                                        setFieldValue(
                                          `MultipleMembers[${index}].Room`,
                                          option,
                                        );
                                        if (item.ExtraRooms) {
                                          setFieldValue(
                                            `MultipleMembers[${index}].ExtraRooms`,
                                            option
                                              ? item.ExtraRooms.filter(
                                                  (room) => room.value !== option.value,
                                                )
                                              : null,
                                          );
                                        }
                                      }}
                                      placeholder="Chọn giường"
                                    />
                                    {resourceErrors[index]?.Room && (
                                      <div id={`booking-room-error-${index}`} role="alert" className="booking-resource-error">{resourceErrors[index].Room}</div>
                                    )}
                                    {allowExtraRooms && (
                                      <>
                                        <div className="d-flex flex-wrap justify-content-between gap-x-3">
                                          <label className="booking-extra-toggle">
                                            <input
                                              type="checkbox"
                                              checked={Boolean(item.ExtraRooms)}
                                              disabled={!item.Room}
                                              onChange={(event) =>
                                                setFieldValue(
                                                  `MultipleMembers[${index}].ExtraRooms`,
                                                  event.target.checked ? [] : null,
                                                )
                                              }
                                            />
                                            <span>Dùng thêm giường</span>
                                          </label>
                                          <label className="booking-extra-toggle">
                                            <input
                                              type="checkbox"
                                              checked={Boolean(item.ExtraMinutes)}
                                              onChange={(event) =>
                                                setFieldValue(
                                                  `MultipleMembers[${index}].ExtraMinutes`,
                                                  event.target.checked,
                                                )
                                              }
                                            />
                                            <span>(+{bufferAfterMinutes} phút)</span>
                                          </label>
                                        </div>
                                        {item.ExtraRooms && (
                                          <>
                                            <SelectServiceBed
                                              inputId={`booking-extra-room-${index}`}
                                              classWrap="mt-2"
                                              aria-label="Giường dùng thêm"
                                              aria-invalid={Boolean(resourceErrors[index]?.ExtraRooms)}
                                              aria-describedby={resourceErrors[index]?.ExtraRooms ? `booking-extra-room-error-${index}` : undefined}
                                              StockID={values.StockID}
                                              className={clsx("select-control", resourceErrors[index]?.ExtraRooms && "is-invalid solid-invalid")}
                                              classNamePrefix="select"
                                              isMulti
                                              isClearable
                                              isSearchable
                                              filterOption={(option) =>
                                                option.value !== item.Room?.value
                                              }
                                              noOptionsMessage={({ inputValue }) =>
                                                !inputValue
                                                  ? "Không có giường"
                                                  : "Không tìm thấy giường"
                                              }
                                              value={item.ExtraRooms}
                                              onChange={(options) =>
                                                setFieldValue(
                                                  `MultipleMembers[${index}].ExtraRooms`,
                                                  options || [],
                                                )
                                              }
                                              placeholder="Chọn giường dùng thêm"
                                            />
                                            {resourceErrors[index]?.ExtraRooms && (
                                              <div id={`booking-extra-room-error-${index}`} role="alert" className="booking-resource-error">{resourceErrors[index].ExtraRooms}</div>
                                            )}
                                          </>
                                        )}
                                      </>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        ),
                      )}
                    </div>
                    <button
                      type="button"
                      className="booking-add-service"
                      aria-label={`Thêm dịch vụ cho khách hàng ${customerIndex +
                        1}`}
                      onClick={() => {
                        const { item, index } = services[
                          services.length - 1
                        ];
                        arrayHelpers.insert(index + 1, {
                          Index: customerIndex,
                          UserServiceIDs: null,
                          RootIdS: null,
                          Room: item.Room,
                        });
                      }}
                    >
                      <Plus size={16} aria-hidden="true" />
                      Thêm dịch vụ
                    </button>
                  </div>
                </div>
              );
            })}
            <button
              className="booking-add-customer"
              type="button"
              onClick={() => {
                const nextIndex =
                  values.MultipleMembers.reduce(
                    (maxIndex, item) =>
                      Math.max(maxIndex, item?.Index ?? -1),
                    -1,
                  ) + 1;
                arrayHelpers.push({
                  Index: nextIndex,
                  UserServiceIDs: null,
                  RootIdS: null,
                  Room: null,
                });
              }}
            >
              <Plus size={18} aria-hidden="true" />
              Thêm khách hàng
            </button>
          </div>
        )}
      />
    </section>
  );
}

export default NolaMemberServices;
