import PropTypes from "prop-types";
import { isArray } from "lodash";
import { useSelector } from "react-redux";
import CalendarCrud from "../../../App/modules/Calendar/_redux/CalendarCrud";
import { toUrlServer } from "../../../helpers/AssetsHelpers";
import { AsyncPaginate } from "react-select-async-paginate";
import { components } from "react-select";
import clsx from "clsx";
import { ConvertViToEn } from "../../../helpers/TextHelpers";

SelectStaffsService.propTypes = {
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

function SelectStaffsService({
  onChange,
  value,
  isLoading,
  adv,
  StockID = "",
  MemberID = "",
  ...props
}) {
  const { posHasRight, posIsAllStocks, posPermissionStocks } = useSelector(
    ({ Auth }) => ({
      posHasRight: Auth?.rightsSum?.pos?.hasRight,
      posIsAllStocks: Auth?.rightsSum?.pos?.IsAllStock,
      posPermissionStocks: Auth?.rightsSum?.pos?.stocks,
    })
  );

  const loadOptionsStaffs = async (search) => {
    let obj = { All: true, StockID: StockID, key: "" };
    if (window?.top?.GlobalConfig?.Admin?.Feedbackpro) {
      obj["BlockMemberID"] = MemberID;
    }
    const { data } = await CalendarCrud.getStaffs(obj);
    const { Items } = {
      Items: data || [],
    };
    let newData = [];
    if (posHasRight && Items && isArray(Items)) {
      for (let key of Items) {
        const { group, groupid, text, id } = key;
        const index = newData.findIndex((item) => item.groupid === groupid);
        if (index > -1) {
          newData[index].options.push({
            label: key?.blocked ? text + " (Chặn)" : text,
            value: id,
            ...key,
            Thumbnail: toUrlServer("/images/user.png"),
            isDisabled: key?.blocked || false,
          });
        } else {
          const newItem = {};
          newItem.label = group;
          newItem.groupid = groupid;
          newItem.options = [
            {
              label: key?.blocked ? text + " (Chặn)" : text,
              value: id,
              ...key,
              Thumbnail: toUrlServer("/images/user.png"),
              isDisabled: key?.blocked || false,
            },
          ];
          newData.push(newItem);
        }
      }

      if (!posIsAllStocks) {
        newData = newData.filter(
          (o) =>
            posPermissionStocks &&
            posPermissionStocks.some((x) => x.ID === o.groupid)
        );
      }
    }
    return {
      options: newData.map((item) => ({
        ...item,
        options: item?.options
          ? item?.options
              .filter((option) =>
                ConvertViToEn(option.label)
                  .toLowerCase()
                  .includes(ConvertViToEn(search).toLowerCase())
              )
              .sort((a, b) => a?.source?.Order - b?.source?.Order)
          : [],
      })),
      hasMore: false,
    };
  };

  return (
    <AsyncPaginate
      styles={{
        option: (base, state) => ({
          ...base,
          color: state.isDisabled ? "#dc3545" : base.color, // text-danger
          backgroundColor: state.isFocused ? "#f8f9fa" : base.backgroundColor,
          cursor: state.isDisabled ? "not-allowed" : "pointer",
          opacity: state.isDisabled ? ".5" : "1",
        }),
      }}
      key={MemberID ? MemberID.toString() : "no-member"}
      debounceTimeout={500}
      classNamePrefix="select"
      loadOptions={loadOptionsStaffs}
      cacheOptions
      placeholder="Chọn nhân viên"
      value={value}
      onChange={onChange}
      noOptionsMessage={({ inputValue }) => "Không có nhân viên"}
      components={{
        Option: CustomOptionStaff,
      }}
      {...props}
    />
  );
}

export default SelectStaffsService;
