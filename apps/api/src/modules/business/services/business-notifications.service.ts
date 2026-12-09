import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { SendNotificationDto } from '../dto/send-notification.dto';

@Injectable()
export class BusinessNotificationsService {
  constructor(private prisma: PrismaService) {}

  async send(userId: string, dto: SendNotificationDto) {
    const notification = await this.prisma.notification.create({
      data: {
        userId,
        title: dto.title,
        body: dto.message,
        type: 'Alert',
        channel: 'InApp',
        data: dto.metadata,
      },
    });

    return { sent: 1, channels: ['InApp'], notification };
  }
}
