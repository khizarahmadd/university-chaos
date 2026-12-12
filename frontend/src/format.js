const dateFormat = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
const dateTimeFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true });
const timeFormat = new Intl.DateTimeFormat('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true });
const numberFormat = new Intl.NumberFormat('en-PK');

// "2027-05-10" is a calendar day, so it is read in local time, not UTC.
export const day = (iso) => (iso ? dateFormat.format(new Date(`${iso}T00:00`)) : '');
export const dateTime = (iso) => (iso ? dateTimeFormat.format(new Date(iso)) : '');
export const clock = (hhmm, addMinutes = 0) => {
  const [h, m] = hhmm.split(':').map(Number);
  return timeFormat.format(new Date(2000, 0, 1, h, m + addMinutes));
};
export const timeRange = (start, minutes) => `${clock(start)} to ${clock(start, minutes)}`;
// Server messages contain dates like 2027-05-10; this makes them readable.
export const readable = (text) => text.replace(/\d{4}-\d{2}-\d{2}/g, day);
export const rupees = (amount) => `Rs ${numberFormat.format(amount)}`;
export const plural = (n, one, many = `${one}s`) => `${numberFormat.format(n)} ${n === 1 ? one : many}`;
export const gpa = (n) => Number(n).toFixed(2);
