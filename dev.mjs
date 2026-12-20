import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import mail from './api/mail.js';

const assets = {'/':['index.html','text/html'], '/app.js':['app.js','text/javascript'], '/style.css':['style.css','text/css']};
const port = process.env.PORT || 3000;
createServer(async (req,res)=>{
  res.status = code => { res.statusCode = code; return res; };
  res.json = value => { res.setHeader('Content-Type','application/json; charset=utf-8'); res.end(JSON.stringify(value)); };
  const url = new URL(req.url,'http://localhost');
  if (url.pathname === '/api/mail') {
    if (req.method === 'POST') {
      try {
        let body = '';
        for await (const chunk of req) {
          body += chunk;
          if (body.length > 4096) return res.status(413).json({error:'İstek çok büyük.'});
        }
        req.body = JSON.parse(body);
      } catch { return res.status(400).json({error:'Geçersiz istek.'}); }
    }
    return mail(req,res);
  }
  const asset = Object.hasOwn(assets,url.pathname) && assets[url.pathname];
  if (!asset) { res.writeHead(404); return res.end(); }
  const data = await readFile(new URL('./public/'+asset[0],import.meta.url));
  res.setHeader('Content-Type',asset[1]+'; charset=utf-8');
  res.end(data);
}).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port));
