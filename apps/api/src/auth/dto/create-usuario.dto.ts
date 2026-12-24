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
  @MaxLength(72) // bcrypt ignora lo que sigue
  password: string;

  @ApiProperty({ enum: UserRole, example: UserRole.PRODUCTOR })
  @IsEnum(UserRole)
  perfil: UserRole;

  /**
   * ID de la entidad de negocio ya existente (Organizador, Productor o Asegurado)
   * a la que se asocia este usuario.
   */
  @ApiProperty()
  @IsUUID()
  entidadId: string;
}
