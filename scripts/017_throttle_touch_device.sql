-- =====================================================================
-- touch_device: не обновлять devices на каждое сообщение телеметрии.
-- Выполните после 006_deleted_devices.sql от supabase_admin (create or
-- replace требует прав владельца функции; владелец и гранты сохраняются):
--   docker exec -i supabase-db psql -U supabase_admin -d postgres \
--     -v ON_ERROR_STOP=1 < scripts/017_throttle_touch_device.sql
--
-- Проблема: Node-RED вызывает rpc/touch_device на каждое сообщение
-- devices/<id>/telemetry (раз в ~10 с с устройства), а функция безусловно
-- делала upsert с last_seen = now(). За 8 дней при 2 устройствах это
-- 326 572 UPDATE строки devices и 1394 запуска autovacuum — лишняя запись
-- на SD-карту (heap + WAL). Таблица к тому же в публикации
-- supabase_realtime, так что каждый UPDATE ещё декодировался и рассылался.
--
-- Решение: ранний выход по обычному SELECT. Если устройство уже
-- is_online = true и last_seen моложе 30 секунд — функция ничего не пишет:
-- нет ни блокировки строки, ни мёртвого кортежа, ни WAL, ни события
-- Realtime. (WHERE в ON CONFLICT DO UPDATE так не умеет: он всё равно
-- блокирует строку и пачкает страницу.)
--
-- Сразу, без задержки, по-прежнему пишутся:
--   * первое появление устройства (строки ещё нет);
--   * переход offline → online (is_online = false, например после LWT);
--   * last_seen is null.
--
-- Почему 30 секунд. «Онлайн» в админке считает isDeviceActive
-- (lib/types.ts): порог ONLINE_THRESHOLD_MS = 60 с, онлайн, если свежий
-- last_seen ИЛИ свежая последняя строка telemetry. При периоде телеметрии
-- P запись теперь происходит на первом сообщении, где last_seen старше
-- 30 с, то есть last_seen никогда не старше 30 с + P:
--   * P < 30 с  → last_seen моложе 60 с, вердикт «онлайн» держится даже
--     по одному last_seen, без оглядки на telemetry;
--   * P >= 30 с → пишется каждое сообщение, как и до этой миграции.
-- Значит, троттлинг не переводит в «офлайн» ни одно устройство, которое
-- было «онлайн» раньше. Цена — подпись «обновлено N с назад» в карточке
-- устройства отстаёт до ~40 с вместо ~10 с.
--
-- При периоде 10 с это одна запись на 3–4 сообщения вместо каждой.
--
-- set_device_status не меняется: статус приходит редко, а его логика с
-- deleted_devices обязательна (см. README).
-- =====================================================================

create or replace function public.touch_device(
  p_device_id text,
  p_name text default null
) returns void
language plpgsql
security definer
as $$
begin
  if exists (select 1 from public.deleted_devices where device_id = p_device_id) then
    return;
  end if;

  -- Свежая отметка уже есть — ничего не пишем.
  -- Гонка двух одновременных вызовов безвредна: в худшем случае оба
  -- сделают upsert, как раньше.
  if exists (
    select 1
      from public.devices
     where device_id = p_device_id
       and is_online
       and last_seen > now() - interval '30 seconds'
  ) then
    return;
  end if;

  insert into public.devices (device_id, name, last_seen, is_online)
  values (p_device_id, coalesce(p_name, p_device_id), now(), true)
  on conflict (device_id) do update
    set last_seen = now(),
        is_online = true;
end;
$$;
