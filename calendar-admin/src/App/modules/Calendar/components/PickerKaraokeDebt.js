import { useRef, useState } from "react";
import { ArrowRight, ChevronDown, Filter, Search } from "lucide-react";
import moment from "moment";
import { NumericFormat } from "react-number-format";
import { useQuery } from "react-query";
import Select from "react-select";
import { AsyncPaginate } from "react-select-async-paginate";
import { isDevCode } from "../../../../helpers/DevHelpers";
import CalendarCrud from "../_redux/CalendarCrud";

const pageSize = 20;
const debtRange = {
  TypeAdvanced: 4,
  OrderAmountsCondt: "1",
  OrderAmountsPayableFrom: "1",
  OrderAmountsPayableTo: "1000000000",
  OrderAmounts: "1,1000000000"
};
const dateOptions = [
  ["today", "Hôm nay"],
  ["yesterday", "Hôm qua"],
  ["isoWeek", "Tuần này"],
  ["month", "Tháng này"],
  ["year", "Năm nay"],
  ["custom", "Tùy chọn ngày"]
].map(([value, label]) => ({ value, label }));
const birthdayOptions = [
  ...Array.from({ length: 12 }, (_, index) => ({
    label: `Tháng ${index + 1}`,
    value: String(index + 1)
  })),
  { label: "Tự nhập ngày/tháng/năm", value: "custom" }
];
const amountColumns = [
  ["no", "Nợ", "!text-danger", "sm:!w-[14%]"],
  ["da_chi_tieu", "Đã chi tiêu", "!text-success-hover", "sm:!w-[14%]"],
  ["nap_vi", "Ví", "", "sm:!w-[8%]"]
];
const money = new Intl.NumberFormat("vi-VN");
const fieldClass =
  "form-control !h-11 !rounded !border-gray-400 !bg-white !text-[14px] focus:!border-primary";
const selectProps = {
  className: "select-control",
  classNamePrefix: "select",
  menuPosition: "fixed",
  styles: { menuPortal: base => ({ ...base, zIndex: 1060 }) },
  noOptionsMessage: () => "Không có dữ liệu"
};

function createdDateRange(preset, from, to) {
  if (preset === "custom") {
    return [from, to]
      .filter(Boolean)
      .map(date => moment(date).format("DD/MM/YYYY"))
      .join(",");
  }
  if (!preset) return "";
  const date = moment().subtract(preset === "yesterday" ? 1 : 0, "day");
  const unit = preset === "today" || preset === "yesterday" ? "day" : preset;
  return [date.clone().startOf(unit), date.endOf(unit)]
    .map(value => value.format("DD/MM/YYYY"))
    .join(",");
}

