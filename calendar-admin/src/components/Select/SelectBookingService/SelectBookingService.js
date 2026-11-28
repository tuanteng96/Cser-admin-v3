import { useRef } from "react";
import { AsyncPaginate, useAsyncPaginate } from "react-select-async-paginate";
import CalendarCrud from "../../../App/modules/Calendar/_redux/CalendarCrud";
import { ServiceOptionColor } from "../../ModalCalendar/ServiceOptionColor";

const firstPage = { page: 1 };
const serviceComponents = { Option: ServiceOptionColor };

function useServiceOptions(params, cacheUniqs) {
  const failedSearches = useRef(new Set());
  const result = useAsyncPaginate(
    {
      ...params,
      loadOptions: async (search, ...args) => {
        try {
          return await params.loadOptions(search, ...args);
        } catch (error) {
          failedSearches.current.add(search);
          throw error;
        }
      },
    },
    cacheUniqs,
  );
  const hasLoadError =
    result.isFirstLoad && failedSearches.current.has(result.inputValue);

  return {
    ...result,
    isLoading:
      result.isLoading ||
      (result.menuIsOpen && result.isFirstLoad && !hasLoadError),
    noOptionsMessage: hasLoadError
      ? () => "Không tải được dịch vụ. Hãy thử tìm bằng từ khóa khác."
      : params.noOptionsMessage,
  };
}

function SelectBookingService({
  StockID,
  MemberID = "",
  paginate = true,
  debounceTimeout = 500,
  ...props
}) {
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
      hasMore: paginate && currentPage < Number(result?.pcount),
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
      debounceTimeout={debounceTimeout}
      placeholder="Chọn dịch vụ"
      loadOptions={loadOptions}
      useAsyncPaginate={useServiceOptions}
      additional={firstPage}
      loadingMessage={() => "Đang tải dịch vụ…"}
      noOptionsMessage={({ inputValue }) =>
        inputValue ? "Không tìm thấy dịch vụ" : "Không có dịch vụ"
      }
      components={serviceComponents}
    />
  );
}

export default SelectBookingService;
