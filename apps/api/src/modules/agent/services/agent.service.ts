import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';

@Injectable()
export class AgentService {
  constructor(private prisma: PrismaService) {}

  async dashboard(agentId: string) {
    const [assignedBusinesses, openTasks, completedTasks] = await Promise.all([
      this.prisma.businessAssignment.count({ where: { agentId, status: 'Active' } }),
      this.prisma.supportTask.count({ where: { assignedToId: agentId, status: { in: ['Open','Assigned','InProgress','Submitted','Rejected'] as any } } }),
      this.prisma.supportTask.count({ where: { assignedToId: agentId, status: { in: ['Approved','Completed'] as any } } }),
    ]);
    const tasks = await this.prisma.supportTask.findMany({
      where: { assignedToId: agentId },
      include: { business: { select: { id: true, name: true } } },
      orderBy: { createdAt: 'desc' },
      take: 10,
    });
    return { stats: { assignedBusinesses, openTasks, completedTasks }, tasks };
  }

  async myBusinesses(agentId: string) {
    return this.prisma.businessAssignment.findMany({
      where: { agentId, status: 'Active' },
      include: { business: { include: { verification: true, _count: { select: { supportTasks: true } } } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async myTasks(agentId: string, status?: string) {
    return this.prisma.supportTask.findMany({
      where: { assignedToId: agentId, ...(status ? { status: status as any } : {}) },
      include: { business: { select: { id: true, name: true } }, submissions: { orderBy: { createdAt: 'desc' }, take: 5 } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async acceptTask(agentId: string, taskId: string) {
    const task = await this.prisma.supportTask.findUnique({ where: { id: taskId } });
    if (!task || task.assignedToId !== agentId) throw new NotFoundException('Task not found');
    return this.prisma.supportTask.update({ where: { id: taskId }, data: { status: 'InProgress' as any } });
  }

  async submitTask(agentId: string, taskId: string, dto: { content?: string; assetUrl?: string }) {
    const task = await this.prisma.supportTask.findUnique({ where: { id: taskId } });
    if (!task || task.assignedToId !== agentId) throw new NotFoundException('Task not found');
    if (!['Assigned','InProgress','Rejected'].includes(task.status as any)) throw new BadRequestException('Task cannot be submitted in current status');
    const submission = await this.prisma.taskSubmission.create({
      data: { taskId, submittedById: agentId, content: dto.content, assetUrl: dto.assetUrl, status: 'submitted' },
    });
    await this.prisma.supportTask.update({ where: { id: taskId }, data: { status: 'Submitted' as any } });
    return submission;
  }

  async createBusinessRequest(agentId: string, dto: { businessId?: string; title: string; description?: string; type?: string }) {
    if (dto.businessId) {
      const assignment = await this.prisma.businessAssignment.findFirst({ where: { agentId, businessId: dto.businessId, status: 'Active' } });
      if (!assignment) throw new ForbiddenException('Not assigned to this business');
    }
    return this.prisma.supportTask.create({
      data: {
        businessId: dto.businessId,
        createdById: agentId,
        assignedToId: agentId,
        title: dto.title,
        description: dto.description,
        type: (dto.type as any) || 'Other',
        status: 'InProgress' as any,
      },
    });
  }
}
