import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Asegurado } from '../database/entities/asegurado.entity';
import { BienAsegurado } from '../database/entities/bien-asegurado.entity';
import { CompaniaAseguradora } from '../database/entities/compania-aseguradora.entity';
import { Cuota } from '../database/entities/cuota.entity';
import { Endoso } from '../database/entities/endoso.entity';
import { Organizador } from '../database/entities/organizador.entity';
import { Poliza } from '../database/entities/poliza.entity';
import { Productor } from '../database/entities/productor.entity';
import { Reclamo } from '../database/entities/reclamo.entity';
import { Siniestro } from '../database/entities/siniestro.entity';
import { Usuario } from '../database/entities/usuario.entity';
import { guardarCuota } from '../cuotas/guardar-cuota';
import { guardarEndoso } from '../polizas/guardar-endoso';
import {
  EstadoCuota,
  EstadoPoliza,
  EstadoProductor,
  EstadoReclamo,
  EstadoSiniestro,
  PeriodicidadRefacturacion,
  TipoBien,
  TipoReclamo,
  TipoSiniestro,
  UsoVehiculo,
} from '@gestion-pas/types';
import { entero, fecha, fechaNoFutura, hora, importe, opcion, texto, uuid, type Control } from './controles';

// ─────────────────────────────────────────────────────────────────────────────
// Tipos
// ─────────────────────────────────────────────────────────────────────────────

export interface ImportResult {
  inserted: number;
  skipped: number;
  errors: { row: number; message: string }[];
}

type Entidad = 'companias' | 'productores' | 'asegurados' | 'bienes' | 'polizas' | 'endosos' | 'cuotas' | 'siniestros' | 'reclamos';

interface ParsedCsv {
  headers: string[];
  rows: string[][];
}

// ─────────────────────────────────────────────────────────────────────────────
// Columnas admitidas por archivo (las mismas que genera la exportación) y qué acepta cada una
// ─────────────────────────────────────────────────────────────────────────────

const COLUMNAS: Record<Entidad, { requeridas: Record<string, Control>; opcionales: Record<string, Control> }> = {
  companias: {
    requeridas: { nombre: texto(200) },
    opcionales: {
      id: uuid,
      periodo_gracia_dias: entero(0, 999),
      periodicidad_refacturacion: opcion(PeriodicidadRefacturacion),
      mecanismo_notificacion: texto(200),
    },
  },
  productores: {
    requeridas: { nombre: texto(200), dni_cuil: texto(20) },
    opcionales: {
      id: uuid,
      telefono: texto(30),
      email: texto(200),
      fecha_incorporacion: fecha,
      companias_opera: texto(),
      estado: opcion(EstadoProductor),
    },
  },
  asegurados: {
    requeridas: { nombre: texto(200), dni_cuil: texto(20), productor_dni_cuil: texto() },
    opcionales: {
      id: uuid,
      fecha_nacimiento: fechaNoFutura,
      direccion: texto(300),
      codigo_postal: texto(10),
      telefono: texto(30),
      email: texto(200),
    },
  },
  bienes: {
    requeridas: { tipo: opcion(TipoBien), asegurado_dni_cuil: texto() },
    opcionales: {
      id: uuid,
      suma_asegurada: importe,
      patente: texto(20),
      marca: texto(100),
      modelo: texto(100),
      version: texto(200),
      anio_fabricacion: entero(1900, new Date().getFullYear() + 1),
      uso: opcion(UsoVehiculo),
      tiene_gnc: opcion({ si: 'true', no: 'false' }),
      accesorios_declarados: texto(),
    },
  },
  polizas: {
    requeridas: {
      numero_poliza: texto(100),
      vigencia_inicio: fecha,
      vigencia_fin: fecha,
      importe_cuota_vigente: importe,
      asegurado_dni_cuil: texto(),
      productor_dni_cuil: texto(),
      compania_nombre: texto(),
    },
    opcionales: {
      id: uuid,
      modalidad_pago: texto(100),
      estado: opcion(EstadoPoliza),
      periodicidad_refacturacion: opcion(PeriodicidadRefacturacion),
      bien_patente: texto(),
      bien_id: uuid,
    },
  },
  endosos: {
    requeridas: { numero_endoso: texto(100), tipo_modificacion: texto(200), fecha_emision: fecha, poliza_numero: texto() },
    opcionales: { id: uuid, importe_actualizado: importe, suma_asegurada_actualizada: importe },
  },
  cuotas: {
    requeridas: { numero_cuota: entero(1, 999), importe, fecha_vencimiento: fecha, poliza_numero: texto() },
    opcionales: { id: uuid, estado: opcion(EstadoCuota), fecha_pago_efectivo: fecha, medio_pago: texto(100) },
  },
  siniestros: {
    requeridas: {
      tipo: opcion(TipoSiniestro),
      fecha_ocurrencia: fechaNoFutura,
      asegurado_dni_cuil: texto(),
      productor_dni_cuil: texto(),
      compania_nombre: texto(),
    },
    opcionales: {
      id: uuid,
      hora_ocurrencia: hora,
      lugar_ocurrencia: texto(500),
      relato: texto(),
      datos_terceros: texto(),
      zonas_afectadas: texto(),
      estado: opcion(EstadoSiniestro),
      numero_denuncia_compania: texto(100),
      bien_patente: texto(),
      bien_id: uuid,
    },
  },
  reclamos: {
    requeridas: { tipo: opcion(TipoReclamo), fecha_apertura: fechaNoFutura, asegurado_dni_cuil: texto(), productor_dni_cuil: texto() },
    opcionales: { id: uuid, descripcion: texto(), estado: opcion(EstadoReclamo), compania_nombre: texto() },
  },
};

