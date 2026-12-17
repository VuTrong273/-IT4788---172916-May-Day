// Nội dung sàng lọc "Báo động đỏ" (Bước 0). Đặt trong code thay vì database
// để tính năng không phụ thuộc schema; đổi câu chữ thì tăng `version`.
// Mobile nên đóng gói một bản sao làm dự phòng khi không gọi được API.
export const RED_FLAG_CONTENT = {
  version: 1,
  emergency_number: '115',
  questions: [
    {
      code: 'DYSPNEA',
      text: 'Khó thở, thở khò khè hoặc cảm giác nghẹn họng',
    },
    {
      code: 'SYNCOPE',
      text: 'Chóng mặt, xây xẩm mặt mày, tức ngực hoặc cảm thấy sắp ngất',
    },
    {
      code: 'ANGIOEDEMA',
      text: 'Sưng nề nhanh ở môi, lưỡi hoặc cổ họng',
    },
    {
      code: 'GI',
      text: 'Đau bụng quặn hoặc nôn mửa liên tục',
    },
  ],
  alert: {
    title: 'NGUY CƠ PHẢN VỆ',
    message:
      'Đến ngay cơ sở y tế gần nhất hoặc dùng Adrenalin nếu có sẵn. Không tiếp tục khai báo trong app.',
    call_prompt: 'Bạn có muốn gọi cấp cứu ngay bây giờ không?',
  },
  first_aid:
    'Trong lúc chờ: nằm đầu thấp, kê cao chân, không đứng lên đột ngột. Nếu có bút Adrenalin, tiêm mặt ngoài giữa đùi.',
} as const;

export type RedFlagCode = (typeof RED_FLAG_CONTENT.questions)[number]['code'];
