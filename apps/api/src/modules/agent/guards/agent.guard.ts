import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Role } from '../../../common/constants/roles.constant';

@Injectable()
export class AgentGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest();
    const user = req.user;
    if (!user?.roles?.includes(Role.AccountManager) && !user?.roles?.includes(Role.SuperAdmin)) {
      throw new ForbiddenException('Account Manager access required');
    }
    req.agentId = user.id;
    return true;
  }
}
