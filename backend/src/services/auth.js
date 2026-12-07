import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { pool } from '../config/db.js';

const publicUser = ({ id, email, roles }) => ({ id, email, roles });
export async function register({ email, password, role, name, city, locality }) {
  const cleanEmail = email.trim().toLowerCase();
  if (!['customer','entrepreneur'].includes(role)) { const error = new Error('Choose customer or entrepreneur.'); error.status=400; throw error; }
  if (typeof password !== 'string' || password.length < 8) { const error = new Error('Password must be at least 8 characters.'); error.status=400; throw error; }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query('INSERT INTO users(email,password_hash,roles) VALUES($1,$2,$3) RETURNING id,email,roles', [cleanEmail, await bcrypt.hash(password, 12), [role]]);
    if (role === 'customer') await client.query('INSERT INTO customer_profiles(user_id,full_name,city,locality) VALUES($1,$2,$3,$4)', [rows[0].id, name.trim(), city || '', locality || '']);
    else await client.query('INSERT INTO businesses(owner_id,name,description,city,locality) VALUES($1,$2,$3,$4,$5)', [rows[0].id, name.trim(), '', city || '', locality || '']);
    await client.query('COMMIT'); return issue(rows[0]);
  } catch (error) { await client.query('ROLLBACK'); if (error.code === '23505') { const conflict = new Error('An account with this email already exists.'); conflict.status=409; throw conflict; } throw error; }
  finally { client.release(); }
}
export async function login(email, password) {
  const { rows } = await pool.query('SELECT id,email,roles,password_hash FROM users WHERE email=$1', [email.trim().toLowerCase()]);
  if (!rows[0] || !await bcrypt.compare(password, rows[0].password_hash)) { const error = new Error('Email or password is incorrect.'); error.status=401; throw error; }
  return issue(rows[0]);
}
function issue(row) { const user=publicUser(row); return { token: jwt.sign(user, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }), user }; }
