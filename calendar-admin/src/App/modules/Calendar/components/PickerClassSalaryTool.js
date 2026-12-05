import { memo, useMemo, useRef, useState } from "react";
import { Modal } from "react-bootstrap";
import DatePicker from "react-datepicker";
import vi from "date-fns/locale/vi";
import { X } from "lucide-react";
import moment from "moment";
import { useQuery } from "react-query";
import Swal from "sweetalert2";
import ExcelHepers from "../../../../helpers/ExcelHepers";
import { useRoles } from "../../../../hooks/useRoles";
import CalendarCrud from "../_redux/CalendarCrud";
import getClassSalary from "./getClassSalary";

const dateTimeFormat = "YYYY-MM-DD HH:mm:ss";
const columns = [
  "CreateDate",
  "MethodTitle",
  "UserFullName",
  "Value",
  "ClassID",
  "UserID",
  "StockID",
  "Type"
];

async function getMonthlySalaries(month, stockId) {
  const date = moment(month, "YYYY-MM", true);
  const filters = {
    ClassIDs: [],
    TeachIDs: [],
    StockID: [stockId],
    DateStart: null,
    DateEnd: null,
    BeginFrom: date
      .clone()
      .startOf("month")
      .format(dateTimeFormat),
    BeginTo: date
      .clone()
      .endOf("month")
      .format(dateTimeFormat),
    Ps: 1000
  };
  const rows = [];
  let pageCount = 1;

  for (let Pi = 1; Pi <= pageCount; Pi += 1) {
    const { Items, PCount } = await CalendarCrud.getCalendarClassMembers({
      ...filters,
      Pi
    });
    pageCount = Number(PCount) || pageCount;

    for (const session of Items || []) {
      if (session.Member?.Status !== "1") continue;

      const start = moment(session.TimeBegin, moment.ISO_8601, true);
      const teacherId =
        (typeof session.TeacherID === "object"
          ? session.TeacherID?.ID
          : session.TeacherID) || session.Teacher?.ID;
      rows.push({
        CreateDate: start.isValid() ? start.format(dateTimeFormat) : "",
        MethodTitle: start.isValid()
          ? `${session.Class?.Title || ""} (${start.format("HH:mm")})`
          : session.Class?.Title || "",
        UserFullName: session.Teacher?.FullName || "",
        Value: teacherId ? getClassSalary(session) : null,
        ClassID: session.ID,
        UserID: teacherId,
        StockID: session.StockID,
        Type: "service"
      });
    }
  }

  return rows.sort(
    (first, second) =>
      first.CreateDate.localeCompare(second.CreateDate) ||
      first.MethodTitle.localeCompare(second.MethodTitle, "vi")
  );
}

function checkSalaryResponse({ data } = {}) {
  if (
    data === false ||
    data?.Success === false ||
    data?.success === false ||
    data?.Error ||
    data?.error ||
    Number(data?.Status ?? data?.status) >= 400
  ) {
    throw new Error("Cập nhật lương thất bại.");
  }
}

