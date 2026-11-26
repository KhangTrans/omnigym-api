import { BadRequestException } from '@nestjs/common';
import { Prisma, RefundStatus } from '@prisma/client';

/** Serialize refund and package usage operations on the same package row. */
export async function lockCustomerPackages(
  tx: Prisma.TransactionClient,
  packageIds: string[],
): Promise<void> {
  for (const id of [...new Set(packageIds)].sort()) {
    await tx.$queryRaw`SELECT cpkg_id FROM customer_packages WHERE cpkg_id = ${id}::uuid FOR UPDATE`;
  }
}

export async function assertPackageNotUnderRefund(
  tx: Prisma.TransactionClient,
  packageIds: string[],
): Promise<void> {
  const active = await tx.refundRequest.findFirst({
    where: {
      cpkgId: { in: packageIds },
      status: { in: [RefundStatus.PENDING, RefundStatus.APPROVED] },
    },
    select: { id: true },
  });
  if (active) {
    throw new BadRequestException(
      'This package is being reviewed for a refund and cannot be used.',
    );
  }
}
