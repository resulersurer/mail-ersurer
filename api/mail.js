import { createHash, timingSafeEqual } from 'node:crypto';
import { ImapFlow } from 'imapflow';

const terms = ['başvuru','mülakat','iş görüşmesi','application','interview','job offer'];
const digest = value => createHash('sha256').update(value).digest();

export default async function mail(req,res) {
  res.setHeader('Cache-Control','no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow','POST');
    return res.status(405).json({error:'Bu işlem POST isteği gerektirir.'});
  }
  const { ICLOUD_USER, ICLOUD_APP_PASSWORD, PANEL_ACCESS_KEY } = process.env;
  if (!ICLOUD_USER || !ICLOUD_APP_PASSWORD || !PANEL_ACCESS_KEY || PANEL_ACCESS_KEY.length < 32) {
    return res.status(503).json({error:'iCloud Mail erişimi henüz yapılandırılmadı.'});
  }
  if (!timingSafeEqual(digest(req.headers.authorization ?? ''),digest('Bearer '+PANEL_ACCESS_KEY))) {
    return res.status(401).json({error:'Pano erişim anahtarı geçersiz.'});
  }
  const rawQuery = req.body?.query;
  if (typeof rawQuery !== 'string' || rawQuery.length > 100) {
    return res.status(400).json({error:'Arama terimi en fazla 100 karakter olabilir.'});
  }
  const query = rawQuery.trim();
  const client = new ImapFlow({
    host:'imap.mail.me.com',port:993,secure:true,logger:false,
    auth:{user:ICLOUD_USER,pass:ICLOUD_APP_PASSWORD},
    connectionTimeout:8000,greetingTimeout:6000,socketTimeout:12000
  });
  client.on('error',()=>{});
  try {
    await client.connect();
    const lock = await client.getMailboxLock('INBOX',{readOnly:true});
    try {
      const since = new Date(Date.now()-180*86400000);
      const criteria = query ? {subject:query,since} : {or:terms.map(subject=>({subject})),since};
      const matches = await client.search(criteria,{uid:true});
      const uids = (matches || []).sort((a,b)=>b-a).slice(0,25);
      const messages = [];
      if (uids.length) {
        for await (const message of client.fetch(uids,{uid:true,envelope:true,internalDate:true},{uid:true})) {
          const envelope = message.envelope;
          if (!envelope?.subject) continue;
          messages.push({
            id:`icloud:${client.mailbox.uidValidity}:${message.uid}`,
            subject:envelope.subject,sender:envelope.from?.[0]?.name ?? '',
            address:envelope.from?.[0]?.address ?? '',date:message.internalDate ?? envelope.date ?? null
          });
        }
      }
      messages.reverse();
      return res.status(200).json({messages});
    } finally {
      lock.release();
    }
  } catch {
    return res.status(502).json({error:'iCloud Mail bağlantısı veya araması başarısız oldu.'});
  } finally {
    client.close();
  }
}
