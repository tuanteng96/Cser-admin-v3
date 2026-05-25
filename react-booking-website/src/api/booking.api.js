import http from './configs/http'

const bookingApi = {
  getStock: () => {
    return http.get('/api/v3/web?cmd=getStock')
  },
  getService: ({ StockID = '', MemberID = '', Ps = 10, Pi = 1, Key = '' }) => {
    return http.get(
      `/api/v3/mbook?cmd=getroot&memberid=${MemberID}&ps=${Ps}&pi=${Pi}&key=${Key}&stockid=${StockID}`
    )
  },
  getListStaff: stockid => {
    return http.get(
      `/api/gl/select2?cmd=user&includeRoles=1&includeSource=1&crstockid=${stockid}&roles=DV`
    )
  },
  postBooking: data => {
    return http.post(`/api/v3/mbook?cmd=booking`, JSON.stringify(data))
  },
  getConfigName: name => {
    return http.get(`/api/v3/config?cmd=getnames&names=${name}&ignore_root=1`)
  },
  getSheduleOsMin: ({ data }) =>
    http.post(`/api/v3/OS25@Min`, JSON.stringify(data), {
      // headers: {
      //   Authorization: `Bearer ${token}`
      // }
    }),
  getSheduleClassList: ({ data, Token = '' }) => {
    return http.post(`/api/v3/OSC@ClassList`, JSON.stringify(data), {
      headers: {
        Authorization: `Bearer ${Token}`
      }
    })
  },
  getSheduleOsList: ({ data, Token = '' }) => {
    return http.post(`/api/v3/OSC@ClassMemberList`, JSON.stringify(data), {
      headers: {
        Authorization: `Bearer ${Token}`
      }
    })
  },
  addEditSheduleOs: ({ data, Token = '' }) => {
    return http.post(`/api/v3/OSC@ClassMemberEDIT`, JSON.stringify(data), {
      headers: {
        Authorization: `Bearer ${Token}`
      }
    })
  },
  addEditSheduleUpdateOs: ({ data, Token = '' }) => {
    return http.post(`/api/v3/OS25@UpdateList`, JSON.stringify(data), {
      headers: {
        Authorization: `Bearer ${Token}`
      }
    })
  },
  bookContact: data => {
    return http.post('/api/v3/contact23@send', JSON.stringify(data))
  },
  getListBookConfig(data) {
    return http.post(`/api/v3/MemberBookConfig@get`, JSON.stringify(data))
  },
  getBooking({
    MemberID,
    From,
    To,
    StockID,
    Status,
    UserServiceIDs,
    StatusMember,
    StatusBook,
    StatusAtHome,
    Tags = ''
  }) {
    return http.get(
      `/api/v3/MBookApp?cmd=getbooks&memberid=${MemberID}&from=${From}&to=${To}&stockid=${StockID}&status=${Status}&UserServiceIDs=${UserServiceIDs}&StatusMember=${StatusMember}&StatusBook=${StatusBook}&StatusAtHome=${StatusAtHome}&Tags=${Tags}`
    )
  }
}

export default bookingApi
