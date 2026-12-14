create schema bejewely_evidence;
revoke all on schema bejewely_evidence from public, anon, authenticated;
grant usage on schema bejewely_evidence to service_role;
create table bejewely_evidence.detail_observations (
 product_id uuid not null references public.products(id) on delete restrict,
 source_product_id bigint not null check (source_product_id > 0),
 source_goods_id bigint check (source_goods_id > 0),
 observed_at timestamptz not null,
 record_key text not null,
 source_group text not null,
 product_data jsonb not null check(jsonb_typeof(product_data)='object'),
 rating_data jsonb not null check(jsonb_typeof(rating_data)='object'),
 topic_data jsonb not null check(jsonb_typeof(topic_data)='object'),
 formula_data jsonb not null check(jsonb_typeof(formula_data)='object'),
 offer_data jsonb not null check(jsonb_typeof(offer_data)='object'),
 review_flags jsonb not null check(jsonb_typeof(review_flags)='object'),
 content_hash text not null check(content_hash ~ '^[0-9a-f]{32}$'),
 ingested_at timestamptz not null default now(),
 primary key(product_id,content_hash)
);
create index detail_observations_source_idx on bejewely_evidence.detail_observations(source_product_id,observed_at desc);
create index detail_observations_latest_idx on bejewely_evidence.detail_observations(product_id,observed_at desc);
alter table bejewely_evidence.detail_observations enable row level security;
revoke all on table bejewely_evidence.detail_observations from public, anon, authenticated, service_role;
grant select, insert on table bejewely_evidence.detail_observations to service_role;
comment on table bejewely_evidence.detail_observations is 'Private append-only source observations. Not authority for live ranking, product identity, or purchase links. Source counts and formulas kept separate; no customer-facing API.';
