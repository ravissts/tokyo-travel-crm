const isValidEmailAddress = (value, required = false) => {
  if (value == null) return !required;
  if (typeof value !== "string") return false;
  const email = value.trim();
  if (!email) return !required;
  const [local] = email.split("@", 1);
  return email.length <= 254 && local.length <= 64 && !/^\.|\.\.|\.$/.test(local) &&
    /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/i.test(email);
};

module.exports = { isValidEmailAddress };
