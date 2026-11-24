import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { account_status_enum } from '@prisma/client';
import { JwtPayload } from '../interfaces/auth.interface';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const authHeader = request.headers['authorization'];
    const cookieToken = request.cookies?.omnigym_token;

    const token =
      authHeader && authHeader.startsWith('Bearer ')
        ? authHeader.split(' ')[1]
        : cookieToken;

    if (!token) {
      throw new UnauthorizedException(
        'Authentication token is missing or not provided.',
      );
    }
    let payload: JwtPayload;
    try {
      const secret = this.configService.get<string>('JWT_SECRET');
      payload = await this.jwtService.verifyAsync(token, {
        secret,
      });
    } catch {
      throw new UnauthorizedException(
        'Session expired or token is invalid. Please sign in again.',
      );
    }

    // Gate Enforcement: Kiểm tra tài khoản còn tồn tại và còn ACTIVE hay không
    if (payload?.sub) {
      const account = await this.prisma.account.findUnique({
        where: { id: payload.sub },
        select: { id: true, status: true },
      });

      if (!account) {
        throw new UnauthorizedException(
          'User account no longer exists in the system.',
        );
      }

      if (account.status === account_status_enum.LOCKED) {
        throw new ForbiddenException(
          'Your account has been locked or deactivated. Please contact support.',
        );
      }
    }

    request.user = payload;
    return true;
  }
}
