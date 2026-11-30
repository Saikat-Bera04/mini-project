import type { Request, Response } from 'express';
import { BaseController } from '../../core/http/BaseController';
import type { FileService } from './files.service';

export class FileController extends BaseController {
  constructor(private readonly service: FileService) {
    super();
  }

  download = this.handle(async (req: Request, res: Response) => {
    const key = `${req.params.module}/${req.params.filename}`;
    const { stream, fileName, mimeType } = await this.service.getAuthorizedStream(req.user!, key);
    res.setHeader('Content-Type', mimeType);
    res.setHeader(
      'Content-Disposition',
      `inline; filename="${encodeURIComponent(fileName)}"`,
    );
    stream.pipe(res);
  });
}
