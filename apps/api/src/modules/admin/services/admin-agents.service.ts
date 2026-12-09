import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { Role } from '../../../common/constants/roles.constant';

@Injectable()
export class AdminAgentsService {
  constructor(private prisma: PrismaService) {}

  async list() {
    return this.prisma.user.findMany({
      where: { roles: { some: { role: { name: Role.AccountManager as any } } } },
      select: { id: true, firstName: true, lastName: true, email: true, phone: true, isActive: true, createdAt: true,
        agentAssignments: { include: { business: { select: { id: true, name: true } } } },
        _count: { select: { supportTasksAssigned: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async assignBusiness(agentId: string, businessId: string, assignedBy?: string) {
    const [agent, business] = await Promise.all([
      this.prisma.user.findUnique({ where: { id: agentId }, include: { roles: { include: { role: true } } } }),
      this.prisma.business.findUnique({ where: { id: businessId } }),
    ]);
    if (!agent || !agent.roles.some(r => r.role.name === (Role.AccountManager as any))) throw new NotFoundException('Agent not found');
    if (!business) throw new NotFoundException('Business not found');
    return this.prisma.businessAssignment.upsert({
      where: { businessId_agentId: { businessId, agentId } },
      update: { status: 'Active' as any, assignedBy },
      create: { businessId, agentId, assignedBy, status: 'Active' as any },
    });
  }

  async assignments(agentId?: string) {
    return this.prisma.businessAssignment.findMany({
      where: { ...(agentId ? { agentId } : {}), status: 'Active' as any },
      include: { business: { select: { id: true, name: true, slug: true } }, agent: { select: { id: true, firstName: true, lastName: true, email: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }
}