/** Qué está mal en la fila, o null si se puede guardar. */
function validarFila(row: string[], m: Record<string, number>, entidad: Entidad): string | null {
  const { requeridas, opcionales } = COLUMNAS[entidad];
  const problemas: string[] = [];
  for (const [columna, controlar] of Object.entries({ ...requeridas, ...opcionales })) {
    const valor = col(row, m, columna);
    const problema = valor ? controlar(valor) : columna in requeridas && 'es obligatorio';
    if (problema) problemas.push(`${columna} ${problema}`);
  }
  return problemas.length ? problemas.join('. ') : null;
}

/** Rechaza el archivo entero, antes de guardar nada, si sus columnas no son las de la entidad. */
function validarEncabezados(headers: string[], entidad: Entidad): void {
  const requeridas = Object.keys(COLUMNAS[entidad].requeridas);
  const opcionales = Object.keys(COLUMNAS[entidad].opcionales);
  // Excel en español separa con punto y coma: toda la fila queda en una sola celda
  if (headers.length === 1 && headers[0].includes(';')) {
    throw new BadRequestException('Las columnas del archivo tienen que estar separadas por comas, no por punto y coma.');
  }

  const faltan = requeridas.filter((c) => !headers.includes(c));
  // Las celdas vacías al final son comas de más, no columnas
  const sobran = headers.filter((h) => h && !requeridas.includes(h) && !opcionales.includes(h));
  if (!faltan.length && !sobran.length) return;

  const partes = [`Los encabezados no son los de ${entidad}.`];
  if (faltan.length) partes.push(`Faltan columnas: ${faltan.join(', ')}.`);
  if (sobran.length) partes.push(`Columnas desconocidas: ${sobran.join(', ')}.`);
  throw new BadRequestException(partes.join(' '));
}

// ─────────────────────────────────────────────────────────────────────────────
// Parser RFC 4180
// ─────────────────────────────────────────────────────────────────────────────

function parseCsv(buffer: Buffer, entidad: Entidad): ParsedCsv {
  // Strip UTF-8 BOM si existe
  let raw = buffer.toString('utf-8');
  if (raw.charCodeAt(0) === 0xfeff) raw = raw.slice(1);

  const lines = splitCsvLines(raw);
  if (lines.length === 0) throw new BadRequestException('El archivo está vacío.');

  const headers = parseCsvLine(lines[0]).map((h) => h.trim().toLowerCase());
  validarEncabezados(headers, entidad);
  const rows: string[][] = [];
  for (let i = 1; i < lines.length; i++) {
    const row = parseCsvLine(lines[i]);
    // Ignorar filas completamente vacías
    if (row.every((c) => c === '')) continue;
    rows.push(row);
  }
  return { headers, rows };
}

