import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Notificacion, TipoNotificacion } from '../database/entities/notificacion.entity';
import { DeviceToken } from '../database/entities/device-token.entity';
import { Usuario } from '../database/entities/usuario.entity';

// push con la api de expo https://docs.expo.dev/push-notifications/sending-notifications/
const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

interface ExpoPushMessage {
  to: string;
  title: string;
  body: string;
  data?: Record<string, string>;
  sound?: 'default';
  badge?: number;
}

const PANTALLAS: Record<string, string> = { siniestros: 'SiniestroDetail', reclamos: 'ReclamoDetail', polizas: 'PolizaDetail' };

// que pantalla abre la app al tocar el aviso
function destinoEnApp(href: string): Record<string, string> {
  const [, seccion, id] = href.split('/');
  const screen = PANTALLAS[seccion];
  return screen && id ? { screen, id } : {};
}

@Injectable()
export class NotificacionesService {
  private readonly logger = new Logger(NotificacionesService.name);

  constructor(
    @InjectRepository(Notificacion)
    private readonly notifRepo: Repository<Notificacion>,
    @InjectRepository(DeviceToken)
    private readonly tokenRepo: Repository<DeviceToken>,
  ) {}

  async upsertDeviceToken(usuario: Usuario, token: string): Promise<void> {
    const existing = await this.tokenRepo.findOne({ where: { token } });
    if (existing) {
      // si el celular era de otro usuario se lo paso a este
      if (existing.usuario?.id !== usuario.id) {
        existing.usuario = usuario;
        await this.tokenRepo.save(existing);
      }
      return;
    }
    const dt = this.tokenRepo.create({ token, usuario });
    await this.tokenRepo.save(dt);
  }

  async removeDeviceToken(usuario: Usuario, token: string): Promise<void> {
    await this.tokenRepo.delete({ token, usuario: { id: usuario.id } });
  }

  async removeDeviceTokens(usuario: Usuario): Promise<void> {
    await this.tokenRepo.delete({ usuario: { id: usuario.id } });
  }

  // guarda el aviso y manda el push
  async crear(
    destinatario: Usuario,
    tipo: TipoNotificacion,
    titulo: string,
    subtitulo: string | null,
    href: string,
  ): Promise<void> {
    const notif = this.notifRepo.create({ destinatario, tipo, titulo, subtitulo, href });
    await this.notifRepo.save(notif);

    const tokens = await this.tokenRepo.find({
      where: { usuario: { id: destinatario.id } },
    });

    if (tokens.length === 0) return;

    const messages: ExpoPushMessage[] = tokens.map((dt) => ({
      to: dt.token,
      title: titulo,
      body: subtitulo ?? titulo,
      sound: 'default',
      data: destinoEnApp(href),
    }));

    await this.sendPushBatch(messages);
  }

  private async sendPushBatch(messages: ExpoPushMessage[]): Promise<void> {
    try {
      const res = await fetch(EXPO_PUSH_URL, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Accept-Encoding': 'gzip, deflate',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(messages),
      });

      if (!res.ok) {
        this.logger.warn(`Expo Push API error: ${res.status} ${res.statusText}`);
        return;
      }

      const result = await res.json() as { data?: { status: string; message?: string; details?: { error?: string } }[] };
      for (const ticket of result?.data ?? []) {
        if (ticket.status === 'error') {
          this.logger.warn(`Push ticket error: ${ticket.message} (${ticket.details?.error})`);
        }
      }
    } catch (err) {
      this.logger.error('Error enviando push notifications:', err);
    }
  }

  async findNoLeidas(usuario: Usuario): Promise<Notificacion[]> {
    return this.notifRepo.find({
      where: { destinatario: { id: usuario.id }, leida: false },
      order: { creadaEn: 'DESC' },
      take: 50,
    });
  }

  async findAll(usuario: Usuario): Promise<Notificacion[]> {
    return this.notifRepo.find({
      where: { destinatario: { id: usuario.id } },
      order: { creadaEn: 'DESC' },
      take: 50,
    });
  }

  async marcarTodasLeidas(usuario: Usuario): Promise<void> {
    await this.notifRepo.update(
      { destinatario: { id: usuario.id }, leida: false },
      { leida: true },
    );
  }

  async marcarLeida(id: string, usuario: Usuario): Promise<void> {
    await this.notifRepo.update(
      { id, destinatario: { id: usuario.id } },
      { leida: true },
    );
  }
}
