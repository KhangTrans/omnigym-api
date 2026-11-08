export class StaffTrainerReviewClientDto {
  id: string;
  name: string;
  code: string;
  avatarUrl?: string | null;
  phone?: string | null;
  email?: string | null;
}

export class StaffTrainerReviewTrainerDto {
  id: string;
  name: string;
  specialization?: string | null;
  avatarUrl?: string | null;
  phone?: string | null;
  email?: string | null;
  qualityScore: number;
}

export class StaffTrainerReviewPackageDto {
  id?: string | null;
  name: string;
  type?: string | null;
}

export class StaffTrainerReviewDetailDataDto {
  id: string;
  rating: number;
  comment: string;
  replyComment?: string | null;
  replyAt?: string | null;
  hasReply: boolean;
  status: 'Replied' | 'Pending Reply';
  createdAt: string;
  formattedDate: string;
  client: StaffTrainerReviewClientDto;
  trainer: StaffTrainerReviewTrainerDto;
  package?: StaffTrainerReviewPackageDto | null;
}

export class StaffTrainerReviewDetailResponseDto {
  statusCode: number;
  message: string;
  data: StaffTrainerReviewDetailDataDto;
}
