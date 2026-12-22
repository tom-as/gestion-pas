import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { NotificacionesService } from './notificaciones.service';
import { NotificacionesController } from './notificaciones.controller';
import { Notificacion } from '../database/entities/notificacion.entity';
import { DeviceToken } from '../database/entities/device-token.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Notificacion, DeviceToken])],
  controllers: [NotificacionesController],
  providers: [NotificacionesService],
  exports: [NotificacionesService],
})
export class NotificacionesModule {}
