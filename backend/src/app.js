import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { api } from './routes/api.js';
import { errorHandler, notFound } from './middleware/errors.js';
export const app=express();
const allowed=(process.env.FRONTEND_URL||'http://localhost:3000,http://localhost:3001,http://localhost:3002').split(',').map(x=>x.trim());
app.use(helmet()); app.use(cors({origin(origin,callback){ if(!origin||allowed.includes(origin)) return callback(null,true); callback(new Error('Origin is not allowed by CORS.')); },methods:['GET','POST','PUT','PATCH','DELETE'],allowedHeaders:['Content-Type','Authorization']})); app.use(express.json({limit:'1mb'}));
app.use('/api',api); app.use(notFound); app.use(errorHandler);
