import { IsDateString, IsEnum, IsOptional, IsUUID, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional, OmitType } from '@nestjs/swagger';
import { EstadoPoliza, PeriodicidadRefacturacion } from '@gestion-pas/types';
import { VacioAUndefined } from '../../common/vacio-a-undefined.decorator';
import { Importe, Texto } from '../../common/validaciones';

export class CreatePolizaDto {
  @ApiProperty({ example: 'POL-2024-001' })
  @Texto(100)
  numeroPoliza: string;

  @ApiProperty({ example: '2024-01-01' })
  @IsDateString()
  vigenciaInicio: string;

  @ApiProperty({ example: '2025-01-01' })
  @IsDateString()
  vigenciaFin: string;

  @ApiProperty({ example: 12500.5 })
  @Importe()
  @Min(0)
  importeCuotaVigente: number;

  @ApiPropertyOptional({ example: 'débito automático' })
  @Texto(100)
  @IsOptional()
  modalidadPago?: string;

  @ApiPropertyOptional({ enum: EstadoPoliza, default: EstadoPoliza.ACTIVA })
  @IsEnum(EstadoPoliza)
  @IsOptional()
  estado?: EstadoPoliza;

  @ApiPropertyOptional({ enum: PeriodicidadRefacturacion })
  @IsEnum(PeriodicidadRefacturacion)
  @IsOptional()
  @VacioAUndefined()
  periodicidadRefacturacion?: PeriodicidadRefacturacion;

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

export class UpdatePolizaDto {
  @ApiPropertyOptional({ enum: EstadoPoliza })
  @IsEnum(EstadoPoliza)
  @IsOptional()
  estado?: EstadoPoliza;

  @ApiPropertyOptional({ example: 14000.0 })
  @Importe()
  @Min(0)
  @IsOptional()
  importeCuotaVigente?: number;

  @ApiPropertyOptional({ example: 'débito automático' })
  @Texto(100)
  @IsOptional()
  modalidadPago?: string;

  @ApiPropertyOptional({ enum: PeriodicidadRefacturacion })
  @IsEnum(PeriodicidadRefacturacion)
  @IsOptional()
  @VacioAUndefined()
  periodicidadRefacturacion?: PeriodicidadRefacturacion;
}

export class CreateEndosoDto {
  @ApiProperty({ example: 'END-2024-001' })
  @Texto(100)
  numeroEndoso: string;

  @ApiProperty({ example: 'Cambio de vehículo' })
  @Texto(200)
  tipoModificacion: string;

  @ApiProperty({ example: '2024-06-15' })
  @IsDateString()
  fechaEmision: string;

  @ApiPropertyOptional({ example: 13500.0 })
  @Importe()
  @Min(0)
  @IsOptional()
  importeActualizado?: number;

  @ApiPropertyOptional({ example: 500000.0 })
  @Importe()
  @Min(0)
  @IsOptional()
  sumaAseguradaActualizada?: number;
}

/** La renovación se asienta como un endoso que además extiende la vigencia */
export class RenovarPolizaDto extends OmitType(CreateEndosoDto, ['tipoModificacion'] as const) {
  @ApiProperty({ example: '2028-01-01', description: 'Nuevo fin de vigencia' })
  @IsDateString()
  vigenciaFin: string;
}
