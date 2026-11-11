import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';

/** Prisma xatolarini tushunarli HTTP javoblarga aylantiradi */
@Catch(Prisma.PrismaClientKnownRequestError)
export class PrismaExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(PrismaExceptionFilter.name);

  catch(e: Prisma.PrismaClientKnownRequestError, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse();
    let status: number = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = "Ma'lumotlar bazasi xatosi";

    switch (e.code) {
      case 'P2002':
        status = HttpStatus.CONFLICT;
        message = 'Bunday qiymat allaqachon mavjud (unikal maydon takrorlandi)';
        break;
      case 'P2025':
        status = HttpStatus.NOT_FOUND;
        message = 'Yozuv topilmadi';
        break;
      case 'P2003':
        status = HttpStatus.BAD_REQUEST;
        message = "Bog'liq yozuv topilmadi yoki yozuv boshqa ma'lumotlarda ishlatilgan";
        break;
      default:
        this.logger.error(e.message, e.stack);
    }
    res.status(status).json({ statusCode: status, message, code: e.code });
  }
}