/**
 * Divide el CSV en líneas respetando celdas entre comillas que pueden contener \n.
 */
function splitCsvLines(raw: string): string[] {
  const lines: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch === '"') {
      if (inQuotes && raw[i + 1] === '"') {
        current += '"';
        i++; // skip escaped quote
      } else {
        inQuotes = !inQuotes;
        current += ch;
      }
    } else if ((ch === '\n' || ch === '\r') && !inQuotes) {
      if (ch === '\r' && raw[i + 1] === '\n') i++;
      lines.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  if (current !== '') lines.push(current);
  return lines;
}

/** Parsea una línea CSV en un array de celdas (sin comillas externas, con comillas internas unescapadas). */
function parseCsvLine(line: string): string[] {
  const cells: string[] = [];
  let i = 0;
  while (i <= line.length) {
    if (i === line.length) {
      cells.push('');
      break;
    }
    if (line[i] === '"') {
      // Celda entre comillas
      let cell = '';
      i++; // skip opening quote
      while (i < line.length) {
        if (line[i] === '"' && line[i + 1] === '"') {
          cell += '"';
          i += 2;
        } else if (line[i] === '"') {
          i++; // skip closing quote
          break;
        } else {
          cell += line[i++];
        }
      }
      cells.push(cell);
      if (line[i] === ',') i++;
    } else {
      const end = line.indexOf(',', i);
      if (end === -1) {
        cells.push(line.slice(i));
        break;
      }
      cells.push(line.slice(i, end));
      i = end + 1;
    }
  }
  return cells;
}

/** Crea un mapa header→índice para acceder por nombre de columna. */
function colMap(headers: string[]): Record<string, number> {
  return Object.fromEntries(headers.map((h, i) => [h, i]));
}

/** Obtiene una celda por nombre de columna; devuelve '' si no existe. */
function col(row: string[], map: Record<string, number>, name: string): string {
  const idx = map[name];
  return idx !== undefined ? (row[idx] ?? '') : '';
}

/** Convierte '' → null, o devuelve el string. */
function nullableStr(v: string): string | null {
  return v === '' ? null : v;
}

/** Convierte '' → null, o parsea como número. */
function nullableNum(v: string): number | null {
  if (v === '') return null;
  const n = Number(v);
  return isNaN(n) ? null : n;
}

/** Convierte '' → null, o devuelve el string como Date-compatible string. */
function nullableDate(v: string): Date | null {
  if (v === '') return null;
  const d = new Date(v);
  return isNaN(d.getTime()) ? null : d;
}

/** Convierte 'true'/'false'/'' → boolean | null. */
function nullableBool(v: string): boolean | null {
  if (v === 'true') return true;
  if (v === 'false') return false;
  return null;
}

// ─────────────────────────────────────────────────────────────────────────────
// Service
// ─────────────────────────────────────────────────────────────────────────────

@Injectable()
export class ImportService {
  constructor(
    @InjectRepository(Asegurado)
    private readonly aseguradoRepo: Repository<Asegurado>,

    @InjectRepository(BienAsegurado)
    private readonly bienRepo: Repository<BienAsegurado>,

    @InjectRepository(CompaniaAseguradora)
    private readonly companiaRepo: Repository<CompaniaAseguradora>,

    @InjectRepository(Cuota)
    private readonly cuotaRepo: Repository<Cuota>,

    @InjectRepository(Endoso)
    private readonly endosoRepo: Repository<Endoso>,

    @InjectRepository(Organizador)
    private readonly organizadorRepo: Repository<Organizador>,

    @InjectRepository(Poliza)
    private readonly polizaRepo: Repository<Poliza>,

    @InjectRepository(Productor)
    private readonly productorRepo: Repository<Productor>,

    @InjectRepository(Reclamo)
    private readonly reclamoRepo: Repository<Reclamo>,

    @InjectRepository(Siniestro)
    private readonly siniestroRepo: Repository<Siniestro>,
  ) {}

