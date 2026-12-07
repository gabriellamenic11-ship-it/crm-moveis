-- Papel "gerente": as mesmas permissões do dono (tudo o que usa eh_dono passa a valer para os dois).
-- Única diferença, para proteger o dono da loja: só um DONO pode tornar alguém dono, mudar o papel de um dono ou removê-lo.

-- 1) membros e convites aceitam 'gerente' (troca a regra antiga, qualquer que seja o nome dela).
do $$
declare r record;
begin
  for r in
    select c.conrelid::regclass as tabela, c.conname from pg_constraint c
    where c.conrelid in ('public.membros'::regclass, 'public.convites'::regclass)
      and c.contype = 'c' and pg_get_constraintdef(c.oid) like '%papel%'
  loop
    execute format('alter table %s drop constraint %I', r.tabela, r.conname);
  end loop;
end $$;
alter table public.membros add constraint membros_papel_check check (papel in ('dono', 'gerente', 'vendedor'));
alter table public.convites add constraint convites_papel_check check (papel in ('dono', 'gerente', 'vendedor'));

-- 2) "Pode administrar a loja": dono ou gerente.
create or replace function public.eh_dono(p_loja uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.membros
    where loja_id = p_loja and usuario_id = (select auth.uid()) and papel in ('dono', 'gerente')
  );
$$;

-- 3) Só o dono de verdade (para mexer em donos).
create or replace function public.eh_dono_da_loja(p_loja uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.membros
    where loja_id = p_loja and usuario_id = (select auth.uid()) and papel = 'dono'
  );
$$;
revoke execute on function public.eh_dono_da_loja from public, anon;
grant execute on function public.eh_dono_da_loja to authenticated;

-- 4) Mudar papel e remover pessoa: gerente pode, menos quando envolve um dono. A loja nunca fica sem dono.
create or replace function public.alterar_papel(p_loja uuid, p_usuario uuid, p_papel text)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if not public.eh_dono(p_loja) then raise exception 'SO_DONO'; end if;
  if p_papel not in ('dono', 'gerente', 'vendedor') then raise exception 'PAPEL_INVALIDO'; end if;
  perform pg_advisory_xact_lock(hashtext('equipe:' || p_loja::text));
  if not public.eh_dono_da_loja(p_loja) and (p_papel = 'dono'
      or exists (select 1 from public.membros where loja_id = p_loja and usuario_id = p_usuario and papel = 'dono')) then
    raise exception 'SO_DONO_MEXE_EM_DONO';
  end if;
  if p_papel <> 'dono' and (select count(*) from public.membros where loja_id = p_loja and papel = 'dono' and usuario_id <> p_usuario) = 0 then
    raise exception 'ULTIMO_DONO';
  end if;
  update public.membros set papel = p_papel where loja_id = p_loja and usuario_id = p_usuario;
end;
$$;

create or replace function public.remover_membro(p_loja uuid, p_usuario uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if not public.eh_dono(p_loja) then raise exception 'SO_DONO'; end if;
  perform pg_advisory_xact_lock(hashtext('equipe:' || p_loja::text));
  if not public.eh_dono_da_loja(p_loja)
      and exists (select 1 from public.membros where loja_id = p_loja and usuario_id = p_usuario and papel = 'dono') then
    raise exception 'SO_DONO_MEXE_EM_DONO';
  end if;
  if (select count(*) from public.membros where loja_id = p_loja and papel = 'dono' and usuario_id <> p_usuario) = 0 then
    raise exception 'ULTIMO_DONO';
  end if;
  delete from public.membros where loja_id = p_loja and usuario_id = p_usuario;
end;
$$;

-- 5) Convite para "dono": só o dono cria (gerente convida gerentes e vendedores).
drop policy "dono convida" on public.convites;
create policy "dono convida" on public.convites for insert to authenticated
  with check (public.eh_dono(loja_id) and (papel <> 'dono' or public.eh_dono_da_loja(loja_id)));

-- Confere: deve mostrar as duas regras novas com 'gerente'.
select conname as regra, pg_get_constraintdef(oid) as permite from pg_constraint
where conname in ('membros_papel_check', 'convites_papel_check');
