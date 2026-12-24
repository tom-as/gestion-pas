import { IsDateString, IsEmail, IsEnum, IsOptional, IsString, IsUUID, Length, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { EstadoProductor } from '@gestion-pas/types';
import { VacioAUndefined } from '../../common/vacio-a-undefined.decorator';
import { Texto } from '../../common/validaciones';

export class CreateProductorDto {
  @ApiProperty({ example: 'Sofía Rodríguez' })
  @Texto(200)
  nombre: string;

  @ApiProperty({ example: '27456789012' })
  @IsString()
  @Length(7, 20)
  dniCuil: string;

  @ApiPropertyOptional()
  @Texto(30)
  @IsOptional()
  telefono?: string;

  @ApiPropertyOptional()
  @IsEmail()
  @MaxLength(200, { message: '$property no puede superar los $constraint1 caracteres' })
  @IsOptional()
  @VacioAUndefined()
  email?: string;

  @ApiPropertyOptional({ example: '2021-06-15' })
  @IsDateString()
  @IsOptional()
  @VacioAUndefined()
  fechaIncorporacion?: string;

  @ApiPropertyOptional({ example: 'Federación Patronal, Galicia' })
  @IsString()
  @IsOptional()
  companiasOpera?: string;

  @ApiProperty({ description: 'UUID del organizador de referencia' })
  @IsUUID()
  organizadorId: string;
}

export class UpdateProductorDto {
  @ApiPropertyOptional()
  @Texto(200)
  @IsOptional()
  nombre?: string;

  @ApiPropertyOptional()
  @Texto(30)
  @IsOptional()
  telefono?: string;

  @ApiPropertyOptional()
  @IsEmail()
  @MaxLength(200, { message: '$property no puede superar los $constraint1 caracteres' })
  @IsOptional()
  @VacioAUndefined()
  email?: string;

  @ApiPropertyOptional()
  @IsDateString()
  @IsOptional()
  @VacioAUndefined()
  fechaIncorporacion?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  companiasOpera?: string;

  @ApiPropertyOptional({ enum: EstadoProductor })
  @IsEnum(EstadoProductor)
  @IsOptional()
  estado?: EstadoProductor;
}