  // ── 1. Compañías ──────────────────────────────────────────────────────────

  async importCompanias(buffer: Buffer): Promise<ImportResult> {
    const { headers, rows } = parseCsv(buffer, 'companias');
    const m = colMap(headers);
    const result: ImportResult = { inserted: 0, skipped: 0, errors: [] };

    for (let i = 0; i < rows.length; i++) {
      const rowNum = i + 2; // 1-based, +1 for header
      const row = rows[i];
      const problema = validarFila(row, m, 'companias');
      if (problema) { result.errors.push({ row: rowNum, message: problema }); continue; }

      const nombre = col(row, m, 'nombre');
      const existing = await this.companiaRepo.findOne({ where: { nombre } });
      if (existing) { result.skipped++; continue; }

      const periodicidad = col(row, m, 'periodicidad_refacturacion');
      await this.companiaRepo.save(this.companiaRepo.create({
        nombre,
        periodoDGraciaDias: nullableNum(col(row, m, 'periodo_gracia_dias')) ?? undefined,
        periodicidadRefacturacion: (periodicidad as PeriodicidadRefacturacion) || null,
        mecanismoNotificacion: nullableStr(col(row, m, 'mecanismo_notificacion')),
      }));
      result.inserted++;
    }
    return result;
  }

  // ── 2. Productores ────────────────────────────────────────────────────────

  async importProductores(buffer: Buffer, usuario: Usuario): Promise<ImportResult> {
    const { headers, rows } = parseCsv(buffer, 'productores');
    const m = colMap(headers);
    const result: ImportResult = { inserted: 0, skipped: 0, errors: [] };

    const organizador = await this.organizadorRepo.findOne({
      where: { id: usuario.organizador!.id },
    });
    if (!organizador) {
      result.errors.push({ row: 0, message: 'Organizador no encontrado para el usuario autenticado' });
      return result;
    }

    for (let i = 0; i < rows.length; i++) {
      const rowNum = i + 2;
      const row = rows[i];
      const problema = validarFila(row, m, 'productores');
      if (problema) { result.errors.push({ row: rowNum, message: problema }); continue; }

      const dniCuil = col(row, m, 'dni_cuil');
      const nombre = col(row, m, 'nombre');
      const existing = await this.productorRepo.findOne({ where: { dniCuil } });
      if (existing) { result.skipped++; continue; }

      const estadoVal = col(row, m, 'estado');
      await this.productorRepo.save(this.productorRepo.create({
        nombre,
        dniCuil,
        telefono: nullableStr(col(row, m, 'telefono')),
        email: nullableStr(col(row, m, 'email')),
        fechaIncorporacion: nullableDate(col(row, m, 'fecha_incorporacion')),
        companiasOpera: nullableStr(col(row, m, 'companias_opera')),
        estado: (estadoVal as EstadoProductor) || EstadoProductor.ACTIVO,
        organizador,
      }));
      result.inserted++;
    }
    return result;
  }

  // ── 3. Asegurados ─────────────────────────────────────────────────────────

  async importAsegurados(buffer: Buffer): Promise<ImportResult> {
    const { headers, rows } = parseCsv(buffer, 'asegurados');
    const m = colMap(headers);
    const result: ImportResult = { inserted: 0, skipped: 0, errors: [] };

    for (let i = 0; i < rows.length; i++) {
      const rowNum = i + 2;
      const row = rows[i];
      const problema = validarFila(row, m, 'asegurados');
      if (problema) { result.errors.push({ row: rowNum, message: problema }); continue; }

      const dniCuil = col(row, m, 'dni_cuil');
      const nombre = col(row, m, 'nombre');
      const productorDni = col(row, m, 'productor_dni_cuil');
      const existing = await this.aseguradoRepo.findOne({ where: { dniCuil } });
      if (existing) { result.skipped++; continue; }

      const productor = productorDni
        ? await this.productorRepo.findOne({ where: { dniCuil: productorDni } })
        : null;
      if (!productor) {
        result.errors.push({ row: rowNum, message: `Productor con dni_cuil "${productorDni}" no encontrado` });
        continue;
      }

      await this.aseguradoRepo.save(this.aseguradoRepo.create({
        nombre,
        dniCuil,
        fechaNacimiento: nullableDate(col(row, m, 'fecha_nacimiento')),
        direccion: nullableStr(col(row, m, 'direccion')),
        codigoPostal: nullableStr(col(row, m, 'codigo_postal')),
        telefono: nullableStr(col(row, m, 'telefono')),
        email: nullableStr(col(row, m, 'email')),
        productor,
      }));
      result.inserted++;
    }
    return result;
  }

