import 'dotenv/config';
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) throw new Error('JWT_SECRET must contain at least 32 characters.');
const { app }=await import('./src/app.js');
const port=Number(process.env.PORT)||5000;
app.listen(port,'0.0.0.0',()=>console.log(`Entrepreneur Platform API listening on ${port}`));
