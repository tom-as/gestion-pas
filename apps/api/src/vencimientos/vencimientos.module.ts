import { Module } from '@nestjs/common';
import { NotificacionesModule } from '../notificaciones/notificaciones.module';
import { VencimientosService } from './vencimientos.service';

@Module({
  imports: [NotificacionesModule],
  providers: [VencimientosService],
})
export class VencimientosModule {}
