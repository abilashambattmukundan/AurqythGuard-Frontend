export function isValidOtp(value: string): boolean {
  return /^\d{6}$/.test(value);
}

export function isSupportedQrImage(value: string): boolean {
  return value.startsWith("data:image/png;base64,");
}