function readJSON(value) {
  if (typeof value !== "string") return value;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

function DebtCustomerRow({ customer }) {
  const name = customer.FullName || "Khách hàng";
  const words = name
    .replace(/\([^)]*\)/g, "")
    .trim()
    .split(/\s+/);
  const initials = (
    words[0].charAt(0) +
    (words.length > 1 ? words[words.length - 1].charAt(0) : "")
  ).toUpperCase();
  const stock = readJSON(customer.ByStockJSON)?.Title;
  const groups = readJSON(customer.GroupJSON);
  const groupNames = Array.isArray(groups)
    ? groups
        .map(group => group?.Title)
        .filter(Boolean)
        .join(", ")
    : "";
  const photoBase = isDevCode() ? process.env.REACT_APP_API_URL || "" : "";
  const [photoFailed, setPhotoFailed] = useState(false);

  return (
    <tr className="sm:!h-[85px] [&>td]:!border-b [&>td]:!border-gray-200 last:[&>td]:!border-b-0">
      <td className="!border-r !p-3.5 sm:!px-4">
        <div className="!flex !items-center !gap-3">
          {customer.Photo && !photoFailed ? (
            <img
              alt=""
              width={48}
              height={48}
              loading="lazy"
              className="!h-12 !w-12 !shrink-0 !rounded-full !object-cover"
              src={photoBase + "/upload/image/" + customer.Photo}
              onError={() => setPhotoFailed(true)}
            />
          ) : (
            <span
              aria-hidden="true"
              className="!flex !h-12 !w-12 !shrink-0 !items-center !justify-center !rounded-full !bg-primary-light !font-semibold !text-primary-hover"
            >
              {initials}
            </span>
          )}
          <div className="!min-w-0">
            <div className="!break-words !font-semibold">{name}</div>
            <div className="!mt-1 !inline-flex !flex-wrap !items-center !gap-x-2 !break-words !rounded !bg-primary-light !px-2 !py-0.5 !text-[13px] !tabular-nums !text-primary-hover">
              #{customer.ID}
              {customer.MobilePhone && (
                <span className="!inline-flex !items-center !gap-2">
                  <span aria-hidden="true" className="!h-1 !w-1 !rounded-full !bg-primary" />
                  {customer.MobilePhone}
                </span>
              )}
            </div>
            <div className="!mt-1 !break-words !text-xs !text-gray-700 sm:!hidden">
              {[groupNames, stock].filter(Boolean).join(" · ")}
            </div>
          </div>
        </div>
      </td>
      <td className="!hidden !border-r !px-3 !py-3.5 sm:!table-cell">
        {groupNames && (
          <div className="!mb-1 !inline-block !break-words !rounded !border !border-slate-200 !bg-light !px-2 !py-1 !text-[11px] !font-medium !text-slate-700">
            {groupNames}
          </div>
        )}
        <div className="!break-words !font-medium">{stock || "—"}</div>
      </td>
      {amountColumns.map(([key, , color]) => (
        <td
          key={key}
          className={
            "!border-r !px-2 !py-3.5 !text-left !text-[13px] !font-semibold !tabular-nums sm:!break-words sm:!px-3 sm:!text-[15px] " +
            color
          }
        >
          {money.format(customer.Present?.[key] || 0)}
        </td>
      ))}
      <td className="!sticky !right-0 !border-l !bg-white !px-2 !text-center">
        <a
          href={`/admin/?mdl=store&act=sell#mp:${encodeURIComponent(
            customer.ID
          )}:event:debts`}
          target="_top"
          aria-label={`Mở công nợ của ${name} (#${customer.ID})`}
          className="!inline-flex !h-11 !w-11 !items-center !justify-center !rounded-lg !border !border-gray-400 !text-slate-900 !shadow-sm hover:!bg-light focus-visible:!ring-2 focus-visible:!ring-primary"
        >
          <ArrowRight size={20} aria-hidden="true" />
        </a>
      </td>
    </tr>
  );
}