  // ── 4. Bienes ─────────────────────────────────────────────────────────────

  async importBienes(buffer: Buffer): Promise<ImportResult> {
    const { headers, rows } = parseCsv(buffer, 'bienes');
    const m = colMap(headers);
    const result: ImportResult = { inserted: 0, skipped: 0, errors: [] };

    for (let i = 0; i < rows.length; i++) {
      const rowNum = i + 2;
      const row = rows[i];
      const problema = validarFila(row, m, 'bienes');
      if (problema) { result.errors.push({ row: rowNum, message: problema }); continue; }

      const idVal = col(row, m, 'id');
      const tipoVal = col(row, m, 'tipo');
      const aseguradoDni = col(row, m, 'asegurado_dni_cuil');


      // Los bienes no tienen una clave única de negocio clara aparte del UUID.
      // Si el CSV incluye el id original, usarlo para detectar duplicado.
      if (idVal) {
        const existing = await this.bienRepo.findOne({ where: { id: idVal } });
        if (existing) { result.skipped++; continue; }
      }

      const asegurado = await this.aseguradoRepo.findOne({ where: { dniCuil: aseguradoDni } });
      if (!asegurado) {
        result.errors.push({ row: rowNum, message: `Asegurado con dni_cuil "${aseguradoDni}" no encontrado` });
        continue;
      }

      const anioVal = col(row, m, 'anio_fabricacion');
      await this.bienRepo.save(this.bienRepo.create({
        tipo: tipoVal as TipoBien,
        sumaAsegurada: nullableNum(col(row, m, 'suma_asegurada')),
        patente: nullableStr(col(row, m, 'patente')),
        marca: nullableStr(col(row, m, 'marca')),
        modelo: nullableStr(col(row, m, 'modelo')),
        version: nullableStr(col(row, m, 'version')),
        anioFabricacion: anioVal ? parseInt(anioVal, 10) : null,
        uso: (col(row, m, 'uso') as UsoVehiculo) || null,
        tieneGnc: nullableBool(col(row, m, 'tiene_gnc')),
        accesoriosDeclarados: nullableStr(col(row, m, 'accesorios_declarados')),
        asegurado,
      }));
      result.inserted++;
    }
    return result;
  }

  // ── 5. Pólizas ────────────────────────────────────────────────────────────

