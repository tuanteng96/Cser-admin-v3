import PropTypes from "prop-types";
import CalendarCrud from "../../../App/modules/Calendar/_redux/CalendarCrud";
import { AsyncPaginate } from "react-select-async-paginate";

SelectRootService.propTypes = {
  onChange: PropTypes.func,
};

function SelectRootService({
  onChange,
  value,
  isLoading,
  StockID = "",
  ...props
}) {
  const loadOptionsRoots = async (search, loadedOptions, { page }) => {
    const data = await CalendarCrud.getRootService({
      StockID: "",
      Type: "",
      Key: search,
      Catenames: "dich-vu",
      SkipIsRootPublic: "1",
      Pi: page,
      Ps: 50,
    });

    return {
      options: data?.Items
        ? data?.Items.map((item) => ({
            ...item,
            label: item.Title,
            value: item.ID,
          }))
        : [],
      hasMore: page < data.PCount,
      additional: {
        page: page + 1,
      },
    };
  };

  return (
    <AsyncPaginate
      debounceTimeout={500}
      classNamePrefix="select"
      loadOptions={loadOptionsRoots}
      cacheOptions
      placeholder="Chọn dịch vụ"
      value={value}
      onChange={onChange}
      noOptionsMessage={({ inputValue }) => "Không có dịch vụ"}
      additional={{
        page: 1,
      }}
      {...props}
    />
  );
}

export default SelectRootService;
