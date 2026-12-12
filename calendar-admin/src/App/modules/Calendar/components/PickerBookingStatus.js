import React, { useEffect, useRef, useState } from "react";
import { Modal } from "react-bootstrap";
import { useSelector } from "react-redux";
import DatePicker from "react-datepicker";
import vi from "date-fns/locale/vi";
import moment from "moment";
import CalendarCrud from "../_redux/CalendarCrud";
import { AsyncPaginate } from "react-select-async-paginate";
import { ServiceOptionColor } from "../../../../components/ModalCalendar/ServiceOptionColor";
import { getBookingAvailability } from "../../../../helpers/getBookingAvailability";
import Skeleton from "react-loading-skeleton";
import { NumericFormat } from "react-number-format";
import "react-loading-skeleton/dist/skeleton.css";

function PickerBookingStatus({ children, onBook }) {
  const { AuthCrStockID, Stocks } = useSelector(({ Auth }) => ({
    AuthCrStockID: Auth.CrStockID,
    Stocks: Auth.Stocks || [],
  }));
  const stocks = Stocks.filter(
    (stock) => stock.ParentID !== 0 && Number(stock.ID) !== 778,
  );
  const [visible, setVisible] = useState(false);
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [date, setDate] = useState(null);
  const [overviewDate, setOverviewDate] = useState(null);
  const [services, setServices] = useState([]);
  const [customers, setCustomers] = useState(1);
  const [results, setResults] = useState(null);
  const [searching, setSearching] = useState(false);
  const [progress, setProgress] = useState(0);
  const [bookingStockID, setBookingStockID] = useState(null);
  const requestID = useRef(0);
  const pendingBooking = useRef(null);

  const loadOptionsServices = async (inputValue) => {
    const { lst } = await CalendarCrud.getRootServices({
      Key: inputValue,
      StockID: AuthCrStockID,
      MemberID: "",
    });
    return {
      options: (lst || []).map((item) => ({
        ...item,
        value: item.ID,
        label: item.IsRootPublic ? item.Title : `${item.Title} (Ẩn)`,
      })),
      hasMore: false,
    };
  };

  useEffect(() => {
    requestID.current += 1;
    if (!visible) return;
    let cancelled = false;
    setOverview(null);
    setResults(null);
    setServices([]);
    setCustomers(1);
    setDate(null);
    setOverviewDate(null);
    setError("");
    setSearching(false);
    setBookingStockID(null);
    setLoading(true);
    const load = async () => {
      try {
        const { now } = await CalendarCrud.getTimeNow();
        if (!now || !moment(now).isValid())
          throw new Error("Không lấy được thời gian hiện tại từ máy chủ.");
        if (cancelled) return;
        const currentDate = moment(now).toDate();
        setDate(currentDate);
        setOverviewDate(currentDate);
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Không tải được tình trạng đặt lịch.");
          setLoading(false);
        }
      }
    };
    load();
    return () => {
      cancelled = true;
      requestID.current += 1;
    };
  }, [visible, AuthCrStockID]);

  useEffect(() => {
    if (!visible || !overviewDate || !moment(overviewDate).isValid()) return;
    let cancelled = false;
    setOverview(null);
    setError("");
    setLoading(true);
    const load = async () => {
      try {
        const data = await getBookingAvailability({
          StockID: AuthCrStockID,
          BookDate: moment(overviewDate).format("YYYY-MM-DDTHH:mm:ss"),
        });
        if (!cancelled) setOverview(data);
      } catch (err) {
        if (!cancelled)
          setError(err.message || "Không tải được tình trạng đặt lịch.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [visible, AuthCrStockID, overviewDate]);

  const search = async (event) => {
    event.preventDefault();
    if (
      !date ||
      !moment(date).isValid() ||
      !services.length ||
      searching ||
      !Number.isInteger(Number(customers)) ||
      Number(customers) < 1
    )
      return;
    const id = ++requestID.current;
    setOverviewDate(date);
    setError("");
    setResults([]);
    setProgress(0);
    setSearching(true);
    const next = [];
    for (const stock of stocks) {
      if (id !== requestID.current) return;
      try {
        const data = await getBookingAvailability({
          StockID: stock.ID,
          BookDate: moment(date).format("YYYY-MM-DDTHH:mm:ss"),
          Services: services,
          Customers: Number(customers),
        });
        next.push({ ...data, StockID: stock.ID, Title: stock.Title });
      } catch (err) {
        next.push({
          StockID: stock.ID,
          Title: stock.Title,
          error: err.message || "Không tải được dữ liệu.",
        });
      }
      if (id !== requestID.current) return;
      setResults([...next]);
      setProgress(next.length);
    }
    if (id === requestID.current) setSearching(false);
  };
  const close = () => {
    requestID.current += 1;
    setBookingStockID(null);
    setVisible(false);
  };
  const book = async (result) => {
    if (bookingStockID !== null) return;
    const id = ++requestID.current;
    setBookingStockID(result.StockID);
    setError("");
    try {
      const data = await getBookingAvailability({
        StockID: result.StockID,
        BookDate: result.BookDate,
        Services: services,
        Customers: Number(customers),
      });
      if (id !== requestID.current) return;
      if (!data.valid) throw new Error(data.reasons.join(" "));
      pendingBooking.current = {
        StockID: result.StockID,
        BookDate: moment(data.BookDate).toDate(),
        RootIdS: services,
        AmountPeople: { label: `${customers} khách`, value: Number(customers) },
        MultipleMembers: Array.from({ length: Number(customers) }, (_, Index) =>
          services.map((RootIdS, serviceIndex) => {
            const { Rooms, StageRooms } = data.Services[serviceIndex];
            return {
              Index, RootIdS, UserServiceIDs: null,
              Room: Rooms[Index] || null,
              ...(StageRooms && {
                ExtraRooms: StageRooms.slice(1)
                  .map((rooms) => rooms[Index])
                  .filter(Boolean),
              }),
            };
          }),
        ).flat(),
      };
      close();
    } catch (err) {
      if (id === requestID.current)
        setError(err.message || "Không chọn được giường trống. Vui lòng tra cứu lại.");
    } finally {
      if (id === requestID.current) setBookingStockID(null);
    }
  };
  const matches = (results || []).filter((result) => result.valid);
  const failures = (results || []).filter((result) => result.error);

  return (
    <>
      {children({ open: () => setVisible(true) })}
      <Modal
        show={visible}
        onHide={close}
        onExited={() => {
          if (pendingBooking.current) {
            const booking = pendingBooking.current;
            pendingBooking.current = null;
            onBook?.(booking);
          }
        }}
        size="lg"
        scrollable
        aria-labelledby="booking-status-title"
      >
        <Modal.Header className="open-close" closeButton>
          <Modal.Title id="booking-status-title">
            Tình trạng đặt lịch
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <section className="px-3 py-2 mb-3 text-sm rounded bg-gray-50" aria-busy={loading}>
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <h3 className="mb-0 text-sm font-medium">
                Tổng quan · {Stocks.find((stock) => Number(stock.ID) === Number(AuthCrStockID))?.Title || "Cơ sở hiện tại"}
              </h3>
              {overview && <span className="text-xs text-muted">{moment(overview.BookDate).format("HH:mm DD/MM/YYYY")}</span>}
            </div>
            {loading && (
              <div role="status" aria-label="Đang tải tổng quan" className="mt-2">
                <span className="sr-only">Đang tải tình trạng giường và nhân viên…</span>
                <Skeleton height={28} count={4} />
              </div>
            )}
            {overview && (
              <div className="mt-2 overflow-hidden bg-white border border-gray-200 rounded">
                <table className="w-full text-sm table-fixed">
                  <thead className="text-xs text-gray-600 bg-gray-100">
                    <tr>
                      <th scope="col" className="w-[40%] px-3 py-2 text-left font-medium">Nguồn lực</th>
                      <th scope="col" className="px-1 py-2 font-medium text-center">Tổng</th>
                      <th scope="col" className="px-1 py-2 font-medium text-center">Đang dùng</th>
                      <th scope="col" className="px-1 py-2 font-medium text-center">Sẵn sàng</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {/* <tr>
                      <th scope="row" className="px-3 py-2 font-medium text-left text-gray-800">Nhân viên có lịch</th>
                      <td className="px-1 py-2 text-center text-gray-600 tabular-nums">{overview.Staff.Qty}</td>
                      <td className="px-1 py-2 font-semibold text-center tabular-nums text-amber-800">{overview.Staff.Used}</td>
                      <td className="px-1 py-2 text-center"><span className="inline-block min-w-[28px] rounded bg-emerald-50 px-1.5 py-0.5 font-semibold tabular-nums text-emerald-800">{overview.Staff.Available}</span></td>
                    </tr> */}
                    {overview.StaffCheckedIn && (
                      <tr>
                        <th scope="row" className="px-3 py-2 font-medium text-left text-gray-800">Nhân viên / Check In</th>
                        <td className="px-1 py-2 text-center text-gray-600 tabular-nums">{overview.Staff.Qty}/{overview.StaffCheckedIn.Qty}</td>
                        <td className="px-1 py-2 font-semibold text-center tabular-nums text-amber-800">{overview.StaffCheckedIn.Used}</td>
                        <td className="px-1 py-2 text-center"><span className="inline-block min-w-[28px] rounded bg-emerald-50 px-1.5 py-0.5 font-semibold tabular-nums text-emerald-800">{overview.StaffCheckedIn.Available}</span></td>
                      </tr>
                    )}
                    {overview.Beds.map((bed) => (
                      <tr key={bed.Title}>
                        <th scope="row" className="px-3 py-2 font-medium text-left text-gray-800 break-words">{bed.Title}</th>
                        <td className="px-1 py-2 text-center text-gray-600 tabular-nums">{bed.Qty}</td>
                        <td className="px-1 py-2 font-semibold text-center tabular-nums text-amber-800">{bed.Used}</td>
                        <td className="px-1 py-2 text-center"><span className="inline-block min-w-[28px] rounded bg-emerald-50 px-1.5 py-0.5 font-semibold tabular-nums text-emerald-800">{bed.Available}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {(overview.Staff.Reserved > 0 || !overview.Beds.length) && (
                  <div className="px-3 py-2 text-xs border-t border-gray-100 text-muted">
                    {overview.Staff.Reserved > 0 && <div>Đã giữ {overview.Staff.Reserved} suất cho lịch chưa chỉ định nhân viên.</div>}
                    {!overview.Beds.length && <div>Cơ sở chưa cấu hình loại giường.</div>}
                  </div>
                )}
              </div>
            )}
          </section>
          {error && (
            <div role="alert" className="mb-4 text-danger">
              {error}
            </div>
          )}
          <form onSubmit={search} className="p-4 border rounded">
            <h3 className="mb-4 text-lg font-medium">Tra cứu cơ sở đáp ứng</h3>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label htmlFor="booking-status-date" className="block mb-2">
                  Thời gian bắt đầu
                </label>
                <DatePicker
                  id="booking-status-date"
                  locale={vi}
                  selected={date}
                  onChange={(value) => {
                    setDate(value);
                    setResults(null);
                  }}
                  showTimeSelect
                  timeIntervals={5}
                  timeFormat="HH:mm"
                  timeCaption="Giờ"
                  dateFormat="HH:mm dd/MM/yyyy"
                  placeholderText="Chọn thời gian"
                  className="form-control !h-11"
                  disabled={loading || searching || bookingStockID !== null}
                  required
                />
              </div>
              <div>
                <label
                  htmlFor="booking-status-customers"
                  className="block mb-2"
                >
                  Số lượng khách
                </label>
                <NumericFormat
                  id="booking-status-customers"
                  inputMode="numeric"
                  decimalScale={0}
                  allowNegative={false}
                  isAllowed={({ floatValue }) => floatValue === undefined || (Number.isSafeInteger(floatValue) && floatValue >= 1)}
                  required
                  value={customers}
                  onValueChange={({ floatValue }) => {
                    setCustomers(floatValue ?? "");
                    setResults(null);
                  }}
                  disabled={loading || searching || bookingStockID !== null}
                  className="form-control !h-11"
                />
              </div>
              <div className="md:col-span-2">
                <label htmlFor="booking-status-services" className="block mb-2">
                  Dịch vụ
                </label>
                <AsyncPaginate
                  key={AuthCrStockID}
                  inputId="booking-status-services"
                  isMulti
                  value={services}
                  loadOptions={loadOptionsServices}
                  debounceTimeout={500}
                  cacheOptions
                  isClearable
                  isSearchable
                  placeholder="Chọn dịch vụ"
                  classNamePrefix="select"
                  components={{ Option: ServiceOptionColor }}
                  noOptionsMessage={({ inputValue }) =>
                    inputValue ? "Không tìm thấy dịch vụ" : "Không có dịch vụ"
                  }
                  onChange={(value) => {
                    setServices(value || []);
                    setResults(null);
                  }}
                  className="select-control"
                  isDisabled={loading || searching || bookingStockID !== null}
                  menuPortalTarget={document.body}
                  menuPosition="fixed"
                  styles={{ menuPortal: (base) => ({ ...base, zIndex: 9999 }) }}
                />
              </div>
            </div>
            <p className="mt-3 mb-4 text-muted">
              Mỗi khách làm toàn bộ dịch vụ đã chọn, lần lượt theo thứ tự chọn.
              Các khách bắt đầu cùng thời điểm.
            </p>
            <button
              type="submit"
              disabled={
                loading ||
                searching ||
                bookingStockID !== null ||
                !date ||
                !services.length ||
                !stocks.length ||
                !Number.isInteger(Number(customers)) ||
                Number(customers) < 1
              }
              className="px-4 font-medium text-white rounded h-11 bg-primary disabled:cursor-not-allowed disabled:opacity-50"
            >
              {searching
                ? `Đang kiểm tra ${progress}/${stocks.length} cơ sở…`
                : "Thực hiện tra cứu"}
            </button>
          </form>
          {results !== null && (
            <section className="mt-6" aria-live="polite" aria-busy={searching}>
              <h3 className="mb-3 text-lg font-medium">
                Cơ sở đáp ứng ({matches.length})
              </h3>
              {!searching && !matches.length && (
                <div className="mb-3 text-muted">
                  Không có cơ sở đáp ứng trong các cơ sở đã kiểm tra thành công.
                </div>
              )}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {matches.map((result) => (
                  <article key={result.StockID} className="p-4 border rounded" aria-labelledby={`booking-stock-${result.StockID}`}>
                    <div className="flex items-center justify-between gap-3 mb-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <div id={`booking-stock-${result.StockID}`} title={result.Title} className="mb-0 truncate text-[14px] uppercase font-semibold">{result.Title}</div>
                          {Number(result.StockID) === Number(AuthCrStockID) && (
                            <span className="shrink-0 whitespace-nowrap rounded bg-primary-light px-2 py-0.5 text-xs font-medium text-primary">Cơ sở hiện tại</span>
                          )}
                        </div>
                        <div className="text-muted">{moment(result.BookDate).format("HH:mm DD/MM/YYYY")}</div>
                      </div>
                      <button
                        type="button"
                        className="px-3 py-2 font-medium text-white rounded shrink-0 bg-primary hover:bg-primary-hover"
                        disabled={searching || bookingStockID !== null}
                        onClick={() => book(result)}
                      >
                        {bookingStockID === result.StockID ? "Đang chọn giường…" : "Đặt lịch"}
                      </button>
                    </div>
                    <div>
                      {result.Services.map((service, index) => (
                        <div
                          key={`${service.ServiceID}-${index}`}
                          className="mb-2 last:mb-0"
                        >
                          <div className="font-medium">
                            {index + 1}. {service.Title}
                          </div>
                          <div className="text-muted">
                            {moment(service.From).format("HH:mm DD/MM")} –{" "}
                            {moment(service.To).format("HH:mm DD/MM")}
                          </div>
                          <div className="text-muted">
                            {service.Customers} khách · {service.StaffAvailable}{" "}
                            {service.StageRooms ? "nhân viên rảnh mỗi lượt" : "nhân viên rảnh suốt dịch vụ"}
                            {service.BedAvailability.length > 0 && ` · ${service.BedAvailability.map(
                              (bed) => `${bed.Available} giường ${bed.Title} trống`,
                            ).join(" · ")}`}
                          </div>
                        </div>
                      ))}
                    </div>
                  </article>
                ))}
                {searching && Array.from({ length: Math.min(stocks.length - progress, 2) }, (_, index) => (
                  <div key={`loading-stock-${index}`} role="status" aria-label="Đang tra cứu cơ sở" className="p-4 border rounded">
                    <div className="flex items-center justify-between gap-3 mb-3">
                      <div className="min-w-0 grow">
                        <Skeleton width="65%" height={22} />
                        <Skeleton width="50%" height={16} />
                      </div>
                      <Skeleton width={85} height={38} />
                    </div>
                    <Skeleton width="75%" height={18} />
                    <Skeleton width="55%" height={16} />
                    <Skeleton height={16} />
                  </div>
                ))}
              </div>
              {failures.map((result) => (
                <div
                  key={result.StockID}
                  role="alert"
                  className="mt-3 text-danger"
                >
                  {result.Title}: {result.error}
                </div>
              ))}
              {!searching && (
                <div className="mt-3 text-muted">
                  Đã kiểm tra {progress}/{stocks.length} cơ sở ·{" "}
                  {matches.length} cơ sở đáp ứng ·{" "}
                  {
                    results.filter((result) => !result.error && !result.valid)
                      .length
                  }{" "}
                  cơ sở không đáp ứng · {failures.length} lỗi tải dữ liệu.
                </div>
              )}
            </section>
          )}
        </Modal.Body>
      </Modal>
    </>
  );
}

export default PickerBookingStatus;
