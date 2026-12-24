import { IsEnum, IsOptional, IsUUID, IsUrl, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { EntidadDocumento, TipoDocumento } from '@gestion-pas/types';
import { Texto } from '../../common/validaciones';

export class CreateDocumentoDto {
  @ApiProperty({ enum: TipoDocumento })
  @IsEnum(TipoDocumento)
  tipo: TipoDocumento;

  @ApiProperty({ enum: EntidadDocumento, description: 'Tipo de entidad a la que pertenece' })
  @IsEnum(EntidadDocumento)
  entidadVinculada: EntidadDocumento;

  @ApiProperty({ description: 'UUID de la entidad vinculada' })
  @IsUUID()
  entidadId: string;

  @ApiProperty({ example: 'https://storage.example.com/docs/poliza-001.pdf' })
  @IsUrl()
  @MaxLength(1000, { message: '$property no puede superar los $constraint1 caracteres' })
  archivoUrl: string;

  @ApiPropertyOptional({ example: 'Póliza emitida en renovación anual 2024' })
  @Texto(300)
  @IsOptional()
  tramiteContexto?: string;
}

/** Campos que acompañan al archivo en la subida multipart (POST /documentos/archivo) */
export class UploadDocumentoDto {
  @ApiProperty({ enum: TipoDocumento })
  @IsEnum(TipoDocumento)
  tipo: TipoDocumento;

  @ApiProperty({ enum: EntidadDocumento, description: 'Tipo de entidad a la que pertenece' })
  @IsEnum(EntidadDocumento)
  entidadVinculada: EntidadDocumento;

  @ApiProperty({ description: 'UUID de la entidad vinculada' })
  @IsUUID()
  entidadId: string;

  @ApiPropertyOptional({ example: 'Fotos del frente del vehículo' })
  @Texto(300)
  @IsOptional()
  tramiteContexto?: string;
}
