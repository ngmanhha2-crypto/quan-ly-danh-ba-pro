import express from 'express';
import { createServer as createViteServer } from 'vite';
import cookieParser from 'cookie-parser';
import { google } from 'googleapis';
import db from './db.ts';
import path from 'path';
import { fileURLToPath } from 'url';
import multer from 'multer';
import { parse } from 'csv-parse/sync';
import { stringify } from 'csv-stringify/sync';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const upload = multer({ storage: multer.memoryStorage() });

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());
  app.use(cookieParser());

  // --- OAuth Configuration ---
  const oauth2Client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    `${process.env.APP_URL}/auth/callback`
  );

  const SCOPES = [
    'https://www.googleapis.com/auth/userinfo.profile',
    'https://www.googleapis.com/auth/userinfo.email',
    'https://www.googleapis.com/auth/contacts',
    'https://www.googleapis.com/auth/spreadsheets',
  ];

  // --- Middleware to check auth ---
  const requireAuth = async (req: any, res: any, next: any) => {
    const token = req.cookies.auth_token;
    if (!token) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
    oauth2Client.setCredentials(JSON.parse(token));
    req.oauth2Client = oauth2Client;
    next();
  };

  // --- API Routes ---

  // 1. Auth URL
  app.get('/api/auth/url', (req, res) => {
    const url = oauth2Client.generateAuthUrl({
      access_type: 'offline',
      scope: SCOPES,
      prompt: 'consent', // Force refresh token
    });
    res.json({ url });
  });

  // 2. Auth Callback
  app.get('/auth/callback', async (req, res) => {
    const { code } = req.query;
    try {
      const { tokens } = await oauth2Client.getToken(code as string);
      
      // Set cookies
      res.cookie('auth_token', JSON.stringify(tokens), {
        httpOnly: true,
        secure: true,
        sameSite: 'none',
        maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
      });

      // Send success script
      res.send(`
        <html>
          <body>
            <script>
              if (window.opener) {
                window.opener.postMessage({ type: 'OAUTH_AUTH_SUCCESS' }, '*');
                window.close();
              } else {
                window.location.href = '/';
              }
            </script>
            <p>Đăng nhập thành công! Cửa sổ này sẽ tự động đóng.</p>
          </body>
        </html>
      `);
    } catch (error) {
      console.error('Auth error:', error);
      res.status(500).send('Authentication failed');
    }
  });

  // 3. User Info
  app.get('/api/user', requireAuth, async (req: any, res) => {
    try {
      const oauth2 = google.oauth2({ version: 'v2', auth: req.oauth2Client });
      const userInfo = await oauth2.userinfo.get();
      res.json(userInfo.data);
    } catch (error) {
      res.status(401).json({ error: 'Session expired' });
    }
  });

  // 4. Logout
  app.post('/api/auth/logout', (req, res) => {
    res.clearCookie('auth_token');
    res.json({ success: true });
  });

  // --- Contact API Routes ---

  // Get all contacts
  app.get('/api/contacts', (req, res) => {
    const stmt = db.prepare('SELECT * FROM contacts ORDER BY name ASC');
    const contacts = stmt.all();
    res.json(contacts);
  });

  // Create contact
  app.post('/api/contacts', upload.single('avatar'), (req: any, res) => {
    const { name, email, phone, company, notes, address, street, city, state, zip } = req.body;
    let avatar = null;

    if (req.file) {
      const b64 = req.file.buffer.toString('base64');
      avatar = `data:${req.file.mimetype};base64,${b64}`;
    }

    // Construct full address if not provided but components are
    let fullAddress = address;
    if (!fullAddress && (street || city || state || zip)) {
      fullAddress = [street, city, state, zip].filter(Boolean).join(', ');
    }

    const stmt = db.prepare(`
      INSERT INTO contacts (name, email, phone, company, notes, address, street, city, state, zip, avatar)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const info = stmt.run(name, email, phone, company, notes, fullAddress, street, city, state, zip, avatar);
    res.json({ id: info.lastInsertRowid, ...req.body, address: fullAddress, avatar });
  });

  // Update contact
  app.put('/api/contacts/:id', upload.single('avatar'), (req: any, res) => {
    const { name, email, phone, company, notes, address, street, city, state, zip } = req.body;
    const { id } = req.params;
    
    let avatarUpdateSql = '';
    
    // Construct full address if not provided but components are
    let fullAddress = address;
    if (!fullAddress && (street || city || state || zip)) {
      fullAddress = [street, city, state, zip].filter(Boolean).join(', ');
    }

    const params = [name, email, phone, company, notes, fullAddress, street, city, state, zip];

    if (req.file) {
      const b64 = req.file.buffer.toString('base64');
      const avatar = `data:${req.file.mimetype};base64,${b64}`;
      avatarUpdateSql = ', avatar = ?';
      params.push(avatar);
    }

    params.push(id);

    const stmt = db.prepare(`
      UPDATE contacts 
      SET name = ?, email = ?, phone = ?, company = ?, notes = ?, address = ?, street = ?, city = ?, state = ?, zip = ?, updated_at = CURRENT_TIMESTAMP${avatarUpdateSql}
      WHERE id = ?
    `);
    stmt.run(...params);
    
    // Return the updated contact (fetch it to get the current avatar if not updated)
    const updatedContact = db.prepare('SELECT * FROM contacts WHERE id = ?').get(id);
    res.json(updatedContact);
  });

  // Delete contact
  app.delete('/api/contacts/:id', (req, res) => {
    const { id } = req.params;
    const stmt = db.prepare('DELETE FROM contacts WHERE id = ?');
    stmt.run(id);
    res.json({ success: true });
  });

  // --- CSV Import/Export ---

  // Export CSV
  app.get('/api/contacts/export/csv', (req, res) => {
    try {
      const contacts = db.prepare('SELECT * FROM contacts ORDER BY name ASC').all();
      
      const csvString = stringify(contacts, {
        header: true,
        columns: ['id', 'name', 'email', 'phone', 'company', 'notes', 'address', 'created_at'],
      });

      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename="contacts.csv"');
      res.send(csvString);
    } catch (error) {
      console.error('CSV Export error:', error);
      res.status(500).json({ error: 'Failed to export CSV' });
    }
  });

  // Import CSV
  app.post('/api/contacts/import/csv', upload.single('file'), (req: any, res) => {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    try {
      const csvData = req.file.buffer.toString('utf-8');
      const records = parse(csvData, {
        columns: true,
        skip_empty_lines: true,
        trim: true,
      }) as any[];

      const insertStmt = db.prepare(`
        INSERT INTO contacts (name, email, phone, company, notes, address)
        VALUES (?, ?, ?, ?, ?, ?)
      `);

      let importedCount = 0;
      const errors: string[] = [];

      db.transaction(() => {
        for (const record of records) {
          // Basic validation
          if (!record.name) {
            errors.push(`Skipped record with missing name: ${JSON.stringify(record)}`);
            continue;
          }

          try {
            insertStmt.run(
              record.name,
              record.email || null,
              record.phone || null,
              record.company || null,
              record.notes || null,
              record.address || null
            );
            importedCount++;
          } catch (err: any) {
            errors.push(`Failed to import record ${record.name}: ${err.message}`);
          }
        }
      })();

      res.json({ 
        success: true, 
        count: importedCount, 
        errors: errors.length > 0 ? errors : undefined 
      });

    } catch (error) {
      console.error('CSV Import error:', error);
      res.status(500).json({ error: 'Failed to parse CSV file' });
    }
  });

  // --- Sync Features ---

  // Sync TO Google Sheets (Backup)
  app.post('/api/sync/sheets', requireAuth, async (req: any, res) => {
    try {
      const sheets = google.sheets({ version: 'v4', auth: req.oauth2Client });
      
      // 1. Create a new sheet or use existing? Let's create a new one for backup with timestamp
      const date = new Date().toISOString().split('T')[0];
      const title = `Backup Danh Bạ - ${date}`;
      
      const spreadsheet = await sheets.spreadsheets.create({
        requestBody: {
          properties: { title },
        },
      });

      const spreadsheetId = spreadsheet.data.spreadsheetId;

      // 2. Get local contacts
      const contacts = db.prepare('SELECT * FROM contacts').all();

      // 3. Prepare data
      const header = ['ID', 'Name', 'Email', 'Phone', 'Company', 'Notes', 'Created At'];
      const rows = contacts.map(c => [
        c.id, c.name, c.email, c.phone, c.company, c.notes, c.created_at
      ]);

      // 4. Write to sheet
      await sheets.spreadsheets.values.update({
        spreadsheetId,
        range: 'Sheet1!A1',
        valueInputOption: 'RAW',
        requestBody: {
          values: [header, ...rows],
        },
      });

      res.json({ success: true, url: spreadsheet.data.spreadsheetUrl });
    } catch (error) {
      console.error('Sheets sync error:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // Sync WITH Google Contacts (Bidirectional or Import/Export? Let's do Import for now as it's safer)
  // User request: "đồng bộ dữ liệu với google danh bạ" -> usually implies keeping them in sync.
  // For simplicity and safety in this demo, we will implement "Import from Google" and "Export to Google".
  
  // Combined Sync (Import + Export)
  app.post('/api/sync/google-sync', requireAuth, async (req: any, res) => {
    try {
      const people = google.people({ version: 'v1', auth: req.oauth2Client });
      let importedCount = 0;
      let exportedCount = 0;

      // 1. IMPORT Logic
      const connections = await people.people.connections.list({
        resourceName: 'people/me',
        personFields: 'names,emailAddresses,phoneNumbers,organizations,addresses',
        pageSize: 1000,
      });

      const googleContacts = connections.data.connections || [];
      
      const insertStmt = db.prepare(`
        INSERT INTO contacts (name, email, phone, company, google_resource_name, last_synced_at, address)
        VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP, ?)
      `);

      const checkStmt = db.prepare('SELECT id FROM contacts WHERE google_resource_name = ?');

      db.transaction(() => {
        for (const person of googleContacts) {
          const resourceName = person.resourceName;
          const existing = checkStmt.get(resourceName);
          if (existing) continue;

          const name = person.names?.[0]?.displayName || 'No Name';
          const email = person.emailAddresses?.[0]?.value || '';
          const phone = person.phoneNumbers?.[0]?.value || '';
          const company = person.organizations?.[0]?.name || '';
          const address = person.addresses?.[0]?.formattedValue || '';

          insertStmt.run(name, email, phone, company, resourceName, address);
          importedCount++;
        }
      })();

      // 2. EXPORT Logic
      const localContacts = db.prepare('SELECT * FROM contacts WHERE google_resource_name IS NULL').all();
      const updateStmt = db.prepare('UPDATE contacts SET google_resource_name = ?, last_synced_at = CURRENT_TIMESTAMP WHERE id = ?');

      for (const contact of localContacts) {
        try {
          const result = await people.people.createContact({
            requestBody: {
              names: [{ givenName: contact.name }],
              emailAddresses: contact.email ? [{ value: contact.email }] : [],
              phoneNumbers: contact.phone ? [{ value: contact.phone }] : [],
              organizations: contact.company ? [{ name: contact.company }] : [],
              addresses: contact.address ? [{ formattedValue: contact.address }] : [],
            },
          });

          const resourceName = result.data.resourceName;
          if (resourceName) {
            updateStmt.run(resourceName, contact.id);
            exportedCount++;
          }
        } catch (err) {
          console.error(`Failed to export contact ${contact.name}:`, err);
        }
      }

      res.json({ success: true, imported: importedCount, exported: exportedCount });
    } catch (error) {
      console.error('Google Sync error:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // Import FROM Google Contacts
  app.post('/api/sync/google-import', requireAuth, async (req: any, res) => {
    try {
      const people = google.people({ version: 'v1', auth: req.oauth2Client });
      
      const connections = await people.people.connections.list({
        resourceName: 'people/me',
        personFields: 'names,emailAddresses,phoneNumbers,organizations,addresses',
        pageSize: 1000,
      });

      const googleContacts = connections.data.connections || [];
      let importedCount = 0;

      const insertStmt = db.prepare(`
        INSERT INTO contacts (name, email, phone, company, google_resource_name, last_synced_at, address)
        VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP, ?)
      `);

      const checkStmt = db.prepare('SELECT id FROM contacts WHERE google_resource_name = ?');

      db.transaction(() => {
        for (const person of googleContacts) {
          const resourceName = person.resourceName;
          
          // Skip if already exists linked to this google ID
          const existing = checkStmt.get(resourceName);
          if (existing) continue;

          const name = person.names?.[0]?.displayName || 'No Name';
          const email = person.emailAddresses?.[0]?.value || '';
          const phone = person.phoneNumbers?.[0]?.value || '';
          const company = person.organizations?.[0]?.name || '';
          const address = person.addresses?.[0]?.formattedValue || '';

          insertStmt.run(name, email, phone, company, resourceName, address);
          importedCount++;
        }
      })();

      res.json({ success: true, count: importedCount });
    } catch (error) {
      console.error('Google Import error:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // Export TO Google Contacts (Add local contacts to Google)
  app.post('/api/sync/google-export', requireAuth, async (req: any, res) => {
    try {
      const people = google.people({ version: 'v1', auth: req.oauth2Client });
      
      // Get contacts that haven't been synced (no google_resource_name)
      const localContacts = db.prepare('SELECT * FROM contacts WHERE google_resource_name IS NULL').all();
      
      let exportedCount = 0;

      const updateStmt = db.prepare('UPDATE contacts SET google_resource_name = ?, last_synced_at = CURRENT_TIMESTAMP WHERE id = ?');

      // Note: People API createContact doesn't support batch create easily, so we loop (slow but works for demo)
      for (const contact of localContacts) {
        const result = await people.people.createContact({
          requestBody: {
            names: [{ givenName: contact.name }],
            emailAddresses: contact.email ? [{ value: contact.email }] : [],
            phoneNumbers: contact.phone ? [{ value: contact.phone }] : [],
            organizations: contact.company ? [{ name: contact.company }] : [],
          },
        });

        const resourceName = result.data.resourceName;
        if (resourceName) {
          updateStmt.run(resourceName, contact.id);
          exportedCount++;
        }
      }

      res.json({ success: true, count: exportedCount });
    } catch (error) {
      console.error('Google Export error:', error);
      res.status(500).json({ error: error.message });
    }
  });


  // Vite middleware
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
