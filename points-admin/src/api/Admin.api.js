import { http } from "../helpers";

const AdminAPI = {
  PointsList: ({ data }) =>
    http.post(`/api/v3/MemberPoint27@Get`, JSON.stringify(data), {
      headers: {
        Authorization: `Bearer ${window.top.token}`,
      },
    }),
  PointsDeleteId: ({ data }) =>
    http.post(`/api/v3/MemberPoint27@delete`, JSON.stringify(data), {
      headers: {
        Authorization: `Bearer ${window.top.token}`,
      },
    }),
  PointsEditId: ({ data }) =>
    http.post(`/api/v3/MemberPoint27@edit`, JSON.stringify(data), {
      headers: {
        Authorization: `Bearer ${window.top.token}`,
      },
    }),
  PointsConvert: ({ data }) =>
    http.post(`/api/v3/MemberPoint27@convert`, JSON.stringify(data), {
      headers: {
        Authorization: `Bearer ${window.top.token}`,
      },
    }),
  PointsAdd: ({ data }) =>
    http.post(`/api/v3/MemberPoint27@update`, JSON.stringify(data), {
      headers: {
        Authorization: `Bearer ${window.top.token}`,
      },
    }),
  clientPointsVoucher({ data }) {
    return http.post(`/api/v4/gift@get`, JSON.stringify(data), {
      headers: {
        Authorization: `Bearer ${window.top.token}`,
      },
    });
  },
  clientChangePointVoucher({ data }) {
    return http.post(`/api/v4/gift@swap`, JSON.stringify(data), {
      headers: {
        Authorization: `Bearer ${window.top.token}`,
      },
    });
  },
  completedMemberServices({ MemberID, from, to, StockID }) {
    return http.get(`/api/v3/MBookApp`, {
      params: {
        cmd: "getbooks",
        memberid: MemberID,
        from,
        to,
        stockid: StockID,
        status: "THUC_HIEN_XONG",
        UserServiceIDs: "",
        StatusMember: "",
        StatusBook: "",
        StatusAtHome: "",
        Tags: "",
      },
      headers: { Authorization: `Bearer ${window.top.token}` },
    });
  },
  memberVoucherExchanges(data) {
    return http.post(`/apia/khach-hang/ma-giam-gia`, JSON.stringify(data), {
      headers: { Authorization: `Bearer ${window.top.token}` },
    });
  },
};

export default AdminAPI;
