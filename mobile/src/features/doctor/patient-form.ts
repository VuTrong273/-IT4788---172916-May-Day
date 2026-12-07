export function formatInsuranceDateInput(text: string, previous = ''): string {
  const isoPaste = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(text);
  if (isoPaste) {
    text = `${isoPaste[3].padStart(2, '0')}/${isoPaste[2].padStart(2, '0')}/${isoPaste[1]}`;
  }
  let digits = text.replace(/\D/g, '').slice(0, 8);

  if (previous.endsWith('/') && text === previous.slice(0, -1)) {
    digits = digits.slice(0, -1);
  }

  if (digits.length < 2) return digits;
  if (digits.length < 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

export function insuranceDateToIso(value: string): string {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  return match ? `${match[3]}-${match[2]}-${match[1]}` : value;
}

export function insuranceDateFromIso(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : value;
}

export function insuranceDateInputError(value: string): string | undefined {
  const [dayText = '', monthText = '', yearText = ''] = value.split('/');
  const day = Number(dayText);
  const month = Number(monthText);
  if (dayText.length === 2 && (day < 1 || day > 31)) return 'Ngày phải từ 01 đến 31.';
  if (monthText.length === 2 && (month < 1 || month > 12)) return 'Tháng phải từ 01 đến 12.';
  if (yearText.length !== 4) return undefined;
  const year = Number(yearText);
  if (year < 1) return 'Năm phải lớn hơn 0000.';
  const lastDayDate = new Date(0);
  lastDayDate.setUTCFullYear(year, month, 0);
  const lastDay = lastDayDate.getUTCDate();
  if (day > lastDay) return `Tháng ${monthText} năm ${yearText} chỉ có ${lastDay} ngày.`;
  return undefined;
}
