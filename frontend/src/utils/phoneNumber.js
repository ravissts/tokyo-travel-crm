export const isValidPhoneNumber = (value, required = false) => {
  if (value == null) return !required;
  if (typeof value !== "string" && typeof value !== "number") return false;
  const text = String(value).trim();
  return text === "" ? !required : /^[0-9]{10}$/.test(text);
};

export const phoneNumberMessage = "Enter exactly 10 digits, with no spaces or symbols.";

export function phoneInputProps(onChange) {
  return {
    inputMode: "numeric",
    onChange(event) {
      const input = event.currentTarget;
      if (!/^[0-9]{0,10}$/.test(input.value.trim())) {
        // Keep the previous controlled value and require a valid edit before submitting.
        input.setCustomValidity(phoneNumberMessage);
        input.reportValidity();
        return;
      }

      input.setCustomValidity("");
      onChange(event);
    },
    onInvalid(event) {
      event.currentTarget.setCustomValidity(phoneNumberMessage);
    },
  };
}
