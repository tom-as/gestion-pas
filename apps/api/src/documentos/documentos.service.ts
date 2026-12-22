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
import { Endoso } from '../database/entities/endoso.entity';
import { Cuota } from '../database/entities/cuota.entity';
import { Siniestro } from '../database/entities/siniestro.entity';
import { Reclamo } from '../database/entities/reclamo.entity';
import { Usuario } from '../database/entities/usuario.entity';
import { EntidadDocumento, UserRole } from '@gestion-pas/types';
import { CreateDocumentoDto, UploadDocumentoDto } from './dto/documento.dto';
import { ARCHIVO_URL_PREFIX, UPLOADS_DIR } from './archivos';

/** Entidades a las que el asegurado puede adjuntar archivos (las suyas) */
const ENTIDADES_DEL_ASEGURADO = [EntidadDocumento.SINIESTRO, EntidadDocumento.RECLAMO];

type EntidadCargada = Asegurado | BienAsegurado | Poliza | Cuota | Siniestro | Reclamo | Endoso;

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
    @InjectRepository(Endoso)
    private readonly endosoRepo: Repository<Endoso>,
  ) {}

  async findByEntidad(
    entidad: EntidadDocumento,
    entidadId: string,
    usuario: Usuario,
  ): Promise<Documento[]> {
    this.checkAcceso(entidad, await this.loadEntidad(entidad, entidadId), usuario);
    const relationField = this.entidadToField(entidad);
    return this.documentoRepo.find({
      where: { [relationField]: { id: entidadId }, entidadVinculada: entidad },
      order: { fechaIncorporacion: 'DESC' },
    });
  }

  async create(dto: CreateDocumentoDto, usuario: Usuario): Promise<Documento> {
    const fkField = this.entidadToField(dto.entidadVinculada);
    const entidad = await this.loadEntidad(dto.entidadVinculada, dto.entidadId);
    this.checkAcceso(dto.entidadVinculada, entidad, usuario);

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
      if (dto.entidadVinculada === EntidadDocumento.ENDOSO && archivo.mimetype !== 'application/pdf') {
        throw new BadRequestException('El endoso se adjunta en PDF');
      }
      return await this.create({ ...dto, archivoUrl: ARCHIVO_URL_PREFIX + archivo.filename }, usuario);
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
      relations: ['asegurado', 'bienAsegurado', 'poliza', 'cuota', 'siniestro', 'reclamo', 'endoso'],
    });
    if (!documento) throw new NotFoundException('Archivo no encontrado');

    const vinculada =
      documento.asegurado ??
      documento.bienAsegurado ??
      documento.poliza ??
      documento.cuota ??
      documento.siniestro ??
      documento.reclamo ??
      documento.endoso;
    if (vinculada) {
      const entidad = await this.loadEntidad(documento.entidadVinculada, vinculada.id);
      this.checkAcceso(documento.entidadVinculada, entidad, usuario);
    } else if (usuario.perfil !== UserRole.ORGANIZADOR) {
      throw new ForbiddenException('No tenés acceso a este archivo');
    }
    return join(UPLOADS_DIR, nombre);
  }

  /**
   * El asegurado solo accede a lo suyo y el productor a lo de su cartera.
   * La entidad debe venir de loadEntidad, que carga las relaciones necesarias.
   */
  private checkAcceso(entidad: EntidadDocumento, cargada: EntidadCargada, usuario: Usuario): void {
    const { aseguradoId, productorId } = this.getTitulares(entidad, cargada);

    if (usuario.perfil === UserRole.ASEGURADO && (!aseguradoId || aseguradoId !== usuario.asegurado?.id)) {
      throw new ForbiddenException('Solo podés acceder a tu propia información');
    }
    if (usuario.perfil === UserRole.PRODUCTOR && (!productorId || productorId !== usuario.productor?.id)) {
      throw new ForbiddenException('La entidad vinculada no pertenece a tu cartera');
    }
  }

  private getTitulares(
    entidad: EntidadDocumento,
    cargada: EntidadCargada,
  ): { aseguradoId?: string; productorId?: string } {
    switch (entidad) {
      case EntidadDocumento.ASEGURADO: {
        const asegurado = cargada as Asegurado;
        return { aseguradoId: asegurado.id, productorId: asegurado.productor?.id };
      }
      case EntidadDocumento.BIEN: {
        const { asegurado } = cargada as BienAsegurado;
        return { aseguradoId: asegurado?.id, productorId: asegurado?.productor?.id };
      }
      case EntidadDocumento.CUOTA:
      case EntidadDocumento.ENDOSO: {
        const { poliza } = cargada as Cuota | Endoso;
        return { aseguradoId: poliza?.asegurado?.id, productorId: poliza?.productor?.id };
      }
      default: {
        const { asegurado, productor } = cargada as Poliza | Siniestro | Reclamo;
        return { aseguradoId: asegurado?.id, productorId: productor?.id };
      }
    }
  }

  private async loadEntidad(entidad: EntidadDocumento, id: string): Promise<EntidadCargada> {
    const where = { id };
    const conTitulares = { where, relations: ['asegurado', 'productor'] };
    const conPoliza = { where, relations: ['poliza', 'poliza.asegurado', 'poliza.productor'] };
    let found: EntidadCargada | null;
    switch (entidad) {
      case EntidadDocumento.ASEGURADO:
        found = await this.aseguradoRepo.findOne({ where, relations: ['productor'] });
        break;
      case EntidadDocumento.BIEN:
        found = await this.bienRepo.findOne({ where, relations: ['asegurado', 'asegurado.productor'] });
        break;
      case EntidadDocumento.POLIZA:
        found = await this.polizaRepo.findOne(conTitulares);
        break;
      case EntidadDocumento.CUOTA:
        found = await this.cuotaRepo.findOne(conPoliza);
        break;
      case EntidadDocumento.ENDOSO:
        found = await this.endosoRepo.findOne(conPoliza);
        break;
      case EntidadDocumento.SINIESTRO:
        found = await this.siniestroRepo.findOne(conTitulares);
        break;
      case EntidadDocumento.RECLAMO:
        found = await this.reclamoRepo.findOne(conTitulares);
        break;
      default:
        throw new BadRequestException(`Entidad '${String(entidad)}' no soportada`);
    }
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
      [EntidadDocumento.ENDOSO]: 'endoso',
    };
    return map[entidad];
  }
}
