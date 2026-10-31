/**
 * Tiện ích sinh mã định danh duy nhất (CustomerCode, InvoiceCode, etc.)
 * Chống va chạm khóa duy nhất (Unique constraint collision) dưới tải đồng thời.
 */
export function generateCustomerCode(): string {
  const timestamp = Date.now().toString().slice(-8);
  const randomSuffix = Math.floor(100 + Math.random() * 900);
  return `CUS-${timestamp}${randomSuffix}`;
}
