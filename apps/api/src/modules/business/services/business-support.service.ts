import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';

@Injectable()
export class BusinessSupportService {
  constructor(private prisma: PrismaService) {}

  list(businessId: string) {
    return this.prisma.supportTask.findMany({
      where: { businessId },
      include: { assignedTo: { select: { id: true, firstName: true, lastName: true } }, submissions: { orderBy: { createdAt: 'desc' } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  create(businessId: string, userId: string, dto: any) {
    return this.prisma.supportTask.create({
      data: { businessId, createdById: userId, title: dto.title, description: dto.description, type: (dto.type as any) || 'Other', status: 'Open' as any },
    });
  }

  async approve(businessId: string, userId: string, taskId: string) {
    const task = await this.prisma.supportTask.findFirst({ where: { id: taskId, businessId } });
    if (!task) throw new NotFoundException('Task not found');
    return this.prisma.supportTask.update({ where: { id: taskId }, data: { status: 'Completed' as any, approvedAt: new Date(), approvedById: userId } });
  }
}
