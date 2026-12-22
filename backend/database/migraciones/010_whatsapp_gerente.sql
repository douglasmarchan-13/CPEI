-- =====================================================================
-- CPEI · Migración 010: WhatsApp del gerente.
-- El corte de caja se manda por WhatsApp a este número (10 dígitos, México).
-- Vacío = al enviar se elige el contacto en WhatsApp.
-- No borra nada y se puede ejecutar más de una vez.
-- =====================================================================

begin;

alter table empresas add column if not exists whatsapp_gerente text not null default '';
alter table empresas drop constraint if exists empresas_whatsapp_gerente_check;
alter table empresas add constraint empresas_whatsapp_gerente_check check (whatsapp_gerente ~ '^([0-9]{10})?$');
comment on column empresas.whatsapp_gerente is 'WhatsApp (10 dígitos) al que se manda el corte de caja; vacío = elegir contacto';

commit;
