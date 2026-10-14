import { PartialType } from '@nestjs/swagger';
import { CreateTrainerPackageDto } from './create-trainer-package.dto';

export class UpdateTrainerPackageDto extends PartialType(
  CreateTrainerPackageDto,
) {}