  async importPolizas(buffer: Buffer): Promise<ImportResult> {
    const { headers, rows } = parseCsv(buffer, 'polizas');
    const m = colMap(headers);
    const result: ImportResult = { inserted: 0, skipped: 0, errors: [] };

    for (let i = 0; i < rows.length; i++) {
      const rowNum = i + 2;
      const row = rows[i];
      const problema = validarFila(row, m, 'polizas');
      if (problema) { result.errors.push({ row: rowNum, message: problema }); continue; }

      const numeroPoliza = col(row, m, 'numero_poliza');
      const aseguradoDni = col(row, m, 'asegurado_dni_cuil');
      const productorDni = col(row, m, 'productor_dni_cuil');
      const companiaNombre = col(row, m, 'compania_nombre');
      const bienPatente = col(row, m, 'bien_patente');
      const bienId = col(row, m, 'bien_id');


      const existing = await this.polizaRepo.findOne({ where: { numeroPoliza } });
      if (existing) { result.skipped++; continue; }

      const asegurado = await this.aseguradoRepo.findOne({ where: { dniCuil: aseguradoDni } });
      if (!asegurado) { result.errors.push({ row: rowNum, message: `Asegurado "${aseguradoDni}" no encontrado` }); continue; }

      const productor = await this.productorRepo.findOne({ where: { dniCuil: productorDni } });
      if (!productor) { result.errors.push({ row: rowNum, message: `Productor "${productorDni}" no encontrado` }); continue; }

      const compania = await this.companiaRepo.findOne({ where: { nombre: companiaNombre } });
      if (!compania) { result.errors.push({ row: rowNum, message: `Compañía "${companiaNombre}" no encontrada` }); continue; }

      // Resolver bien: primero por patente, luego por id
      let bien: BienAsegurado | null = null;
      if (bienPatente) {
        bien = await this.bienRepo.findOne({ where: { patente: bienPatente }, relations: ['asegurado'] });
      }
      if (!bien && bienId) {
        bien = await this.bienRepo.findOne({ where: { id: bienId }, relations: ['asegurado'] });
      }
      if (!bien) { result.errors.push({ row: rowNum, message: `Bien (patente="${bienPatente}" / id="${bienId}") no encontrado` }); continue; }
      if (bien.asegurado?.id !== asegurado.id) { result.errors.push({ row: rowNum, message: `El bien no pertenece al asegurado "${aseguradoDni}"` }); continue; }

      const vigenciaInicio = col(row, m, 'vigencia_inicio');
      const vigenciaFin = col(row, m, 'vigencia_fin');
      if (new Date(vigenciaFin) <= new Date(vigenciaInicio)) {
        result.errors.push({ row: rowNum, message: 'vigencia_fin debe ser posterior a vigencia_inicio' });
        continue;
      }
      const importeVal = col(row, m, 'importe_cuota_vigente');
      const estadoVal = col(row, m, 'estado');
      const periodicidad = col(row, m, 'periodicidad_refacturacion');

      await this.polizaRepo.save(this.polizaRepo.create({
        numeroPoliza,
        vigenciaInicio: new Date(vigenciaInicio),
        vigenciaFin: new Date(vigenciaFin),
        importeCuotaVigente: Number(importeVal),
        modalidadPago: nullableStr(col(row, m, 'modalidad_pago')),
        estado: (estadoVal as EstadoPoliza) || EstadoPoliza.ACTIVA,
        periodicidadRefacturacion: (periodicidad as PeriodicidadRefacturacion) || null,
        asegurado,
        bien,
        productor,
        compania,
      }));
      result.inserted++;
    }
    return result;
  }

  // ── 6. Endosos ────────────────────────────────────────────────────────────

  async importEndosos(buffer: Buffer): Promise<ImportResult> {
    const { headers, rows } = parseCsv(buffer, 'endosos');
    const m = colMap(headers);
    const result: ImportResult = { inserted: 0, skipped: 0, errors: [] };

    for (let i = 0; i < rows.length; i++) {
      const rowNum = i + 2;
      const row = rows[i];
      const problema = validarFila(row, m, 'endosos');
      if (problema) { result.errors.push({ row: rowNum, message: problema }); continue; }

      const idVal = col(row, m, 'id');
      const numeroEndoso = col(row, m, 'numero_endoso');
      const polizaNumero = col(row, m, 'poliza_numero');

      if (idVal) {
        const existing = await this.endosoRepo.findOne({ where: { id: idVal } });
        if (existing) { result.skipped++; continue; }
      }

      const poliza = await this.polizaRepo.findOne({ where: { numeroPoliza: polizaNumero } });
      if (!poliza) { result.errors.push({ row: rowNum, message: `Póliza "${polizaNumero}" no encontrada` }); continue; }

      const fechaEmision = col(row, m, 'fecha_emision');
      await guardarEndoso(this.endosoRepo.manager, this.endosoRepo.create({
        numeroEndoso,
        tipoModificacion: col(row, m, 'tipo_modificacion'),
        fechaEmision: new Date(fechaEmision),
        importeActualizado: nullableNum(col(row, m, 'importe_actualizado')),
        sumaAseguradaActualizada: nullableNum(col(row, m, 'suma_asegurada_actualizada')),
        poliza,
      }));
      result.inserted++;
    }
    return result;
  }

