import { FieldArray, Form, Formik } from "formik";
import React, { useEffect, useState } from "react";
import { Modal, Nav, Tab } from "react-bootstrap";
import { Info, Palette, RotateCcw, SlidersHorizontal } from "lucide-react";
import CreatableSelect from "react-select/creatable";
import CalendarCrud from "../../App/modules/Calendar/_redux/CalendarCrud";
import { useMutation, useQueryClient } from "react-query";
import { toast } from "react-toastify";
import { ServiceOptionColor } from "../ModalCalendar/ServiceOptionColor";
import { AsyncPaginate } from "react-select-async-paginate";
import { NumericFormat } from "react-number-format";
import {
  calendarStatuses,
  hexColorPattern,
  isCalendarStatusColor,
} from "../../helpers/calendarStatusColors";
import "./PickerSettingCalendar.css";

const defaultTagColor = "#000000";

function getStatusColors(colors) {
  return Object.fromEntries(
    calendarStatuses.flatMap(({ value }) => {
      const color = colors?.[value];
      return isCalendarStatusColor(color)
        ? [[value, color.toUpperCase()]]
        : [];
    }),
  );
}

function PickerSettingCalendar({
  children,
  SettingCalendar,
  editStatusColors,
}) {
  const queryClient = useQueryClient();
  const hasDetailedSalaryPolicy =
    window.top?.GlobalConfig?.Admin?.Nola_chinhsachluongchitiet;

  const [visible, setVisible] = useState(false);
  const [activeTab, setActiveTab] = useState("general");
  const [initialValues, setInitialValues] = useState({
    Tags: [],
    OriginalServices: [],
    MaxBookingRate: 100,
    bufferAfterMinutes: "",
  });

  useEffect(() => {
    setInitialValues({
      ...SettingCalendar.data,
      ...(editStatusColors && {
        StatusColors: getStatusColors(SettingCalendar.data?.StatusColors),
      }),
      MaxBookingRate: SettingCalendar?.data?.MaxBookingRate ?? 100,
      bufferAfterMinutes: SettingCalendar?.data?.bufferAfterMinutes ?? "",
      Tags: SettingCalendar?.data?.Tags
        ? SettingCalendar.data.Tags.split(",").map((tag) => {
            const color = SettingCalendar.data.TagColors?.[tag];
            return {
              label: tag,
              value: tag,
              color: isCalendarStatusColor(color) ? color : "",
            };
          })
        : [],
    });
  }, [SettingCalendar.data, editStatusColors]);

  const onHide = () => {
    setVisible(false);
  };

  const onInvalid = (event) => {
    const field = event.target;
    const tab = field.closest("[data-settings-tab]")?.dataset.settingsTab;
    if (!tab || tab === activeTab) return;

    event.preventDefault();
    if (field === field.form.querySelector("input:invalid")) {
      setActiveTab(tab);
      requestAnimationFrame(() => field.reportValidity());
    }
  };

  const loadOptionsServices = async (inputValue) => {
    const filters = {
      Key: inputValue,
      StockID: 0,
      MemberID: "",
    };
    const { lst } = await CalendarCrud.getRootServices(filters);
    const dataResult = lst.map((item) => ({
      ...item,
      value: item.ID,
      label: item?.IsRootPublic ? item.Title : `${item.Title} (Ẩn)`,
    }));
    return {
      options: dataResult,
      hasMore: false,
    };
  };

  const updateMutation = useMutation({
    mutationFn: (body) => CalendarCrud.saveConfigName("ArticleRel", body),
  });

  const onSubmit = (values) => {
    updateMutation.mutate(
      {
        ...values,
        ...(editStatusColors && {
          StatusColors: getStatusColors(values.StatusColors),
        }),
        MaxBookingRate: Number(values.MaxBookingRate),
        bufferAfterMinutes: values?.bufferAfterMinutes
          ? Number(values?.bufferAfterMinutes)
          : "",
        Tags: values.Tags.map(({ value }) => value).join(","),
        TagColors: Object.fromEntries(
          values.Tags.flatMap(({ value, color }) =>
            isCalendarStatusColor(color) ? [[value, color]] : [],
          ),
        ),
      },
      {
        onError: () => {
          toast.error("Không lưu được cài đặt bảng lịch. Vui lòng thử lại.");
        },
        onSuccess: () => {
          onHide();
          queryClient
            .invalidateQueries({ queryKey: ["SettingCalendar"] })
            .then(() => {
              toast.success("Cập nhật thành công.");
            });
        },
      },
    );
  };

  return (
    <>
      {children({
        open: () => {
          setActiveTab("general");
          setVisible(true);
        },
      })}
      <Modal
        show={visible}
        onHide={onHide}
        centered
        scrollable
        dialogClassName="calendar-settings-dialog"
        aria-labelledby="calendar-settings-title"
      >
        <Formik
          initialValues={initialValues}
          onSubmit={onSubmit}
          enableReinitialize
        >
          {(formikProps) => {
            const {
              values,
              handleChange,
              handleBlur,
              setFieldValue,
            } = formikProps;
            return (
              <Tab.Container
                id="calendar-settings"
                activeKey={activeTab}
                onSelect={setActiveTab}
                transition={false}
              >
                <Form
                  className="h-100 d-flex flex-column"
                  onInvalid={onInvalid}
                >
                  <Modal.Header
                    className="open-close"
                    closeButton
                    closeLabel="Đóng cửa sổ cài đặt"
                  >
                    <Modal.Title id="calendar-settings-title" as="h2">
                      Cài đặt bảng lịch
                    </Modal.Title>
                  </Modal.Header>
                  {editStatusColors && (
                    <Nav
                      className="calendar-settings-tabs"
                      aria-label="Cài đặt bảng lịch"
                    >
                      <Nav.Link
                        eventKey="general"
                        as="button"
                        type="button"
                        tabIndex={activeTab === "general" ? 0 : -1}
                      >
                        <SlidersHorizontal size={16} aria-hidden="true" />
                        Cài đặt chung
                      </Nav.Link>
                      <Nav.Link
                        eventKey="colors"
                        as="button"
                        type="button"
                        tabIndex={activeTab === "colors" ? 0 : -1}
                      >
                        <Palette size={16} aria-hidden="true" />
                        Màu theo trạng thái
                      </Nav.Link>
                    </Nav>
                  )}
                  <Modal.Body>
                    <Tab.Content>
                      <Tab.Pane eventKey="general" data-settings-tab="general">
                        <div className="form-group">
                          <label
                            className="mb-1"
                            htmlFor="calendar-settings-tags"
                          >
                            Tags
                          </label>
                          <CreatableSelect
                            inputId="calendar-settings-tags"
                            className="select-control"
                            isMulti
                            options={[]}
                            classNamePrefix="select"
                            value={values.Tags}
                            onChange={(val) => {
                              setFieldValue("Tags", val || []);
                            }}
                            placeholder="Nhập tên tag"
                            menuPortalTarget={document.body}
                            menuPosition="fixed"
                            styles={{
                              menuPortal: (base) => ({
                                ...base,
                                zIndex: 9999,
                              }),
                            }}
                            noOptionsMessage={() =>
                              "Nhập tên tag bạn cần tạo ?"
                            }
                            formatCreateLabel={(inputValue) => (
                              <span className="text-primary">
                                Tạo mới "{inputValue}"
                              </span>
                            )}
                            onCreateOption={(inputValue) => {
                              let newOptions = [
                                ...values.Tags,
                                {
                                  label: inputValue,
                                  value: inputValue,
                                  color: "",
                                },
                              ];
                              setFieldValue("Tags", newOptions);
                            }}
                          />
                          {values.Tags.length > 0 && (
                            <table className="calendar-settings-table mt-3">
                              <caption className="sr-only">Màu theo tag</caption>
                              <thead>
                                <tr>
                                  <th scope="col">Tag</th>
                                  <th
                                    scope="col"
                                    className="text-center text-nowrap"
                                  >
                                    Dùng màu
                                  </th>
                                  <th scope="col" className="text-center">
                                    Màu
                                  </th>
                                </tr>
                              </thead>
                              <tbody>
                                {values.Tags.map((tag, index) => (
                                  <tr key={tag.value}>
                                    <th scope="row">{tag.label}</th>
                                    <td className="calendar-settings-swatch-cell">
                                      <label className="calendar-settings-tag-toggle">
                                        <input
                                          type="checkbox"
                                          name={`Tags[${index}].useColor`}
                                          aria-label={`Dùng màu cho tag ${tag.label}`}
                                          checked={Boolean(tag.color)}
                                          onChange={(event) =>
                                            setFieldValue(
                                              `Tags[${index}].color`,
                                              event.target.checked
                                                ? defaultTagColor
                                                : "",
                                            )
                                          }
                                        />
                                      </label>
                                    </td>
                                    <td className="calendar-settings-swatch-cell">
                                      <input
                                        type="color"
                                        className="calendar-settings-swatch"
                                        aria-label={`Chọn màu cho tag ${tag.label}`}
                                        name={`Tags[${index}].color`}
                                        value={tag.color || defaultTagColor}
                                        onChange={handleChange}
                                        onBlur={handleBlur}
                                        disabled={!tag.color}
                                      />
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          )}
                        </div>
                        <div className="mb-0 form-group">
                          <div>
                            <label
                              className="mb-1"
                              htmlFor="calendar-settings-services"
                            >
                              Màu theo dịch vụ
                            </label>
                            <FieldArray
                              name="OriginalServices"
                              render={(arrayHelpers) => (
                                <>
                                  <AsyncPaginate
                                    inputId="calendar-settings-services"
                                    menuPosition="fixed"
                                    isMulti
                                    className={`select-control`}
                                    classNamePrefix="select"
                                    isLoading={false}
                                    isDisabled={false}
                                    isClearable
                                    isSearchable
                                    //menuIsOpen={true}
                                    value={values.OriginalServices}
                                    onChange={(option) => {
                                      setFieldValue(
                                        "OriginalServices",
                                        option
                                          ? option.map((x) => ({
                                              ...x,
                                              color: x?.color || "#000000",
                                            }))
                                          : [],
                                      );
                                    }}
                                    name="OriginalServices"
                                    placeholder="Chọn dịch vụ"
                                    cacheOptions
                                    loadOptions={(v) => loadOptionsServices(v)}
                                    defaultOptions
                                    noOptionsMessage={({ inputValue }) =>
                                      !inputValue
                                        ? "Không có dịch vụ"
                                        : "Không tìm thấy dịch vụ"
                                    }
                                    components={{ Option: ServiceOptionColor }}
                                  />
                                </>
                              )}
                            />
                          </div>
                          {values.OriginalServices &&
                            values.OriginalServices.length > 0 && (
                              <div>
                                <table className="calendar-settings-table mt-3">
                                  <thead>
                                    <tr>
                                      <th scope="col">Dịch vụ</th>
                                      <th scope="col" className="text-center">
                                        Màu
                                      </th>
                                      <th scope="col">
                                        <span className="sr-only">
                                          Thao tác
                                        </span>
                                      </th>
                                    </tr>
                                  </thead>
                                  <FieldArray
                                    name="OriginalServices"
                                    render={(arrayHelpers) => (
                                      <tbody>
                                        {values.OriginalServices.map(
                                          (service, index) => (
                                            <tr key={index}>
                                              <th scope="row">
                                                {service.label}
                                              </th>
                                              <td className="calendar-settings-swatch-cell">
                                                <input
                                                  type="color"
                                                  className="calendar-settings-swatch"
                                                  aria-label={`Chọn màu cho ${service.label}`}
                                                  name={`OriginalServices[${index}].color`}
                                                  value={service.color}
                                                  onChange={handleChange}
                                                  onBlur={handleBlur}
                                                />
                                              </td>
                                              <td className="calendar-settings-swatch-cell">
                                                <button
                                                  onClick={() =>
                                                    arrayHelpers.remove(index)
                                                  }
                                                  type="button"
                                                  className="calendar-settings-remove"
                                                  aria-label={`Bỏ cài đặt màu cho ${service.label}`}
                                                >
                                                  <i
                                                    className="fas fa-trash-alt"
                                                    aria-hidden="true"
                                                  />
                                                </button>
                                              </td>
                                            </tr>
                                          ),
                                        )}
                                      </tbody>
                                    )}
                                  />
                                </table>
                              </div>
                            )}
                        </div>
                        {hasDetailedSalaryPolicy && (
                          <>
                            <div className="mt-4 mb-0 form-group">
                              <label htmlFor="MaxBookingRate" className="mb-1">
                                Tỉ lệ đặt lịch tối đa (%)
                              </label>
                              <NumericFormat
                                id="MaxBookingRate"
                                name="MaxBookingRate"
                                className="form-control !text-[14px] !rounded-[4px]"
                                placeholder="Nhập tỉ lệ đặt lịch tối đa"
                                inputMode="decimal"
                                allowNegative={false}
                                isAllowed={({ floatValue }) =>
                                  floatValue === undefined || floatValue <= 100
                                }
                                required
                                value={values.MaxBookingRate}
                                onValueChange={({ floatValue }) =>
                                  setFieldValue(
                                    "MaxBookingRate",
                                    floatValue ?? "",
                                  )
                                }
                                onBlur={handleBlur}
                              />
                            </div>
                          </>
                        )}
                        <div className="mt-4 mb-0 form-group">
                          <label htmlFor="bufferAfterMinutes" className="mb-1">
                            Thời gian đệm sau lịch (phút)
                          </label>
                          <NumericFormat
                            id="bufferAfterMinutes"
                            name="bufferAfterMinutes"
                            className="form-control !text-[14px] !rounded-[4px]"
                            placeholder="Nhập số phút"
                            inputMode="decimal"
                            allowNegative={false}
                            value={values.bufferAfterMinutes}
                            onValueChange={({ floatValue }) =>
                              setFieldValue(
                                "bufferAfterMinutes",
                                floatValue ?? "",
                              )
                            }
                            onBlur={handleBlur}
                          />
                        </div>
                      </Tab.Pane>
                      {editStatusColors && (
                        <Tab.Pane eventKey="colors" data-settings-tab="colors">
                          <div className="calendar-settings-color-tools">
                            <div className="calendar-settings-hint">
                              <Info size={16} aria-hidden="true" />
                              <div>
                                <p
                                  id="calendar-status-color-hint"
                                  className="mb-0"
                                >
                                  Chọn ô màu hoặc nhập mã HEX. Để trống để dùng
                                  màu mặc định.
                                </p>
                              </div>
                            </div>
                          </div>
                          <table
                            className="calendar-settings-table"
                            aria-labelledby="calendar-settings-tab-colors"
                          >
                            <thead>
                              <tr>
                                <th scope="col">Trạng thái</th>
                                <th scope="col" className="text-center">
                                  Màu
                                </th>
                                <th scope="col">Mã HEX</th>
                              </tr>
                            </thead>
                            <tbody>
                              {calendarStatuses.map(
                                ({ value, label, color }) => {
                                  const name = `StatusColors.${value}`;
                                  const id = `calendar-color-${value}`;
                                  const selectedColor =
                                    values.StatusColors?.[value] || "";
                                  const isValid =
                                    !selectedColor ||
                                    isCalendarStatusColor(selectedColor);

                                  return (
                                    <tr key={value}>
                                      <th scope="row">
                                        <label htmlFor={id} className="mb-0">
                                          {label}
                                        </label>
                                      </th>
                                      <td className="calendar-settings-swatch-cell">
                                        <input
                                          type="color"
                                          aria-label={`Chọn màu cho ${label}`}
                                          className="calendar-settings-swatch"
                                          value={
                                            selectedColor && isValid
                                              ? selectedColor
                                              : color
                                          }
                                          onChange={(event) =>
                                            setFieldValue(
                                              name,
                                              event.target.value.toUpperCase(),
                                            )
                                          }
                                        />
                                      </td>
                                      <td className="calendar-settings-hex-cell">
                                        <input
                                          id={id}
                                          name={name}
                                          type="text"
                                          autoComplete="off"
                                          spellCheck={false}
                                          maxLength={7}
                                          className="calendar-settings-hex"
                                          placeholder={color.toUpperCase()}
                                          pattern={hexColorPattern}
                                          aria-invalid={!isValid}
                                          aria-describedby={
                                            isValid
                                              ? "calendar-status-color-hint"
                                              : `${id}-error`
                                          }
                                          value={selectedColor}
                                          onChange={handleChange}
                                        />
                                        {!isValid && (
                                          <small
                                            id={`${id}-error`}
                                            className="calendar-settings-field-error"
                                          >
                                            Dùng dạng #RRGGBB.
                                          </small>
                                        )}
                                      </td>
                                    </tr>
                                  );
                                },
                              )}
                            </tbody>
                          </table>
                        </Tab.Pane>
                      )}
                    </Tab.Content>
                  </Modal.Body>
                  <Modal.Footer>
                    {editStatusColors && activeTab === "colors" && (
                      <button
                        type="button"
                        className="btn calendar-settings-close calendar-settings-reset"
                        onClick={() => setFieldValue("StatusColors", {})}
                        disabled={
                          updateMutation.isLoading ||
                          !Object.values(values.StatusColors || {}).some(
                            Boolean,
                          )
                        }
                      >
                        <RotateCcw size={15} aria-hidden="true" />
                        Khôi phục mặc định
                      </button>
                    )}
                    <div className="calendar-settings-actions">
                      {!SettingCalendar.isFetched && (
                        <span className="text-muted mr-auto" role="status">
                          Đang tải cài đặt…
                        </span>
                      )}
                      {SettingCalendar.isError && (
                        <span className="text-danger mr-auto" role="alert">
                          Không tải được cài đặt.{" "}
                          <button
                            type="button"
                            className="btn btn-link p-0"
                            onClick={() => SettingCalendar.refetch()}
                          >
                            Thử lại
                          </button>
                        </span>
                      )}
                      <button
                        type="button"
                        className="btn calendar-settings-close"
                        onClick={onHide}
                      >
                        Đóng
                      </button>
                      <button
                        type="submit"
                        className={`btn btn-primary calendar-settings-save ${
                          updateMutation.isLoading
                            ? "spinner spinner-white spinner-right"
                            : ""
                        }`}
                        disabled={
                          updateMutation.isLoading ||
                          !SettingCalendar.isFetched ||
                          SettingCalendar.isError
                        }
                      >
                        {updateMutation.isLoading ? "Đang lưu…" : "Cập nhật"}
                      </button>
                    </div>
                  </Modal.Footer>
                </Form>
              </Tab.Container>
            );
          }}
        </Formik>
      </Modal>
    </>
  );
}

export default PickerSettingCalendar;
