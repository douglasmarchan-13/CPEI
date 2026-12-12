import { Global, Inject, Injectable, Logger, Module } from '@nestjs/common'
import { CONFIGURACION, type Configuracion } from '../../config'

export interface Correo {
  para: string
  asunto: string
  /** Párrafos del mensaje (texto plano, se escapan) */
  parrafos: string[]
  boton: { texto: string; url: string }
}

const escapar = (t: string) => t.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

function html(c: Correo) {
  return `<!doctype html><html><body style="margin:0;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#0f172a">
<table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:16px;padding:32px">
<tr><td style="font-size:20px;font-weight:bold;color:#1e3a8a;padding-bottom:16px">CPEI</td></tr>
${c.parrafos.map((p) => `<tr><td style="font-size:15px;line-height:22px;padding-bottom:12px">${escapar(p)}</td></tr>`).join('')}
<tr><td style="padding:12px 0 20px"><a href="${escapar(c.boton.url)}" style="display:inline-block;background:#1e3a8a;color:#ffffff;text-decoration:none;font-weight:bold;padding:14px 24px;border-radius:12px">${escapar(c.boton.texto)}</a></td></tr>
<tr><td style="font-size:12px;color:#64748b;line-height:18px">Si el botón no funciona, copia este enlace en tu navegador:<br>${escapar(c.boton.url)}</td></tr>
</table></td></tr></table></body></html>`
}

/** "CPEI <hola@dominio.com>" → { name: 'CPEI', email: 'hola@dominio.com' } */
export function leerRemitente(texto: string) {
  const m = texto.match(/^\s*(.*?)\s*<\s*([^>]+?)\s*>\s*$/)
  return m ? { name: m[1] || 'CPEI', email: m[2] } : { name: 'CPEI', email: texto.trim() }
}

/**
 * Envía correos con Brevo (https://www.brevo.com) usando su API HTTP.
 * Sin BREVO_API_KEY no envía nada: escribe el enlace en la consola para
 * poder probar en local, y devuelve false.
 */
@Injectable()
export class CorreoService {
  private readonly log = new Logger('Correo')

  constructor(@Inject(CONFIGURACION) private readonly config: Configuracion) {}

  /** Enlace del frontend, ej. enlace('/invitacion/abc') */
  enlace(ruta: string) {
    return `${this.config.appUrl}${ruta}`
  }

  /** true si Brevo lo aceptó. Nunca lanza: un fallo de correo no debe deshacer la operación. */
  async enviar(c: Correo): Promise<boolean> {
    if (!this.config.brevoApiKey || !this.config.correoRemitente) {
      this.log.warn(`BREVO_API_KEY o CORREO_REMITENTE vacíos: no se envió "${c.asunto}" a ${c.para}. Enlace: ${c.boton.url}`)
      return false
    }
    try {
      const r = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: { 'api-key': this.config.brevoApiKey, 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          sender: leerRemitente(this.config.correoRemitente),
          to: [{ email: c.para }],
          subject: c.asunto,
          htmlContent: html(c),
          textContent: [...c.parrafos, `${c.boton.texto}: ${c.boton.url}`].join('\n\n'),
        }),
        signal: AbortSignal.timeout(10_000),
      })
      if (!r.ok) {
        this.log.error(`Brevo respondió ${r.status} al enviar a ${c.para}: ${await r.text()}`)
        return false
      }
      return true
    } catch (e) {
      this.log.error(`No se pudo enviar el correo a ${c.para}: ${(e as Error).message}`)
      return false
    }
  }
}

@Global()
@Module({ providers: [CorreoService], exports: [CorreoService] })
export class CorreoModule {}
