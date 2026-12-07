import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { pool } from '../src/config/db.js';
const categories=['Homemade Food','Pickles & Snacks','Makeup & Beauty','Cloud Kitchen','Dairy Products','Online Coaching','Tailoring & Fashion','Digital Services'];
try {
 for(const name of categories) await pool.query('INSERT INTO categories(name,slug) VALUES($1,$2) ON CONFLICT(name) DO NOTHING',[name,name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/-$/,'')]);
 const password=await bcrypt.hash('LocalDemo2026!',12);
 const customer=await pool.query("INSERT INTO users(email,password_hash,roles) VALUES('customer@example.local',$1,ARRAY['customer']) ON CONFLICT(email) DO UPDATE SET email=EXCLUDED.email RETURNING id",[password]);
 await pool.query("INSERT INTO customer_profiles(user_id,full_name,city,locality) VALUES($1,'Asha Customer','Bengaluru','Indiranagar') ON CONFLICT DO NOTHING",[customer.rows[0].id]);
 const entrepreneur=await pool.query("INSERT INTO users(email,password_hash,roles) VALUES('maker@example.local',$1,ARRAY['entrepreneur']) ON CONFLICT(email) DO UPDATE SET email=EXCLUDED.email RETURNING id",[password]);
 const category=await pool.query("SELECT id FROM categories WHERE slug='homemade-food'");
 await pool.query("INSERT INTO businesses(owner_id,category_id,name,description,city,locality,phone,email) VALUES($1,$2,'Ananya’s Kitchen','Fresh home cooked South Indian meals and lunch boxes.','Bengaluru','Indiranagar','+91 90000 10001','maker@example.local') ON CONFLICT(owner_id) DO NOTHING",[entrepreneur.rows[0].id,category.rows[0].id]);
 console.log('Seed data ready. Both development accounts use LocalDemo2026!');
} finally { await pool.end(); }
