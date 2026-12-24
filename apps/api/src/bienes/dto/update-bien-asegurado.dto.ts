import { IsBoolean, IsEnum, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { UsoVehiculo } from '@gestion-pas/types';
import { Importe, Texto } from '../../common/validaciones';

export class UpdateBienAseguradoDto {
  @ApiPropertyOptional()
  @Importe()
  @IsOptional()
  sumaAsegurada?: number;

  @ApiPropertyOptional()
  @Texto(100)
  @IsOptional()
  marca?: string;

  @ApiPropertyOptional()
  @Texto(100)
  @IsOptional()
  modelo?: string;

  @ApiPropertyOptional()
  @Texto(200)
  @IsOptional()
  version?: string;

  @ApiPropertyOptional()
  @IsInt()
  @Min(1900)
  @Max(new Date().getFullYear() + 1)
  @IsOptional()
  anioFabricacion?: number;

  @ApiPropertyOptional({ enum: UsoVehiculo })
  @IsEnum(UsoVehiculo)
  @IsOptional()
  uso?: UsoVehiculo;

  @ApiPropertyOptional()
  @IsBoolean()
  @IsOptional()
  tieneGnc?: boolean;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  accesoriosDeclarados?: string;

  // tipo y patente son inmutables — no se incluyen en update
}
