import { ConfigService } from '@nestjs/config';
import { BadRequestException } from '@nestjs/common';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { UploadsService } from './uploads.service';

describe('UploadsService', () => {
  let uploadDir: string;
  let service: UploadsService;

  beforeEach(() => {
    uploadDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mcomspin-uploads-'));
    service = new UploadsService(new ConfigService({ UPLOAD_DIR: uploadDir }));
  });

  afterEach(() => {
    fs.rmSync(uploadDir, { recursive: true, force: true });
  });

  it('stores an uploaded image and returns its public path', async () => {
    const contents = Buffer.from('test image');
    const file = {
      originalname: 'payload.html',
      mimetype: 'image/png',
      buffer: contents,
    } as Express.Multer.File;

    const url = await service.uploadFile(file);
    const filename = path.basename(url);

    expect(url).toMatch(/^\/uploads\/\d+-[0-9a-f-]+\.png$/);
    expect(fs.readFileSync(path.join(uploadDir, filename))).toEqual(contents);
  });

  it('rejects unsupported file types', async () => {
    const file = {
      originalname: 'payload.svg',
      mimetype: 'image/svg+xml',
      buffer: Buffer.from('<svg />'),
    } as Express.Multer.File;

    await expect(service.uploadFile(file)).rejects.toThrow(BadRequestException);
  });
});
