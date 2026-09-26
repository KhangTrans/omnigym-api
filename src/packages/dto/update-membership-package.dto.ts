import { PartialType } from '@nestjs/swagger';
import { CreateMembershipPackageDto } from './create-membership-package.dto';

export class UpdateMembershipPackageDto extends PartialType(
  CreateMembershipPackageDto,
) {}
