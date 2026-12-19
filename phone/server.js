'use strict';

const http = require('node:http');
const { mkdirSync } = require('node:fs');
const { dirname, resolve } = require('node:path');
const { createHmac } = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');
const twilio = require('twilio');
const { decide, compose } = require('../site/policy.js');

const E164 = /^\+[1-9]\d{6,14}$/;
const routes = new Set(['/voice', '/result', '/consent', '/sms']);
const stop = new Set(['STOP', 'STOPALL', 'UNSUBSCRIBE', 'CANCEL', 'END', 'QUIT', 'REVOKE', 'OPTOUT']);
const prompts = {
  en: ' missed your call. Press 1 to receive one text with the booking link. Message and data rates may apply. Reply STOP to opt out. Otherwise, hang up.',
  es: ' no pudo atender tu llamada. Marca 1 para recibir un solo mensaje de texto con el enlace para reservar. Pueden aplicarse tarifas de mensajes y datos. Responde STOP para cancelar. Si no lo deseas, cuelga.'
};

function config(env) {
  const { PUBLIC_ORIGIN: origin, TWILIO_ACCOUNT_SID: account, TWILIO_AUTH_TOKEN: token,
    TWILIO_NUMBER: number, SHOP_NUMBER: target, SHOP_NAME: shop, BOOKING_URL: booking,
    HASH_KEY: key, LANGUAGE: language = 'en' } = env;
  const https = value => URL.canParse(value) && new URL(value).protocol === 'https:';
  if (!https(origin) || new URL(origin).origin !== origin) throw Error('Set PUBLIC_ORIGIN to the HTTPS origin without a trailing slash');
  if (!/^AC[\da-f]{32}$/i.test(account) || !token) throw Error('Set Twilio account SID and auth token');
  if (!E164.test(number) || !E164.test(target) || number === target) throw Error('Set two distinct E.164 numbers');
  if (!key || key.length < 32) throw Error('Set a persistent random HASH_KEY of at least 32 characters');
  if (!shop?.trim() || !https(booking) || !Object.hasOwn(prompts, language)) throw Error('Check SHOP_NAME, BOOKING_URL and LANGUAGE');
  return {origin, account, token, number, target, shop, booking, key, language,
    enabled:env.RINGBACK_ENABLED === 'true', path:env.DB_PATH || resolve(__dirname,'data/ringback.sqlite')};
}

function ledger(path) {
  if (path !== ':memory:') mkdirSync(dirname(path), {recursive:true, mode:0o700});
  const db = new DatabaseSync(path);
  db.exec(`
    PRAGMA busy_timeout = 3000;
    PRAGMA secure_delete = ON;
    CREATE TABLE IF NOT EXISTS seen (id TEXT PRIMARY KEY);
    CREATE TABLE IF NOT EXISTS pending (id TEXT PRIMARY KEY, caller TEXT NOT NULL, status TEXT, expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS contacts (caller TEXT PRIMARY KEY, blocked INTEGER DEFAULT 0, sent INTEGER);
  `);
  return db;
}

