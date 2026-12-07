import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { Client } from 'minio';
import type { UploadedImage } from '../patient-care/image-validation.js';
import { validateUploadedImages } from '../patient-care/image-validation.js';

@Injectable()
export class ProfileAvatarService {
  private storage() {
    return new Client({
      endPoint: process.env.MINIO_ENDPOINT ?? 'localhost',
      port: Number(process.env.MINIO_PORT ?? 9000),
      useSSL: process.env.MINIO_USE_SSL === 'true',
      accessKey: process.env.MINIO_ACCESS_KEY,
      secretKey: process.env.MINIO_SECRET_KEY,
    });
  }

  private bucket() { return process.env.MINIO_BUCKET ?? 'mayday'; }
  private path(userId: number) { return `profile-avatars/${userId}`; }

  async upload(userId: number, file?: UploadedImage) {
    validateUploadedImages(file ? [file] : []);
    if (!file || file.size > 2 * 1024 * 1024) {
      throw new HttpException({ code: '6002', message: 'Ảnh đại diện tối đa 2 MB', data: {} }, HttpStatus.BAD_REQUEST);
    }
    try {
      await this.storage().putObject(this.bucket(), this.path(userId), file.buffer, file.size, { 'Content-Type': file.mimetype });
      return { code: '1000', message: 'OK', data: {} };
    } catch {
      throw new HttpException({ code: '9903', message: 'Không lưu được ảnh đại diện', data: {} }, HttpStatus.SERVICE_UNAVAILABLE);
    }
  }

  async read(userId: number) {
    try {
      const client = this.storage();
      const info = await client.statObject(this.bucket(), this.path(userId));
      return { stream: await client.getObject(this.bucket(), this.path(userId)), type: info.metaData['content-type'] ?? 'image/jpeg' };
    } catch (error) {
      if ((error as { code?: string }).code === 'NotFound' || (error as { code?: string }).code === 'NoSuchKey' || (error as { statusCode?: number }).statusCode === 404) {
        throw new HttpException({ code: '6001', message: 'Chưa có ảnh đại diện', data: {} }, HttpStatus.NOT_FOUND);
      }
      throw new HttpException({ code: '9903', message: 'Không đọc được ảnh đại diện', data: {} }, HttpStatus.SERVICE_UNAVAILABLE);
    }
  }

  async remove(userId: number) {
    try {
      await this.storage().removeObject(this.bucket(), this.path(userId));
      return { code: '1000', message: 'OK', data: {} };
    } catch {
      throw new HttpException({ code: '9903', message: 'Không xóa được ảnh đại diện', data: {} }, HttpStatus.SERVICE_UNAVAILABLE);
    }
  }
}
