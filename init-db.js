// Run this script to initialize the database schema
// Usage: node init-db.js
// Make sure DATABASE_URL is set in your environment

import { query } from './lib/db.js';

async function initDatabase() {
  console.log('Starting database initialization...');

  const schema = `
    -- Projects table
    CREATE TABLE IF NOT EXISTS projects (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      name TEXT NOT NULL,
      code TEXT NOT NULL DEFAULT 'PRJ',
      pm_email TEXT NOT NULL DEFAULT '',
      director_email TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    -- Spaces table
    CREATE TABLE IF NOT EXISTS spaces (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      site_area TEXT NOT NULL DEFAULT '-',
      level TEXT NOT NULL DEFAULT '-',
      zone TEXT NOT NULL DEFAULT '-',
      space_id TEXT NOT NULL,
      unit_type TEXT NOT NULL DEFAULT 'Unspecified',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    -- Foremen table
    CREATE TABLE IF NOT EXISTS foremen (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      name TEXT NOT NULL,
      trades TEXT[] NOT NULL DEFAULT '{}',
      project_ids UUID[] NOT NULL DEFAULT '{}',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    -- Subcontractors table
    CREATE TABLE IF NOT EXISTS subcontractors (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      name TEXT NOT NULL,
      trades TEXT[] NOT NULL DEFAULT '{}',
      project_ids UUID[] NOT NULL DEFAULT '{}',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    -- Entries table
    CREATE TABLE IF NOT EXISTS entries (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      entry_date DATE NOT NULL,
      company_type TEXT NOT NULL,
      company_id TEXT,
      company_name TEXT NOT NULL,
      foreman_name TEXT NOT NULL DEFAULT '',
      trade TEXT NOT NULL,
      space_id UUID NOT NULL REFERENCES spaces(id) ON DELETE CASCADE,
      space_label TEXT NOT NULL,
      stage TEXT NOT NULL,
      manpower INTEGER NOT NULL DEFAULT 0,
      completed BOOLEAN NOT NULL DEFAULT false,
      remarks TEXT NOT NULL DEFAULT '',
      entered_by TEXT NOT NULL DEFAULT '',
      entered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_by TEXT,
      updated_at TIMESTAMPTZ
    );

    -- Material rates table
    CREATE TABLE IF NOT EXISTS material_rates (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      apartment_type TEXT NOT NULL,
      trade TEXT NOT NULL,
      stage TEXT NOT NULL,
      material_name TEXT NOT NULL,
      unit TEXT NOT NULL DEFAULT 'Per Flat',
      quantity_per_unit NUMERIC NOT NULL DEFAULT 0,
      created_by TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    -- Material takeoff table
    CREATE TABLE IF NOT EXISTS material_takeoff (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      space_id UUID NOT NULL REFERENCES spaces(id) ON DELETE CASCADE,
      trade TEXT NOT NULL,
      stage TEXT NOT NULL,
      material_name TEXT NOT NULL,
      unit TEXT NOT NULL DEFAULT 'Per Flat',
      quantity NUMERIC NOT NULL DEFAULT 0,
      created_by TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    -- Material stock log table
    CREATE TABLE IF NOT EXISTS material_stock_log (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      material_name TEXT NOT NULL,
      unit TEXT NOT NULL DEFAULT 'pcs',
      quantity NUMERIC NOT NULL DEFAULT 0,
      log_date DATE NOT NULL,
      remarks TEXT NOT NULL DEFAULT '',
      entered_by TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    -- Benchmark rates table
    CREATE TABLE IF NOT EXISTS benchmark_rates (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      trade TEXT NOT NULL,
      space_category TEXT NOT NULL,
      scope_item TEXT NOT NULL,
      unit TEXT NOT NULL DEFAULT 'Per Flat',
      benchmark_rate NUMERIC NOT NULL DEFAULT 0,
      source TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      created_by TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    -- Contractor rates table
    CREATE TABLE IF NOT EXISTS contractor_rates (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      benchmark_rate_id UUID REFERENCES benchmark_rates(id) ON DELETE SET NULL,
      trade TEXT NOT NULL,
      space_category TEXT NOT NULL,
      scope_item TEXT NOT NULL,
      unit TEXT NOT NULL DEFAULT 'Per Flat',
      contractor_name TEXT NOT NULL,
      quoted_rate NUMERIC NOT NULL DEFAULT 0,
      awarded BOOLEAN NOT NULL DEFAULT false,
      quote_ref TEXT NOT NULL DEFAULT '',
      quote_date DATE,
      notes TEXT NOT NULL DEFAULT '',
      created_by TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    -- Create indexes
    CREATE INDEX IF NOT EXISTS idx_spaces_project ON spaces(project_id);
    CREATE INDEX IF NOT EXISTS idx_entries_project ON entries(project_id);
    CREATE INDEX IF NOT EXISTS idx_entries_date ON entries(entry_date);
    CREATE INDEX IF NOT EXISTS idx_material_rates_project ON material_rates(project_id);
    CREATE INDEX IF NOT EXISTS idx_material_takeoff_project ON material_takeoff(project_id);
    CREATE INDEX IF NOT EXISTS idx_material_stock_log_project ON material_stock_log(project_id);
    CREATE INDEX IF NOT EXISTS idx_benchmark_rates_project ON benchmark_rates(project_id);
    CREATE INDEX IF NOT EXISTS idx_contractor_rates_project ON contractor_rates(project_id);
    CREATE INDEX IF NOT EXISTS idx_contractor_rates_benchmark ON contractor_rates(benchmark_rate_id);
  `;

  try {
    // Split schema by semicolon and execute each statement
    const statements = schema
      .split(';')
      .map(s => s.trim())
      .filter(s => s.length > 0);

    for (const statement of statements) {
      await query(statement);
      console.log('Executed:', statement.substring(0, 50) + '...');
    }

    console.log('Database initialization completed successfully!');
    
    // Insert sample projects
    console.log('Inserting sample projects...');
    await query(`
      INSERT INTO projects (name, code, pm_email, director_email)
      VALUES 
        ('Mirdif 35', 'M35', 'pm@example.com', 'director@example.com'),
        ('Danah Bay Hotel', 'DBH', 'pm@example.com', 'director@example.com'),
        ('JVC Project', 'JVC', 'pm@example.com', 'director@example.com'),
        ('Business Bay', 'BB', 'pm@example.com', 'director@example.com')
      ON CONFLICT DO NOTHING
    `);
    console.log('Sample projects inserted!');

  } catch (error) {
    console.error('Database initialization failed:', error);
    process.exit(1);
  }
}

initDatabase().then(() => process.exit(0));
