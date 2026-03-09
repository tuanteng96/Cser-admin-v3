import React, { useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import moment from 'moment'
import { useQuery } from 'react-query'
import bookingApi from 'src/api/booking.api'

function PickerTreatment({ children, callback, MemberID, value, onChange }) {
  const [visible, setVisible] = useState(false)

  let { data, isLoading } = useQuery({
    queryKey: ['ListOsMember', { visible, MemberID }],
    queryFn: async () => {
      let { data } = await bookingApi.getSheduleOsMin({
        data: {
          MemberIDs: [MemberID?.ID],
          ProdIDs: [],
          Date: moment().format('YYYY-MM-DD')
        }
      })
      return data.lst
        ? data.lst
            .filter(x => x.ClassList && x.ClassList.length > 0)
            .map(x => ({
              ...x,
              value: x.OS.ID,
              label: x.Prod.Title
            }))
        : []
    },
    onSuccess: rs => {
      if (rs && rs.length === 1) {
        onChange && onChange(rs[0])
      }
    }
  })

  const close = () => {
    setVisible(false)
  }

  return (
    <>
      {children({
        open: () => {
          setVisible(true)
        },
        close
      })}
      {createPortal(
        <AnimatePresence mode="wait">
          {visible && (
            <>
              <motion.div
                className="fixed w-full h-full top-0 left-0 bg-black/40 z-[100]"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ type: 'spring', bounce: 0, duration: 0.4 }}
                onClick={close}
              ></motion.div>
              <motion.div
                className="fixed w-100 bottom-0 left-0 bg-white z-[101] h-3/5"
                initial={{ y: '100%', opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: '100%' }}
                transition={{ type: 'spring', bounce: 0, duration: 0.4 }}
                style={{
                  borderRadius: '5px 5px 0 0',
                  overflow: 'hidden'
                }}
              >
                <div className="flex flex-col h-full">
                  <div className="flex items-center justify-between p-3 border-b">
                    <div className="font-semibold text-[16px] uppercase">
                      Thẻ liệu trình của bạn
                    </div>
                    <div onClick={close}>
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        fill="none"
                        viewBox="0 0 24 24"
                        strokeWidth="1.5"
                        stroke="currentColor"
                        className="w-6"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M6 18 18 6M6 6l12 12"
                        />
                      </svg>
                    </div>
                  </div>
                  <div className="overflow-auto grow">
                    {isLoading && <div className="p-15px">Đang tải ...</div>}
                    {!isLoading && (
                      <>
                        {data &&
                          data.map((item, index) => (
                            <div
                              className="px-3 py-3.5"
                              key={index}
                              style={{
                                borderBottom: '1px dashed #f1f1f1',
                                color:
                                  item.value === value && 'var(--ezs-color)',
                                position: 'relative'
                              }}
                              onClick={() => {
                                onChange(item)
                                close()
                              }}
                            >
                              <div>
                                <div className="text-[15px] font-medium mb-px">
                                  {item.label}
                                </div>
                                <div className="text-[15px] fw-300 text-muted">
                                  {item.ClassList.map(x => x.Title).join(', ')}
                                </div>
                              </div>
                              {item.value === value && (
                                <svg
                                  xmlns="http://www.w3.org/2000/svg"
                                  fill="none"
                                  viewBox="0 0 24 24"
                                  strokeWidth="1.5"
                                  stroke="currentColor"
                                  style={{
                                    position: 'absolute',
                                    width: '24px',
                                    right: '15px',
                                    top: '50%',
                                    transform: 'translateY(-50%)'
                                  }}
                                >
                                  <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    d="m4.5 12.75 6 6 9-13.5"
                                  />
                                </svg>
                              )}
                            </div>
                          ))}
                        {(!data || data.length === 0) && (
                          <div className="p-15px">
                            Bạn chưa có thẻ liệu trình ?
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </motion.div>
            </>
          )}
        </AnimatePresence>,
        document.body
      )}
    </>
  )
}

export default PickerTreatment
