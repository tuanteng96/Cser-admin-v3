import React from "react";
import { Field } from "formik";
import {
  getCalendarColorChannels,
  getCalendarContrastingColor,
  getCalendarStatusTextColor,
  isCalendarStatusColor,
} from "../../helpers/calendarStatusColors";

const StatusArr = [
  {
    value: "XAC_NHAN",
    label: "Đã xác nhận",
    color: "#3699FF",
    bg: "#E1F0FF",
  },
  {
    value: "XAC_NHAN_TU_DONG",
    label: "Đặt lịch dự kiến",
    color: "#17C653",
    bg: "#E4FFED",
  },
  {
    value: "CHUA_XAC_NHAN",
    label: "Chưa xác nhận",
    color: "#FFA800",
    bg: "#FFF4DE",
  },
  {
    value: "KHACH_KHONG_DEN",
    label: "Khách không đến",
    color: "#F64E60",
    bg: "#FFE2E5",
  },
  {
    value: "TU_CHOI",
    label: "Khách hủy lịch",
    color: "#F64E60",
    bg: "#FFE2E5",
  },
  {
    value: "KHACH_DEN",
    label: "Khách có đến",
    color: "#8950FC",
    bg: "#EEE5FF",
  },
  {
    value: "DANG_THUC_HIEN",
    label: "Đang thực hiện",
    color: "#1bc5bd",
    bg: "#C9F7F5",
  },
  {
    value: "THUC_HIEN_XONG",
    label: "Thực hiện xong",
    color: "#92929e",
    bg: "#EBEDF3",
  },
];

export { StatusArr as calendarStatuses };

function getStatusPalette(status, color) {
  if (
    !isCalendarStatusColor(color) ||
    color.toLowerCase() === status.color.toLowerCase()
  ) {
    return { color: status.color, bg: status.bg, textColor: status.color };
  }

  const channels = getCalendarColorChannels(color);
  const background = channels.map((value) =>
    Math.round(255 * 0.84 + value * 0.16),
  );

  return {
    color,
    bg: `rgb(${background.join(", ")})`,
    textColor: getCalendarStatusTextColor(channels),
    tickColor: getCalendarContrastingColor(channels),
  };
}

const CheckBox = (props) => (
  <Field name={props.name}>
    {({ field, form }) => (
      <label
        className={`checkbox checkbox-circle ${props.isMargin ? "" : "mt-2"} ${
          props.tickColor ? "calendar-status-custom" : ""
        } m-0 py-10px px-12px`}
        style={{
          backgroundColor: props.bg,
          borderRadius: "2px",
          fontWeight: 600,
          "--calendar-status-tick": props.tickColor,
        }}
      >
        <input
          {...field}
          value={props.value}
          type="checkbox"
          checked={Boolean(field.value && field.value.includes(props.value))}
          onChange={() => {
            const set = new Set(field.value);
            if (set.has(props.value)) {
              set.delete(props.value);
            } else {
              set.add(props.value);
            }
            form.setFieldValue(field.name, Array.from(set));
            form.setFieldTouched(field.name, true);
          }}
        />
        <span
          className="rounded-circle"
          style={{
            background: props.color,
            boxShadow: props.tickColor
              ? "inset 0 0 0 1px rgba(24, 28, 50, .32)"
              : undefined,
          }}
        ></span>
        <div className="ml-2 font-size-smm" style={{ color: props.textColor }}>
          {props.label}
        </div>
      </label>
    )}
  </Field>
);

function StatusList({ statusColors }) {
  const renderStatus = (item, index) => (
    <CheckBox
      key={item.value}
      isMargin={index === 0}
      name="Status"
      label={item.label}
      value={item.value}
      {...getStatusPalette(item, statusColors?.[item.value])}
    />
  );

  return (
    <div className="mb-0 form-group form-group-ezs">
      <div className="py-8px">
        {StatusArr.slice(0, 6).map(renderStatus)}
        <div className="font-size-minn font-weight-bold text-uppercase text-muted mb-10px mt-15px">
          Lịch thực hiện
        </div>
        {StatusArr.slice(6).map(renderStatus)}
      </div>
    </div>
  );
}

export default StatusList;
