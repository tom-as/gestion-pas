import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { IsString } from 'class-validator';
import { NotificacionesService } from './notificaciones.service';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Usuario } from '../database/entities/usuario.entity';

export class DeviceTokenDto {
  @IsString()
  token: string;
}

@ApiBearerAuth()
@ApiTags('notificaciones')
@Controller('notificaciones')
export class NotificacionesController {
  constructor(private readonly service: NotificacionesService) {}

  @Get()
  @ApiOperation({ summary: 'Obtener notificaciones del usuario autenticado' })
  findAll(@CurrentUser() usuario: Usuario) {
    return this.service.findAll(usuario);
  }

  @Get('no-leidas')
  @ApiOperation({ summary: 'Obtener solo notificaciones no leídas' })
  findNoLeidas(@CurrentUser() usuario: Usuario) {
    return this.service.findNoLeidas(usuario);
  }

  @Patch('leer-todas')
  @ApiOperation({ summary: 'Marcar todas las notificaciones como leídas' })
  marcarTodasLeidas(@CurrentUser() usuario: Usuario) {
    return this.service.marcarTodasLeidas(usuario);
  }

  @Post('device-token')
  @ApiOperation({ summary: 'Registrar o actualizar el device token de push del usuario' })
  upsertDeviceToken(
    @Body() dto: DeviceTokenDto,
    @CurrentUser() usuario: Usuario,
  ) {
    return this.service.upsertDeviceToken(usuario, dto.token);
  }

  @Delete('device-token')
  @HttpCode(204)
  @ApiOperation({ summary: 'Dar de baja el device token de este dispositivo (al cerrar sesión)' })
  removeDeviceToken(
    @Body() dto: DeviceTokenDto,
    @CurrentUser() usuario: Usuario,
  ) {
    return this.service.removeDeviceToken(usuario, dto.token);
  }

  @Patch(':id/leer')
  @ApiOperation({ summary: 'Marcar una notificación como leída' })
  marcarLeida(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() usuario: Usuario,
  ) {
    return this.service.marcarLeida(id, usuario);
  }
}
