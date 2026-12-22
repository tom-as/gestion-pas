import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Notificacion, TipoNotificacion } from '../database/entities/notificacion.entity';
import { DeviceToken } from '../database/entities/device-token.entity';
import { Usuario } from '../database/entities/usuario.entity';

/* ── Expo Push API ──────────────────────────────────────────────────────────
   Usamos fetch nativo (disponible en Node 18+) para no agregar dependencias.
   Doc: https://docs.expo.dev/push-notifications/sending-notifications/
─────────────────────────────────────────────────────────────────────────── */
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

/** '/siniestros/<id>' → pantalla que abre la app móvil al tocar la notificación */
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

  /* ── Device tokens ───────────────────────────────────────────────────── */

  /** Registra o actualiza el device token de un usuario */
  async upsertDeviceToken(usuario: Usuario, token: string): Promise<void> {
    const existing = await this.tokenRepo.findOne({ where: { token } });
    if (existing) {
      // Si ya existe pero pertenece a otro usuario, lo reasignamos
      if (existing.usuario?.id !== usuario.id) {
        existing.usuario = usuario;
        await this.tokenRepo.save(existing);
      }
      return;
    }
    const dt = this.tokenRepo.create({ token, usuario });
    await this.tokenRepo.save(dt);
  }

  /** Elimina el device token de un dispositivo del usuario (en logout) */
  async removeDeviceToken(usuario: Usuario, token: string): Promise<void> {
    await this.tokenRepo.delete({ token, usuario: { id: usuario.id } });
  }

  /** Elimina todos los device tokens de un usuario */
  async removeDeviceTokens(usuario: Usuario): Promise<void> {
    await this.tokenRepo.delete({ usuario: { id: usuario.id } });
  }

  /* ── Notificaciones in-app ───────────────────────────────────────────── */

  /** Crea una notificación in-app Y envía push al dispositivo si tiene token */
  async crear(
    destinatario: Usuario,
    tipo: TipoNotificacion,
    titulo: string,
    subtitulo: string | null,
    href: string,
  ): Promise<void> {
    // Guardar en BD
    const notif = this.notifRepo.create({ destinatario, tipo, titulo, subtitulo, href });
    await this.notifRepo.save(notif);

    // Enviar push si hay tokens registrados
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

  /** Envía un lote de mensajes a la Expo Push API */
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
      // Log de tickets con error
      for (const ticket of result?.data ?? []) {
        if (ticket.status === 'error') {
          this.logger.warn(`Push ticket error: ${ticket.message} (${ticket.details?.error})`);
        }
      }
    } catch (err) {
      this.logger.error('Error enviando push notifications:', err);
    }
  }

  /* ── Queries de notificaciones in-app ────────────────────────────────── */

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
