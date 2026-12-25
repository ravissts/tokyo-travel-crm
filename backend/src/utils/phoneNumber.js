const isValidPhoneNumber = (value, required = false) => {
  if (value == null) return !required;
  if (typeof value !== "string" && typeof value !== "number") return false;
  const text = String(value).trim();
  return text === "" ? !required : /^[0-9]{10}$/.test(text);
};

const phoneNumberMessage = "Enter exactly 10 digits, with no spaces or symbols.";

const hotelPhoneNumberMessage = "Enter a Japanese number such as 03-1234-5678 or +81 90 1234 5678, or 10 digits without separators.";

function isValidHotelPhoneNumber(value, required = false) {
  if (isValidPhoneNumber(value, required)) return true;
  if (typeof value !== "string") return false;
  const text = value.trim();
  if (!/^(?:0|\+81)[ -]*[1-9]\d*(?:[ -]+\d+)*$/.test(text)) return false;
  const nationalNumber = text.replace(/^(?:0|\+81)/, "").replace(/[ -]/g, "");
  return /^(?:[1-9][1-9]\d{7}|(?:120|180|570|990)\d{6}|(?:50|60|70|80|90)\d{8})$/.test(nationalNumber);
}

module.exports = { isValidPhoneNumber, phoneNumberMessage, isValidHotelPhoneNumber, hotelPhoneNumberMessage };
