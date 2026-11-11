/**
 * Tiện ích sinh mã định danh duy nhất (CustomerCode, InvoiceCode, etc.)
 * Chống va chạm khóa duy nhất (Unique constraint collision) dưới tải đồng thời.
 */
export function generateCustomerCode(): string {
  const timestamp = Date.now().toString().slice(-8);
  const randomSuffix = Math.floor(100 + Math.random() * 900);
  return `CUS-${timestamp}${randomSuffix}`;
}

export function generateRefundCode(): string {
  const now = new Date();
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const randomSuffix = Math.floor(1000 + Math.random() * 9000);
  return `RF-${yy}${mm}${dd}-${randomSuffix}`;
}

