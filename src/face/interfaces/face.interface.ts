export interface FaceRegisterResult {
  personId: string;
  userId: string;
  message: string;
}

export interface FaceCheckInResult {
  userId: string;
  personId: string;
  confidence: number;
  message: string;
  timestamp: string;
}