function handle(db, cfg, route, fields, now) {
  const sms = route === '/sms';
  const reply = sms ? new twilio.twiml.MessagingResponse() : new twilio.twiml.VoiceResponse();
  const hash = value => createHmac('sha256', cfg.key).update(value).digest('hex');
  const id = hash(sms ? fields.MessageSid : fields.CallSid);
  const caller = E164.test(fields.From) ? hash(fields.From) : null;
  const fresh = () => db.prepare('INSERT OR IGNORE INTO seen VALUES (?)').run(id).changes === 1;
  db.prepare('DELETE FROM pending WHERE expires <= ?').run(now);
  db.prepare('DELETE FROM contacts WHERE blocked=0 AND sent <= ?').run(now - 86400000);
  db.prepare('UPDATE contacts SET sent=NULL WHERE blocked=1 AND sent <= ?').run(now - 86400000);

  if (sms) {
    const keyword = (fields.OptOutType || fields.Body || '').trim().toUpperCase();
    if (caller && (stop.has(keyword) || keyword === 'START') && fresh()) {
      db.prepare(`INSERT INTO contacts(caller,blocked) VALUES (?,?)
        ON CONFLICT(caller) DO UPDATE SET blocked=excluded.blocked`).run(caller, Number(keyword !== 'START'));
      if (keyword !== 'START') db.prepare('DELETE FROM pending WHERE caller=?').run(caller);
      else db.prepare('DELETE FROM contacts WHERE caller=? AND sent IS NULL').run(caller);
    }
    return reply;
  }

  if (!cfg.enabled) {
    reply.hangup();
  } else if (route === '/voice') {
    if (!fresh()) {
      reply.hangup();
      return reply;
    }
    if (caller) db.prepare('INSERT INTO pending VALUES (?,?,NULL,?)').run(id,caller,now + 15*60000);
    reply.dial({callerId:cfg.number, timeout:20, action:cfg.origin+'/result', method:'POST'}).number(cfg.target);
  } else {
    const row = db.prepare('SELECT status FROM pending WHERE id=? AND caller=?').get(id,caller);
    const contact = db.prepare('SELECT blocked,sent FROM contacts WHERE caller=?').get(caller);
    const result = route === '/result';
    const status = result ? fields.DialCallStatus : row?.status;
    const decision = decide({status, now, consent:!result && fields.Digits === '1',
      optedOut:!!contact?.blocked, duplicate:!row, lastSentAt:contact?.sent ?? null});
    if (result && row && row.status === null && decision === 'consent' && contact?.sent == null) {
      db.prepare('UPDATE pending SET status=? WHERE id=?').run(status,id);
      const gather = reply.gather({action:cfg.origin+'/consent',method:'POST',input:'dtmf',
        numDigits:1, timeout:5, actionOnEmptyResult:true});
      gather.say({language:cfg.language==='es' ? 'es-MX' : 'en-US'}, cfg.shop + prompts[cfg.language]);
    } else {
      db.prepare('DELETE FROM pending WHERE id=? AND caller=?').run(id,caller);
      if (!result && row && decision === 'ready') {
        db.prepare(`INSERT INTO contacts(caller,sent) VALUES (?,?)
          ON CONFLICT(caller) DO UPDATE SET sent=excluded.sent`).run(caller,now);
        reply.sms({from:cfg.number,to:fields.From}, compose(cfg));
      }
    }
    reply.hangup();
  }
  return reply;
}

function createServer(env=process.env, clock=Date.now) {
  const cfg = config(env);
  const db = ledger(cfg.path);
  const server = http.createServer(async (req,res) => {
    const end = (code, body='') => {
      res.writeHead(code, {'Content-Type':'text/xml; charset=utf-8','Cache-Control':'no-store'});
      res.end(body);
    };
    try {
      if (!routes.has(req.url)) return end(404);
      if (req.method !== 'POST') return end(405);
      if (req.headers['content-type']?.split(';')[0] !== 'application/x-www-form-urlencoded') return end(415);
      let body = '';
      req.setEncoding('utf8');
      for await (const part of req) {
        body += part;
        if (body.length > 32768) return end(413);
      }
      const params = new URLSearchParams(body);
      const fields = Object.fromEntries(params);
      if (params.size !== Object.keys(fields).length) return end(400);
      const signature = req.headers['x-twilio-signature'];
      if (!signature || !twilio.validateRequest(cfg.token, signature, cfg.origin + req.url, fields) ||
          fields.AccountSid !== cfg.account || fields.To !== cfg.number) return end(403);
      const validSid = req.url === '/sms' ? /^(SM|MM)[\da-f]{32}$/i.test(fields.MessageSid) : /^CA[\da-f]{32}$/i.test(fields.CallSid);
      if (!validSid) return end(400);
      // Commit the send reservation before returning TwiML. Failed responses cannot cause a second SMS.
      db.exec('BEGIN IMMEDIATE');
      let xml;
      try {
        xml = handle(db,cfg,req.url,fields,clock()).toString();
        db.exec('COMMIT');
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }
      end(200,xml);
    } catch {
      end(500); // Never log request bodies, numbers or secrets.
    }
  });
  server.once('close',()=>db.close());
  return server;
}

module.exports = { createServer };
if (require.main === module) {
  process.umask(0o077);
  const port = Number(process.env.PORT || 3030);
  createServer().listen(port,'127.0.0.1',()=>console.log('Ringback webhook listener on localhost port',port));
}