const ClassSalaryTable = memo(function ClassSalaryTable({ rows }) {
  return (
    <div
      className="overflow-x-auto"
      role="region"
      aria-label="Bảng lương lớp học"
      tabIndex={0}
    >
      <table
        className="table table-sm table-striped mb-0 min-w-[860px] tabular-nums"
        aria-label="Lương từng buổi học"
      >
        <thead className="bg-gray-100">
          <tr>
            {columns.map(key => (
              <th
                key={key}
                scope="col"
                className={key === "Value" ? "text-right" : undefined}
              >
                {key}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(row => (
            <tr key={row.ClassID}>
              {columns.map(key => (
                <td
                  key={key}
                  className={
                    key === "Value"
                      ? "text-right font-medium"
                      : key === "MethodTitle" || key === "UserFullName"
                      ? "max-w-[280px] break-words"
                      : "whitespace-nowrap"
                  }
                >
                  {row[key] === "" || row[key] == null ? "—" : row[key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
});

export default function PickerClassSalaryTool({ calendarDate, stockId }) {
  const { adminTools_byStock } = useRoles(["adminTools_byStock"], stockId);
  const [month, setMonth] = useState(null);
  const [progress, setProgress] = useState(null);
  const [updateResult, setUpdateResult] = useState(null);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState(false);
  const updating = useRef(false);
  const { data: rows, isLoading, isFetching, isError, refetch } = useQuery({
    queryKey: ["CalendarClassSalaryTool", stockId, month],
    queryFn: () => getMonthlySalaries(month, stockId),
    enabled: Boolean(month && stockId)
  });
  const payableRows = useMemo(
    () =>
      (rows || []).filter(
        row =>
          row.ClassID &&
          row.UserID &&
          row.StockID &&
          row.CreateDate &&
          Number.isFinite(row.Value)
      ),
    [rows]
  );
  const skipped = (rows?.length || 0) - payableRows.length;
  const canUpdate =
    adminTools_byStock?.hasRight &&
    payableRows.length > 0 &&
    !isFetching &&
    !isError;

  const changeMonth = value => {
    if (updating.current) return;
    setUpdateResult(null);
    setExportError(false);
    setMonth(value);
  };

  const exportExcel = async () => {
    setExporting(true);
    setExportError(false);
    try {
      const saved = await ExcelHepers.dataToExcel(
        `Lương lớp học ${month}.xlsx`,
        sheet => {
          sheet.setRowCount(rows.length + 1);
          sheet.setColumnCount(columns.length);
          sheet.setArray(0, 0, [
            columns,
            ...rows.map(row => columns.map(key => row[key] ?? ""))
          ]);
          columns.forEach((_, index) => sheet.autoFitColumn(index));
        }
      );
      setExportError(!saved);
    } catch {
      setExportError(true);
    } finally {
      setExporting(false);
    }
  };

  const updateSalaries = async event => {
    if (updating.current || !canUpdate) return;

    updating.current = true;
    try {
      const total = payableRows.length;
      const { isConfirmed } = await Swal.fire({
        target: event.currentTarget.closest('[role="dialog"]'),
        icon: "warning",
        title: "Cập nhật lại lương?",
        text:
          `Xóa lương cũ và ghi lại lương cho ${total} buổi học trong tháng ${moment(
            month,
            "YYYY-MM"
          ).format("MM/YYYY")}.` +
          (skipped
            ? ` Bỏ qua ${skipped} buổi thiếu thông tin để cập nhật lương.`
            : ""),
        showCancelButton: true,
        confirmButtonText: "Xác nhận cập nhật",
        cancelButtonText: "Hủy",
        focusCancel: true,
        keydownListenerCapture: true,
        heightAuto: false
      });
      if (!isConfirmed) return;

      setUpdateResult(null);
      const failures = [];
      for (const [index, row] of payableRows.entries()) {
        setProgress({ current: index + 1, total });
        let step = "Xóa lương cũ";
        try {
          checkSalaryResponse(
            await CalendarCrud.salaryDeleteByClassID({
              ClassID: row.ClassID,
              UserID: row.UserID
            })
          );
          step = "Ghi lại lương";
          checkSalaryResponse(
            await CalendarCrud.salaryClassAddEdit({
              lst: [{ ID: 0, ...row }]
            })
          );
        } catch {
          failures.push({ row, step });
        }
        if (index + 1 < total) {
          await new Promise(resolve => setTimeout(resolve, 1000));
        }
      }
      setUpdateResult({
        succeeded: total - failures.length,
        failures
      });
    } finally {
      updating.current = false;
      setProgress(null);
    }
  };

  return (
    <>
      <button
        type="button"
        className="h-11 rounded-[4px] bg-[#D1D3E0] px-4 text-[#3F4254] hover:bg-gray-300"
        onClick={() => changeMonth(moment(calendarDate).format("YYYY-MM"))}
      >
        Tool
      </button>
      <Modal
        show={Boolean(month)}
        onHide={() => changeMonth(null)}
        size="xl"
        scrollable
        contentClassName="!overflow-visible"
        aria-labelledby="class-salary-tool-title"
      >
        <Modal.Header className="!px-4">
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-4">
            <Modal.Title
              id="class-salary-tool-title"
              className="min-w-0 !text-base sm:!text-xl"
            >
              Lương lớp học theo tháng
            </Modal.Title>
            <DatePicker
              id="class-salary-month"
              ariaLabelledBy="class-salary-month-label"
              locale={vi}
              selected={month ? moment(month, "YYYY-MM").toDate() : null}
              onChange={date =>
                date && changeMonth(moment(date).format("YYYY-MM"))
              }
              disabled={Boolean(progress) || exporting}
              showMonthYearPicker
              dateFormat="MM/yyyy"
              autoComplete="off"
              wrapperClassName="!w-24 shrink-0"
              className="form-control !h-11 !w-24"
            />
            <span id="class-salary-month-label" className="sr-only">
              Chọn tháng
            </span>
          </div>
          <button
            type="button"
            aria-label="Đóng"
            className="ml-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-[4px] text-gray-800 hover:bg-gray-100 focus-visible:ring-2 focus-visible:ring-primary"
            disabled={Boolean(progress)}
            onClick={() => changeMonth(null)}
          >
            <X size={22} aria-hidden="true" />
          </button>
        </Modal.Header>
        <Modal.Body className="!p-0 min-w-0" aria-busy={isFetching}>
          {!stockId ? (
            <p className="p-4 text-gray-700">
              Chọn cơ sở để xem lương lớp học.
            </p>
          ) : isLoading ? (
            <p className="p-4 text-gray-700" role="status">
              Đang tải danh sách lớp học…
            </p>
          ) : isError ? (
            <div className="flex flex-wrap items-center gap-3 p-4">
              <p className="mb-0 text-danger" role="alert">
                Không tải được danh sách lớp học.
              </p>
              <button
                type="button"
                className="btn btn-light-primary"
                onClick={() => refetch()}
              >
                Thử lại
              </button>
            </div>
          ) : rows?.length ? (
            <ClassSalaryTable rows={rows} />
          ) : (
            <p className="p-4 text-gray-700">
              Tháng này không có buổi học đã hoàn thành.
            </p>
          )}
        </Modal.Body>
        <Modal.Footer className="!block !space-y-3 !px-4">
          {exportError && (
            <p className="mb-0 text-danger" role="alert">
              Không xuất được Excel. Vui lòng thử lại.
            </p>
          )}
          {progress && (
            <p className="sr-only" role="status">
              Đang cập nhật buổi {progress.current} trên {progress.total}…
            </p>
          )}
          {updateResult && (
            <div role="status">
              Đã cập nhật {updateResult.succeeded} buổi học.
              {updateResult.failures.length > 0 && (
                <details className="mt-1 text-danger">
                  <summary>
                    {updateResult.failures.length} buổi cập nhật thất bại
                  </summary>
                  <ul className="mb-0 mt-2 max-h-[28vh] overflow-y-auto pl-4">
                    {updateResult.failures.map(({ row, step }) => (
                      <li key={row.ClassID}>
                        #{row.ClassID} · {row.MethodTitle} · {step} thất bại
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2">
            {rows && (
              <span role="status" className="text-gray-700">
                {rows.length} buổi học
              </span>
            )}
            <div className="ml-auto flex flex-wrap gap-2">
              <button
                type="button"
                className="btn btn-light-primary"
                disabled={
                  !rows?.length ||
                  isFetching ||
                  isError ||
                  exporting ||
                  Boolean(progress)
                }
                onClick={exportExcel}
              >
                {exporting ? "Đang xuất Excel…" : "Xuất Excel"}
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={!canUpdate || exporting || Boolean(progress)}
                onClick={updateSalaries}
              >
                {progress
                  ? `Cập nhật lại lương (${progress.current} / ${progress.total})`
                  : "Cập nhật lại lương"}
              </button>
            </div>
          </div>
        </Modal.Footer>
      </Modal>
    </>
  );
}
