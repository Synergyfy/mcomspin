import { Injectable, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';

@Injectable()
export class UploadsService {
  private uploadDir: string;

  constructor(private configService: ConfigService) {
    this.uploadDir = path.resolve(this.configService.get('UPLOAD_DIR', './uploads'));
    if (!fs.existsSync(this.uploadDir)) {
      fs.mkdirSync(this.uploadDir, { recursive: true });
    }
  }

  async uploadFile(file: Express.Multer.File): Promise<string> {
    if (!file) throw new BadRequestException('No file provided');

    const extensions: Record<string, string> = {
      'image/jpeg': '.jpg',
      'image/png': '.png',
      'image/webp': '.webp',
      'image/gif': '.gif',
    };
    const extension = extensions[file.mimetype];
    if (!extension) {
      throw new BadRequestException('Invalid file type. Allowed: jpg, png, webp, gif');
    }

    const filename = `${Date.now()}-${crypto.randomUUID()}${extension}`;
    const filepath = path.join(this.uploadDir, filename);

    await fs.promises.writeFile(filepath, file.buffer);
    return `/uploads/${filename}`;
  }
}
