import { RegisterDto } from '../dto/register.dto';

export interface OtpData {
  otp: string;
  userData: RegisterDto;
}

export interface JwtPayload {
  sub: string;
  email: string;
  fullName: string | null;
  role: string;
  roles?: string[];
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface AuthResponse {
  message: string;
  user: {
    id: string;
    email: string;
    fullName: string | null;
    phoneNumber?: string | null;
    role: string;
    roles?: string[];
  };
  accessToken: string;
  refreshToken: string;
}
