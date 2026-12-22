import { mkdirSync } from 'fs';
import { resolve } from 'path';
import { randomUUID } from 'crypto';
import { BadRequestException } from '@nestjs/common';
import { diskStorage } from 'multer';
import { MulterOptions } from '@nestjs/platform-express/multer/interfaces/multer-options.interface';

/**
 * Almacenamiento local de los archivos subidos desde la app (fotos de daños,
 * comprobantes). Los archivos no se sirven como estáticos: se descargan por
 * GET /documentos/archivo/:nombre, que exige JWT y acceso a la entidad.
 */
export const UPLOADS_DIR = resolve(process.env.UPLOADS_DIR ?? 'uploads');
mkdirSync(UPLOADS_DIR, { recursive: true });

/** Prefijo de archivoUrl para los archivos guardados en este servidor */
export const ARCHIVO_URL_PREFIX = '/api/documentos/archivo/';

const TIPOS_PERMITIDOS: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'application/pdf': '.pdf',
};

/** Nombre generado por el servidor: UUID + extensión permitida */
export const NOMBRE_ARCHIVO_RE = /^[0-9a-f-]{36}\.(jpg|png|pdf)$/;

export const MAX_TAMANIO_ARCHIVO = 10 * 1024 * 1024; // 10 MB

export const multerOptions: MulterOptions = {
  storage: diskStorage({
    destination: UPLOADS_DIR,
    filename: (_req, file, cb) => cb(null, randomUUID() + TIPOS_PERMITIDOS[file.mimetype]),
  }),
  limits: { fileSize: MAX_TAMANIO_ARCHIVO, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (!TIPOS_PERMITIDOS[file.mimetype]) {
      return cb(new BadRequestException('Solo se aceptan imágenes JPG o PNG y archivos PDF'), false);
    }
    cb(null, true);
  },
};

