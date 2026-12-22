import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Poliza } from '../database/entities/poliza.entity';
import { Endoso } from '../database/entities/endoso.entity';
import { Asegurado } from '../database/entities/asegurado.entity';
import { BienAsegurado } from '../database/entities/bien-asegurado.entity';
import { Productor } from '../database/entities/productor.entity';
import { CompaniaAseguradora } from '../database/entities/compania-aseguradora.entity';
import { Usuario } from '../database/entities/usuario.entity';
import { EstadoPoliza, UserRole } from '@gestion-pas/types';
import { hoyISO } from '../common/fechas';
import { actualizarVencidos } from '../vencimientos/actualizar-vencidos';
import { guardarEndoso } from './guardar-endoso';
import { CreatePolizaDto, UpdatePolizaDto, CreateEndosoDto, RenovarPolizaDto } from './dto/poliza.dto';

@Injectable()
export class PolizasService {
  constructor(
    @InjectRepository(Poliza)
    private readonly polizaRepo: Repository<Poliza>,
    @InjectRepository(Endoso)
    private readonly endosoRepo: Repository<Endoso>,
    @InjectRepository(Asegurado)
    private readonly aseguradoRepo: Repository<Asegurado>,
    @InjectRepository(BienAsegurado)
    private readonly bienRepo: Repository<BienAsegurado>,
    @InjectRepository(Productor)
    private readonly productorRepo: Repository<Productor>,
    @InjectRepository(CompaniaAseguradora)
    private readonly companiaRepo: Repository<CompaniaAseguradora>,
  ) {}

  async findAll(usuario: Usuario): Promise<Poliza[]> {
    await actualizarVencidos(this.polizaRepo.manager);
    const polizas = await this.polizaRepo.find({
      relations: ['asegurado', 'bien', 'productor', 'compania'],
      order: { vigenciaFin: 'DESC' },
    });

    if (usuario.perfil === UserRole.PRODUCTOR) {
      return polizas.filter((p) => p.productor?.id === usuario.productor?.id);
    }
    if (usuario.perfil === UserRole.ASEGURADO) {
      return polizas.filter((p) => p.asegurado?.id === usuario.asegurado?.id);
    }
    return polizas;
  }

  async findOne(id: string, usuario: Usuario): Promise<Poliza> {
    await actualizarVencidos(this.polizaRepo.manager);
    const poliza = await this.polizaRepo.findOne({
      where: { id },
      relations: ['asegurado', 'bien', 'productor', 'compania'],
    });
    if (!poliza) throw new NotFoundException(`Póliza ${id} no encontrada`);
    this.checkAccess(poliza, usuario);
    return poliza;
  }

  async create(dto: CreatePolizaDto, usuario: Usuario): Promise<Poliza> {
    if (new Date(dto.vigenciaFin) <= new Date(dto.vigenciaInicio)) {
      throw new BadRequestException('La vigencia fin debe ser posterior a la vigencia inicio');
    }

    const asegurado = await this.aseguradoRepo.findOne({
      where: { id: dto.aseguradoId },
      relations: ['productor'],
    });
    if (!asegurado) throw new NotFoundException(`Asegurado ${dto.aseguradoId} no encontrado`);

    const bien = await this.bienRepo.findOne({
      where: { id: dto.bienId },
      relations: ['asegurado'],
    });
    if (!bien) throw new NotFoundException(`Bien ${dto.bienId} no encontrado`);

    const productor = await this.productorRepo.findOne({ where: { id: dto.productorId } });
    if (!productor) throw new NotFoundException(`Productor ${dto.productorId} no encontrado`);

    // El productor solo puede crear pólizas en su propia cartera
    if (
      usuario.perfil === UserRole.PRODUCTOR &&
      usuario.productor?.id !== dto.productorId
    ) {
      throw new ForbiddenException('Solo podés crear pólizas para tu propia cartera');
    }
    if (
      usuario.perfil === UserRole.PRODUCTOR &&
      asegurado.productor?.id !== usuario.productor?.id
    ) {
      throw new ForbiddenException('Este asegurado no pertenece a tu cartera');
    }
    if (bien.asegurado?.id !== asegurado.id) {
      throw new BadRequestException('El bien seleccionado no pertenece al asegurado');
    }

    const compania = await this.companiaRepo.findOne({ where: { id: dto.companiaId } });
    if (!compania) throw new NotFoundException(`Compañía ${dto.companiaId} no encontrada`);

    // El número lo asigna cada compañía: no puede repetirse dentro de la misma
    const existente = await this.polizaRepo.findOne({
      where: { numeroPoliza: dto.numeroPoliza, compania: { id: compania.id } },
    });
    if (existente) {
      throw new ConflictException(
        `Ya existe una póliza con el número '${dto.numeroPoliza}' en ${compania.nombre}`,
      );
    }

    const poliza = this.polizaRepo.create({
      numeroPoliza: dto.numeroPoliza,
      vigenciaInicio: new Date(dto.vigenciaInicio),
      vigenciaFin: new Date(dto.vigenciaFin),
      importeCuotaVigente: dto.importeCuotaVigente,
      modalidadPago: dto.modalidadPago ?? null,
      estado: dto.estado,
      periodicidadRefacturacion: dto.periodicidadRefacturacion ?? null,
      asegurado,
      bien,
      productor,
      compania,
    });
    return this.polizaRepo.save(poliza);
  }