  // ── 7. Cuotas ─────────────────────────────────────────────────────────────

  async importCuotas(buffer: Buffer): Promise<ImportResult> {
    const { headers, rows } = parseCsv(buffer, 'cuotas');
    const m = colMap(headers);
    const result: ImportResult = { inserted: 0, skipped: 0, errors: [] };

    for (let i = 0; i < rows.length; i++) {
      const rowNum = i + 2;
      const row = rows[i];
      const problema = validarFila(row, m, 'cuotas');
      if (problema) { result.errors.push({ row: rowNum, message: problema }); continue; }

      const idVal = col(row, m, 'id');
      const polizaNumero = col(row, m, 'poliza_numero');
      const numeroCuotaStr = col(row, m, 'numero_cuota');

      if (idVal) {
        const existing = await this.cuotaRepo.findOne({ where: { id: idVal } });
        if (existing) { result.skipped++; continue; }
      }

      const poliza = await this.polizaRepo.findOne({ where: { numeroPoliza: polizaNumero } });
      if (!poliza) { result.errors.push({ row: rowNum, message: `Póliza "${polizaNumero}" no encontrada` }); continue; }

      const fechaVencimiento = col(row, m, 'fecha_vencimiento');
      const estadoVal = col(row, m, 'estado');
      const importeVal = col(row, m, 'importe');

      const cuota = this.cuotaRepo.create({
        numeroCuota: parseInt(numeroCuotaStr, 10),
        importe: Number(importeVal),
        fechaVencimiento: new Date(fechaVencimiento),
        estado: (estadoVal as EstadoCuota) || EstadoCuota.PENDIENTE,
        fechaPagoEfectivo: nullableDate(col(row, m, 'fecha_pago_efectivo')),
        medioPago: nullableStr(col(row, m, 'medio_pago')),
        poliza,
      });
      try {
        await guardarCuota(this.cuotaRepo.manager, cuota);
        result.inserted++;
      } catch (err) {
        if (!(err instanceof ConflictException)) throw err;
        result.skipped++; // la póliza ya la tiene
      }
    }
    return result;
  }

  // ── 8. Siniestros ─────────────────────────────────────────────────────────

  async importSiniestros(buffer: Buffer): Promise<ImportResult> {
    const { headers, rows } = parseCsv(buffer, 'siniestros');
    const m = colMap(headers);
    const result: ImportResult = { inserted: 0, skipped: 0, errors: [] };

    for (let i = 0; i < rows.length; i++) {
      const rowNum = i + 2;
      const row = rows[i];
      const problema = validarFila(row, m, 'siniestros');
      if (problema) { result.errors.push({ row: rowNum, message: problema }); continue; }

      const idVal = col(row, m, 'id');
      const tipoVal = col(row, m, 'tipo');
      const aseguradoDni = col(row, m, 'asegurado_dni_cuil');
      const productorDni = col(row, m, 'productor_dni_cuil');
      const companiaNombre = col(row, m, 'compania_nombre');
      const bienPatente = col(row, m, 'bien_patente');
      const bienId = col(row, m, 'bien_id');

      if (idVal) {
        const existing = await this.siniestroRepo.findOne({ where: { id: idVal } });
        if (existing) { result.skipped++; continue; }
      }

      const asegurado = await this.aseguradoRepo.findOne({ where: { dniCuil: aseguradoDni } });
      if (!asegurado) { result.errors.push({ row: rowNum, message: `Asegurado "${aseguradoDni}" no encontrado` }); continue; }

      const productor = await this.productorRepo.findOne({ where: { dniCuil: productorDni } });
      if (!productor) { result.errors.push({ row: rowNum, message: `Productor "${productorDni}" no encontrado` }); continue; }

      const compania = await this.companiaRepo.findOne({ where: { nombre: companiaNombre } });
      if (!compania) { result.errors.push({ row: rowNum, message: `Compañía "${companiaNombre}" no encontrada` }); continue; }

      let bien: BienAsegurado | null = null;
      if (bienPatente) bien = await this.bienRepo.findOne({ where: { patente: bienPatente }, relations: ['asegurado'] });
      if (!bien && bienId) bien = await this.bienRepo.findOne({ where: { id: bienId }, relations: ['asegurado'] });
      if (!bien) { result.errors.push({ row: rowNum, message: `Bien (patente="${bienPatente}" / id="${bienId}") no encontrado` }); continue; }
      if (bien.asegurado?.id !== asegurado.id) { result.errors.push({ row: rowNum, message: `El bien no pertenece al asegurado "${aseguradoDni}"` }); continue; }

      const fechaOcurrencia = col(row, m, 'fecha_ocurrencia');
      const estadoVal = col(row, m, 'estado');

      await this.siniestroRepo.save(this.siniestroRepo.create({
        tipo: tipoVal as TipoSiniestro,
        fechaOcurrencia: new Date(fechaOcurrencia),
        horaOcurrencia: nullableStr(col(row, m, 'hora_ocurrencia')),
        lugarOcurrencia: nullableStr(col(row, m, 'lugar_ocurrencia')),
        relato: nullableStr(col(row, m, 'relato')),
        datosTerceros: nullableStr(col(row, m, 'datos_terceros')),
        zonasAfectadas: col(row, m, 'zonas_afectadas').split('|').filter(Boolean),
        estado: (estadoVal as EstadoSiniestro) || EstadoSiniestro.ABIERTO,
        numeroDenunciaCompania: nullableStr(col(row, m, 'numero_denuncia_compania')),
        asegurado,
        bien,
        productor,
        compania,
      }));
      result.inserted++;
    }
    return result;
  }

