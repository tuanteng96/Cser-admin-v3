import PropTypes from "prop-types";
import { isArray } from "lodash";
import { useSelector } from "react-redux";
import CalendarCrud from "../../../App/modules/Calendar/_redux/CalendarCrud";
import { toUrlServer } from "../../../helpers/AssetsHelpers";
import Select, { components } from "react-select";
import { useQuery } from "react-query";
import moment from "moment";
import clsx from "clsx";
import { ConvertViToEn } from "../../../helpers/TextHelpers";

SelectStaffsService2.propTypes = {
  onChange: PropTypes.func,
};

const CustomOptionStaff = (props) => {
  const { data, children } = props;
  const { Thumbnail, label } = data;

  // Option gốc
  const OriginalOption = components.Option;

  return (
    <OriginalOption {...props}>
      <div className={clsx("d-flex align-items-center")}>
        {Thumbnail && (
          <div className="overflow-hidden w-20px h-20px mr-8px rounded-circle d-flex align-items-center justify-content-center">
            <img className="w-100" src={Thumbnail} alt={label} />
          </div>
        )}
        {children}
      </div>
    </OriginalOption>
  );
};

function SelectStaffsService2({
  onChange,
  value,
  isLoading,
  isDisabled,
  adv,
  StockID = "",
  MemberID = "",
  BookDate,
  ...props
}) {
  const { posHasRight, posIsAllStocks, posPermissionStocks } = useSelector(
    ({ Auth }) => ({
      posHasRight: Auth?.rightsSum?.pos?.hasRight,
      posIsAllStocks: Auth?.rightsSum?.pos?.IsAllStock,
      posPermissionStocks: Auth?.rightsSum?.pos?.stocks,
    }),
  );
  const day =
    BookDate && moment(BookDate).isValid()
      ? moment(BookDate).format("YYYY-MM-DD")
      : "";
  const enabled = Boolean(day && StockID && posHasRight);
  const blockedMemberID = window?.top?.GlobalConfig?.Admin?.Feedbackpro
    ? MemberID
    : "";
  const {
    data: roster,
    isFetching: loadingRoster,
    error: rosterError,
  } = useQuery({
    queryKey: ["ServiceStaffRoster", StockID, day],
    queryFn: () =>
      CalendarCrud.getRoster({
        pi: 1,
        ps: 500,
        filter: { Status: "", Mon: moment(day).format("YYYY-MM"), StockID },
      }),
    enabled,
    staleTime: Infinity,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: false,
  });
  const {
    data: staffResponse,
    isFetching: loadingStaffs,
    error: staffError,
  } = useQuery({
    queryKey: ["ServiceStaffOptions", StockID, blockedMemberID],
    queryFn: () =>
      CalendarCrud.getStaffs({
        All: true,
        StockID,
        key: "",
        ...(blockedMemberID ? { BlockMemberID: blockedMemberID } : {}),
      }),
    enabled,
    staleTime: Infinity,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: false,
  });
  const scheduledIDs = new Set(
    (roster?.items || []).flatMap((item) =>
      (item?.Data?.Users || [])
        .filter((user) =>
          user.Dates?.some((date) => {
          if (!date.Date || moment(date.Date).format("YYYY-MM-DD") !== day) return false;
            const shifts = Array.isArray(date.WorkShiftType)
              ? date.WorkShiftType
              : date.WorkShiftType
              ? [date.WorkShiftType]
              : [];
            return shifts.some((shift) => shift?.TimeFrom && shift?.TimeTo);
          }),
        )
        .map((user) => String(user.UserID)),
    ),
  );
  // getStaffs chỉ trả nhân viên dịch vụ (roles=DV); roster xác định ngày có ca.
  const groups = new Map();
  const staffs = isArray(staffResponse?.data) ? staffResponse.data : [];
  staffs.forEach((staff) => {
    if (!posHasRight || !scheduledIDs.has(String(staff.id))) return;
    if (
      !posIsAllStocks &&
      !posPermissionStocks?.some(
        (stock) => String(stock.ID) === String(staff.groupid),
      )
    )
      return;
    if (!groups.has(staff.groupid))
      groups.set(staff.groupid, {
        label: staff.group,
        groupid: staff.groupid,
        options: [],
      });
    groups.get(staff.groupid).options.push({
      ...staff,
      label: staff.blocked ? staff.text + " (Chặn)" : staff.text,
      value: staff.id,
      Thumbnail: toUrlServer("/images/user.png"),
      isDisabled: staff.blocked || false,
    });
  });
  const options = [...groups.values()].map((group) => ({
    ...group,
    options: group.options.sort(
      (a, b) => (a?.source?.Order || 0) - (b?.source?.Order || 0),
    ),
  }));
  const error = rosterError || staffError;
  return (
    <>
      <Select
        styles={{
          option: (base, state) => ({
            ...base,
            color: state.isDisabled ? "#dc3545" : base.color,
            backgroundColor: state.isFocused ? "#f8f9fa" : base.backgroundColor,
            cursor: state.isDisabled ? "not-allowed" : "pointer",
            opacity: state.isDisabled ? ".5" : "1",
          }),
        }}
        classNamePrefix="select"
        placeholder="Chọn nhân viên"
        value={value}
        onChange={onChange}
        noOptionsMessage={() => "Không có nhân viên"}
        components={{ Option: CustomOptionStaff }}
        {...props}
        options={options}
        filterOption={(option, search) =>
          ConvertViToEn(option.label).includes(ConvertViToEn(search))
        }
        isLoading={isLoading || (enabled && (loadingRoster || loadingStaffs))}
        isDisabled={
          isDisabled ||
          !enabled ||
          loadingRoster ||
          loadingStaffs ||
          Boolean(error)
        }
      />
      {error && (
        <div role="alert" className="mt-1 text-danger">
          Không tải được danh sách nhân viên. {error.message}
        </div>
      )}
    </>
  );
}

export default SelectStaffsService2;
