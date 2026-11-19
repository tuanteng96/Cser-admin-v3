import { AsyncPaginate } from "react-select-async-paginate";
import CalendarCrud from "../../../App/modules/Calendar/_redux/CalendarCrud";
import { ServiceOptionColor } from "../../ModalCalendar/ServiceOptionColor";

const firstPage = { page: 1 };
const serviceComponents = { Option: ServiceOptionColor };

function SelectBookingService({ StockID, MemberID = "", ...props }) {
  const loadOptions = async (search, _loadedOptions, { page }) => {
    const result = await CalendarCrud.getRootServices({
      Key: search,
      StockID,
      MemberID,
      Pi: page,
    });
    const currentPage = Number(result?.pi ?? page);

    return {
      options: (result?.lst ?? []).map((item) => ({
        ...item,
        value: item.ID,
        label: item.IsRootPublic ? item.Title : `${item.Title} (Ẩn)`,
      })),
      hasMore: currentPage < Number(result?.pcount),
      additional: { page: currentPage + 1 },
    };
  };

  return (
    <AsyncPaginate
      key={`${MemberID}-${StockID}`}
      {...props}
      menuPosition="fixed"
      classNamePrefix="select"
      isClearable
      isSearchable
      debounceTimeout={500}
      placeholder="Chọn dịch vụ"
      loadOptions={loadOptions}
      additional={firstPage}
      noOptionsMessage={({ inputValue }) =>
        inputValue ? "Không tìm thấy dịch vụ" : "Không có dịch vụ"
      }
      components={serviceComponents}
    />
  );
}

export default SelectBookingService;
