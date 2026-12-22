import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiOperation, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import { DocumentosService } from './documentos.service';
import { CreateDocumentoDto, UploadDocumentoDto } from './dto/documento.dto';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Usuario } from '../database/entities/usuario.entity';
import { UserRole, EntidadDocumento } from '@gestion-pas/types';
import { multerOptions, NOMBRE_ARCHIVO_RE } from './archivos';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@ApiBearerAuth()
@ApiTags('documentos')
@Controller('documentos')
export class DocumentosController {
  constructor(private readonly service: DocumentosService) {}

  @Get()
  @ApiOperation({ summary: 'Listar documentos de una entidad' })
  @ApiQuery({ name: 'entidad', enum: EntidadDocumento, required: true })
  @ApiQuery({ name: 'entidadId', required: true, description: 'UUID de la entidad' })
  @ApiResponse({ status: 200, description: 'Lista de documentos' })
  @ApiResponse({ status: 400, description: 'entidadId no es un UUID válido' })
  @ApiResponse({ status: 401, description: 'No autenticado' })
  @ApiResponse({ status: 403, description: 'El siniestro o reclamo no pertenece al usuario' })
  findByEntidad(
    @Query('entidad') entidad: EntidadDocumento,
    @Query('entidadId') entidadId: string,
    @CurrentUser() usuario: Usuario,
  ) {
    if (!entidadId || !UUID_RE.test(entidadId)) {
      throw new BadRequestException('entidadId debe ser un UUID válido');
    }
    return this.service.findByEntidad(entidad, entidadId, usuario);
  }

  @Post('archivo')
  @Roles(UserRole.ORGANIZADOR, UserRole.PRODUCTOR, UserRole.ASEGURADO)
  @UseInterceptors(FileInterceptor('archivo', multerOptions))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Subir un archivo (JPG, PNG o PDF, hasta 10 MB) y registrarlo como documento' })
  @ApiResponse({ status: 201, description: 'Documento registrado' })
  @ApiResponse({ status: 400, description: 'Falta el archivo, tipo no permitido o DTO inválido' })
  @ApiResponse({ status: 403, description: 'El asegurado solo puede adjuntar a sus siniestros y reclamos' })
  @ApiResponse({ status: 404, description: 'Entidad vinculada no encontrada' })
  @ApiResponse({ status: 413, description: 'El archivo supera los 10 MB' })
  upload(
    @UploadedFile() archivo: Express.Multer.File | undefined,
    @Body() dto: UploadDocumentoDto,
    @CurrentUser() usuario: Usuario,
  ) {
    if (!archivo) throw new BadRequestException('Falta el archivo');
    return this.service.createConArchivo(dto, archivo, usuario);
  }

  @Get('archivo/:nombre')
  @ApiOperation({ summary: 'Descargar un archivo subido (requiere acceso a la entidad vinculada)' })
  @ApiResponse({ status: 200, description: 'Contenido del archivo' })
  @ApiResponse({ status: 403, description: 'Sin acceso a la entidad vinculada' })
  @ApiResponse({ status: 404, description: 'Archivo no encontrado' })
  async download(
    @Param('nombre') nombre: string,
    @CurrentUser() usuario: Usuario,
    @Res() res: Response,
  ) {
    if (!NOMBRE_ARCHIVO_RE.test(nombre)) throw new BadRequestException('Nombre de archivo inválido');
    const ruta = await this.service.getRutaArchivo(nombre, usuario);
    res.sendFile(ruta);
  }

  @Post()
  @Roles(UserRole.ORGANIZADOR, UserRole.PRODUCTOR)
  @ApiOperation({ summary: 'Registrar referencia de documento (URL al object storage)' })
  @ApiResponse({ status: 201, description: 'Documento registrado' })
  @ApiResponse({ status: 400, description: 'DTO inválido' })
  @ApiResponse({ status: 401, description: 'No autenticado' })
  @ApiResponse({ status: 403, description: 'Solo organizador y productor pueden subir documentos' })
  @ApiResponse({ status: 404, description: 'Entidad vinculada no encontrada' })
  create(@Body() dto: CreateDocumentoDto, @CurrentUser() usuario: Usuario) {
    return this.service.create(dto, usuario);
  }
}
