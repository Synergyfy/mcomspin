import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { AgentController } from './controllers/agent.controller';
import { AgentService } from './services/agent.service';

@Module({
  imports: [PrismaModule],
  controllers: [AgentController],
  providers: [AgentService],
})
export class AgentModule {}
