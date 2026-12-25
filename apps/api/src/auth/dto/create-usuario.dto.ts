import { IsEmail, IsEnum, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { UserRole } from '@gestion-pas/types';
import { NormalizarEmail } from './normalizar-email';

export class CreateUsuarioDto {
  @ApiProperty({ example: 'sofia@gestionpas.com.ar' })
  @NormalizarEmail()
  @IsEmail()
  @MaxLength(200, { message: '$property no puede superar los $constraint1 caracteres' })
  identificadorAcceso: string;

  @ApiProperty({ example: 'password123', minLength: 6 })
  @IsString()
  @MinLength(6)
  @MaxLength(72)
  password: string;

  @ApiProperty({ enum: UserRole, example: UserRole.PRODUCTOR })
  @IsEnum(UserRole)
  perfil: UserRole;

  // id del productor, asegurado u organizador
  @ApiProperty()
  @IsUUID()
  entidadId: string;
}
