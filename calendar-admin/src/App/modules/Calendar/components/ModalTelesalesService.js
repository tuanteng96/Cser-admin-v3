import React from "react";
import { Modal } from "react-bootstrap";
import moment from "moment";
import { CalendarDays, Clock3, Star, Users } from "lucide-react";

function ModalTelesalesService({ os, staffs = [], onHide }) {
  let salary = null;
  try {
    salary = typeof os?.SalaryJSON === "string"
      ? JSON.parse(os.SalaryJSON)
      : os?.SalaryJSON;
  } catch {
    // Older records may contain incomplete JSON; keep the details readable.
  }

  const staffNames = staffs.length
    ? staffs.map((staff) => staff.FullName).filter(Boolean)
    : (salary?.salaryList || []).map((staff) => staff.StaffName).filter(Boolean);
  const date = os?.BookDate ? moment(os.BookDate, moment.ISO_8601, true) : null;
  const rate = Number(os?.Rate);
  const hasRating = rate > 0 && rate <= 5;
  const textStyle = { whiteSpace: "pre-wrap", overflowWrap: "anywhere" };
  console.log(os)
  return (
    <Modal show={Boolean(os)} onHide={onHide} centered scrollable
      aria-labelledby="telesales-service-title">
      <Modal.Header closeButton className="open-close">
        <Modal.Title id="telesales-service-title" className="text-uppercase">Thông tin buổi dịch vụ</Modal.Title>
      </Modal.Header>
      <Modal.Body className="p-4">
        <section className="p-3 mb-3 rounded bg-light" aria-label="Thông tin dịch vụ">
          <div className="mb-1 text-muted">Dịch vụ</div>
          <h3 className="mb-2 font-size-h6 font-weight-bold" style={textStyle}>
            {os?.ProdService2 || os?.ProdService || os?.Title || "Chưa có thông tin"}
          </h3>
          <div className="flex-wrap d-flex align-items-center">
            <CalendarDays size={16} className="mr-2 text-primary" aria-hidden="true" />
            <span className="mr-4 font-weight-bold">
              <span className="sr-only">Ngày giờ: </span>
              {date?.isValid() ? date.format("HH:mm DD/MM/YYYY") : "Chưa có thông tin"}
            </span>
            {Number(os?.RootMinutes) > 0 && (
              <span className="my-1 d-inline-flex align-items-center">
                <Clock3 size={16} className="mr-2 text-muted" aria-hidden="true" />
                {os.RootMinutes} phút
              </span>
            )}
          </div>
        </section>

        <dl className="mb-0 row">
          <div className="mb-3 col-12 col-sm-7">
            <dt className="mb-1 text-muted font-weight-normal">Nhân viên thực hiện</dt>
            <dd className="mb-0">
              {staffNames.length ? staffNames.map((name, index) => (
                <span key={`${name}-${index}`} className="mb-1 mr-3 d-inline-flex align-items-center"
                  style={{ maxWidth: "100%" }}>
                  <Users size={16} className="flex-shrink-0 mr-2 text-primary" aria-hidden="true" />
                  <span className="font-weight-bold" style={textStyle}>{name}</span>
                </span>
              )) : <span className="text-muted">Chưa có nhân viên</span>}
            </dd>
          </div>
          {os?.IsMemberSet === true && (
            <div className="mb-3 col-12 col-sm-5">
              <dt className="mb-1 text-muted font-weight-normal">Loại khách hàng</dt>
              <dd className="mb-0">Khách chọn nhân viên</dd>
            </div>
          )}
        </dl>

        <section className="pt-3 mb-3 border-top" aria-labelledby="telesales-service-note">
          <h4 id="telesales-service-note" className="mb-1 font-size-base font-weight-bold">Ghi chú</h4>
          <p className={`mb-0 ${os?.Desc ? "" : "text-muted"}`} style={textStyle}>
            {os?.Desc || "Chưa có ghi chú"}
          </p>
        </section>

        <section className="pt-3 border-top" aria-labelledby="telesales-service-rating">
          <h4 id="telesales-service-rating" className="mb-2 font-size-base font-weight-bold">Đánh giá</h4>
          <div className="row">
            <div className="mb-3 col-12 col-sm-5 mb-sm-0">
              <div className="mb-1.5 text-muted">Đánh giá sao</div>
              <div className="d-flex" aria-hidden="true">
                {[1, 2, 3, 4, 5].map((star) => (
                  <Star key={star} size={16} className={`mr-1 ${hasRating && rate >= star ? "text-warning" : "text-muted"}`}
                    fill={hasRating && rate >= star ? "currentColor" : "none"} />
                ))}
              </div>
              {/* <div className={hasRating ? "font-weight-bold" : "text-muted"}>
                {hasRating ? `${rate}/5 sao` : "Chưa có đánh giá"}
              </div> */}
            </div>
            <div className="col-12 col-sm-7">
              <div className="mb-1 text-muted">Đánh giá dịch vụ</div>
              <p className={`mb-0 ${os?.RateNote ? "" : "text-muted"}`} style={textStyle}>
                {os?.RateNote || "Chưa có đánh giá"}
              </p>
            </div>
          </div>
        </section>
      </Modal.Body>
      <Modal.Footer className="justify-content-between">
        <div className="d-flex justify-content-end w-100">
          <button type="button" className="btn btn-sm btn-secondary" onClick={onHide}>
            Đóng
          </button>
        </div>
      </Modal.Footer>
    </Modal>
  );
}

export default ModalTelesalesService;
