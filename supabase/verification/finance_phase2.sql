-- Disposable lab only. Run with a catalog reader with full row visibility.
-- No row data, identifiers, function bodies or stored paths in the output.
begin read only;
set local statement_timeout = '30s';
set local search_path = pg_catalog;
set local row_security = off;
do $$
declare
  functions text[] := array[
    'assign_finance_operator',
    'copy_finance_statement_rules',
    'discard_finance_upload',
    'execute_finance_command',
    'execute_finance_payable',
    'finance_bank_import_item',
    'generate_finance_statement',
    'get_finance_payable',
    'get_finance_statement',
    'issue_finance_receipt_link',
    'list_finance_operators',
    'list_finance_statements',
    'list_finance_units',
    'lookup_finance_congregations',
    'lookup_finance_contributors',
    'lookup_finance_contributor_page',
    'manage_finance_bank_import',
    'prepare_finance_bank_import',
    'prepare_finance_upload',
    'query_finance_payables',
    'record_finance_delivery',
    'record_finance_print_request',
    'save_finance_catalog',
    'save_finance_delivery_deadline',
    'save_finance_statement_rules'
  ];
  closed_tables regclass[] := array[
    'public.financial_operational_assignments'::regclass,
    'public.finance_bank_import_operations'::regclass,
    'private.finance_payable_events'::regclass,
    'private.finance_payable_requests'::regclass,
    'public.financial_receipt_links'::regclass,
    'private.finance_accounting_batches'::regclass,
    'private.finance_accounting_items'::regclass,
    'private.accounting_chart'::regclass,
    'private.accounting_category_links'::regclass
  ];
  names text[] := array[
    'accounts_payable_cashbox_id_fkey',
    'accounts_payable_department_id_fkey',
    'accounts_payable_financial_transaction_id_fkey',
    'accounts_payable_payment_method_id_fkey',
    'payable_category_tenant',
    'payable_copy_tenant',
    'payable_unit_tenant',
    'finance_cashbox_unit_fk',
    'finance_category_department_fk',
    'finance_category_parent_fk',
    'financial_departments_congregation_id_fkey',
    'finance_document_receipt_fk',
    'finance_document_tx_fk',
    'finance_document_unit_fk',
    'financial_documents_accounts_payable_id_fkey',
    'finance_receipt_transaction',
    'financial_receipts_congregation_id_fkey',
    'finance_tx_box_method',
    'finance_tx_category',
    'finance_tx_department',
    'finance_tx_member',
    'finance_tx_unit',
    'financial_transactions_cashbox_id_fkey',
    'financial_transactions_payment_method_id_fkey',
    'report_deliveries_congregation_id_fkey',
    'report_delivery_items_category_id_fkey',
    'report_delivery_items_central_transaction_id_fkey',
    'report_delivery_items_congregation_id_fkey',
    'report_delivery_items_congregation_transaction_id_fkey',
    'report_delivery_items_report_delivery_id_fkey',
    'report_delivery_items_report_delivery_rule_id_fkey',
    'report_delivery_rules_category_id_fkey',
    'report_delivery_rules_congregation_id_fkey'
  ];
  rec record;
  found_count integer := 0;
  total bigint;
  bypassed bigint;
  missing bigint;
  archived bigint;
  targets_archived text;
  owner_name text;
begin
  for rec in
    select p.*, pg_get_userbyid(p.proowner) as executor
    from pg_proc p where p.pronamespace='public'::regnamespace and p.proname=any(functions)
    order by p.proname
  loop
    if rec.prosecdef is distinct from (rec.proname not in ('lookup_finance_contributors','lookup_finance_contributor_page'))
       or not coalesce('search_path=""'=any(rec.proconfig),false)
       or has_function_privilege('anon',rec.oid,'EXECUTE')
       or not has_function_privilege('authenticated',rec.oid,'EXECUTE')
       or exists (select from aclexplode(coalesce(rec.proacl,acldefault('f',rec.proowner))) g
                  where g.grantee=0 and g.privilege_type='EXECUTE') then
      raise exception 'Review function privileges or search_path on %',rec.proname;
    end if;
    owner_name := rec.executor;
    raise notice 'function|%|%|service_role=%',rec.proname,owner_name,
      has_function_privilege('service_role',rec.oid,'EXECUTE');
    found_count := found_count+1;
  end loop;
  if found_count<>cardinality(functions) then raise exception 'Review public signature inventory'; end if;

  if not exists (
    select from pg_proc p where p.oid='private.finance_contributor_results(uuid,uuid,text,text,uuid,integer,boolean)'::regprocedure
      and p.prosecdef and 'search_path=""'=any(p.proconfig)
      and has_function_privilege('authenticated',p.oid,'EXECUTE')
      and not has_function_privilege('anon',p.oid,'EXECUTE')
      and not has_function_privilege('service_role',p.oid,'EXECUTE')
  ) then raise exception 'Review private directory permissions'; end if;
  if (select count(*) from pg_class c where c.oid=any(closed_tables)
        and c.relrowsecurity and not exists(select from pg_policy p where p.polrelid=c.oid)
        and not exists(select from unnest(array['anon','authenticated']) r
          where has_table_privilege(r,c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
             or has_any_column_privilege(r,c.oid,'SELECT,INSERT,UPDATE,REFERENCES'))) <> cardinality(closed_tables)
  then raise exception 'Review protection of private finance tables'; end if;
  raise notice 'closed|%',cardinality(closed_tables);

  -- Unlike a simple FK check, include tenant equality for every reference.
  -- MATCH SIMPLE skips an incomplete key. Archived targets are counted
  -- separately and can be valid for historical entries.
  found_count := 0;
  for rec in
    select c.conname,c.conrelid::regclass as src,c.confrelid::regclass as dst,c.convalidated,
      string_agg(format('a.%I is null',s.attname),' or ' order by k.n) as incomplete,
      string_agg(format('a.%I = b.%I',s.attname,d.attname),' and ' order by k.n) as predicate,
      bool_or(not s.attnotnull) as nullable,
      exists(select from pg_attribute where attrelid=c.confrelid and attname='deleted_at'
        and attnum>0 and not attisdropped) as soft_delete
    from pg_constraint c
    cross join lateral unnest(c.conkey,c.confkey) with ordinality k(src,dst,n)
    join pg_attribute s on s.attrelid=c.conrelid and s.attnum=k.src
    join pg_attribute d on d.attrelid=c.confrelid and d.attnum=k.dst
    where c.contype='f' and c.connamespace='public'::regnamespace and c.conname=any(names)
    group by c.oid,c.conname,c.conrelid,c.confrelid,c.convalidated
    order by c.conname
  loop
    targets_archived := case when rec.soft_delete then 'b.deleted_at is not null' else 'false' end;
    execute format('select count(*),count(*) filter(where %1$s),
       count(*) filter(where not (%1$s) and b.church_id is null),
       count(*) filter(where %2$s) from %3$s a left join %4$s b on a.church_id=b.church_id and %5$s',
       rec.incomplete,targets_archived,rec.src,rec.dst,rec.predicate)
      into total,bypassed,missing,archived;
    raise notice 'fk|%|%|%|%|%|%|%',rec.conname,rec.convalidated,rec.nullable,total,bypassed,missing,archived;
    found_count := found_count+1;
    if missing>0 then raise exception 'Review unmatched tenant references on %',rec.conname; end if;
  end loop;
  if found_count<>cardinality(names) then raise exception 'Review reference inventory'; end if;
end $$;
rollback;