  // ── 9. Reclamos ───────────────────────────────────────────────────────────

  async importReclamos(buffer: Buffer): Promise<ImportResult> {
    const { headers, rows } = parseCsv(buffer, 'reclamos');
    const m = colMap(headers);
    const result: ImportResult = { inserted: 0, skipped: 0, errors: [] };

    for (let i = 0; i < rows.length; i++) {
      const rowNum = i + 2;
      const row = rows[i];
      const problema = validarFila(row, m, 'reclamos');
      if (problema) { result.errors.push({ row: rowNum, message: problema }); continue; }

      const idVal = col(row, m, 'id');
      const tipoVal = col(row, m, 'tipo');
      const aseguradoDni = col(row, m, 'asegurado_dni_cuil');
      const productorDni = col(row, m, 'productor_dni_cuil');

      if (idVal) {
        const existing = await this.reclamoRepo.findOne({ where: { id: idVal } });
        if (existing) { result.skipped++; continue; }
      }

      const asegurado = await this.aseguradoRepo.findOne({ where: { dniCuil: aseguradoDni } });
      if (!asegurado) { result.errors.push({ row: rowNum, message: `Asegurado "${aseguradoDni}" no encontrado` }); continue; }

      const productor = await this.productorRepo.findOne({ where: { dniCuil: productorDni } });
      if (!productor) { result.errors.push({ row: rowNum, message: `Productor "${productorDni}" no encontrado` }); continue; }

      let compania: CompaniaAseguradora | null = null;
      const companiaNombre = col(row, m, 'compania_nombre');
      if (companiaNombre) {
        compania = await this.companiaRepo.findOne({ where: { nombre: companiaNombre } });
        if (!compania) { result.errors.push({ row: rowNum, message: `Compañía "${companiaNombre}" no encontrada` }); continue; }
      }

      const fechaApertura = col(row, m, 'fecha_apertura');
      const estadoVal = col(row, m, 'estado');

      await this.reclamoRepo.save(this.reclamoRepo.create({
        tipo: tipoVal as TipoReclamo,
        descripcion: nullableStr(col(row, m, 'descripcion')),
        estado: (estadoVal as EstadoReclamo) || EstadoReclamo.ABIERTO,
        fechaApertura: new Date(fechaApertura),
        asegurado,
        productor,
        compania,
      }));
      result.inserted++;
    }
    return result;
  }
}
