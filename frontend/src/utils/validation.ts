export type FormErrors = Record<string, string>;

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const phonePattern = /^[0-9+\s()-]{8,20}$/;

export const isEmail = (value: string) => emailPattern.test(value.trim());
export const isPhone = (value: string) => phonePattern.test(value.trim());
export const isNonEmpty = (value: string) => value.trim().length > 0;

export function requireFields(
  values: Record<string, string>,
  labels: Record<string, string>,
): FormErrors {
  const errors: FormErrors = {};
  for (const [key, value] of Object.entries(values)) {
    if (!isNonEmpty(value)) errors[key] = `${labels[key] ?? key} không được để trống`;
  }
  return errors;
}
