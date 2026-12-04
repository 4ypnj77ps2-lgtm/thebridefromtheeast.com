// Field definitions for each form. The Worker only accepts these fields,
// trims them, enforces max lengths, and checks the required ones.
// To add a field: add it here, add a column in a new migration, add it to the HTML form.

export const FORMS = {
  "class-signup": {
    table: "class_signups",
    fields: {
      name:       { required: true,  max: 200 },
      email:      { required: true,  max: 320, type: "email" },
      phone:      { required: false, max: 50 },
      parish:     { required: false, max: 200 },
      heard_from: { required: false, max: 200 },
      message:    { required: false, max: 4000 },
    },
  },
  "speaking-inquiry": {
    table: "speaking_inquiries",
    fields: {
      name:          { required: true,  max: 200 },
      email:         { required: true,  max: 320, type: "email" },
      phone:         { required: false, max: 50 },
      organization:  { required: true,  max: 300 },
      event_type:    { required: false, max: 200 },
      event_date:    { required: false, max: 100 },
      location:      { required: false, max: 300 },
      audience_size: { required: false, max: 100 },
      message:       { required: true,  max: 6000 },
    },
  },
  contact: {
    table: "contact_messages",
    fields: {
      name:    { required: true,  max: 200 },
      email:   { required: true,  max: 320, type: "email" },
      subject: { required: false, max: 300 },
      message: { required: true,  max: 6000 },
    },
  },
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Returns { values } on success or { errors } (field -> message) on failure.
export function validate(formName, input) {
  const form = FORMS[formName];
  const values = {};
  const errors = {};
  for (const [field, rule] of Object.entries(form.fields)) {
    let v = input[field];
    v = typeof v === "string" ? v.trim() : "";
    if (!v) {
      if (rule.required) errors[field] = "This field is required.";
      values[field] = null;
      continue;
    }
    if (v.length > rule.max) {
      errors[field] = `Please keep this under ${rule.max} characters.`;
      continue;
    }
    if (rule.type === "email" && !EMAIL_RE.test(v)) {
      errors[field] = "Please enter a valid email address.";
      continue;
    }
    values[field] = rule.type === "email" ? v.toLowerCase() : v;
  }
  return Object.keys(errors).length ? { errors } : { values };
}
