import React from "react";
import { Field } from "formik";
import {
  calendarStatuses,
  getCalendarColorChannels,
  getCalendarContrastingColor,
  getCalendarStatusTextColor,
  isCalendarStatusColor,
} from "../../helpers/calendarStatusColors";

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
        {calendarStatuses.slice(0, 6).map(renderStatus)}
        <div className="font-size-minn font-weight-bold text-uppercase text-muted mb-10px mt-15px">
          Lịch thực hiện
        </div>
        {calendarStatuses.slice(6).map(renderStatus)}
      </div>
    </div>
  );
}

export default StatusList;
