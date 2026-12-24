import { IsArray, IsDateString, IsEnum, IsOptional, IsString, IsUUID, Matches } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { EstadoSiniestro, TipoSiniestro } from '@gestion-pas/types';
import { VacioAUndefined } from '../../common/vacio-a-undefined.decorator';
import { FechaNoFutura, Texto } from '../../common/validaciones';

export class CreateSiniestroDto {
  @ApiProperty({ enum: TipoSiniestro })
  @IsEnum(TipoSiniestro)
  tipo: TipoSiniestro;

  @ApiProperty({ example: '2024-06-15' })
  @IsDateString()
  @FechaNoFutura()
  fechaOcurrencia: string;

  @ApiPropertyOptional({ example: '14:30' })
  @IsString()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, { message: 'horaOcurrencia debe tener formato HH:MM' })
  @IsOptional()
  @VacioAUndefined()
  horaOcurrencia?: string;

  @ApiPropertyOptional({ example: 'Av. General Paz y Acceso Oeste' })
  @Texto(500)
  @IsOptional()
  lugarOcurrencia?: string;

  @ApiPropertyOptional({ example: 'El vehículo fue impactado por la derecha…' })
  @IsString()
  @IsOptional()
  relato?: string;

  @ApiPropertyOptional({ example: 'Nombre: Juan Pérez, patente: XY789ZZ, seguro: Galicia' })
  @IsString()
  @IsOptional()
  datosTerceros?: string;

  @ApiPropertyOptional({ example: ['frontal', 'puerta_izq'], description: 'Zonas del vehículo dañadas' })
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  zonasAfectadas?: string[];

  @ApiPropertyOptional({ example: 'DN-2024-456789' })
  @Texto(100)
  @IsOptional()
  numeroDenunciaCompania?: string;

  @ApiProperty({ description: 'UUID del asegurado' })
  @IsUUID()
  aseguradoId: string;

  @ApiProperty({ description: 'UUID del bien asegurado' })
  @IsUUID()
  bienId: string;

  @ApiProperty({ description: 'UUID del productor' })
  @IsUUID()
  productorId: string;

  @ApiProperty({ description: 'UUID de la compañía aseguradora' })
  @IsUUID()
  companiaId: string;
}

export class UpdateSiniestroEstadoDto {
  @ApiProperty({ enum: EstadoSiniestro })
  @IsEnum(EstadoSiniestro)
  estado: EstadoSiniestro;

  @ApiPropertyOptional({ example: 'DN-2024-456789' })
  @Texto(100)
  @IsOptional()
  numeroDenunciaCompania?: string;
}
