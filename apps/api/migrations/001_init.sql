-- Freelancer workflow hub: Phase 1 schema (PostgreSQL)
-- Money is always stored as integer cents. Never use floats for money.
-- Every business row belongs to a user (user_id), so multi-user is possible later.

CREATE TYPE project_status AS ENUM (
  'inquiry',
  'quote',
  'accepted',
  'in_progress',
  'delivered',
  'invoiced',
  'paid',
  'cancelled'
);

-- ---------------------------------------------------------------
-- Users and sessions
-- ---------------------------------------------------------------
CREATE TABLE users (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email          text NOT NULL,
  password_hash  text NOT NULL,              -- argon2id hash, never the password
  display_name   text NOT NULL,
  business_name  text,
  currency       char(3) NOT NULL DEFAULT 'EUR',
  locale         text NOT NULL DEFAULT 'sl', -- 'sl' or 'en'
  created_at     timestamptz NOT NULL DEFAULT now()
);

-- Case-insensitive unique email
CREATE UNIQUE INDEX users_email_lower_idx ON users (lower(email));

CREATE TABLE sessions (
  id          text PRIMARY KEY,              -- SHA-256 hash of the session token
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at  timestamptz NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX sessions_user_idx    ON sessions (user_id);
CREATE INDEX sessions_expires_idx ON sessions (expires_at);

-- ---------------------------------------------------------------
-- Customers
-- ---------------------------------------------------------------
CREATE TABLE customers (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name                text NOT NULL,
  company             text,
  email               text,
  phone               text,
  tax_number          text,
  address_line        text,
  postal_code         text,
  city                text,
  country             char(2) NOT NULL DEFAULT 'SI',
  payment_terms_days  integer NOT NULL DEFAULT 15 CHECK (payment_terms_days >= 0),
  notes               text,
  archived_at         timestamptz,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  -- Lets other tables prove a row belongs to the same user (see projects)
  UNIQUE (id, user_id)
);

CREATE INDEX customers_user_idx ON customers (user_id) WHERE archived_at IS NULL;

-- ---------------------------------------------------------------
-- Services (reusable price list)
-- ---------------------------------------------------------------
CREATE TABLE services (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id          uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name             text NOT NULL,
  description      text,
  unit             text NOT NULL DEFAULT 'hour',   -- hour, piece, project, ...
  unit_price_cents bigint NOT NULL CHECK (unit_price_cents >= 0),
  active           boolean NOT NULL DEFAULT true,
  created_at       timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, user_id)
);

CREATE INDEX services_user_idx ON services (user_id) WHERE active;

-- ---------------------------------------------------------------
-- Projects (orders)
-- ---------------------------------------------------------------
CREATE TABLE projects (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id            uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  customer_id        uuid NOT NULL,
  title              text NOT NULL,
  description        text,
  status             project_status NOT NULL DEFAULT 'inquiry',
  deadline           date,
  status_changed_at  timestamptz NOT NULL DEFAULT now(),
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, user_id),
  -- A project can only point at a customer owned by the same user
  FOREIGN KEY (customer_id, user_id) REFERENCES customers (id, user_id)
);

CREATE INDEX projects_user_status_idx ON projects (user_id, status);
CREATE INDEX projects_customer_idx    ON projects (customer_id);

-- ---------------------------------------------------------------
-- Project line items
-- ---------------------------------------------------------------
CREATE TABLE project_items (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id       uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  service_id       uuid REFERENCES services(id) ON DELETE SET NULL,
  description      text NOT NULL,
  quantity         numeric(10,2) NOT NULL CHECK (quantity > 0),
  unit             text NOT NULL DEFAULT 'hour',
  unit_price_cents bigint NOT NULL CHECK (unit_price_cents >= 0), -- copied from the service so later price changes don't alter old projects
  position         integer NOT NULL DEFAULT 0,
  created_at       timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX project_items_project_idx ON project_items (project_id, position);

-- Line total = round(quantity * unit_price_cents). Calculate it in application
-- code with one agreed rounding rule and test it. Do not store a derived total
-- until you have a reason to.

-- ---------------------------------------------------------------
-- Activity log (append-only)
-- ---------------------------------------------------------------
CREATE TABLE activity_log (
  id          bigserial PRIMARY KEY,
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  project_id  uuid REFERENCES projects(id) ON DELETE CASCADE,
  action      text NOT NULL,                 -- 'project.created', 'status.changed', ...
  details     jsonb NOT NULL DEFAULT '{}',   -- e.g. {"from":"quote","to":"accepted"}
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX activity_project_idx ON activity_log (project_id, created_at DESC);
CREATE INDEX activity_user_idx    ON activity_log (user_id, created_at DESC);