  async update(id: string, dto: UpdatePolizaDto, usuario: Usuario): Promise<Poliza> {
    const poliza = await this.findOne(id, usuario);
    if (dto.estado === EstadoPoliza.ACTIVA && this.estaVencida(poliza)) {
      throw new BadRequestException('La vigencia terminó: para reactivar la póliza hay que renovarla');
    }

    Object.assign(poliza, {
      estado: dto.estado ?? poliza.estado,
      importeCuotaVigente: dto.importeCuotaVigente ?? poliza.importeCuotaVigente,
      modalidadPago: dto.modalidadPago ?? poliza.modalidadPago,
      periodicidadRefacturacion: dto.periodicidadRefacturacion ?? poliza.periodicidadRefacturacion,
    });
    return this.polizaRepo.save(poliza);
  }

  /**
   * Extiende la vigencia de la póliza y lo asienta como endoso, que conserva el historial.
   * La póliza que se había suspendido al terminar su vigencia vuelve a estar activa.
   */
  async renovar(id: string, dto: RenovarPolizaDto, usuario: Usuario): Promise<Poliza> {
    const poliza = await this.findOne(id, usuario);
    if (poliza.estado === EstadoPoliza.ANULADA) {
      throw new BadRequestException('Una póliza anulada no se puede renovar');
    }
    const finActual = String(poliza.vigenciaFin).slice(0, 10);
    const finNuevo = dto.vigenciaFin.slice(0, 10);
    if (finNuevo <= finActual || finNuevo < hoyISO()) {
      throw new BadRequestException('La nueva vigencia debe terminar después de la actual y no puede estar vencida');
    }

    await this.polizaRepo.manager.transaction(async (tx) => {
      const { affected } = await tx.update(
        Poliza,
        { id, vigenciaFin: poliza.vigenciaFin },
        { vigenciaFin: finNuevo as unknown as Date, estado: this.estaVencida(poliza) ? EstadoPoliza.ACTIVA : poliza.estado },
      );
      if (!affected) throw new ConflictException('La póliza ya fue renovada');

      const endoso = tx.create(Endoso, {
        numeroEndoso: dto.numeroEndoso,
        tipoModificacion: `Renovación hasta el ${finNuevo.split('-').reverse().join('/')}`,
        fechaEmision: new Date(dto.fechaEmision),
        importeActualizado: dto.importeActualizado ?? null,
        sumaAseguradaActualizada: dto.sumaAseguradaActualizada ?? null,
        poliza,
      });
      await guardarEndoso(tx, endoso);
    });
    return this.findOne(id, usuario);
  }

  private estaVencida(poliza: Poliza): boolean {
    return String(poliza.vigenciaFin).slice(0, 10) < hoyISO();
  }

  async createEndoso(polizaId: string, dto: CreateEndosoDto, usuario: Usuario): Promise<Endoso> {
    const poliza = await this.findOne(polizaId, usuario);

    const endoso = this.endosoRepo.create({
      numeroEndoso: dto.numeroEndoso,
      tipoModificacion: dto.tipoModificacion,
      fechaEmision: new Date(dto.fechaEmision),
      importeActualizado: dto.importeActualizado ?? null,
      sumaAseguradaActualizada: dto.sumaAseguradaActualizada ?? null,
      poliza,
    });
    return guardarEndoso(this.endosoRepo.manager, endoso);
  }

  async findEndosos(polizaId: string, usuario: Usuario): Promise<Endoso[]> {
    // Verificar acceso a la póliza
    await this.findOne(polizaId, usuario);

    return this.endosoRepo.find({
      where: { poliza: { id: polizaId } },
      order: { fechaEmision: 'DESC' },
    });
  }

  private checkAccess(poliza: Poliza, usuario: Usuario): void {
    if (
      usuario.perfil === UserRole.PRODUCTOR &&
      poliza.productor?.id !== usuario.productor?.id
    ) {
      throw new ForbiddenException('Esta póliza no pertenece a tu cartera');
    }
    if (
      usuario.perfil === UserRole.ASEGURADO &&
      poliza.asegurado?.id !== usuario.asegurado?.id
    ) {
      throw new ForbiddenException('Esta póliza no pertenece a tu información');
    }
  }
}
