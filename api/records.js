import { neon } from '@neondatabase/serverless';
import { panelAuthorized } from '../lib/panel-access.js';

const statuses = new Set(['saved','applied','interview','offer','rejected','replied','acknowledged','undelivered']);
const validDate = date => typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(Date.parse(date));

function validRecords(entries) {
  if (!Array.isArray(entries) || entries.length > 5000) return false;
  const ids = new Set();
  return entries.every(entry => {
    if (!entry || typeof entry !== 'object' || typeof entry.id !== 'string' || !entry.id || entry.id.length > 300 || ids.has(entry.id)) return false;
    ids.add(entry.id);
    return typeof entry.company === 'string' && entry.company.trim() && entry.company.length <= 100 &&
      typeof entry.role === 'string' && entry.role.trim() && entry.role.length <= 160 &&
      statuses.has(entry.status) && validDate(entry.date) &&
      (!entry.follow || validDate(entry.follow)) &&
      (!entry.source || typeof entry.source === 'string' && entry.source.length <= 100) &&
      (!entry.notes || typeof entry.notes === 'string' && entry.notes.length <= 20000) &&
      (!entry.sentAt || typeof entry.sentAt === 'string' && !Number.isNaN(Date.parse(entry.sentAt)));
  });
}

export default async function records(req,res) {
  res.setHeader('Cache-Control','private, no-store');
  if (!['GET','PUT'].includes(req.method)) {
    res.setHeader('Allow','GET, PUT');
    return res.status(405).json({error:'Bu işlem desteklenmiyor.'});
  }
  const { DATABASE_URL, PANEL_ACCESS_KEY, VERCEL } = process.env;
  if (!DATABASE_URL && !VERCEL) return res.status(200).json({mode:'local'});
  if (!DATABASE_URL || !PANEL_ACCESS_KEY || PANEL_ACCESS_KEY.length < 32) {
    return res.status(503).json({error:'Pano bağlantısı yapılandırılıyor.'});
  }
  if (!panelAuthorized(req,PANEL_ACCESS_KEY)) return res.status(401).json({error:'Pano erişim anahtarı gerekli veya geçersiz.'});

  try {
    const sql = neon(DATABASE_URL);
    if (req.method === 'GET') {
      const [board] = await sql`SELECT revision, entries FROM career_private.board WHERE singleton`;
      if (!board) return res.status(503).json({error:'Pano henüz veritabanında hazırlanmadı.'});
      return res.status(200).json(board);
    }
    const {revision, entries} = req.body ?? {};
    if (!Number.isSafeInteger(revision) || revision < 0 || !validRecords(entries)) {
      return res.status(400).json({error:'Pano kayıtları geçersiz.'});
    }
    const [saved] = await sql`UPDATE career_private.board
      SET entries = ${JSON.stringify(entries)}::jsonb, revision = revision + 1
      WHERE singleton AND revision = ${revision} RETURNING revision`;
    if (!saved) return res.status(409).json({error:'Pano başka bir oturumda güncellendi. Yeni kayıtlar yükleniyor.'});
    return res.status(200).json(saved);
  } catch {
    return res.status(502).json({error:'Veritabanına ulaşılamadı.'});
  }
}
