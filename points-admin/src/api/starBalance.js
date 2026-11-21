import moment from "moment";
import AdminAPI from "./Admin.api";
import ConfigsAPI from "./Config.api";

function getRedeemedStars(desc) {
  const match = /^\s*Đổi sao\s*\(\s*(\d+(?:\.\d+)?)\s*\)\s*$/.exec(desc);
  return match ? Number(match[1]) : null;
}

export async function getStarBalance(MemberID, StockID) {
  const { data: config } = await ConfigsAPI.getValue("doisao");
  const value = config?.data?.[0]?.Value;
  const { Type, Items } = (value ? JSON.parse(value) : null) ?? {};

  const period =
    Type === "QUARTER" ? "quarter" : Type === "YEAR" ? "year" : "month";
  const now = moment();
  const filters = {
    MemberID,
    from: now.clone().startOf(period).format("YYYY-MM-DD"),
    to: now.clone().endOf(period).format("YYYY-MM-DD"),
    key: "Đổi sao",
  };
  const [bookingsResponse, { data: vouchers }] = await Promise.all([
    Items?.length
      ? AdminAPI.completedMemberServices({ ...filters, StockID: "" })
      : null,
    AdminAPI.memberVoucherExchanges(filters),
  ]);

  const starsByService = new Map(
    (Items ?? []).map(({ ServiceID, Stars }) => [
      String(ServiceID),
      Number(Stars) || 0,
    ]),
  );
  const bookings = (bookingsResponse?.data?.osList ?? []).flatMap((booking) => {
    const os = booking?.os;
    if (!os) return [];

    const serviceId = os.ProdServiceID2 || os.ProdServiceID;
    return [
      {
        type: "booking",
        id: os.ID,
        date: os.BookDate,
        stars: starsByService.get(String(serviceId)) ?? 0,
        detail: os.Title,
      },
    ];
  });
  const exchanges = (vouchers?.data ?? []).map((voucher) => {
    const stars = getRedeemedStars(voucher?.Desc);
    return {
      type: "exchange",
      id: voucher?.ID,
      date: voucher?.CreateDate,
      stars: stars == null ? null : -stars,
      detail: voucher?.Code,
    };
  });
  const history = [...bookings, ...exchanges].sort(
    (left, right) => (Date.parse(right.date) || 0) - (Date.parse(left.date) || 0),
  );
  const earned = bookings.reduce((sum, entry) => sum + entry.stars, 0);
  const redeemed = exchanges.reduce((sum, entry) => sum - (entry.stars ?? 0), 0);

  return { balance: Math.max(0, earned - redeemed), history };
}