export default function PickerKaraokeDebt({ stockID, stockOptions }) {
  const [stocks, setStocks] = useState(() =>
    stockOptions
      .filter(stock => String(stock.value) === String(stockID))
      .slice(0, 1)
  );
  const [groups, setGroups] = useState([]);
  const [groupError, setGroupError] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const filterToggle = useRef(null);
  const [birthday, setBirthday] = useState("");
  const [datePreset, setDatePreset] = useState("");
  const [rangeError, setRangeError] = useState("");
  const [dateError, setDateError] = useState("");
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState(() => ({
    ...debtRange,
    StockIDs: (stocks.length ? stocks : stockOptions)
      .map(stock => stock.value)
      .join(",")
  }));
  const { data, isFetching, isLoading, isError, refetch } = useQuery({
    queryKey: ["KaraokeMemberDebts", stockID, filters, page],
    queryFn: async ({ signal }) => {
      const result = await CalendarCrud.getMemberDebts(
        { ...filters, Pi: page, Ps: pageSize },
        stockID,
        signal
      );
      if (
        !result ||
        result.error ||
        (!Array.isArray(result.Lst) && Number(result.Total) !== 0)
      ) {
        throw new Error("Không tải được danh sách công nợ");
      }
      return result;
    },
    keepPreviousData: true,
    staleTime: 0
  });

  const total = Number(data?.Total) || 0;
  const pageCount = Math.max(
    1,
    Number(data?.pCount ?? data?.PCount) || Math.ceil(total / pageSize)
  );
  const rows = data?.Lst ?? [];

  async function loadGroups(search) {
    try {
      const result = await CalendarCrud.getMemberGroups(search, stockID);
      if (!Array.isArray(result?.data))
        throw new Error("Không tải được nhóm thành viên");
      setGroupError(false);
      return {
        options: result.data.map(({ id, text }) => ({
          label: text,
          value: id
        })),
        hasMore: false
      };
    } catch {
      setGroupError(true);
      throw new Error("Không tải được nhóm thành viên");
    }
  }

  function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const from =
      form.get("debtFrom").replace(/\./g, "") ||
      debtRange.OrderAmountsPayableFrom;
    const to =
      form.get("debtTo").replace(/\./g, "") || debtRange.OrderAmountsPayableTo;
    if (Number(from) > Number(to)) {
      setRangeError("Số tiền đến phải lớn hơn hoặc bằng số tiền từ.");
      return;
    }
    setRangeError("");
    const createdFrom = form.get("createdFrom");
    const createdTo = form.get("createdTo");
    if (datePreset === "custom" && createdFrom > createdTo) {
      setDateError("Đến ngày phải từ ngày bắt đầu trở đi.");
      return;
    }
    setDateError("");

    const nextFilters = {
      ...debtRange,
      Key: form.get("keyword").trim(),
      StockIDs: (stocks.length ? stocks : stockOptions)
        .map(stock => stock.value)
        .join(","),
      GroupIDs: groups.map(group => group.value).join(","),
      BirthDate:
        birthday === "custom"
          ? ["birthDay", "birthMonth", "birthYear"]
              .map(key => form.get(key))
              .filter(Boolean)
              .map(part => part.padStart(2, "0"))
              .join("/")
          : birthday,
      CreateDate: createdDateRange(datePreset, createdFrom, createdTo),
      OrderAmountsPayableFrom: from,
      OrderAmountsPayableTo: to,
      OrderAmounts: [from, to].join(",")
    };
    setPage(1);
    setFilters(nextFilters);
    if (showFilters) filterToggle.current?.focus();
    setShowFilters(false);
    if (page === 1 && JSON.stringify(nextFilters) === JSON.stringify(filters))
      refetch();
  }

  return (
    <div className="!flex !min-h-0 !flex-1 !flex-col !gap-4 !overflow-auto !overscroll-contain !bg-[#F5F7FB] !p-3 lg:!flex-row lg:!overflow-hidden lg:!p-5">
      <form
        onSubmit={submit}
        className="!flex !shrink-0 !flex-col !rounded-lg !border !border-slate-200 !bg-white lg:!w-[340px] xl:!w-[370px]"
      >
        <div className="!flex !items-center !justify-between !gap-2 !border-b !border-slate-200 !px-4 !py-4">
          <h3 className="!m-0 !hidden !items-center !gap-2 !text-sm !font-semibold !uppercase !text-primary-hover lg:!flex">
            <Filter size={17} aria-hidden="true" />
            Bộ lọc tìm kiếm
          </h3>
          <button
            type="button"
            ref={filterToggle}
            aria-expanded={showFilters}
            aria-controls="karaoke-debt-filters"
            className="!flex !min-h-[44px] !items-center !gap-2 !bg-transparent !text-sm !font-semibold !uppercase !text-primary-hover focus-visible:!ring-2 focus-visible:!ring-primary lg:!hidden"
            onClick={() => setShowFilters(!showFilters)}
          >
            <Filter size={17} aria-hidden="true" />
            Bộ lọc tìm kiếm
            <ChevronDown size={16} aria-hidden="true" />
          </button>
          <span role="status" className="!shrink-0 !text-[13px] !text-gray-700">
            {money.format(total)} kết quả
          </span>
        </div>

        <div
          id="karaoke-debt-filters"
          className={
            "!min-h-0 !space-y-4 !p-4 [&_label]:!text-[14px] lg:!block lg:!flex-1 lg:!overflow-auto " +
            (showFilters ? "" : "!hidden")
          }
        >
          <div>
            <label htmlFor="karaoke-debt-keyword">Từ khóa tìm kiếm</label>
            <div className="!relative">
              <Search
                size={18}
                aria-hidden="true"
                className="!pointer-events-none !absolute !left-3 !top-3 !text-gray-600"
              />
              <input
                id="karaoke-debt-keyword"
                name="keyword"
                autoComplete="off"
                placeholder="Nhập tên hoặc số điện thoại…"
                className={fieldClass + " !pl-10"}
              />
            </div>
          </div>
          <div>
            <label htmlFor="karaoke-debt-stocks">Cơ sở / Chi nhánh</label>
            <Select
              {...selectProps}
              inputId="karaoke-debt-stocks"
              isMulti
              options={stockOptions}
              value={stocks}
              onChange={setStocks}
              placeholder="Chọn cơ sở…"
            />
          </div>
          <div>
            <label htmlFor="karaoke-debt-groups">Nhóm thành viên</label>
            <AsyncPaginate
              {...selectProps}
              inputId="karaoke-debt-groups"
              isMulti
              value={groups}
              onChange={setGroups}
              loadOptions={loadGroups}
              debounceTimeout={350}
              placeholder="Chọn nhóm thành viên…"
            />
            {groupError && (
              <p role="alert" className="!mt-1 !text-sm !text-danger">
                Không tải được nhóm. Mở lại danh sách hoặc nhập từ khóa để thử
                lại.
              </p>
            )}
          </div>
          <div>
            <label htmlFor="karaoke-debt-birthday">Sinh nhật</label>
            <Select
              {...selectProps}
              inputId="karaoke-debt-birthday"
              options={birthdayOptions}
              value={birthdayOptions.find(option => option.value === birthday) ?? null}
              onChange={option => setBirthday(option?.value ?? "")}
              placeholder="Chọn tháng sinh nhật…"
              isClearable
            />
            {birthday === "custom" && (
              <div className="!mt-2 !grid !grid-cols-3 !gap-2">
                <input
                  aria-label="Ngày sinh"
                  name="birthDay"
                  type="number"
                  min="1"
                  max="31"
                  placeholder="Ngày"
                  className={fieldClass}
                />
                <input
                  aria-label="Tháng sinh"
                  name="birthMonth"
                  type="number"
                  min="1"
                  max="12"
                  placeholder="Tháng"
                  className={fieldClass}
                />
                <input
                  aria-label="Năm sinh"
                  name="birthYear"
                  type="number"
                  min="1900"
                  max={moment().year()}
                  placeholder="Năm"
                  className={fieldClass}
                />
              </div>
            )}
          </div>
          <div>
            <label htmlFor="karaoke-debt-created">Ngày tạo</label>
            <Select
              {...selectProps}
              inputId="karaoke-debt-created"
              options={dateOptions}
              value={dateOptions.find(option => option.value === datePreset) ?? null}
              onChange={option => setDatePreset(option?.value ?? "")}
              placeholder="Chọn ngày…"
              isClearable
            />
            {datePreset === "custom" && (
              <>
                <div className="!mt-2 !grid !grid-cols-1 !gap-2 sm:!grid-cols-2 lg:!grid-cols-1 xl:!grid-cols-2">
                  <label className="!m-0">
                    Từ ngày
                    <input
                      name="createdFrom"
                      type="date"
                      className={fieldClass}
                      required
                    />
                  </label>
                  <label className="!m-0">
                    Đến ngày
                    <input
                      name="createdTo"
                      type="date"
                      className={fieldClass}
                      required
                    />
                  </label>
                </div>
                {dateError && (
                  <p role="alert" className="!mb-0 !mt-2 !text-sm !text-danger">
                    {dateError}
                  </p>
                )}
              </>
            )}
          </div>

          <div role="group" aria-labelledby="karaoke-debt-amount" className="!rounded-lg !border !border-slate-200 !bg-light !p-3">
            <h4 id="karaoke-debt-amount" className="!mb-3 !mt-0 !text-[14px] !font-semibold">
              Theo công nợ
            </h4>
            <div className="!grid !grid-cols-2 !gap-3">
              <label className="!m-0 !flex !min-w-0 !flex-col !gap-1">
                Số tiền từ
                <NumericFormat
                  name="debtFrom"
                  thousandSeparator="."
                  decimalSeparator=","
                  decimalScale={0}
                  allowNegative={false}
                  inputMode="numeric"
                  defaultValue={debtRange.OrderAmountsPayableFrom}
                  aria-invalid={Boolean(rangeError)}
                  aria-describedby={rangeError ? "karaoke-debt-range-error" : undefined}
                  className={fieldClass + " !min-w-0 !px-2 !tabular-nums"}
                />
              </label>
              <label className="!m-0 !flex !min-w-0 !flex-col !gap-1">
                Số tiền đến
                <NumericFormat
                  name="debtTo"
                  thousandSeparator="."
                  decimalSeparator=","
                  decimalScale={0}
                  allowNegative={false}
                  inputMode="numeric"
                  defaultValue={debtRange.OrderAmountsPayableTo}
                  aria-invalid={Boolean(rangeError)}
                  aria-describedby={rangeError ? "karaoke-debt-range-error" : undefined}
                  className={fieldClass + " !min-w-0 !px-2 !tabular-nums"}
                />
              </label>
            </div>
            {rangeError && (
              <p id="karaoke-debt-range-error" role="alert" className="!mb-0 !mt-2 !text-sm !text-danger">
                {rangeError}
              </p>
            )}
          </div>
        </div>

        <div className={"!border-t !border-slate-200 !p-4 lg:!block " + (showFilters ? "" : "!hidden")}>
          <button
            type="submit"
            disabled={isFetching}
            className="!flex !h-11 !w-full !items-center !justify-center !gap-2 !rounded !bg-primary-hover !font-medium !text-white hover:!bg-primary disabled:!opacity-60 focus-visible:!ring-2 focus-visible:!ring-primary focus-visible:!ring-offset-2"
          >
            <Search size={17} aria-hidden="true" /> Tìm kiếm ngay
          </button>
        </div>
      </form>

      <section
        aria-label="Danh sách công nợ"
        aria-busy={isFetching}
        className="!flex !min-h-[260px] !min-w-0 !flex-1 !flex-col !rounded-lg !border !border-slate-200 !bg-white lg:!min-h-0"
      >
        <div
          role="region"
          aria-label="Bảng kết quả công nợ"
          tabIndex={0}
          className="!min-h-0 !flex-1 !overflow-auto !overscroll-contain !rounded-t-lg focus-visible:!ring-2 focus-visible:!ring-inset focus-visible:!ring-primary"
        >
          <table
            aria-label="Công nợ khách hàng"
            className="!w-full !min-w-[490px] !table-fixed !border-separate !border-spacing-0 !text-[14px] !text-slate-900 sm:!min-w-[720px] sm:!text-[15px]"
          >
            <thead className="!sticky !top-0 !z-10 !bg-[#F7F8FA] !text-left !text-xs !uppercase !text-gray-700">
              <tr className="[&>th]:!border-b [&>th]:!border-r [&>th]:!border-slate-200 [&>th]:!px-3 [&>th]:!py-4">
                <th scope="col" className="!w-[175px] sm:!w-[32%] sm:!pl-4">
                  Khách hàng
                </th>
                <th scope="col" className="!hidden !w-[23%] sm:!table-cell">
                  Nhóm &amp; Cơ sở
                </th>
                {amountColumns.map(([key, label, , width]) => (
                  <th key={key} scope="col" className={width}>
                    {label}
                  </th>
                ))}
                <th
                  scope="col"
                  className="!sticky !right-0 !w-[62px] !bg-[#F7F8FA] sm:!w-[9%]"
                >
                  <span className="!sr-only">Thao tác</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {!isError &&
                rows.map(customer => (
                  <DebtCustomerRow key={customer.ID} customer={customer} />
                ))}
            </tbody>
          </table>
          {isError ? (
            <div role="alert" className="!space-y-2 !p-5 !text-center">
              <div>Không tải được danh sách công nợ.</div>
              <button
                type="button"
                onClick={() => refetch()}
                className="!min-h-[44px] !rounded !px-3 !font-medium !text-primary-hover hover:!bg-primary-light focus-visible:!ring-2 focus-visible:!ring-primary"
              >
                Thử lại
              </button>
            </div>
          ) : (
            (isLoading || rows.length === 0) && (
              <p
                role="status"
                className="!m-0 !p-6 !text-center !text-gray-700"
              >
                {isFetching ? "Đang tải công nợ…" : "Không có dữ liệu"}
              </p>
            )
          )}
        </div>
        {!isError && pageCount > 1 && (
          <nav
            aria-label="Phân trang công nợ"
            className="!flex !shrink-0 !flex-wrap !items-center !justify-end !gap-2 !border-t !border-slate-200 !p-2"
          >
            <button
              type="button"
              disabled={page <= 1 || isFetching}
              onClick={() => setPage(page - 1)}
              className="btn btn-light-primary !min-h-[44px]"
            >
              Trang trước
            </button>
            <span role="status" className="!px-1 !tabular-nums">
              {page} / {pageCount}
            </span>
            <button
              type="button"
              disabled={page >= pageCount || isFetching}
              onClick={() => setPage(page + 1)}
              className="btn btn-light-primary !min-h-[44px]"
            >
              Trang sau
            </button>
          </nav>
        )}
      </section>
    </div>
  );
}
