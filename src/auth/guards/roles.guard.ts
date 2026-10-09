import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from '../decorators/roles.decorator';
import { Role } from '../enums/role.enum';
import { JwtPayload } from '../interfaces/auth.interface';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<(Role | string)[]>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );

    // Nếu route không yêu cầu role cụ thể thì cho phép truy cập
    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user: JwtPayload = request.user;

    if (!user) {
      throw new UnauthorizedException(
        'Không tìm thấy thông tin người dùng. Vui lòng kiểm tra lại xác thực (JwtAuthGuard).',
      );
    }

    // Lấy danh sách roles của user từ JWT payload
    const userRoles: string[] = [];
    if (user.role) {
      userRoles.push(user.role);
    }
    if (Array.isArray(user.roles)) {
      userRoles.push(...user.roles);
    }

    // System admin (SYSTEM_ADMIN / ADMIN) có toàn quyền truy cập các chức năng quản trị
    const isSystemAdmin =
      userRoles.includes(Role.SYSTEM_ADMIN) || userRoles.includes('ADMIN');
    const isAdministrativeRoute = requiredRoles.some((role) =>
      [Role.SYSTEM_ADMIN, 'ADMIN', Role.MANAGER, Role.STAFF].includes(
        role as Role,
      ),
    );

    // Kiểm tra xem user có ít nhất một trong các role yêu cầu hay không
    const hasRole =
      (isSystemAdmin && isAdministrativeRoute) ||
      requiredRoles.some((role) => userRoles.includes(role));

    if (!hasRole) {
      throw new ForbiddenException(
        `Bạn không có quyền truy cập tài nguyên này (Yêu cầu vai trò: ${requiredRoles.join(', ')}).`,
      );
    }

    return true;
  }
}
