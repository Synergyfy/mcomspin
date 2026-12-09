import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { randomBytes } from 'crypto';

@Injectable()
export class BusinessQrService {
  constructor(private prisma: PrismaService) {}
  list(businessId: string) {
    return this.prisma.qLink.findMany({ where: { businessId, deletedAt: null }, orderBy: { createdAt: 'desc' } });
  }
  async create(businessId: string, body: { label?: string }) {
    const code = randomBytes(5).toString('hex');
    const q = await this.prisma.qLink.create({ data: { businessId, type: 'Business' as any, code, label: body.label || 'MCOMSpin QR', targetId: businessId, targetUrl: `/play?code=${code}&businessId=${businessId}`, isActive: true } });
    return q;
  }
}
