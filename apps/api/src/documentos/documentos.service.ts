import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { unlink } from 'fs/promises';
import { join } from 'path';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Documento } from '../database/entities/documento.entity';
import { Asegurado } from '../database/entities/asegurado.entity';
import { BienAsegurado } from '../database/entities/bien-asegurado.entity';
import { Poliza } from '../database/entities/poliza.entity';
import { Cuota } from '../database/entities/cuota.entity';
import { Siniestro } from '../database/entities/siniestro.entity';
import { Reclamo } from '../database/entities/reclamo.entity';
import { Usuario } from '../database/entities/usuario.entity';
import { EntidadDocumento, UserRole } from '@gestion-pas/types';
import { CreateDocumentoDto, UploadDocumentoDto } from './dto/documento.dto';
import { ARCHIVO_URL_PREFIX, UPLOADS_DIR } from './archivos';

/** Entidades a las que el asegurado puede adjuntar archivos (las suyas) */
const ENTIDADES_DEL_ASEGURADO = [EntidadDocumento.SINIESTRO, EntidadDocumento.RECLAMO];

@Injectable()
export class DocumentosService {
  constructor(
    @InjectRepository(Documento)
    private readonly documentoRepo: Repository<Documento>,
    @InjectRepository(Asegurado)
    private readonly aseguradoRepo: Repository<Asegurado>,
    @InjectRepository(BienAsegurado)
    private readonly bienRepo: Repository<BienAsegurado>,
    @InjectRepository(Poliza)
    private readonly polizaRepo: Repository<Poliza>,
    @InjectRepository(Cuota)
    private readonly cuotaRepo: Repository<Cuota>,
    @InjectRepository(Siniestro)
    private readonly siniestroRepo: Repository<Siniestro>,
    @InjectRepository(Reclamo)
    private readonly reclamoRepo: Repository<Reclamo>,
  ) {}

  async findByEntidad(
    entidad: EntidadDocumento,
    entidadId: string,
    usuario: Usuario,
  ): Promise<Documento[]> {
    if (ENTIDADES_DEL_ASEGURADO.includes(entidad)) {
      await this.checkAccesoTramite(entidad, entidadId, usuario);
    }
    const relationField = this.entidadToField(entidad);
    return this.documentoRepo.find({
      where: { [relationField]: { id: entidadId }, entidadVinculada: entidad },
      order: { fechaIncorporacion: 'DESC' },
    });
  }

  async create(dto: CreateDocumentoDto): Promise<Documento> {
    const fkField = this.entidadToField(dto.entidadVinculada);
    const entidad = await this.loadEntidad(dto.entidadVinculada, dto.entidadId);

    const documento = this.documentoRepo.create({
      tipo: dto.tipo,
      entidadVinculada: dto.entidadVinculada,
      archivoUrl: dto.archivoUrl,
      tramiteContexto: dto.tramiteContexto ?? null,
      [fkField]: entidad,
    });
    return this.documentoRepo.save(documento);
  }

  /** Registra un documento cuyo archivo se subió a este servidor */
  async createConArchivo(
    dto: UploadDocumentoDto,
    archivo: Express.Multer.File,
    usuario: Usuario,
  ): Promise<Documento> {
    try {
      if (usuario.perfil === UserRole.ASEGURADO && !ENTIDADES_DEL_ASEGURADO.includes(dto.entidadVinculada)) {
        throw new ForbiddenException('Solo podés adjuntar archivos a tus siniestros y reclamos');
      }
      if (ENTIDADES_DEL_ASEGURADO.includes(dto.entidadVinculada)) {
        await this.checkAccesoTramite(dto.entidadVinculada, dto.entidadId, usuario);
      }
      return await this.create({ ...dto, archivoUrl: ARCHIVO_URL_PREFIX + archivo.filename });
    } catch (err) {
      // Si no se registra el documento, no dejar el archivo huérfano en disco
      await unlink(archivo.path).catch(() => {});
      throw err;
    }
  }

  /** Devuelve la ruta en disco de un archivo subido, si el usuario tiene acceso */
  async getRutaArchivo(nombre: string, usuario: Usuario): Promise<string> {
    const documento = await this.documentoRepo.findOne({
      where: { archivoUrl: ARCHIVO_URL_PREFIX + nombre },
      relations: ['siniestro', 'reclamo'],
    });
    if (!documento) throw new NotFoundException('Archivo no encontrado');

    const tramite = documento.siniestro ?? documento.reclamo;
    if (tramite) {
      await this.checkAccesoTramite(documento.entidadVinculada, tramite.id, usuario);
    } else if (usuario.perfil === UserRole.ASEGURADO) {
      throw new ForbiddenException('No tenés acceso a este archivo');
    }
    return join(UPLOADS_DIR, nombre);
  }

  /**
   * Mismas reglas que siniestros y reclamos: el asegurado solo accede a los
   * suyos y el productor a los de su cartera.
   */
  private async checkAccesoTramite(
    entidad: EntidadDocumento,
    id: string,
    usuario: Usuario,
  ): Promise<void> {
    const opciones = { where: { id }, relations: ['asegurado', 'productor'] };
    const tramite: Siniestro | Reclamo | null =
      entidad === EntidadDocumento.SINIESTRO
        ? await this.siniestroRepo.findOne(opciones)
        : await this.reclamoRepo.findOne(opciones);
    if (!tramite) throw new NotFoundException(`Entidad ${entidad} con id ${id} no encontrada`);

    if (usuario.perfil === UserRole.ASEGURADO && tramite.asegurado?.id !== usuario.asegurado?.id) {
      throw new ForbiddenException(`Solo podés acceder a tus propios ${entidad}s`);
    }
    if (usuario.perfil === UserRole.PRODUCTOR && tramite.productor?.id !== usuario.productor?.id) {
      throw new ForbiddenException(`Este ${entidad} no pertenece a tu cartera`);
    }
  }

  private async loadEntidad(entidad: EntidadDocumento, id: string): Promise<object> {
    const repos: Record<EntidadDocumento, Repository<object>> = {
      [EntidadDocumento.ASEGURADO]: this.aseguradoRepo,
      [EntidadDocumento.BIEN]: this.bienRepo,
      [EntidadDocumento.POLIZA]: this.polizaRepo,
      [EntidadDocumento.CUOTA]: this.cuotaRepo,
      [EntidadDocumento.SINIESTRO]: this.siniestroRepo,
      [EntidadDocumento.RECLAMO]: this.reclamoRepo,
    };
    const repo = repos[entidad];
    if (!repo) throw new BadRequestException(`Entidad '${entidad}' no soportada`);

    const found = await repo.findOne({ where: { id } } as Parameters<typeof repo.findOne>[0]);
    if (!found) throw new NotFoundException(`Entidad ${entidad} con id ${id} no encontrada`);
    return found;
  }

  private entidadToField(entidad: EntidadDocumento): string {
    const map: Record<EntidadDocumento, string> = {
      [EntidadDocumento.ASEGURADO]: 'asegurado',
      [EntidadDocumento.BIEN]: 'bienAsegurado',
      [EntidadDocumento.POLIZA]: 'poliza',
      [EntidadDocumento.CUOTA]: 'cuota',
      [EntidadDocumento.SINIESTRO]: 'siniestro',
      [EntidadDocumento.RECLAMO]: 'reclamo',
    };
    return map[entidad];
  }
}
