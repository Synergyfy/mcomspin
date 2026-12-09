import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';

@Injectable()
export class AdminTasksService {
  constructor(private prisma: PrismaService) {}

  list(query: { status?: string; agentId?: string; businessId?: string }) {
    return this.prisma.supportTask.findMany({
      where: { ...(query.status ? { status: query.status as any } : {}), ...(query.agentId ? { assignedToId: query.agentId } : {}), ...(query.businessId ? { businessId: query.businessId } : {}) },
      include: { business: { select: { id: true, name: true } }, assignedTo: { select: { id: true, firstName: true, lastName: true, email: true } }, submissions: { orderBy: { createdAt: 'desc' } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async create(dto: any, createdById: string) {
    return this.prisma.supportTask.create({
      data: {
        businessId: dto.businessId || null,
        createdById,
        assignedToId: dto.assignedToId || null,
        type: (dto.type as any) || 'Other',
        status: (dto.assignedToId ? 'Assigned' : 'Open') as any,
        title: dto.title,
        description: dto.description,
        dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
      },
    });
  }

  async assign(id: string, assignedToId: string) {
    const task = await this.prisma.supportTask.findUnique({ where: { id } });
    if (!task) throw new NotFoundException('Task not found');
    return this.prisma.supportTask.update({ where: { id }, data: { assignedToId, status: 'Assigned' as any } });
  }

  async reviewSubmission(taskId: string, submissionId: string, status: 'approved'|'revision_requested', reviewNotes: string|undefined, reviewerId: string) {
    const submission = await this.prisma.taskSubmission.findUnique({ where: { id: submissionId } });
    if (!submission || submission.taskId !== taskId) throw new NotFoundException('Submission not found');
    await this.prisma.taskSubmission.update({ where: { id: submissionId }, data: { status, reviewNotes, reviewedById: reviewerId, reviewedAt: new Date() } });
    const taskStatus = status === 'approved' ? 'Approved' : 'Rejected';
    return this.prisma.supportTask.update({ where: { id: taskId }, data: { status: taskStatus as any, approvedAt: status === 'approved' ? new Date() : null, approvedById: status === 'approved' ? reviewerId : null } });
  }
}
