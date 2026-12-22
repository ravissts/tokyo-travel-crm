const isValidPhoneNumber = (value, required = false) => {
  if (value == null) return !required;
  if (typeof value !== "string" && typeof value !== "number") return false;
  const text = String(value).trim();
  return text === "" ? !required : /^[0-9]{10}$/.test(text);
};

const phoneNumberMessage = "Enter exactly 10 digits, with no spaces or symbols.";

module.exports = { isValidPhoneNumber, phoneNumberMessage };
