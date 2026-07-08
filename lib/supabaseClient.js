import { query } from './db';

// Supabase-compatible API wrapper for PostgreSQL
class PostgresClient {
  from(tableName) {
    return new QueryBuilder(tableName);
  }
}

class QueryBuilder {
  constructor(tableName) {
    this.tableName = tableName;
    this.selectColumns = '*';
    this.filters = [];
    this.orderBy = null;
    this.limit = null;
    this.insertData = null;
    this.updateData = null;
    this.deleteFlag = false;
  }

  select(columns = '*') {
    this.selectColumns = columns;
    return this;
  }

  eq(column, value) {
    this.filters.push({ type: 'eq', column, value });
    return this;
  }

  order(column, options = {}) {
    this.orderBy = { column, ascending: options.ascending !== false };
    return this;
  }

  limit(count) {
    this.limit = count;
    return this;
  }

  async execute() {
    try {
      let sql = `SELECT ${this.selectColumns} FROM ${this.tableName}`;
      const params = [];

      if (this.filters.length > 0) {
        const conditions = this.filters.map(f => {
          if (f.type === 'eq') {
            params.push(f.value);
            return `${f.column} = $${params.length}`;
          }
        });
        sql += ' WHERE ' + conditions.join(' AND ');
      }

      if (this.orderBy) {
        sql += ` ORDER BY ${this.orderBy.column} ${this.orderBy.ascending ? 'ASC' : 'DESC'}`;
      }

      if (this.limit) {
        params.push(this.limit);
        sql += ` LIMIT $${params.length}`;
      }

      const result = await query(sql, params);
      return { data: result.rows, error: null };
    } catch (error) {
      return { data: null, error: { message: error.message } };
    }
  }

  insert(data) {
    this.insertData = Array.isArray(data) ? data : [data];
    return this;
  }

  update(data) {
    this.updateData = data;
    return this;
  }

  delete() {
    this.deleteFlag = true;
    return this;
  }

  async executeMutation() {
    try {
      if (this.insertData) {
        const columns = Object.keys(this.insertData[0]);
        const placeholders = this.insertData.map((_, i) => 
          `(${columns.map((_, j) => `$${i * columns.length + j + 1}`).join(', ')})`
        ).join(', ');
        
        const values = this.insertData.flatMap(row => columns.map(col => row[col]));
        const sql = `INSERT INTO ${this.tableName} (${columns.join(', ')}) VALUES ${placeholders} RETURNING *`;
        
        const result = await query(sql, values);
        return { data: result.rows, error: null };
      }

      if (this.updateData) {
        const setClause = Object.keys(this.updateData).map((key, i) => 
          `${key} = $${i + 1}`
        ).join(', ');
        
        const params = [...Object.values(this.updateData)];
        let sql = `UPDATE ${this.tableName} SET ${setClause}`;

        if (this.filters.length > 0) {
          const conditions = this.filters.map(f => {
            params.push(f.value);
            return `${f.column} = $${params.length}`;
          });
          sql += ' WHERE ' + conditions.join(' AND ');
        }

        sql += ' RETURNING *';
        const result = await query(sql, params);
        return { data: result.rows, error: null };
      }

      if (this.deleteFlag) {
        let sql = `DELETE FROM ${this.tableName}`;
        const params = [];

        if (this.filters.length > 0) {
          const conditions = this.filters.map(f => {
            params.push(f.value);
            return `${f.column} = $${params.length}`;
          });
          sql += ' WHERE ' + conditions.join(' AND ');
        }

        sql += ' RETURNING *';
        const result = await query(sql, params);
        return { data: result.rows, error: null };
      }

      return { data: null, error: { message: 'No mutation specified' } };
    } catch (error) {
      return { data: null, error: { message: error.message } };
    }
  }
}

// Override the execute methods to return promises directly
QueryBuilder.prototype.then = function(resolve, reject) {
  if (this.insertData || this.updateData || this.deleteFlag) {
    return this.executeMutation().then(resolve, reject);
  }
  return this.execute().then(resolve, reject);
};

export const supabase = new PostgresClient();
