-- Un mismo correo puede tener invitaciones pendientes en varias empresas
-- (solo una pendiente por empresa).
drop index if exists invitaciones_pendiente_uq;
create unique index if not exists invitaciones_pendiente_uq
  on invitaciones (empresa_id, lower(email)) where aceptada_en is null and revocada_en is null;
